package database

import (
	"context"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"net"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestDiagnosis(t *testing.T) {
	m := monitor{data: map[identity]reading{}}
	k := identity{Owner: "marker"}
	now := time.Now().UnixMilli()
	for i := range 3 {
		m.put(k, engine.Observation{State: "running", ObservedAt: now + int64(i*2)})
		m.put(k, engine.Observation{State: "stopped", Fault: "world", ObservedAt: now + int64(i*2+1)})
		if code, locked := diagnose(m.get(k)); code != "world" || locked != (i == 2) {
			t.Fatal(code, locked)
		}
	}
	for _, f := range []string{"oom", "heap", "world", "config", "network", "disk", "port", "exit", "private-marker"} {
		code, _ := diagnose(reading{Observation: engine.Observation{ObservedAt: now, State: "failed", Fault: f}})
		if code != f && f != "private-marker" || strings.Contains(code, "marker") {
			t.Fatal("classification")
		}
	}
}
func TestPortPreview(t *testing.T) {
	s, _ := securityFixture(t, 3)
	owner := member(t, s, "owner")
	guest := member(t, s, "guest-id")
	b := newBindings(t, s.db)
	_, e := s.db.Exec(`UPDATE servers SET record='{"port":30120}' WHERE id=?`, b.Server)
	must(t, e)
	probe := inventoryProbe{occupied: []network.Port{{Rule: b.Rules[0], Host: 30120, Address: b.Endpoint.Address}, {Rule: b.Rules[1], Host: 30121, Address: b.Endpoint.Address}}}
	call := func(who *browser, csrf string, want int) {
		r := httptest.NewRequest("POST", origin+"/api/v2/diagnosis/ports", strings.NewReader(`{"server":"`+b.Server+`"}`))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Origin", origin)
		r.Header.Set("X-CSRF-Token", csrf)
		r.AddCookie(who.c)
		w := httptest.NewRecorder()
		s.PortPreview(probe)(w, r)
		if w.Code != want || want == 200 && (!strings.Contains(w.Body.String(), "30119/tcp") || !strings.Contains(w.Body.String(), "30119/udp")) {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	call(guest, guest.csrf, 403)
	call(owner, "", 403)
	call(owner, owner.csrf, 200)
	var count int
	must(t, s.db.QueryRow("SELECT count(*) FROM ports WHERE server_id=?", b.Server).Scan(&count))
	if count != 0 {
		t.Fatal("mutated")
	}
}

type loopbackProbe struct{ inventoryProbe }

func (loopbackProbe) HostFree(ctx context.Context, _ string, p network.Port) bool {
	return network.LocalFree(ctx, p)
}
func TestOccupiedGamePort(t *testing.T) {
	q, _ := testQueue(t)
	b := newBindings(t, q.db)
	l, e := net.Listen("tcp4", "127.0.0.1:0")
	must(t, e)
	defer l.Close()
	b.Base = l.Addr().(*net.TCPAddr).Port
	alt, e := ReservePorts(t.Context(), q.db, b, loopbackProbe{})
	if e != ErrConflict || !alt.Suggested || alt.Base == b.Base || len(alt.Ports) != 2 || alt.Ports[0].Protocol == alt.Ports[1].Protocol {
		t.Fatal("missing TCP/UDP group")
	}
	for _, p := range alt.Ports {
		if p.Host != alt.Base || !network.LocalFree(t.Context(), p) {
			t.Fatal("blocked alternative")
		}
	}
	var n int
	must(t, q.db.QueryRow("SELECT count(*) FROM ports WHERE server_id=?", b.Server).Scan(&n))
	if n != 0 {
		t.Fatal("reserved without confirmation")
	}
}
