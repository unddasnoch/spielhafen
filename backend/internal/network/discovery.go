package network

import (
	"bufio"
	"bytes"
	"context"
	"encoding/xml"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"
)

// Hints prove protocol responses only. Never copy them into write permissions.
type Hints struct {
	PCP, PMP bool
	IGDPath  string
	IGDPort  uint16
}

// Discover is host-side only. No multicast, public IP lookup or mapping request.
func Discover(ctx context.Context, s Scope, e Environment) (Hints, error) {
	var h Hints
	if e.Mode != "public4" || e.Topology != "nat4" || !s.Matches(e) {
		return h, Invalid
	}
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	probe := func(port uint16, msg []byte) []byte {
		d := net.Dialer{LocalAddr: net.UDPAddrFromAddrPort(netip.AddrPortFrom(s.Client, 0))}
		c, err := d.DialContext(ctx, "udp4", netip.AddrPortFrom(s.Gateway, port).String())
		if err != nil {
			return nil
		}
		defer c.Close()
		end, _ := ctx.Deadline()
		if err = c.SetDeadline(minTime(end, time.Now().Add(750*time.Millisecond))); err != nil {
			return nil
		}
		if _, err = c.Write(msg); err != nil {
			return nil
		}
		b := make([]byte, 4097)
		n, err := c.Read(b)
		if err != nil || n > 4096 {
			return nil
		}
		return b[:n]
	}
	announce := make([]byte, 24)
	announce[0] = 2
	ip := s.Client.As16()
	copy(announce[8:], ip[:])
	b := probe(5351, announce)
	h.PCP = len(b) == 24 && bytes.Equal(b[:4], []byte{2, 128, 0, 0}) && bytes.Equal(b[4:8], make([]byte, 4)) && bytes.Equal(b[12:], make([]byte, 12))
	// A legacy gateway can return NAT-PMP Unsupported Version to PCP ANNOUNCE.
	// This is a hint only; never request the external address as a probe.
	h.PMP = len(b) == 8 && bytes.Equal(b[:4], []byte{0, 128, 0, 1})
	const target = "urn:schemas-upnp-org:device:InternetGatewayDevice:1"
	msg := "M-SEARCH * HTTP/1.1\r\nHOST: " + s.Gateway.String() + ":1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: " + target + "\r\n\r\n"
	reply, err := http.ReadResponse(bufio.NewReader(bytes.NewReader(probe(1900, []byte(msg)))), nil)
	if err != nil {
		return h, ctx.Err()
	}
	defer reply.Body.Close()
	if reply.StatusCode != 200 || reply.Header.Get("ST") != target || len(reply.Header.Values("Location")) != 1 {
		return h, Invalid
	}
	loc, port, err := gatewayURL(reply.Header.Get("Location"), s.Gateway)
	if err != nil {
		return h, err
	}
	d := net.Dialer{LocalAddr: &net.TCPAddr{IP: s.Client.AsSlice()}}
	tr := http.Transport{DisableCompression: true, DisableKeepAlives: true, MaxResponseHeaderBytes: 8192, DialContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
		if addr != netip.AddrPortFrom(s.Gateway, port).String() {
			return nil, Invalid
		}
		return d.DialContext(ctx, "tcp4", addr)
	}}
	req, err := http.NewRequestWithContext(ctx, "GET", loc.String(), nil)
	if err != nil {
		return h, Invalid
	}
	res, err := tr.RoundTrip(req)
	if err != nil {
		return h, err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 65537))
	if err != nil || len(raw) > 65536 || res.StatusCode != 200 {
		return h, Invalid
	}
	var doc struct {
		XMLName  xml.Name `xml:"root"`
		Base     string   `xml:"URLBase"`
		Type     string   `xml:"device>deviceType"`
		Services []struct {
			Type string `xml:"serviceType"`
			Path string `xml:"controlURL"`
		} `xml:"device>deviceList>device>deviceList>device>serviceList>service"`
	}
	if xml.Unmarshal(raw, &doc) != nil || doc.Type != target {
		return h, Invalid
	}
	if doc.Base != "" {
		loc, _, err = gatewayURL(doc.Base, s.Gateway)
		if err != nil {
			return h, err
		}
	}
	for _, svc := range doc.Services {
		if svc.Type != "urn:schemas-upnp-org:service:WANIPConnection:1" {
			continue
		}
		if h.IGDPath != "" || svc.Path == "" {
			return Hints{}, Invalid
		}
		u, err := loc.Parse(svc.Path)
		if err != nil {
			return h, Invalid
		}
		control, p, err := gatewayURL(u.String(), s.Gateway)
		if err != nil {
			return h, err
		}
		h.IGDPath = control.Path
		h.IGDPort = p
	}
	return h, nil
}
func minTime(a, b time.Time) time.Time {
	if a.Before(b) {
		return a
	}
	return b
}
func gatewayURL(raw string, gw netip.Addr) (*url.URL, uint16, error) {
	u, err := url.Parse(raw)
	if err != nil || !gw.Is4() || !gw.IsPrivate() || u.Scheme != "http" || u.User != nil || u.Hostname() != gw.String() || u.RawQuery != "" || u.Fragment != "" || u.ForceQuery || strings.ContainsAny(raw, "%\\") || strings.Contains(u.Path, "..") || !strings.HasPrefix(u.Path, "/") || strings.HasPrefix(u.Path, "//") {
		return nil, 0, Invalid
	}
	if u.Host == gw.String() {
		return u, 80, nil
	}
	a, err := netip.ParseAddrPort(u.Host)
	if err != nil || a.Port() == 0 {
		return nil, 0, Invalid
	}
	return u, a.Port(), nil
}
