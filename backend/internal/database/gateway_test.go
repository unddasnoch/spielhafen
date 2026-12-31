package database

import (
	"context"
	"encoding/json"
	"errors"
	n "github.com/unddasnoch/spielhafen/backend/internal/network"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

type crashRouter struct {
	modelRouter
	dir string
}

func (r *crashRouter) Map(ctx context.Context, l n.Lease, renew bool) (n.Record, error) {
	row, e := r.modelRouter.Map(ctx, l, renew)
	if e != nil {
		return row, e
	}
	raw, _ := json.Marshal(row)
	if err := os.WriteFile(filepath.Join(r.dir, "reply"), raw, 0600); err != nil {
		return row, err
	}
	os.Exit(77)
	return row, nil
}
func TestRouterCrash(t *testing.T) {
	type setup struct {
		Scope   n.Scope
		Consent n.Consent
		Env     n.Environment
	}
	if dir := os.Getenv("SH_GATEWAY_CRASH"); dir != "" {
		raw, e := os.ReadFile(filepath.Join(dir, "fixture"))
		must(t, e)
		var data setup
		must(t, json.Unmarshal(raw, &data))
		db, e := openDB(filepath.Join(dir, "panel.db"))
		must(t, e)
		g := Gateways{DB: db, Router: &crashRouter{modelRouter{table: map[string]n.Record{}}, dir}, Now: time.Now, Environment: func(context.Context, string) n.Environment { return data.Env }}
		must(t, g.Open(t.Context(), "session", data.Scope, data.Consent))
		return
	}
	x := gatewayLab(t, "minecraft")
	var seq int
	var name, file string
	must(t, x.g.DB.QueryRow("PRAGMA database_list").Scan(&seq, &name, &file))
	dir := filepath.Dir(file)
	raw, e := json.Marshal(setup{x.scope, x.consent, x.env})
	must(t, e)
	must(t, os.WriteFile(filepath.Join(dir, "fixture"), raw, 0600))
	cmd := exec.Command(os.Args[0], "-test.run=^TestRouterCrash$")
	cmd.Env = append(os.Environ(), "SH_GATEWAY_CRASH="+dir)
	err := cmd.Run()
	var exit *exec.ExitError
	if !errors.As(err, &exit) || exit.ExitCode() != 77 {
		t.Fatal(err)
	}
	raw, e = os.ReadFile(filepath.Join(dir, "reply"))
	must(t, e)
	var row n.Record
	must(t, json.Unmarshal(raw, &row))
	x.router.table["tcp"] = row
	if x.leases(t, 1)[0].State != "intent" {
		t.Fatal("missing intent")
	}
	must(t, x.g.Reconcile(t.Context(), x.scope.Server, &x.consent))
	if x.router.deletes != 1 {
		t.Fatal("cleanup")
	}
	x.leases(t, 0)
}

type modelRouter struct {
	table                  map[string]n.Record
	offline, alternative   bool
	fail                   string
	writes, reads, deletes int
}

func (r *modelRouter) Lookup(ctx context.Context, l n.Lease) (n.Record, error) {
	r.reads++
	if r.offline {
		return n.Record{}, ErrBusy
	}
	return r.table[l.Port.Protocol], nil
}
func (r *modelRouter) Map(ctx context.Context, l n.Lease, renew bool) (n.Record, error) {
	key := l.Port.Protocol
	prev := r.table[key]
	if r.offline || r.fail == key || renew != prev.Present || renew && !l.Owns(prev) {
		return n.Record{}, ErrBusy
	}
	r.writes++
	row := n.Record{Present: true, Nonce: l.Nonce, Address: l.Scope.Client, Internal: l.Port.Host, External: l.Port.External, Public: netip.MustParseAddr("93.184.216.34"), Protocol: key, Seconds: l.Scope.Seconds}
	if r.alternative {
		row.External++
	}
	r.table[key] = row
	return row, nil
}
func (r *modelRouter) Delete(ctx context.Context, l n.Lease) error {
	if r.offline || !l.Owns(r.table[l.Port.Protocol]) {
		return denied
	}
	r.deletes++
	delete(r.table, l.Port.Protocol)
	return nil
}

type lab struct {
	g       Gateways
	router  *modelRouter
	env     n.Environment
	scope   n.Scope
	consent n.Consent
	now     time.Time
}

func gatewayLab(t *testing.T, game string) *lab {
	q, _ := testQueue(t)
	x := &lab{router: &modelRouter{table: map[string]n.Record{}}, now: time.Now()}
	x.g = Gateways{DB: q.db, Router: x.router, Environment: func(context.Context, string) n.Environment { return x.env }, Now: func() time.Time { return x.now }}
	_, e := q.db.Exec(`INSERT INTO accounts VALUES('owner','admin','owner','{}'),('member','guest','viewer','{}');
 INSERT INTO sessions VALUES('session','owner',9999999999999,0,'csrf'),('member','member',9999999999999,0,'csrf')`)
	must(t, e)
	b := newBindings(t, q.db)
	_, e = q.db.Exec("UPDATE servers SET kind=? WHERE id=?", game, b.Server)
	must(t, e)
	host := netip.MustParseAddr("192.168.97.2")
	gw := netip.MustParseAddr("192.168.97.1")
	b.Endpoint = n.Endpoint{Mode: "public4", Address: host}
	b.Profile = n.Profile{Scope: "host", Interface: "eth0", Trust: "confirmed", Addresses: []netip.Addr{host}, Gateways: []netip.Addr{gw}, At: x.now}
	b.Rules, e = n.Rules(game, false)
	must(t, e)
	b.Base = b.Rules[0].Internal
	b.Rules = append(b.Rules, n.Rule{Role: "management", Internal: 25575, Enabled: true, Protocol: "tcp", Publishable: true})
	plan, e := ReservePorts(t.Context(), q.db, b, inventoryProbe{})
	must(t, e)
	x.scope = n.Scope{Host: b.Host, Server: b.Server, Game: game, Network: "lab", Router: "router", Method: "pcp", Gateway: gw, Client: host, Seconds: 600, Renew: true}
	for _, p := range plan.Ports {
		if p.CanForward() {
			x.scope.Ports = append(x.scope.Ports, p)
		}
	}
	x.env = n.Environment{Mode: "public4", Network: "lab", Router: "router", Profile: b.Profile, Process: "process-1", Topology: "nat4", Supported: []string{"pcp", "nat-pmp", "upnp"}, Bound: true, Ready: true, Reserved: true, ProviderAllowed: true, Protected: []int{3000, 25575}}
	x.consent = n.Consent{Version: 1, Fingerprint: x.scope.Fingerprint()}
	return x
}
func (x *lab) open(t *testing.T) error { return x.g.Open(t.Context(), "session", x.scope, x.consent) }
func (x *lab) leases(t *testing.T, count int) []n.Lease {
	rows, e := x.g.Outstanding(x.scope.Server)
	must(t, e)
	if len(rows) != count {
		t.Fatalf("expected %d outstanding, got %d", count, len(rows))
	}
	return rows
}

type witness struct {
	calls int
	ok    bool
}

func (w *witness) VerifyGame(ctx context.Context, game, proto string, a netip.AddrPort) bool {
	w.calls++
	return w.ok && game == "minecraft" && proto == "tcp" && a.Port() == 25565
}
func TestGatewayPolicy(t *testing.T) {
	for _, mode := range []string{"local", "lan"} {
		t.Run("T10.01-"+mode, func(t *testing.T) {
			x := gatewayLab(t, "fivem")
			x.env.Mode = mode
			for range 2 {
				if x.open(t) == nil || x.router.reads != 0 || x.router.writes != 0 {
					t.Fatal(mode)
				}
			}
		})
	}
	t.Run("T10.02-denied", func(t *testing.T) {
		x := gatewayLab(t, "fivem")
		x.consent = n.Consent{}
		if x.open(t) == nil || x.router.reads != 0 {
			t.Fatal("consent")
		}
	})
	for _, method := range []string{"pcp", "nat-pmp", "upnp"} {
		t.Run("T10.03-model-"+method, func(t *testing.T) {
			x := gatewayLab(t, "fivem")
			x.scope.Method = method
			x.consent.Fingerprint = x.scope.Fingerprint()
			must(t, x.open(t))
			for _, l := range x.leases(t, 2) {
				if l.State != "active" || l.Expires.Sub(x.now) != 600*time.Second || l.Port.Address != x.scope.Client {
					t.Fatal("mapping")
				}
			}
		})
	}
	t.Run("T10.04-roles", func(t *testing.T) {
		x := gatewayLab(t, "fivem")
		must(t, x.open(t))
		if x.router.writes != 2 || !x.router.table["tcp"].Present || !x.router.table["udp"].Present {
			t.Fatal("protocols")
		}
		for _, l := range x.leases(t, 2) {
			if l.Port.Host != 30120 || l.Port.Role != "game" {
				t.Fatal("protected")
			}
		}
	})
	t.Run("T10.05-manual", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		x.router.table["tcp"] = n.Record{Present: true, Address: x.scope.Client, Internal: 25565, External: 25565, Protocol: "tcp"}
		if e := x.open(t); e == nil || e.Error() != "external_management" {
			t.Fatal(e)
		}
		x.router.table["tcp"] = n.Record{Present: true}
		if !errors.Is(x.open(t), ErrConflict) || x.router.writes+x.router.deletes != 0 {
			t.Fatal("foreign")
		}
	})
	t.Run("T10.06-partial", func(t *testing.T) {
		x := gatewayLab(t, "fivem")
		x.router.fail = x.scope.Ports[1].Protocol
		if x.open(t) == nil || x.router.deletes != 1 || len(x.router.table) != 0 {
			t.Fatal("partial")
		}
		x.leases(t, 0)
	})
	t.Run("T10.07-alternative", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		x.router.alternative = true
		if x.open(t) == nil || x.router.deletes != 1 {
			t.Fatal("unexpected port")
		}
	})
	t.Run("T10.08-renew", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		must(t, x.open(t))
		x.now = x.now.Add(301 * time.Second)
		must(t, x.g.Reconcile(t.Context(), x.scope.Server, &x.consent))
		if x.router.writes != 2 {
			t.Fatal("renew")
		}
		clear(x.router.table)
		must(t, x.g.Reconcile(t.Context(), x.scope.Server, &x.consent))
		x.leases(t, 0)
		if x.router.writes != 2 {
			t.Fatal("blind reopen")
		}
	})
	t.Run("T10.09-intent", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		must(t, x.open(t))
		l := x.leases(t, 1)[0]
		must(t, x.g.save(&l, "intent", ""))
		r := x.router.table["tcp"]
		r.Nonce[0] ^= 1
		x.router.table["tcp"] = r
		if x.g.Reconcile(t.Context(), x.scope.Server, &x.consent) == nil || x.router.deletes != 0 || x.leases(t, 1)[0].Problem != "ownership_unknown" {
			t.Fatal("unknown ownership")
		}
	})
	t.Run("T10.10-new-network", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		must(t, x.open(t))
		x.env.Network = "other"
		reads := x.router.reads
		if x.g.Reconcile(t.Context(), x.scope.Server, &x.consent) == nil || x.router.reads != reads {
			t.Fatal("foreign request")
		}
	})
	t.Run("T10.11-revoke", func(t *testing.T) {
		x := gatewayLab(t, "fivem")
		must(t, x.open(t))
		must(t, x.g.Reconcile(t.Context(), x.scope.Server, nil))
		x.leases(t, 0)
		if x.router.deletes != 2 {
			t.Fatal("cleanup")
		}
	})
	t.Run("T10.12-offline", func(t *testing.T) {
		x := gatewayLab(t, "fivem")
		must(t, x.open(t))
		x.router.offline = true
		_, e := x.g.DB.Exec("DELETE FROM ports;DELETE FROM game_network;DELETE FROM servers")
		must(t, e)
		if x.g.Reconcile(t.Context(), x.scope.Server, nil) == nil {
			t.Fatal("offline")
		}
		x.leases(t, 2)
		b := newBindings(t, x.g.DB)
		if _, e = ReservePorts(t.Context(), x.g.DB, b, inventoryProbe{}); e != ErrConflict {
			t.Fatal("port reuse")
		}
		x.router.offline = false
		must(t, x.g.Sweep(t.Context(), func(string) *n.Consent { return nil }))
		x.leases(t, 0)
	})
	t.Run("T10.13-topology", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		for _, kind := range []string{"cgnat", "dslite", "double_nat", "direct", "offline", "ipv6", "vpn"} {
			x.env.Topology = kind
			if e := x.open(t); e == nil || e.Error() != kind || x.router.reads != 0 {
				t.Fatal(kind)
			}
		}
	})
	t.Run("T10.14-firewall", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		x.consent.ExternalCheck = true
		must(t, x.open(t))
		w := &witness{}
		must(t, x.g.Verify(t.Context(), "session", x.scope.Server, x.leases(t, 1)[0].ID, w))
		l := x.leases(t, 1)[0]
		if l.Status(x.now, x.env, l.Public) != "restricted" {
			t.Fatal("false green")
		}
	})
	t.Run("T10.15-udp", func(t *testing.T) {
		x := gatewayLab(t, "fivem")
		must(t, x.open(t))
		for _, l := range x.leases(t, 2) {
			if l.Status(x.now, x.env, l.Public) != "router" {
				t.Fatal("false green")
			}
		}
	})
	t.Run("T10.16-witness-model", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		x.consent.ExternalCheck = true
		must(t, x.open(t))
		w := &witness{ok: true}
		id := x.leases(t, 1)[0].ID
		must(t, x.g.Verify(t.Context(), "session", x.scope.Server, id, w))
		if x.g.Verify(t.Context(), "session", x.scope.Server, id, w) == nil || w.calls != 1 {
			t.Fatal("rate")
		}
		l := x.leases(t, 1)[0]
		if l.Status(x.now, x.env, l.Public) != "external" || l.Status(x.now, x.env, netip.MustParseAddr("192.0.2.1")) != "unchecked" {
			t.Fatal("stale")
		}
		x.env.Process = "other"
		if l.Status(x.now, x.env, l.Public) != "unchecked" {
			t.Fatal("process")
		}
		x.env.Process = l.Process
		if l.Status(x.now.Add(61*time.Second), x.env, l.Public) != "unchecked" {
			t.Fatal("stale router")
		}
		l.Port.External++
		if l.Status(x.now, x.env, l.Public) != "unchecked" {
			t.Fatal("port changed")
		}
	})
	t.Run("T10.17-ipv6", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		x.env.Profile.GlobalV6 = true
		if len(n.Assess(n.Standard(), x.env.Profile, n.Standard().Address, false).Risks) == 0 {
			t.Fatal("ipv6")
		}
	})
	t.Run("T10.18-scope", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		if x.g.Open(t.Context(), "member", x.scope, x.consent) == nil {
			t.Fatal("viewer")
		}
		x.env.ProviderAllowed = false
		if x.open(t) == nil {
			t.Fatal("provider")
		}
		x.env.ProviderAllowed = true
		x.scope.Ports[0].External++
		if x.open(t) == nil || x.router.reads != 0 {
			t.Fatal("scope")
		}
	})
	t.Run("T10.19-container", func(t *testing.T) {
		x := gatewayLab(t, "minecraft")
		x.env.Profile.Scope = "container"
		if x.open(t) == nil || x.router.reads != 0 {
			t.Fatal("bridge")
		}
	})
}
