package database

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestGameBoundary(t *testing.T) {
	s, _ := securityFixture(t, 3)
	owner, guest := member(t, s, "owner"), member(t, s, "guest-id")
	for _, tc := range []struct {
		b                 *browser
		site, token, body string
		want              int
	}{
		{guest, origin, guest.csrf, `{}`, 403},
		{owner, origin, "", `{}`, 403},
		{owner, "https://other.invalid", owner.csrf, `{}`, 403},
		{owner, origin, owner.csrf, strings.Repeat(" ", 131073) + `{}`, 400},
		{owner, origin, owner.csrf, `{"operation":"list"}`, 503},
	} {
		r := httptest.NewRequest("POST", origin+"/api/v2/games", strings.NewReader(tc.body))
		r.AddCookie(tc.b.c)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("Origin", tc.site)
		r.Header.Set("X-CSRF-Token", tc.token)
		w := httptest.NewRecorder()
		s.GameActions(nil)(w, r)
		if w.Code != tc.want {
			t.Fatalf("got %d, want %d", w.Code, tc.want)
		}
	}
}
