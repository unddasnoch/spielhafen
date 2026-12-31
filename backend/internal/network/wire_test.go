package network

import (
	"context"
	"encoding/binary"
	"net/netip"
	"testing"
)

func TestRouterWire(t *testing.T) {
	l := Lease{Scope: Scope{Client: netip.MustParseAddr("192.168.97.2"), Method: "pcp"}, Port: Port{Host: 25565, Rule: Rule{Protocol: "tcp", External: 25565}}, Nonce: [12]byte{1, 2, 3}}
	req, e := packet(l, 600)
	if e != nil || len(req) != 64 || req[60] != 2 || req[36] != 6 {
		t.Fatal("PCP")
	}
	resp := append([]byte(nil), req[:60]...)
	resp[1] |= 128
	addr := netip.MustParseAddr("192.0.2.1").As16()
	copy(resp[44:], addr[:])
	if r, e := decode(l, req, resp); e != nil || !l.Owns(r) || r.Seconds != 600 {
		t.Fatal("confirmation")
	}
	for i := 0; i < len(resp); i++ {
		if _, e := decode(l, req, resp[:i]); e == nil {
			t.Fatal("short")
		}
	}
	resp[24] ^= 1
	if _, e := decode(l, req, resp); e == nil {
		t.Fatal("nonce")
	}
	l.Scope.Method = "nat-pmp"
	l.Port.Protocol = "udp"
	req, e = packet(l, 600)
	if e != nil || len(req) != 12 || req[1] != 1 {
		t.Fatal("NAT-PMP")
	}
	resp = make([]byte, 16)
	resp[1] = 129
	copy(resp[8:], req[4:])
	r, e := decode(l, req, resp)
	if e != nil || r.Seconds != 600 || l.Owns(r) {
		t.Fatal("unproven ownership")
	}
	req, e = packet(l, 0)
	if e != nil || binary.BigEndian.Uint16(req[6:]) != 0 || binary.BigEndian.Uint16(req[4:]) != 25565 {
		t.Fatal("deletion scope")
	}
	for _, method := range []string{"pcp", "nat-pmp", "upnp"} {
		l.Scope.Method = method
		if _, e := (Wire{}).Map(context.Background(), l, false); e == nil {
			t.Fatal("missing authority")
		}
		if (Wire{}).Delete(context.Background(), l) == nil {
			t.Fatal("missing authority")
		}
	}
}

func TestTopology(t *testing.T) {
	private := netip.MustParseAddr("192.168.97.2")
	public := netip.MustParseAddr("93.184.216.34")
	for want, obs := range map[string]Observations{
		"cgnat": {RouterWAN: netip.MustParseAddr("100.64.1.1")}, "dslite": {DSLite: true}, "double_nat": {RouterWAN: private}, "direct": {Host: public},
		"nat4": {Host: private, RouterWAN: public}, "unknown": {Host: private}, "offline": {InternetDown: true}, "ipv6": {IPv6Only: true}, "vpn": {VPN: true},
	} {
		if obs.Topology() != want {
			t.Fatal(want)
		}
	}
}
