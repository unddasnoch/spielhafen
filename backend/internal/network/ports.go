package network

import (
	"context"
	"net"
	"net/netip"
	"strconv"
)

type Rule struct {
	Role, Protocol                          string
	Internal, Offset, Count, External       int
	Required, Enabled, Mutable, Publishable bool
}
type Port struct {
	Rule
	Address netip.Addr
	Host    int
	Dual    bool
}

func (p Port) Family() int {
	if p.Address.Is4() {
		return 4
	}
	return 6
}
func (p Port) CanForward() bool {
	return p.Publishable && (p.Required || p.Enabled) && (p.Role == "game" || p.Role == "query" || p.Role == "voice" && p.Enabled)
}
func (p Port) Conflicts(q Port) bool {
	if p.Protocol != q.Protocol || p.Host != q.Host {
		return false
	}
	a, b := p.Address.Unmap(), q.Address.Unmap()
	if a.Is4() != b.Is4() {
		return a.Is6() && a.IsUnspecified() && p.Dual || b.Is6() && b.IsUnspecified() && q.Dual
	}
	return a == b || a.IsUnspecified() || b.IsUnspecified()
}
func Expand(base int, addr netip.Addr, rules []Rule) ([]Port, error) {
	if base < 1024 || base > 65535 || !addr.IsValid() || addr.Is4In6() || addr.Zone() != "" || len(rules) > 128 {
		return nil, Invalid
	}
	var out []Port
	for _, r := range rules {
		if !r.Required && !r.Enabled {
			continue
		}
		if r.Count == 0 {
			r.Count = 1
		}
		if r.Offset < 0 || r.Offset > 65535 || r.Count < 1 || r.Count > 128 || r.Internal < 1 || r.Internal > 65536-r.Count || r.External < 0 || r.External > 65536-r.Count {
			return nil, Invalid
		}
		switch r.Role {
		case "game", "query", "voice", "management", "service":
		default:
			return nil, Invalid
		}
		if r.Role == "voice" && !r.Enabled {
			continue
		}
		protocols := []string{r.Protocol}
		if r.Protocol == "both" {
			protocols = []string{"tcp", "udp"}
		} else if r.Protocol != "tcp" && r.Protocol != "udp" {
			return nil, Invalid
		}
		for n := 0; n < r.Count; n++ {
			for _, proto := range protocols {
				p := Port{Rule: r, Address: addr, Host: base + r.Offset + n, Dual: addr.Is6() && addr.IsUnspecified()}
				p.Internal += n
				p.Offset += n
				p.Protocol = proto
				if !p.Mutable {
					p.Host = p.Internal
				}
				if p.Host < 1024 || p.Host > 65535 {
					return nil, Invalid
				}
				if p.External == 0 {
					p.External = p.Host
				} else {
					p.External += n
				}
				if !p.CanForward() {
					p.Publishable = false
					p.External = 0
				}
				if p.Role == "management" || p.Role == "service" {
					p.Address = Standard().Address
					p.Dual = false
				}
				for _, prev := range out {
					if p.Conflicts(prev) {
						return nil, Invalid
					}
				}
				out = append(out, p)
				if len(out) > 256 {
					return nil, Invalid
				}
			}
		}
	}
	if len(out) == 0 {
		return nil, Invalid
	}
	return out, nil
}

// LocalFree must execute on the host. A bind is evidence only for this instant.
func LocalFree(ctx context.Context, p Port) bool {
	var lc net.ListenConfig
	address := net.JoinHostPort(p.Address.String(), strconv.Itoa(p.Host))
	network := p.Protocol + strconv.Itoa(p.Family())
	if p.Protocol == "tcp" {
		ln, e := lc.Listen(ctx, network, address)
		if e != nil {
			return false
		}
		ln.Close()
		return true
	}
	if p.Protocol == "udp" {
		c, e := lc.ListenPacket(ctx, network, address)
		if e != nil {
			return false
		}
		c.Close()
		return true
	}
	return false
}
