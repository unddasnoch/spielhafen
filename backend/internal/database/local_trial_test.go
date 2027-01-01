package database

import (
	"context"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
)

type trialLab struct {
	created, started int
	interrupt        func()
}

func (l *trialLab) Create(_ context.Context, t engine.Target, _ int64) (engine.Target, error) {
	l.created++
	t.ID = strings.Repeat("a", 64)
	if l.interrupt != nil {
		l.interrupt()
	}
	return t, nil
}
func (l *trialLab) Change(_ context.Context, _ engine.Target, action string, _ int64) error {
	if action == "start" {
		l.started++
	}
	return nil
}
func (l *trialLab) VerifiedState(context.Context, engine.Target) string {
	if l.started > 0 {
		return "running"
	}
	return "stopped"
}
func TestLocalTrial(t *testing.T) {
	for _, revoke := range []bool{false, true} {
		s, _ := securityFixture(t, 0)
		spareOwner(t, s)
		_, err := s.db.Exec(`INSERT INTO accounts VALUES('guest','guest','viewer','{}')`)
		must(t, err)
		owner, guest := member(t, s, "spare"), member(t, s, "guest")
		lab := new(trialLab)
		handler := s.LocalTrial(lab, uuid.NewString(), "sha256:"+strings.Repeat("b", 64))
		const body = `{"confirm":"openmp-offline"}`
		call := func(b *browser, csrf, raw string, want int) {
			t.Helper()
			r := httptest.NewRequest("POST", origin+"/api/v2/local-trial", strings.NewReader(raw))
			r.AddCookie(b.c)
			r.Header.Set("Content-Type", "application/json")
			r.Header.Set("Origin", origin)
			r.Header.Set("X-CSRF-Token", csrf)
			w := httptest.NewRecorder()
			handler(w, r)
			if w.Code != want {
				t.Fatalf("status %d want %d", w.Code, want)
			}
		}
		call(guest, guest.csrf, body, 403)
		call(owner, "", body, 403)
		call(owner, owner.csrf, `{"confirm":"openmp-offline","image":"other"}`, 403)
		if lab.created != 0 {
			t.Fatal("unapproved create")
		}
		if revoke {
			lab.interrupt = func() { _, e := s.db.Exec("UPDATE sessions SET revoked=1"); must(t, e) }
			call(owner, owner.csrf, body, 403)
			owner = member(t, s, "spare")
			if lab.started != 0 {
				t.Fatal("started after revocation")
			}
		} else {
			call(owner, owner.csrf, body, 200)
			if lab.started != 1 {
				t.Fatal("missing start")
			}
		}
		call(owner, owner.csrf, body, 409)
		if lab.created != 1 {
			t.Fatal("repeated create")
		}
	}
}
