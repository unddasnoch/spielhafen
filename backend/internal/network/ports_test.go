package network

import (
	"context"
	"encoding/json"
	"net"
	"net/netip"
	"testing"
	"time"
)

func TestRoles(t *testing.T) {
	var all map[string][]Rule
	if json.Unmarshal(catalog, &all) != nil || len(all) != 40 {
		t.Fatal(len(all))
	}
	for kind := range all {
		rules, e := Rules(kind, false)
		if e != nil {
			t.Fatal(e)
		}
		group, e := Expand(rules[0].Internal, Standard().Address, rules)
		if e != nil {
			t.Fatal(kind, e)
		}
		for _, p := range group {
			if p.Role != "game" && p.Role != "query" {
				t.Fatal(kind, p)
			}
		}
	}
	rules, _ := Rules("arma-3", true)
	v, e := Expand(2302, Standard().Address, rules)
	if e != nil || len(v) != 3 || v[2].Role != "voice" || !v[2].CanForward() {
		t.Fatal(v)
	}
	addr := netip.MustParseAddr("192.168.1.15")
	ports, e := Expand(2200, addr, []Rule{{Role: "management", Internal: 2200, Required: true, Publishable: true, Protocol: "tcp"}})
	if e != nil || ports[0].CanForward() || ports[0].External != 0 || !ports[0].Address.IsLoopback() {
		t.Fatal("management exposed")
	}
}
func TestHostEvidence(t *testing.T) {
	addr := netip.MustParseAddr("192.168.1.15")
	p := Profile{Scope: "container", Addresses: []netip.Addr{addr}, Interface: "eth0", Trust: "confirmed", At: time.Now(), GlobalV6: true, ExistingForwardPossible: true}
	ep := Endpoint{"lan", addr}
	if ep.Validate(p) == nil {
		t.Fatal("container identity")
	}
	p.Scope = "host"
	e := Assess(ep, p, addr, false)
	if !e.Bound || e.Firewall != "unknown" || e.LANVerified || len(e.Risks) != 2 {
		t.Fatal(e)
	}
	for _, mode := range []string{"vpn", "public4", "tunnel", "vps"} {
		p.VPNInterface = mode == "vpn"
		a := addr
		if mode == "tunnel" || mode == "vps" {
			a = Standard().Address
		}
		if (Endpoint{mode, a}).Validate(p) != nil {
			t.Fatal(mode)
		}
	}
}
func TestSockets(t *testing.T) {
	l, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		t.Fatal(e)
	}
	defer l.Close()
	p := Port{Rule: Rule{Protocol: "tcp"}, Host: l.Addr().(*net.TCPAddr).Port, Address: Standard().Address}
	if LocalFree(context.Background(), p) {
		t.Fatal("occupied")
	}
	v6 := p
	v6.Address = netip.IPv6Loopback()
	if p.Conflicts(v6) {
		t.Fatal("families")
	}
	v6.Address = netip.IPv6Unspecified()
	if p.Conflicts(v6) {
		t.Fatal("v6 only")
	}
	v6.Dual = true
	if !p.Conflicts(v6) {
		t.Fatal("dual")
	}
}
