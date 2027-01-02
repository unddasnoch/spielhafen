package database

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"time"
)

// GameActions never forwards a browser path, cookies, or arbitrary headers to
// the local game adapters. Every call, including reads, needs an owner session.
func (s *Security) GameActions(client *http.Client) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		deny := func(code int) { w.WriteHeader(code); io.WriteString(w, `{"error":"unavailable"}`) }
		c, err := r.Cookie("__Host-session")
		if err != nil || c.Value == "" || r.Method != "POST" || r.URL.Path != "/api/v2/games" || r.URL.RawQuery != "" || r.TLS == nil || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin || r.Header.Get("Content-Type") != "application/json" {
			deny(403)
			return
		}
		raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 131072))
		if err != nil || !json.Valid(raw) {
			deny(400)
			return
		}
		var csrf string
		if s.db.QueryRowContext(r.Context(), `SELECT s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE a.role='owner' AND s.id=? AND revoked=0 AND expires>?`, sum(c.Value), s.now().UnixMilli()).Scan(&csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
			deny(403)
			return
		}
		if client == nil {
			deny(503)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), time.Hour)
		defer cancel()
		http.NewResponseController(w).SetWriteDeadline(time.Now().Add(time.Hour))
		req, err := http.NewRequestWithContext(ctx, "POST", "http://worker/game", bytes.NewReader(raw))
		if err != nil {
			deny(503)
			return
		}
		req.Header.Set("Content-Type", "application/json")
		res, err := client.Do(req)
		if err != nil {
			deny(503)
			return
		}
		defer res.Body.Close()
		data, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
		if err != nil || !json.Valid(data) {
			deny(503)
			return
		}
		w.WriteHeader(res.StatusCode)
		w.Write(data)
	}
}
