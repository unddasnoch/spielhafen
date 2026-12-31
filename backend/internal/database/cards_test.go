package database

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestCardsScope(t *testing.T) {
	s, _ := securityFixture(t, 3)
	_, err := s.db.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum("test-session"), "owner", s.now().Add(time.Hour).UnixMilli(), sum("csrf"))
	must(t, err)
	read := func(host string, want int) []serverCard {
		t.Helper()
		r := httptest.NewRequest("GET", host+"/api/v2/servers", nil)
		r.AddCookie(&http.Cookie{Name: "__Host-session", Value: "test-session"})
		w := httptest.NewRecorder()
		s.Cards(w, r)
		if w.Code != want || strings.Contains(w.Body.String(), "engine-") || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("unexpected inventory response: %d", w.Code)
		}
		var data struct{ Servers []serverCard }
		must(t, json.Unmarshal(w.Body.Bytes(), &data))
		return data.Servers
	}
	read("https://other.test", 403)
	all := read(origin, 200)
	if len(all) != 3 {
		t.Fatal("owner inventory")
	}
	_, err = s.db.Exec(`UPDATE accounts SET role='viewer',record=json_object('servers',json_array(?)) WHERE id='owner'`, all[0].ID)
	must(t, err)
	if got := read(origin, 200); len(got) != 1 || got[0].ID != all[0].ID {
		t.Fatal("viewer scope")
	}
	_, err = s.db.Exec("UPDATE sessions SET revoked=1")
	must(t, err)
	read(origin, 403)
}
