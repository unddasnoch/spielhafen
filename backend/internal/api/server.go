package api

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io/fs"
	"net"
	"net/http"
	"regexp"
	"strconv"
	"sync/atomic"
	"time"
)

var coverPath = regexp.MustCompile(`^/brands/[a-z0-9-]+\.(jpeg|png)$`)

type Config struct {
	Address string
	Mode    string
}

func Settings(get func(string) string) Config {
	host, port := get("PANEL_HOST"), get("PANEL_PORT")
	if host == "" {
		host = "127.0.0.1"
	}
	if port == "" {
		port = "3000"
	}
	n, err := strconv.Atoi(port)
	mode := "ready"
	switch get("PANEL_MAINTENANCE") {
	case "1":
		mode = "maintenance"
	case "", "0":
	default:
		mode = "invalid_config"
	}
	if err != nil || n < 1 || n > 65535 || net.ParseIP(host) == nil || mode == "invalid_config" {
		return Config{"127.0.0.1:3000", "invalid_config"}
	}
	return Config{net.JoinHostPort(host, strconv.Itoa(n)), mode}
}

type Panel struct {
	config Config
	state  atomic.Value
	check  func(context.Context) bool
}

func New(c Config, check func(context.Context) bool) *Panel {
	p := &Panel{config: c, check: check}
	p.state.Store("starting")
	return p
}

func (p *Panel) Refresh(ctx context.Context) {
	mode := p.config.Mode
	if mode == "ready" {
		probe, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		if !p.check(probe) {
			mode = "engine_unavailable"
		}
	}
	for {
		old := p.state.Load()
		if old == "stopping" || p.state.CompareAndSwap(old, mode) {
			return
		}
	}
}

func (p *Panel) Stop() { p.state.Store("stopping") }

// Protect also covers API handlers and redirects outside the static file handler.
func Protect(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		next.ServeHTTP(w, r)
	})
}

func (p *Panel) Handler(assets fs.FS) http.Handler {
	return p.WithCards(assets, nil)
}

func (p *Panel) WithCards(assets fs.FS, cards http.Handler) http.Handler {
	files := http.FileServer(http.FS(assets))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var id [16]byte
		rand.Read(id[:])
		request := hex.EncodeToString(id[:])
		h := w.Header()
		h.Set("X-Request-ID", request)
		h.Set("Cache-Control", "no-store")
		h.Set("Content-Type", "application/json")
		send := func(status int, key, value string) {
			w.WriteHeader(status)
			json.NewEncoder(w).Encode(map[string]string{key: value, "requestId": request})
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			h.Set("Allow", "GET, HEAD")
			send(405, "code", "method_not_allowed")
			return
		}
		state := p.state.Load().(string)
		switch r.URL.Path {
		case "/api/v2/servers":
			if cards == nil || state != "ready" {
				send(503, "code", "unavailable")
				return
			}
			cards.ServeHTTP(w, r)
		case "/livez", "/api/v2/status":
			send(200, "state", state)
		case "/readyz":
			if state != "ready" {
				send(503, "code", state)
				return
			}
			send(200, "state", state)
		case "/", "/app.js", "/app.css":
			h.Del("Content-Type")
			files.ServeHTTP(w, r)
		default:
			if coverPath.MatchString(r.URL.Path) {
				h.Del("Content-Type")
				files.ServeHTTP(w, r)
				return
			}
			send(404, "code", "not_found")
		}
	})
}
