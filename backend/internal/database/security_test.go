package database

import (
	"bytes"
	"encoding/json"
	"github.com/pquerna/otp/totp"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"
)

const origin = "https://panel.test"
const marker = "TEST-VALUE-a7f438"

func spareOwner(t *testing.T, s *Security) {
	_, e := s.db.Exec(`INSERT INTO accounts VALUES('spare','spare','owner','{}')`)
	must(t, e)
}

func securityFixture(t *testing.T, n int) (*Security, Offline) {
	o, _ := fixture(t, n)
	must(t, o.Switch(t.Context(), false))
	db, e := openDB(active(t, o))
	must(t, e)
	t.Cleanup(func() { db.Close() })
	must(t, os.Mkdir(o.Root+"/keys", 0700))
	s, e := NewSecurity(db, o.KeyFile, o.Root+"/keys", origin)
	must(t, e)
	return s, o
}

type browser struct {
	t    *testing.T
	s    *Security
	c    *http.Cookie
	csrf string
}

func (b *browser) call(action string, data input, want int, change ...func(*http.Request)) map[string]any {
	b.t.Helper()
	raw, _ := json.Marshal(data)
	r := httptest.NewRequest("POST", origin+"/api/v2/security/"+action, bytes.NewReader(raw))
	r.Header.Set("Origin", origin)
	r.Header.Set("Content-Type", "application/json")
	if b.c != nil {
		r.AddCookie(b.c)
		r.Header.Set("X-CSRF-Token", b.csrf)
	}
	for _, fn := range change {
		fn(r)
	}
	w := httptest.NewRecorder()
	b.s.ServeHTTP(w, r)
	if w.Code != want || w.Header().Get("Cache-Control") != "no-store" {
		b.t.Fatalf("%s: %d", action, w.Code)
	}
	if strings.Contains(w.Body.String(), marker) != (action == "reveal" && want == 200) {
		b.t.Fatal("unexpected secret visibility")
	}
	var v map[string]any
	must(b.t, json.Unmarshal(w.Body.Bytes(), &v))
	if action == "login" && want == 200 {
		b.c = w.Result().Cookies()[0]
		b.csrf = v["csrf"].(string)
		if !b.c.Secure || !b.c.HttpOnly || b.c.SameSite != http.SameSiteStrictMode {
			b.t.Fatal("cookie flags")
		}
	}
	return v
}
func TestLegacyLogin(t *testing.T) {
	s, _ := securityFixture(t, 3)
	now := time.Unix(1800000000, 0)
	s.now = func() time.Time { return now }
	b := browser{t: t, s: s}
	in := input{Login: "admin", Password: "fixture-only-password"}
	b.call("login", in, 403)
	in.Code, _ = totp.GenerateCode("JBSWY3DPEHPK3PXP", now)
	b.call("login", in, 200)
	b.call("login", in, 403)
	second := browser{t: t, s: s}
	now = now.Add(30 * time.Second)
	in.Code, _ = totp.GenerateCode("JBSWY3DPEHPK3PXP", now)
	second.call("login", in, 200)
	b.call("logout", input{}, 200)
	b.call("logout", input{}, 403)
	in.Server = inventory(3).Objects[2].Owner
	in.Role = "join"
	in.Value = marker
	in.Enabled = true
	for _, change := range []func(*http.Request){
		func(r *http.Request) { r.Host = "wrong.test" }, func(r *http.Request) { r.Header.Del("Origin") }, func(r *http.Request) { r.Header.Del("X-CSRF-Token") }, func(r *http.Request) { r.TLS = nil },
	} {
		second.call("mask", in, 403, change)
	}
	fresh := func() { now = now.Add(30 * time.Second); in.Code, _ = totp.GenerateCode("JBSWY3DPEHPK3PXP", now) }
	fresh()
	second.call("store", in, 200)
	if second.call("mask", in, 200)["configured"] != true {
		t.Fatal("missing")
	}
	fresh()
	second.call("reveal", in, 200)
	fresh()
	in.Role = "admin"
	second.call("reveal", in, 403)
	in.Role = "join"
	in.Server = inventory(3).Objects[1].Owner
	second.call("reveal", in, 403)
	in.Enabled = false
	second.call("store", in, 403)
	in.Server = inventory(3).Objects[2].Owner
	second.call("store", in, 200)
	if second.call("mask", in, 200)["configured"] != false {
		t.Fatal("not removed")
	}
	spareOwner(t, s)
	_, e := s.db.Exec("UPDATE accounts SET role='viewer' WHERE id='owner'")
	must(t, e)
	second.call("mask", in, 403)
	now = now.Add(9 * time.Hour)
	second.call("logout", in, 403)
}
func TestRecoveryAndLimits(t *testing.T) {
	s, _ := securityFixture(t, 0)
	now := time.Unix(1800000000, 0)
	s.now = func() time.Time { return now }
	in := input{Login: "admin", Password: "test-only-credential"}
	record, e := NewCredential(in.Password)
	must(t, e)
	_, e = s.db.Exec("INSERT INTO accounts VALUES('owner','admin','owner',?)", record)
	must(t, e)
	b := browser{t: t, s: s}
	for range 5 {
		b.call("login", input{Login: "admin", Password: "wrong"}, 403)
	}
	b.call("login", in, 403)
	now = now.Add(301 * time.Second)
	b.call("login", in, 200)
	in.Seed = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
	in.Code, _ = totp.GenerateCode(in.Seed, now)
	codes := b.call("enroll", in, 200)["codes"].([]any)
	b.call("logout", in, 403)
	in.Code = codes[0].(string)
	b.call("login", in, 200)
	b.call("login", in, 403)
}
func TestRotationCrash(t *testing.T) {
	if root := os.Getenv("SH_ROTATE_ROOT"); root != "" {
		o := local(root, nil)
		db, e := openDB(active(t, o))
		must(t, e)
		s, e := NewSecurity(db, o.KeyFile, root+"/keys", origin)
		must(t, e)
		s.point = func(p string) {
			if p == os.Getenv("SH_ROTATE_POINT") {
				os.Exit(72)
			}
		}
		must(t, s.RotateOffline())
		return
	}
	s, o := securityFixture(t, 3)
	for _, point := range []string{"key", "row", "committed"} {
		cmd := exec.Command(os.Args[0], "-test.run=^TestRotationCrash$")
		cmd.Env = append(os.Environ(), "SH_ROTATE_ROOT="+o.Root, "SH_ROTATE_POINT="+point)
		_ = cmd.Run()
		if cmd.ProcessState.ExitCode() != 72 {
			t.Fatal(point)
		}
		tx, e := s.db.Begin()
		must(t, e)
		g, e := s.key(tx)
		must(t, e)
		plain, e := decrypt(tx, g, "panel-totp", "global")
		must(t, e)
		if string(plain) != "JBSWY3DPEHPK3PXP" {
			t.Fatal(point)
		}
		if _, e = decrypt(tx, g, "server-key", "sample"); e != nil {
			t.Fatal(point)
		}
		if _, e = decrypt(tx, g, "server-key", "other"); e == nil {
			t.Fatal("foreign secret")
		}
		must(t, tx.Rollback())
	}
	must(t, s.RotateOffline())
}
func TestMatrixAndOutputs(t *testing.T) {
	for _, role := range []string{"owner", "viewer", "operator", "unknown"} {
		for _, action := range []string{"read", "control", "mask", "store", "reveal", "unknown"} {
			for _, id := range []string{"mine", "other"} {
				want := role == "owner" && action != "unknown" || id == "mine" && ((role == "viewer" || role == "operator") && action == "read" || role == "operator" && action == "control")
				if allowed(role, action, id, `{"servers":["mine"]}`) != want {
					t.Fatal(role, action, id)
				}
			}
		}
	}
	for _, v := range []string{"", "******", "••••••", "${SECRET}", "changeme"} {
		if !placeholder(v) {
			t.Fatal("placeholder")
		}
	}
	for _, c := range []string{"draft", "export", "diagnostic", "argv"} {
		var fields PublicFields
		must(t, json.Unmarshal([]byte(`{"port":123,"password":"`+marker+`"}`), &fields))
		out, e := PublicOutput(c, fields)
		must(t, e)
		if bytes.Contains(out, []byte(marker)) {
			t.Fatal(c)
		}
	}
	out, e := FilterLog(strings.NewReader(marker[:5]+"\r\n"+marker[5:]), [][]byte{[]byte(marker)})
	must(t, e)
	if string(out) != "[redacted]" {
		t.Fatal("log leak")
	}
}
