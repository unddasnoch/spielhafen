// Package network describes intent and evidence. It never changes router rules.
package network

import (
	"encoding/hex"
	"errors"
	"net"
	"net/netip"
	"os"
	"strings"
	"time"
)

type Endpoint struct {
	Mode    string
	Address netip.Addr
}
type Profile struct {
	Interface, Scope, Trust           string
	Addresses, Gateways               []netip.Addr
	VPNRoutes                         []netip.Prefix
	VPNInterface                      bool
	GlobalV6, ExistingForwardPossible bool
	At                                time.Time
}

var Invalid = errors.New("network: invalid or unverified binding")

func Standard() Endpoint { return Endpoint{"local", netip.MustParseAddr("127.0.0.1")} }
func (e Endpoint) Validate(p Profile) error {
	a := e.Address
	if !a.IsValid() || a.Is4In6() || a.Zone() != "" || a.IsUnspecified() {
		return Invalid
	}
	switch e.Mode {
	case "local", "tunnel", "vps":
		if a.IsLoopback() {
			return nil
		}
	case "lan", "public4", "vpn":
		if (e.Mode == "vpn") != p.VPNInterface {
			return Invalid
		}
		if p.Scope != "host" || p.Trust != "confirmed" || p.Interface == "" || time.Since(p.At) > time.Minute || p.At.After(time.Now()) {
			return Invalid
		}
		if e.Mode == "public4" && !a.Is4() {
			return Invalid
		}
		if !a.IsGlobalUnicast() || e.Mode == "lan" && !a.IsPrivate() {
			return Invalid
		}
		for _, ip := range p.Addresses {
			if a == ip {
				return nil
			}
		}
	}
	return Invalid
}

// Called only by a native host probe. A panel must supply scope "container".
func Inspect(adapter, scope string) (Profile, error) {
	p := Profile{Interface: adapter, Scope: scope, Trust: "unconfirmed", At: time.Now(), ExistingForwardPossible: true}
	if scope != "host" && scope != "container" {
		return p, Invalid
	}
	nic, e := net.InterfaceByName(adapter)
	if e != nil || nic.Flags&net.FlagUp == 0 {
		return p, Invalid
	}
	addrs, e := nic.Addrs()
	if e != nil {
		return p, e
	}
	for _, addr := range addrs {
		prefix, e := netip.ParsePrefix(addr.String())
		if e != nil {
			continue
		}
		a := prefix.Addr().Unmap()
		if a.Is6() && a.IsGlobalUnicast() && !a.IsPrivate() {
			p.GlobalV6 = true
		}
		if scope == "host" {
			p.Addresses = append(p.Addresses, a)
		}
	}
	if scope != "host" {
		return p, nil
	}
	isVPN := func(name string) bool {
		return strings.HasPrefix(name, "tun") || strings.HasPrefix(name, "wg") || strings.HasPrefix(name, "tailscale") || strings.HasPrefix(name, "zt")
	}
	p.VPNInterface = isVPN(adapter)
	data, _ := os.ReadFile("/proc/net/route")
	for _, line := range strings.Split(string(data), "\n") {
		f := strings.Fields(line)
		if len(f) < 8 {
			continue
		}
		ip := func(s string) netip.Addr {
			b, e := hex.DecodeString(s)
			if e != nil || len(b) != 4 {
				return netip.Addr{}
			}
			return netip.AddrFrom4([4]byte{b[3], b[2], b[1], b[0]})
		}
		if f[0] == adapter && f[1] == "00000000" {
			if gw := ip(f[2]); gw.IsValid() && !gw.IsUnspecified() {
				p.Gateways = append(p.Gateways, gw)
			}
		}
		if strings.HasPrefix(f[0], "tun") || strings.HasPrefix(f[0], "wg") || strings.HasPrefix(f[0], "tailscale") || strings.HasPrefix(f[0], "zt") {
			a, mask := ip(f[1]), ip(f[7])
			if a.IsValid() && mask.IsValid() {
				bits, _ := net.IPMask(mask.AsSlice()).Size()
				p.VPNRoutes = append(p.VPNRoutes, netip.PrefixFrom(a, bits).Masked())
			}
		}
	}
	return p, nil
}

type Evidence struct {
	Bound       bool
	LANVerified bool
	Firewall    string
	Risks       []string
}

func Assess(e Endpoint, p Profile, actual netip.Addr, peerVerified bool) Evidence {
	x := Evidence{Bound: e.Validate(p) == nil && actual == e.Address, Firewall: "unknown"}
	if x.Bound && e.Mode == "lan" && peerVerified {
		x.LANVerified = true
		x.Firewall = "peer_path_passed"
	}
	if p.GlobalV6 {
		x.Risks = append(x.Risks, "global_ipv6")
	}
	if p.ExistingForwardPossible {
		x.Risks = append(x.Risks, "check_existing_router_rules")
	}
	return x
}
