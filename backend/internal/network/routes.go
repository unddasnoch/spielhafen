package network

import (
	"context"
	"errors"
	"net"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"time"
)

var (
	ErrDisconnected = errors.New("route_disconnected")
	ErrToken        = errors.New("credential_expired")
	ErrTransport    = errors.New("protocol_unavailable")
	ErrCertificate  = errors.New("certificate_invalid")
	ErrPending      = errors.New("revocation_pending")
)

type VPNLink struct {
	Provider, Network string
	Profile           Profile
}
type Trust struct {
	Provider, Network, Adapter string
	Address                    netip.Addr
}

// Interface names yield candidates only. Network identity must be confirmed
// separately by the host, including on reconnect.
func VPNCandidates() ([]VPNLink, error) {
	nics, err := net.Interfaces()
	if err != nil {
		return nil, err
	}
	var out []VPNLink
	for _, nic := range nics {
		provider := ""
		switch {
		case strings.HasPrefix(nic.Name, "tailscale"):
			provider = "tailscale"
		case strings.HasPrefix(nic.Name, "zt"):
			provider = "zerotier"
		case strings.HasPrefix(nic.Name, "wg"):
			provider = "wireguard"
		default:
			continue
		}
		p, err := Inspect(nic.Name, "host")
		if err == nil {
			out = append(out, VPNLink{Provider: provider, Profile: p})
		}
	}
	return out, nil
}
func (t Trust) Binding(l VPNLink) (Endpoint, error) {
	ep := Endpoint{"vpn", t.Address}
	if !slices.Contains([]string{"wireguard", "tailscale", "zerotier"}, t.Provider) || t.Network == "" || l.Network != t.Network || l.Provider != t.Provider || l.Profile.Interface != t.Adapter || ep.Validate(l.Profile) != nil {
		return Endpoint{}, ErrDisconnected
	}
	return ep, nil
}

// Recommendations have no side effects. An empty result means keep private.
func Recommend(public bool, available []string, topology string) []string {
	choices := []string{"wireguard", "tailscale", "zerotier"}
	if public {
		choices = []string{"vps", "playit"}
		if topology == "nat4" || topology == "direct" {
			choices = append([]string{"public4"}, choices...)
		}
	}
	return slices.DeleteFunc(choices, func(x string) bool { return !slices.Contains(available, x) })
}

// Each grant is scoped to one server and one already reserved game socket.
// ID must be stable across retries; the agent must implement idempotent open.
type Route struct {
	ID, Server, Provider string
	Port                 Port
	Public               netip.AddrPort
}
type Capability struct{ TCP, UDP bool }
type Agent interface {
	Open(context.Context, Route, []byte) error
	Revoke(context.Context, Route, []byte) error
}
type Credential func(context.Context, string, string) ([]byte, time.Time, error)

// PrivateBinding owns one listener lease. Revoke the old path before
// reporting a lost network. Never substitute LAN, wildcard or public access.
type PrivateBinding struct {
	mu      sync.Mutex
	trust   Trust
	pending bool
	release func() error
}

func NewPrivateBinding(t Trust) *PrivateBinding { return &PrivateBinding{trust: t} }
func (b *PrivateBinding) Sync(link VPNLink, bind func(Endpoint) (func() error, error)) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	ep, err := b.trust.Binding(link)
	if err != nil || b.pending {
		if b.release != nil {
			if b.release() != nil {
				b.pending = true
				return ErrPending
			}
			b.release = nil
			b.pending = false
		}
		if err != nil {
			return err
		}
	}
	if b.release != nil {
		return nil
	}
	if bind == nil {
		return Invalid
	}
	close, err := bind(ep)
	if err != nil || close == nil {
		return ErrDisconnected
	}
	b.release = close
	return nil
}
func (b *PrivateBinding) Close() error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.trust = Trust{}
	if b.release != nil {
		if b.release() != nil {
			return ErrPending
		}
		b.release = nil
	}
	return nil
}

type Grant struct {
	mu     sync.Mutex
	route  Route
	agent  Agent
	secret Credential
	state  string
	until  time.Time
}

func NewGrant(r Route, c Capability, approved bool, a Agent, secret Credential) (*Grant, error) {
	p := r.Port
	if !approved || a == nil || secret == nil || r.ID == "" || r.Server == "" || r.Provider != "playit" && r.Provider != "vps" || !p.Address.IsLoopback() || !p.CanForward() || p.Host < 1024 || p.Host > 65535 || !PublicIPv4(r.Public.Addr()) || r.Public.Port() < 1024 || int(r.Public.Port()) != p.External {
		return nil, Invalid
	}
	if !(p.Protocol == "udp" && c.UDP || p.Protocol == "tcp" && c.TCP) {
		return nil, ErrTransport
	}
	return &Grant{route: r, agent: a, secret: secret, state: "approved"}, nil
}
func (g *Grant) Status() (string, netip.AddrPort) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.state == "active" {
		if time.Now().Before(g.until) {
			return g.state, g.route.Public
		}
		return "expired", netip.AddrPort{}
	}
	return g.state, netip.AddrPort{}
}
func (g *Grant) Connect(ctx context.Context) error { return g.change(ctx, false) }
func (g *Grant) Revoke(ctx context.Context) error  { return g.change(ctx, true) }
func (g *Grant) change(ctx context.Context, revoke bool) error {
	g.mu.Lock()
	defer g.mu.Unlock()
	if revoke {
		if g.state == "closed" {
			return nil
		}
		if g.state == "approved" {
			g.state = "closed"
			return nil
		}
		g.state = "revoking"
	} else {
		if g.state == "revoking" || g.state == "closed" {
			return ErrPending
		}
		g.state = "disconnected"
	}
	ctx, end := context.WithTimeout(ctx, 5*time.Second)
	defer end()
	key, expires, err := g.secret(ctx, g.route.Server, g.route.Provider)
	defer clear(key)
	if err != nil || len(key) == 0 || !expires.After(time.Now()) {
		return ErrToken
	}
	if revoke {
		if g.agent.Revoke(ctx, g.route, key) != nil {
			return ErrPending
		}
		g.state = "closed"
		return nil
	}
	err = g.agent.Open(ctx, g.route, key)
	for _, safe := range []error{ErrToken, ErrCertificate, ErrTransport} {
		if errors.Is(err, safe) {
			return safe
		}
	}
	if err != nil || ctx.Err() != nil {
		return ErrDisconnected
	}
	g.until = expires
	g.state = "active"
	return nil
}
