package network

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/netip"
	"slices"
	"time"
)

// Scope is constructed from host evidence and persisted reservations, never a request body.
type Scope struct {
	Server, Host, Game, Network, Router, Method string
	Gateway, Client                             netip.Addr
	Ports                                       []Port
	Seconds                                     int
	Renew                                       bool
}
type Consent struct {
	Version                 int
	Fingerprint             string
	ExternalCheck, Firewall bool
}

// Diagnose only supplied observations; never contact an IP lookup service.
type Observations struct {
	Host, RouterWAN, External           netip.Addr
	InternetDown, DSLite, VPN, IPv6Only bool
}

func (o Observations) Topology() string {
	switch {
	case o.InternetDown:
		return "offline"
	case o.VPN:
		return "vpn"
	case o.DSLite:
		return "dslite"
	case o.IPv6Only:
		return "ipv6"
	case PublicIPv4(o.Host):
		return "direct"
	case netip.MustParsePrefix("100.64.0.0/10").Contains(o.RouterWAN):
		return "cgnat"
	case o.RouterWAN.IsPrivate() || o.External.IsValid() && o.RouterWAN.IsValid() && o.External != o.RouterWAN:
		return "double_nat"
	case o.Host.Is4() && o.Host.IsPrivate() && PublicIPv4(o.RouterWAN):
		return "nat4"
	default:
		return "unknown"
	}
}

func (s Scope) Fingerprint() string {
	b, _ := json.Marshal(s)
	d := sha256.Sum256(b)
	return hex.EncodeToString(d[:])
}

type Environment struct {
	Profile                                  Profile
	Mode, Network, Router, Process, Topology string
	Supported                                []string
	Bound, Ready, Reserved, ProviderAllowed  bool
	Protected                                []int
}

func (s Scope) Matches(e Environment) bool {
	p := e.Profile
	return e.Network != "" && e.Network == s.Network && e.Router != "" && e.Router == s.Router &&
		s.Gateway.Is4() && s.Gateway.IsPrivate() && s.Gateway != s.Client && len(p.Gateways) == 1 && p.Gateways[0] == s.Gateway &&
		s.Client.Is4() && s.Client.IsPrivate() && (Endpoint{"public4", s.Client}).Validate(p) == nil
}
func (s Scope) Check(e Environment, c Consent, owner bool) string {
	if e.Mode != "public4" {
		return "private"
	}
	if !owner || !e.ProviderAllowed || c.Version != 1 || c.Fingerprint != s.Fingerprint() {
		return "consent"
	}
	switch e.Topology {
	case "cgnat", "dslite", "double_nat", "direct", "offline", "ipv6", "vpn":
		return e.Topology
	case "nat4":
	default:
		return "unknown"
	}
	if !s.Matches(e) {
		return "host_required"
	}
	if !slices.Contains([]string{"pcp", "nat-pmp", "upnp"}, s.Method) || !slices.Contains(e.Supported, s.Method) {
		return "disabled"
	}
	if s.Server == "" || s.Host == "" || s.Game == "" || s.Seconds < 60 || s.Seconds > 3600 || len(s.Ports) == 0 || len(s.Ports) > 64 {
		return "invalid"
	}
	if !e.Reserved || !e.Bound {
		return "local_conflict"
	}
	if !e.Ready || e.Process == "" {
		return "not_ready"
	}
	for i, p := range s.Ports {
		if p.Address != s.Client || !p.CanForward() || p.Host < 1024 || p.Host > 65535 || p.Internal < 1 || p.Internal > 65535 || p.External < 1024 || p.External > 65535 || p.Protocol != "tcp" && p.Protocol != "udp" {
			return "protected"
		}
		for _, n := range []int{p.Host, p.External, p.Internal} {
			if slices.Contains(e.Protected, n) || slices.Contains([]int{2375, 2376, 3306, 5432, 6379}, n) {
				return "protected"
			}
		}
		for _, prev := range s.Ports[:i] {
			if prev.Protocol == p.Protocol && (prev.Host == p.Host || prev.External == p.External) {
				return "conflict"
			}
		}
	}
	return ""
}

type Lease struct {
	ID                                          string
	Scope                                       Scope
	Consent                                     Consent
	Port                                        Port
	Nonce                                       [12]byte
	State, Problem, Process                     string
	Public                                      netip.Addr
	Checked, Expires, Next, LastProbe, Verified time.Time
}
type Record struct {
	Present            bool
	Nonce              [12]byte
	Address, Public    netip.Addr
	Internal, External int
	Protocol           string
	Seconds            int
}

func (l Lease) Owns(r Record) bool {
	return r.Present && r.Nonce == l.Nonce && l.Nonce != [12]byte{} && r.Address == l.Scope.Client && r.Internal == l.Port.Host && r.External == l.Port.External && r.Protocol == l.Port.Protocol
}

// Lookup requires authoritative router evidence. Silence is never absence.
// Create must be exclusive. Delete must atomically validate ownership or refuse.
type Gateway interface {
	Lookup(context.Context, Lease) (Record, error)
	Map(context.Context, Lease, bool) (Record, error)
	Delete(context.Context, Lease) error
}

func (l Lease) Status(now time.Time, e Environment, wan netip.Addr) string {
	if !containsPort(l.Scope.Ports, l.Port) || l.Scope.Check(e, l.Consent, true) != "" || l.Checked.IsZero() || now.Before(l.Checked) || now.Sub(l.Checked) > time.Minute {
		return "unchecked"
	}
	if l.State != "active" || !l.Scope.Matches(e) || e.Process != l.Process || e.Mode != "public4" || !e.Bound || !e.Ready || !now.Before(l.Expires) || l.Public != wan {
		return "unchecked"
	}
	if l.Problem != "" {
		return "restricted"
	}
	if l.Consent.ExternalCheck && PublicIPv4(wan) && !l.Verified.IsZero() && !now.Before(l.Verified) && now.Sub(l.Verified) < 5*time.Minute {
		return "external"
	}
	return "router"
}
func PublicIPv4(a netip.Addr) bool {
	if !a.Is4() || !a.IsGlobalUnicast() || a.IsPrivate() {
		return false
	}
	for _, block := range []string{"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4"} {
		if netip.MustParsePrefix(block).Contains(a) {
			return false
		}
	}
	return true
}
