package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"testing/fstest"
)

func TestResponseProtection(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/v2/setup", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusForbidden)
	})
	mux.Handle("/", New(Config{}, nil).Handler(fstest.MapFS{"index.html": {Data: []byte("demo")}}))
	for _, path := range []string{"/", "/api/v2/setup", "/missing"} {
		w := httptest.NewRecorder()
		Protect(mux).ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		h := w.Result().Header
		if h.Get("Cache-Control") != "no-store" || h.Get("X-Content-Type-Options") != "nosniff" ||
			h.Get("Referrer-Policy") != "no-referrer" || h.Get("Permissions-Policy") == "" {
			t.Errorf("missing response protection for %s", path)
		}
		for _, directive := range []string{"default-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'self'"} {
			if !strings.Contains(h.Get("Content-Security-Policy"), directive) {
				t.Errorf("%s missing %s", path, directive)
			}
		}
	}
}

func TestSettings(t *testing.T) {
	for _, tc := range []struct{ host, port, maintenance, address, state string }{
		{"", "", "", "127.0.0.1:3000", "ready"},
		{"::1", "4000", "1", "[::1]:4000", "maintenance"},
		{"0.0.0.0", "65536", "", "127.0.0.1:3000", "invalid_config"},
		{"invalid", "3001", "", "127.0.0.1:3000", "invalid_config"},
		{"0.0.0.0", "3000", "typo", "127.0.0.1:3000", "invalid_config"},
	} {
		env := map[string]string{"PANEL_HOST": tc.host, "PANEL_PORT": tc.port, "PANEL_MAINTENANCE": tc.maintenance}
		if got := Settings(func(k string) string { return env[k] }); got.Address != tc.address || got.Mode != tc.state {
			t.Fatal(got)
		}
	}
}

func TestContract(t *testing.T) {
	raw, err := os.ReadFile("../../openapi.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc struct {
		Paths      map[string]any
		Components struct {
			Schemas map[string]struct {
				Properties map[string]struct{ Enum []string }
			}
		}
	}
	if err = json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	online := false
	p := New(Config{Mode: "ready"}, func(ctx context.Context) bool {
		if _, ok := ctx.Deadline(); !ok {
			t.Error("unbounded probe")
		}
		return online
	})
	h := p.Handler(fstest.MapFS{"index.html": {Data: []byte("demo")}})
	verify := func(state string) {
		for path := range doc.Paths {
			if path == "/api/v2/diagnosis/ports" || path == "/api/v2/setup" || path == "/api/v2/draft" || path == "/api/v2/security/mask" || path == "/api/v2/security/reveal" || path == "/api/v2/access" || path == "/api/v2/cleanup" || path == "/api/v2/events" || path == "/api/v2/security/login" || path == "/api/v2/security/logout" {
				w := httptest.NewRecorder()
				h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
				if w.Code != 404 {
					t.Fatal("diagnostics exposed private routes")
				}
				continue
			}
			w := httptest.NewRecorder()
			h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
			if path == "/api/v2/games" || path == "/api/v2/fleet" || path == "/api/v2/fleet/poll" || path == "/api/v2/local-trial" || path == "/api/v2/relay-address" {
				if w.Code != 404 {
					t.Fatal(path)
				}
				continue
			}
			if path == "/api/v2/servers" {
				if w.Code != 503 {
					t.Fatal("inventory exposed without authenticated handler")
				}
				continue
			}
			want, field := 200, "state"
			if path == "/readyz" && state != "ready" {
				want, field = 503, "code"
			}
			var result map[string]string
			if json.Unmarshal(w.Body.Bytes(), &result) != nil || result[field] != state || w.Code != want || result["requestId"] == "" || result["requestId"] != w.Header().Get("X-Request-ID") {
				t.Fatal(path, w.Code, result)
			}
		}
	}
	verify("starting")
	p.Refresh(t.Context())
	verify("engine_unavailable")
	online = true
	p.Refresh(t.Context())
	verify("ready")
	p.Stop()
	p.Refresh(t.Context())
	verify("stopping")
	for _, mode := range []string{"maintenance", "invalid_config"} {
		p = New(Config{Mode: mode}, nil)
		p.Refresh(t.Context())
		h = p.Handler(fstest.MapFS{})
		verify(mode)
	}
	if len(doc.Components.Schemas["Health"].Properties["state"].Enum) != 6 {
		t.Fatal("state contract changed")
	}
	for _, test := range []struct {
		method, path string
		code         int
	}{{"POST", "/api/v2/status", 405}, {"GET", "/api/status", 404}, {"GET", "/config", 404}} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(test.method, test.path, nil))
		if w.Code != test.code || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal(w.Code)
		}
	}
}

func TestDrain(t *testing.T) {
	started, release := make(chan struct{}), make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { close(started); <-release; w.WriteHeader(204) }))
	defer srv.Close()
	done := make(chan int, 1)
	go func() {
		res, err := srv.Client().Get(srv.URL)
		if err != nil {
			done <- 0
			return
		}
		res.Body.Close()
		done <- res.StatusCode
	}()
	<-started
	draining := make(chan struct{})
	srv.Config.RegisterOnShutdown(func() { close(draining) })
	stopped := make(chan error, 1)
	go func() { stopped <- srv.Config.Shutdown(t.Context()) }()
	<-draining
	close(release)
	if <-done != 204 || <-stopped != nil {
		t.Fatal("request lost")
	}
}
