package network

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/xml"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// Authority is an independently verified router-side table. NAT-PMP has no
// owner nonce and IGD DeletePortMapping cannot conditionally check the owner.
// Without a router-specific exclusive guard these methods must stay disabled.
type Authority interface {
	Lookup(context.Context, Lease) (Record, error)
	Guard(context.Context, Lease, string, func() error) error
}
type Wire struct {
	Authority
	ControlPath string
	ControlPort uint16
}

func (w Wire) Lookup(ctx context.Context, l Lease) (Record, error) {
	if w.Authority == nil {
		return Record{}, Invalid
	}
	return w.Authority.Lookup(ctx, l)
}

func (w Wire) Map(ctx context.Context, l Lease, renew bool) (Record, error) {
	if w.Authority == nil {
		return Record{}, Invalid
	}
	var out Record
	op := "create"
	if renew {
		op = "renew"
	}
	err := w.Guard(ctx, l, op, func() error {
		var e error
		out, e = w.exchange(ctx, l, l.Scope.Seconds)
		return e
	})
	// Read back after releasing the exclusive table lock. NAT-PMP and IGD
	// responses alone cannot attest ownership.
	if err == nil && l.Scope.Method != "pcp" {
		return w.Lookup(ctx, l)
	}
	return out, err
}
func (w Wire) Delete(ctx context.Context, l Lease) error {
	if w.Authority == nil {
		return Invalid
	}
	return w.Guard(ctx, l, "delete", func() error { _, e := w.exchange(ctx, l, 0); return e })
}
func (w Wire) exchange(ctx context.Context, l Lease, seconds int) (Record, error) {
	s := l.Scope
	if !s.Gateway.Is4() || !s.Gateway.IsPrivate() || s.Gateway == s.Client || !s.Client.Is4() || !s.Client.IsPrivate() || !l.Port.CanForward() || l.Port.Address != s.Client || l.Port.Host < 1024 || l.Port.Host > 65535 || l.Port.External < 1 || l.Port.External > 65535 || l.Nonce == [12]byte{} || seconds < 0 || seconds > 3600 {
		return Record{}, Invalid
	}
	ctx, end := context.WithTimeout(ctx, 2*time.Second)
	defer end()
	if s.Method == "upnp" {
		return w.soap(ctx, l, seconds)
	}
	msg, e := packet(l, seconds)
	if e != nil {
		return Record{}, e
	}
	d := net.Dialer{LocalAddr: net.UDPAddrFromAddrPort(netip.AddrPortFrom(s.Client, 0))}
	conn, e := d.DialContext(ctx, "udp4", netip.AddrPortFrom(s.Gateway, 5351).String())
	if e != nil {
		return Record{}, e
	}
	defer conn.Close()
	limit, _ := ctx.Deadline()
	conn.SetDeadline(limit)
	if _, e = conn.Write(msg); e != nil {
		return Record{}, e
	}
	buf := make([]byte, 1101)
	n, e := conn.Read(buf)
	if e != nil || n > 1100 {
		return Record{}, Invalid
	}
	r, e := decode(l, msg, buf[:n])
	if e == nil && s.Method == "nat-pmp" && seconds > 0 {
		// NAT-PMP needs the independent, guarded inventory to attest identity.
		if r.External != l.Port.External {
			return Record{}, Invalid
		}
		return r, nil
	}
	return r, e
}
func packet(l Lease, seconds int) ([]byte, error) {
	be := binary.BigEndian
	tcp := l.Port.Protocol == "tcp"
	if !tcp && l.Port.Protocol != "udp" {
		return nil, Invalid
	}
	switch l.Scope.Method {
	case "pcp":
		b := make([]byte, 60)
		b[0] = 2
		b[1] = 1
		be.PutUint32(b[4:], uint32(seconds))
		addr := l.Scope.Client.As16()
		copy(b[8:24], addr[:])
		copy(b[24:36], l.Nonce[:])
		b[36] = 17
		if tcp {
			b[36] = 6
		}
		be.PutUint16(b[40:], uint16(l.Port.Host))
		be.PutUint16(b[42:], uint16(l.Port.External))
		if seconds > 0 {
			b = append(b, 2, 0, 0, 0)
		} // PREFER_FAILURE: never silently accept an alternative
		return b, nil
	case "nat-pmp":
		b := make([]byte, 12)
		b[1] = 1
		if tcp {
			b[1] = 2
		}
		be.PutUint16(b[4:], uint16(l.Port.Host))
		if seconds > 0 {
			be.PutUint16(b[6:], uint16(l.Port.External))
		}
		be.PutUint32(b[8:], uint32(seconds))
		return b, nil
	}
	return nil, Invalid
}
func decode(l Lease, req, b []byte) (Record, error) {
	if len(b) < 8 || len(b) > 1100 || b[0] != req[0] || b[1] != req[1]|128 || b[2] != 0 || b[3] != 0 {
		return Record{}, Invalid
	}
	be := binary.BigEndian
	r := Record{Address: l.Scope.Client, Protocol: l.Port.Protocol, Internal: l.Port.Host}
	if req[0] == 2 {
		if len(b) != 60 || !bytes.Equal(b[24:42], req[24:42]) {
			return Record{}, Invalid
		}
		copy(r.Nonce[:], b[24:36])
		r.Seconds = int(be.Uint32(b[4:]))
		r.External = int(be.Uint16(b[42:]))
		ip, _ := netip.AddrFromSlice(b[44:60])
		r.Public = ip.Unmap()
	} else {
		if len(b) != 16 || !bytes.Equal(b[8:10], req[4:6]) {
			return Record{}, Invalid
		}
		r.Seconds = int(be.Uint32(b[12:]))
		r.External = int(be.Uint16(b[10:]))
	}
	r.Present = r.Seconds != 0
	return r, nil
}
func (w Wire) soap(ctx context.Context, l Lease, seconds int) (Record, error) {
	path, e := url.ParseRequestURI(w.ControlPath)
	if e != nil || path.IsAbs() || path.Host != "" || path.RawQuery != "" || !strings.HasPrefix(path.Path, "/") || strings.Contains(path.Path, "..") || w.ControlPort == 0 {
		return Record{}, Invalid
	}
	s := l.Scope
	gateway := netip.AddrPortFrom(s.Gateway, w.ControlPort).String()
	d := net.Dialer{LocalAddr: &net.TCPAddr{IP: s.Client.AsSlice()}}
	transport := &http.Transport{DisableKeepAlives: true, DisableCompression: true, MaxResponseHeaderBytes: 8192, DialContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
		if addr != gateway {
			return nil, Invalid
		}
		return d.DialContext(ctx, "tcp4", gateway)
	}}
	const service = "urn:schemas-upnp-org:service:WANIPConnection:1"
	action := "DeletePortMapping"
	proto := strings.ToUpper(l.Port.Protocol)
	if proto != "TCP" && proto != "UDP" {
		return Record{}, Invalid
	}
	fields := fmt.Sprintf("<NewRemoteHost></NewRemoteHost><NewExternalPort>%d</NewExternalPort><NewProtocol>%s</NewProtocol>", l.Port.External, proto)
	if seconds == -1 {
		action = "GetSpecificPortMappingEntry"
	} else if seconds > 0 {
		action = "AddPortMapping"
		fields += fmt.Sprintf("<NewInternalPort>%d</NewInternalPort><NewInternalClient>%s</NewInternalClient><NewEnabled>1</NewEnabled><NewPortMappingDescription>SH-%x</NewPortMappingDescription><NewLeaseDuration>%d</NewLeaseDuration>", l.Port.Host, s.Client, l.Nonce, seconds)
	}
	body := fmt.Sprintf(`<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><u:%s xmlns:u="%s">%s</u:%s></s:Body></s:Envelope>`, action, service, fields, action)
	req, e := http.NewRequestWithContext(ctx, "POST", "http://"+gateway+path.EscapedPath(), strings.NewReader(body))
	if e != nil {
		return Record{}, e
	}
	req.Header.Set("SOAPAction", strconv.Quote(service+"#"+action))
	req.Header.Set("Content-Type", `text/xml; charset="utf-8"`)
	res, e := transport.RoundTrip(req)
	if e != nil {
		return Record{}, e
	}
	defer res.Body.Close()
	raw, e := io.ReadAll(io.LimitReader(res.Body, 16385))
	if seconds == -1 && e == nil && len(raw) <= 16384 {
		return readIGD(raw, res.StatusCode, l)
	}
	if e != nil || len(raw) > 16384 || res.StatusCode != 200 {
		return Record{}, Invalid
	}
	var reply struct {
		Body struct {
			Result struct{ XMLName xml.Name } `xml:",any"`
		} `xml:"Body"`
	}
	if xml.Unmarshal(raw, &reply) != nil || reply.Body.Result.XMLName != (xml.Name{Space: service, Local: action + "Response"}) {
		return Record{}, Invalid
	}
	return Record{}, nil
}

