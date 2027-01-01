package database

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEditRelay(t *testing.T) {
	s, _ := securityFixture(t, 3)
	owner := member(t, s, "owner")
	_, e := s.db.Exec(`INSERT INTO accounts VALUES('relay-guest','relay-guest','viewer','{}')`)
	must(t, e)
	guest := member(t, s, "relay-guest")
	id := inventory(3).Objects[0].Owner
	_, e = s.db.Exec(`UPDATE servers SET record=json_set(record,'$.exposure','playit','$.port',25565) WHERE id=?`, id)
	must(t, e)
	call := func(b *browser, csrf, operation, address string, port, want int) {
		t.Helper()
		raw, _ := json.Marshal(map[string]any{"server": id, "operation": operation, "protocol": "tcp", "port": port, "address": address})
		r := httptest.NewRequest("POST", origin+"/api/v2/relay-address", strings.NewReader(string(raw)))
		r.AddCookie(b.c)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Origin", origin)
		r.Header.Set("X-CSRF-Token", csrf)
		w := httptest.NewRecorder()
		s.EditRelay(w, r)
		if w.Code != want || strings.Contains(w.Body.String(), address) {
			t.Fatalf("status %d want %d", w.Code, want)
		}
	}
	const addr = "first.playit.gg:12345"
	call(guest, guest.csrf, "add", addr, 25565, 403)
	call(owner, "", "add", addr, 25565, 403)
	call(owner, owner.csrf, "add", addr, 25575, 403)
	call(owner, owner.csrf, "add", "user:password@example.org:8080", 25565, 403)
	call(owner, owner.csrf, "add", addr, 25565, 200)
	call(owner, owner.csrf, "add", "second.playit.gg", 25565, 200)
	call(owner, owner.csrf, "add", addr, 25565, 200)
	call(owner, owner.csrf, "remove", addr, 25565, 200)
	var raw string
	must(t, s.db.QueryRow("SELECT v FROM settings WHERE k='relayAddresses'").Scan(&raw))
	if !strings.Contains(raw, "second.playit.gg") || strings.Contains(raw, addr) {
		t.Fatal("incorrect mapping")
	}
	_, e = s.db.Exec("UPDATE sessions SET revoked=1")
	must(t, e)
	call(owner, owner.csrf, "add", addr, 25565, 403)
}
