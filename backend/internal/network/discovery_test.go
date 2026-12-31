package network

import (
	"bytes"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"os"
	"strings"
	"testing"
	"time"
)

func TestGatewayURL(t *testing.T) {
	gw := netip.MustParseAddr("192.168.97.1")
	for _, raw := range []string{"http://localhost/a", "http://192.168.97.1@192.168.97.2/a", "http://192.168.97.1:0/a", "http://192.168.97.1/%2e%2e/a", "http://192.168.97.1//other", "http://192.168.97.1/a?x", "https://192.168.97.1/a"} {
		if _, _, err := gatewayURL(raw, gw); err == nil {
			t.Fatal(raw)
		}
	}
	if _, err := Discover(t.Context(), Scope{}, Environment{Mode: "lan"}); err == nil {
		t.Fatal("LAN probe")
	}
}

// Only run in a disposable network namespace without an uplink.
func TestGatewayLab(t *testing.T) {
	if os.Getenv("SH_ISOLATED_LAB") != "1" {
		t.Skip("requires isolated loopback aliases")
	}
	nics, err := net.Interfaces()
	if err != nil || len(nics) != 1 || nics[0].Name != "lo" {
		t.Fatal("requires --network none")
	}
	s := Scope{Network: "lab", Router: "fixture", Gateway: netip.MustParseAddr("192.168.97.1"), Client: netip.MustParseAddr("192.168.97.2")}
	env := Environment{Mode: "public4", Topology: "nat4", Network: s.Network, Router: s.Router, Profile: Profile{At: time.Now(), Scope: "host", Trust: "confirmed", Interface: "lo", Addresses: []netip.Addr{s.Client}, Gateways: []netip.Addr{s.Gateway}}}
	server := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == "POST" && r.URL.Path == "/igd" && r.Header.Get("SOAPAction") == `"urn:schemas-upnp-org:service:WANIPConnection:1#GetSpecificPortMappingEntry"` {
			fmt.Fprint(w, `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><u:GetSpecificPortMappingEntryResponse xmlns:u="urn:schemas-upnp-org:service:WANIPConnection:1"><NewInternalClient>192.168.97.2</NewInternalClient><NewInternalPort>25565</NewInternalPort><NewLeaseDuration>0</NewLeaseDuration></u:GetSpecificPortMappingEntryResponse></s:Body></s:Envelope>`)
			return
		}
		if r.Method != "GET" || r.URL.Path != "/root.xml" || !strings.HasPrefix(r.RemoteAddr, "192.168.97.2:") {
			t.Error("unexpected request")
			http.Error(w, "invalid", 400)
			return
		}
		fmt.Fprint(w, `<root><device><deviceType>urn:schemas-upnp-org:device:InternetGatewayDevice:1</deviceType><deviceList><device><deviceList><device><serviceList><service><serviceType>urn:schemas-upnp-org:service:WANIPConnection:1</serviceType><controlURL>/igd</controlURL></service></serviceList></device></deviceList></device></deviceList></device></root>`)
	}))
	server.Listener.Close()
	server.Listener, err = net.Listen("tcp4", "192.168.97.1:0")
	if err != nil {
		t.Fatal(err)
	}
	server.Start()
	defer server.Close()
	for _, port := range []int{5351, 1900} {
		sock, err := net.ListenUDP("udp4", &net.UDPAddr{IP: s.Gateway.AsSlice(), Port: port})
		if err != nil {
			t.Fatal(err)
		}
		defer sock.Close()
		go func() {
			for i := range 3 {
				buf := make([]byte, 1024)
				n, peer, e := sock.ReadFromUDP(buf)
				if e != nil {
					return
				}
				if peer.IP.String() != s.Client.String() {
					return
				}
				var reply []byte
				if port == 5351 {
					ip := s.Client.As16()
					if n != 24 || buf[0] != 2 || buf[1] != 0 || !bytes.Equal(buf[8:24], ip[:]) {
						return
					}
					reply = make([]byte, 24)
					reply[0] = 2
					reply[1] = 128
					if i == 1 {
						reply = []byte{0, 128, 0, 1, 0, 0, 0, 1}
					}
					if i == 2 {
						reply = make([]byte, 5000)
					}
				} else {
					if !bytes.HasPrefix(buf[:n], []byte("M-SEARCH ")) {
						return
					}
					loc := server.URL + "/root.xml"
					if i == 2 {
						loc = "http://192.168.97.2/root.xml"
					}
					reply = []byte("HTTP/1.1 200 OK\r\nST: urn:schemas-upnp-org:device:InternetGatewayDevice:1\r\nLOCATION: " + loc + "\r\n\r\n")
				}
				sock.WriteToUDP(reply, peer)
			}
		}()
	}
	for i := range 3 {
		h, e := Discover(t.Context(), s, env)
		if i == 2 {
			if e == nil || h != (Hints{}) {
				t.Fatal("unsafe response")
			}
			continue
		}
		if e != nil || h.PCP != (i == 0) || h.PMP != (i == 1) || h.IGDPath != "/igd" || h.IGDPort != server.Listener.Addr().(*net.TCPAddr).AddrPort().Port() {
			t.Fatal(h, e)
		}
		p := Port{Address: s.Client, Host: 25565, Rule: Rule{Protocol: "tcp", Role: "game", External: 25565, Publishable: true, Required: true}}
		s.Ports = []Port{p}
		s.Method = "upnp"
		l := Lease{Scope: s, Port: p, Nonce: [12]byte{1}}
		row, err := h.InspectIGD(t.Context(), l, env)
		if err != nil || !row.Present || row.Internal != 25565 || row.Address != s.Client || l.Owns(row) {
			t.Fatal("manual mapping", row, err)
		}
	}
}
