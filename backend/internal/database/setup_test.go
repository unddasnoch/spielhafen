package database

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestFirstRun(t *testing.T) {
	root := t.TempDir()
	must(t, os.Chmod(root, 0700))
	must(t, Fresh(t.Context(), root))
	m, e := current(root)
	must(t, e)
	open := func() *Security {
		db, e := openDB(root + "/" + m.Directory + "/panel.db")
		must(t, e)
		s, e := NewSecurity(db, "", "", origin)
		must(t, e)
		return s
	}
	s := open()
	var b *browser
	engine := true
	call := func(body string) int {
		r := httptest.NewRequest("POST", origin+"/api/v2/setup", strings.NewReader(body))
		r.Header.Set("Origin", origin)
		r.Header.Set("Content-Type", "application/json")
		if b != nil {
			r.AddCookie(b.c)
			r.Header.Set("X-CSRF-Token", b.csrf)
		}
		w := httptest.NewRecorder()
		s.Setup(root, func(context.Context) bool { return engine })(w, r)
		if w.Code != 200 {
			return -1
		}
		var a onboarding
		if json.Unmarshal(w.Body.Bytes(), &a) != nil {
			return -2
		}
		return a.Step
	}
	status := `{"operation":"status"}`
	if call(status) != 0 {
		t.Fatal("start")
	}
	path := root + "/setup-code.txt"
	claim := func() string {
		key, e := os.ReadFile(path)
		must(t, e)
		return `{"operation":"claim","login":"Harbor","password":"fixture-only-password","code":"` + string(key) + `"}`
	}
	old := claim()
	past := time.Now().Add(-11 * time.Minute)
	must(t, os.Chtimes(path, past, past))
	if call(old) != -1 {
		t.Fatal("expired")
	}
	fresh := claim()
	results := make(chan int, 2)
	for range 2 {
		go func() { results <- call(fresh) }()
	}
	if <-results+<-results != 0 || call(fresh) != -1 {
		t.Fatal("parallel")
	}
	must(t, s.db.Close())
	must(t, Fresh(t.Context(), root))
	s = open()
	defer s.db.Close()
	var id string
	must(t, s.db.QueryRow("SELECT id FROM accounts").Scan(&id))
	b = member(t, s, id)
	if call(status) != 1 {
		t.Fatal("resume")
	}
	for _, mode := range []string{"vpn", "fleet", "tunnel", "vps", "standard"} {
		if call(`{"operation":"mode","mode":"`+mode+`"}`) != 2 || call(`{"operation":"configure","goal":"friends"}`) != 3 {
			t.Fatal(mode)
		}
		engine = false
		if call(`{"operation":"test"}`) != -1 {
			t.Fatal("blocker")
		}
		engine = true
		if call(`{"operation":"test"}`) != 4 {
			t.Fatal("test")
		}
		if mode != "standard" {
			for i := 3; i > 0; i-- {
				if call(`{"operation":"back"}`) != i {
					t.Fatal("back")
				}
			}
		}
	}
	if call(`{"operation":"finish"}`) != 5 || call(fresh) != -1 || call(`{"operation":"back"}`) != -1 {
		t.Fatal("complete")
	}
	legacy, _ := securityFixture(t, 3)
	s = legacy
	b = nil
	if call(status) != 5 || call(fresh) != -1 {
		t.Fatal("legacy")
	}
}
