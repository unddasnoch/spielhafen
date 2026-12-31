package network

import (
	"context"
	"crypto/x509"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"sync"
	"testing"
	"time"
)

func TestVPNTrust(t *testing.T) {
	if _, err := VPNCandidates(); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"tailscale", "wireguard", "zerotier"} {
		ip := netip.MustParseAddr("100.97.1.2")
		trust := Trust{name, "friends", "vpn0", ip}
		game, panel := NewPrivateBinding(trust), NewPrivateBinding(trust)
		open := 0
		bind := func(e Endpoint) (func() error, error) {
			if e.Address != ip || e.Mode != "vpn" {
				t.Fatal("unexpected listener")
			}
			open++
			return func() error { open--; return nil }, nil
		}
		link := VPNLink{name, "friends", Profile{Interface: "vpn0", At: time.Now(), Scope: "host", Trust: "confirmed", VPNInterface: true, Addresses: []netip.Addr{ip}}}
		for _, netID := range []string{"friends", "", "other", "friends"} {
			link.Network = netID
			ep, err := trust.Binding(link)
			if game.Sync(link, bind) != err {
				t.Fatal("binding state")
			}
			if netID == "friends" {
				if open != 1 || panel.Sync(link, bind) != nil || open != 2 || panel.Close() != nil || open != 1 {
					t.Fatal("panel isolation")
				}
				panel = NewPrivateBinding(trust)
				if err != nil || ep.Address != ip || ep.Mode != "vpn" {
					t.Fatal(name)
				}
			} else if err == nil || ep.Address.IsValid() || open != 0 {
				t.Fatal("fallback")
			}
		}
		if game.Close() != nil || game.Sync(link, bind) == nil || open != 0 {
			t.Fatal("reopened")
		}
	}
	if len(Recommend(true, []string{"public4", "wireguard"}, "cgnat")) != 0 || len(Recommend(false, []string{"vps", "playit"}, "direct")) != 0 {
		t.Fatal("audience")
	}
}

func TestRouteControl(t *testing.T) {
	ctx := t.Context()
	var mu sync.Mutex
	active := map[string]Route{}
	offline := false
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, q *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if offline {
			w.WriteHeader(503)
			return
		}
		var r Route
		if q.Method != "POST" || q.URL.RawQuery != "" || json.NewDecoder(q.Body).Decode(&r) != nil || q.Header.Get("Authorization") != "Bearer test-"+r.Server {
			w.WriteHeader(401)
			return
		}
		switch q.URL.Path {
		case "/v1/routes/open":
			active[r.ID] = r
		case "/v1/routes/revoke":
			if active[r.ID] != r {
				w.WriteHeader(409)
				return
			}
			delete(active, r.ID)
		default:
			w.WriteHeader(404)
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"Route": r, "Active": active[r.ID] == r})
	}))
	defer srv.Close()
	roots := x509.NewCertPool()
	roots.AddCert(srv.Certificate())
	agent := TLSAgent{netip.MustParseAddrPort(srv.Listener.Addr().String()), roots}
	expired := false
	var material []byte
	secret := func(_ context.Context, id, provider string) ([]byte, time.Time, error) {
		material = []byte("test-" + id)
		expiry := time.Now().Add(time.Hour)
		if expired {
			expiry = time.Now()
		}
		return material, expiry, nil
	}
	var grants []*Grant
	for i, provider := range []string{"playit", "vps"} {
		proto := []string{"tcp", "udp"}[i]
		port := 25000 + i
		r := Route{ID: provider, Server: proto, Provider: provider, Port: Port{Address: Standard().Address, Host: port, Rule: Rule{Protocol: proto, External: port, Internal: port, Role: "game", Publishable: true, Required: true}}, Public: netip.AddrPortFrom(netip.MustParseAddr("93.184.216.34"), uint16(port))}
		if _, err := NewGrant(r, Capability{}, true, agent, secret); err != ErrTransport {
			t.Fatal("capability")
		}
		caps := Capability{TCP: true, UDP: true}
		if _, err := NewGrant(r, caps, false, agent, secret); err == nil {
			t.Fatal("approval")
		}
		bad := agent
		bad.Roots = x509.NewCertPool()
		g, err := NewGrant(r, caps, true, bad, secret)
		if err != nil || g.Connect(ctx) != ErrCertificate {
			t.Fatal("certificate")
		}
		g, err = NewGrant(r, caps, true, agent, secret)
		if err != nil {
			t.Fatal(err)
		}
		expired = true
		if g.Connect(ctx) != ErrToken {
			t.Fatal("token")
		}
		expired = false
		if err = g.Connect(ctx); err != nil {
			t.Fatal(err)
		}
		for _, v := range material {
			if v != 0 {
				t.Fatal("secret retained")
			}
		}
		if state, addr := g.Status(); state != "active" || addr != r.Public {
			t.Fatal("endpoint")
		}
		grants = append(grants, g)
	}
	mu.Lock()
	offline = true
	mu.Unlock()
	if grants[0].Connect(ctx) != ErrDisconnected {
		t.Fatal("offline")
	}
	if _, addr := grants[0].Status(); addr.IsValid() {
		t.Fatal("stale")
	}
	if grants[1].Revoke(ctx) != ErrPending || grants[1].Connect(ctx) != ErrPending {
		t.Fatal("revocation")
	}
	mu.Lock()
	offline = false
	mu.Unlock()
	if grants[0].Connect(ctx) != nil || grants[1].Revoke(ctx) != nil {
		t.Fatal("recovery")
	}
	mu.Lock()
	ok := len(active) == 1 && active["playit"].Server == "tcp"
	mu.Unlock()
	if !ok || grants[0].Revoke(ctx) != nil || grants[0].Connect(ctx) != ErrPending {
		t.Fatal("isolation")
	}
	mu.Lock()
	defer mu.Unlock()
	if len(active) != 0 {
		t.Fatal("leak")
	}
}