// InspectIGD reads only a confirmed game port. A description is never proof
// of ownership, and an empty result never authorizes a subsequent write.
func (h Hints) InspectIGD(ctx context.Context, l Lease, env Environment) (Record, error) {
	if l.Scope.Method != "upnp" || env.Mode != "public4" || !l.Scope.Matches(env) || !l.Port.CanForward() || l.Port.Address != l.Scope.Client || l.Port.External < 1024 || l.Port.External > 65535 {
		return Record{}, Invalid
	}
	found := false
	for _, p := range l.Scope.Ports {
		if p == l.Port {
			found = true
		}
	}
	if !found {
		return Record{}, Invalid
	}
	ctx, end := context.WithTimeout(ctx, 2*time.Second)
	defer end()
	return (Wire{ControlPath: h.IGDPath, ControlPort: h.IGDPort}).soap(ctx, l, -1)
}

func readIGD(raw []byte, status int, l Lease) (Record, error) {
	var v struct {
		XMLName xml.Name `xml:"http://schemas.xmlsoap.org/soap/envelope/ Envelope"`
		Body    []struct {
			Results []struct {
				XMLName xml.Name
				IP      []string `xml:"NewInternalClient"`
				Port    []int    `xml:"NewInternalPort"`
				Seconds []int    `xml:"NewLeaseDuration"`
				Code    []int    `xml:"detail>UPnPError>errorCode"`
			} `xml:",any"`
		} `xml:"http://schemas.xmlsoap.org/soap/envelope/ Body"`
	}
	if xml.Unmarshal(raw, &v) != nil || len(v.Body) != 1 || len(v.Body[0].Results) != 1 {
		return Record{}, Invalid
	}
	r := v.Body[0].Results[0]
	if status == 500 && r.XMLName == (xml.Name{Space: "http://schemas.xmlsoap.org/soap/envelope/", Local: "Fault"}) && len(r.Code) == 1 && r.Code[0] == 714 {
		return Record{}, nil
	}
	if status != 200 || r.XMLName != (xml.Name{Space: "urn:schemas-upnp-org:service:WANIPConnection:1", Local: "GetSpecificPortMappingEntryResponse"}) || len(r.IP) != 1 || len(r.Port) != 1 || len(r.Seconds) != 1 || r.Port[0] < 1 || r.Port[0] > 65535 || r.Seconds[0] < 0 {
		return Record{}, Invalid
	}
	a, e := netip.ParseAddr(r.IP[0])
	if e != nil || !a.Is4() {
		return Record{}, Invalid
	}
	return Record{Present: true, Address: a, Internal: r.Port[0], External: l.Port.External, Protocol: l.Port.Protocol, Seconds: r.Seconds[0]}, nil
}
