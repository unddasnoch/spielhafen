package database

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"testing"
	"time"
)

type inventoryProbe struct {
	occupied []network.Port
	blocked  int
}

func (p inventoryProbe) Published(context.Context, string) ([]network.Port, error) {
	return p.occupied, nil
}
func (p inventoryProbe) HostFree(_ context.Context, _ string, v network.Port) bool {
	return v.Host != p.blocked
}
func newBindings(t *testing.T, db *sql.DB) Bindings {
	id := uuid.NewString()
	_, e := db.Exec("INSERT INTO servers VALUES(?,'local','fivem','{}')", id)
	must(t, e)
	rules, e := network.Rules("fivem", false)
	must(t, e)
	return Bindings{Host: "local", Server: id, Endpoint: network.Standard(), Base: 30120, Rules: rules}
}
func TestConcurrentReservations(t *testing.T) {
	q, file := testQueue(t)
	ctx := t.Context()
	other, e := openDB(file)
	must(t, e)
	defer other.Close()
	a, b := newBindings(t, q.db), newBindings(t, q.db)
	start := make(chan struct{})
	results := make(chan error, 2)
	for db, binding := range map[*sql.DB]Bindings{q.db: a, other: b} {
		go func() {
			<-start
			r, e := ReservePorts(ctx, db, binding, inventoryProbe{})
			if len(r.Ports) != 2 || r.Suggested != (e != nil) {
				t.Error("partial group", e)
			}
			results <- e
		}()
	}
	close(start)
	x, y := <-results, <-results
	if !(x == nil && errors.Is(y, ErrConflict) || y == nil && errors.Is(x, ErrConflict)) {
		t.Fatal(x, y)
	}
	var n int
	must(t, q.db.QueryRow("SELECT count(*) FROM ports").Scan(&n))
	if n != 2 {
		t.Fatal(n)
	}
	must(t, q.db.QueryRow("SELECT count(*) FROM mappings").Scan(&n))
	if n != 0 {
		t.Fatal("automatic publication")
	}
	job := taskSpec("install")
	job.Ports = []uint16{30120}
	if _, err := q.Submit(ctx, uuid.NewString(), job); err != ErrBusy {
		t.Fatal("reservation ignored")
	}
}
func TestAlternatives(t *testing.T) {
	q, _ := testQueue(t)
	ctx := t.Context()
	db := q.db
	a, b := newBindings(t, db), newBindings(t, db)
	tcp, udp := a.Rules[0], a.Rules[1]
	a.Rules = []network.Rule{tcp}
	b.Rules = []network.Rule{udp}
	_, e := ReservePorts(ctx, db, a, inventoryProbe{})
	must(t, e)
	_, e = ReservePorts(ctx, db, b, inventoryProbe{})
	must(t, e)
	c := newBindings(t, db)
	c.Rules = []network.Rule{{Protocol: "both", Role: "game", Internal: 2000, Count: 2, Required: true, Mutable: true}}
	c.Base = 65535
	r, e := ReservePorts(ctx, db, c, inventoryProbe{})
	if e != ErrConflict || !r.Suggested || len(r.Ports) != 4 || r.Base != 65534 {
		t.Fatal(r, e)
	}
	c.Base = 31000
	for _, addr := range []string{"0.0.0.0", "::", "127.0.0.1"} {
		p := network.Port{Address: netip.MustParseAddr(addr), Host: 31001, Dual: true, Rule: udp}
		r, e = ReservePorts(ctx, db, c, inventoryProbe{occupied: []network.Port{p}, blocked: 31002})
		if e != ErrConflict || !r.Suggested || r.Base == 31000 {
			t.Fatal(addr, r, e)
		}
	}
	job := taskSpec("install")
	job.Ports = []uint16{31000}
	submit(t, q, job)
	if _, e = ReservePorts(ctx, db, c, inventoryProbe{}); e != ErrConflict {
		t.Fatal("job ignored")
	}
	c.Rules = []network.Rule{{Protocol: "tcp", Role: "game", Internal: 30120, Required: true}}
	if r, e = ReservePorts(ctx, db, c, inventoryProbe{}); e != ErrConflict || r.Suggested {
		t.Fatal("fixed port")
	}
}
func TestPanelConfirmation(t *testing.T) {
	q, _ := testQueue(t)
	db := q.db
	ctx := t.Context()
	credential, e := NewCredential("isolated-session-fixture")
	must(t, e)
	_, e = db.Exec(`INSERT INTO accounts VALUES('owner','admin','owner',?)`, credential)
	must(t, e)
	sec, e := NewSecurity(db, "", "", origin)
	must(t, e)
	browser := browser{t: t, s: sec}
	browser.call("login", input{Login: "admin", Password: "isolated-session-fixture"}, 200)
	session := sum(browser.c.Value)
	must(t, SetHostRole(ctx, db, "local", "controller"))
	ip := netip.MustParseAddr("192.168.97.1")
	candidate := network.Endpoint{Mode: "lan", Address: ip}
	profile := network.Profile{Scope: "host", Trust: "confirmed", Interface: "test", Addresses: []netip.Addr{ip}, At: time.Now()}
	code, e := StagePanel(ctx, db, "local", session, candidate, profile)
	must(t, e)
	if ConfirmPanel(ctx, db, "local", session, code, network.Standard()) == nil {
		t.Fatal("old listener")
	}
	if ConfirmPanel(ctx, db, "local", session, "wrong", candidate) == nil {
		t.Fatal("wrong code")
	}
	active, next, e := PanelAccess(ctx, db, "local")
	must(t, e)
	if active != network.Standard() || next == nil || *next != candidate {
		t.Fatal("lockout")
	}
	_, e = db.Exec("UPDATE host_network SET expires=1")
	must(t, e)
	active, next, e = PanelAccess(ctx, db, "local")
	must(t, e)
	if active != network.Standard() || next != nil {
		t.Fatal("rollback")
	}
	code, e = StagePanel(ctx, db, "local", session, candidate, profile)
	must(t, e)
	// A second TLS listener supplies its own identity, never an address from the request.
	listener := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie("__Host-session")
		var proof string
		if err != nil || r.Method != "POST" || json.NewDecoder(r.Body).Decode(&proof) != nil || ConfirmPanel(r.Context(), db, "local", sum(c.Value), proof, candidate) != nil {
			w.WriteHeader(403)
			return
		}
		w.WriteHeader(204)
	}))
	defer listener.Close()
	raw, _ := json.Marshal(code)
	req, e := http.NewRequestWithContext(ctx, "POST", listener.URL, bytes.NewReader(raw))
	must(t, e)
	req.AddCookie(browser.c)
	res, e := listener.Client().Do(req)
	must(t, e)
	res.Body.Close()
	if res.StatusCode != 204 {
		t.Fatal(res.StatusCode)
	}
	b := newBindings(t, db)
	_, e = ReservePorts(ctx, db, b, inventoryProbe{})
	must(t, e)
	active, next, e = PanelAccess(ctx, db, "local")
	must(t, e)
	if active != candidate || next != nil {
		t.Fatal("panel and game coupled")
	}
	var role string
	must(t, db.QueryRow("SELECT role FROM host_network").Scan(&role))
	if role != "controller" {
		t.Fatal("role changed")
	}
	browser.call("logout", input{}, 200)
}
