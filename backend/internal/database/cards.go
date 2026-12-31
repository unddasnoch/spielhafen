package database

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"time"
)

type serverCard struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Game     string `json:"game"`
	Version  string `json:"version,omitempty"`
	State    string `json:"state"`
	BackupAt *int64 `json:"backupAt"`
}

// Cards uses the authenticated HTTPS origin. Never expose raw inventory records.
func (s *Security) Cards(w http.ResponseWriter, r *http.Request) {
	var id [16]byte
	rand.Read(id[:])
	request := hex.EncodeToString(id[:])
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Request-ID", request)
	fail := func(status int, code string) {
		w.WriteHeader(status)
		json.NewEncoder(w).Encode(map[string]string{"code": code, "requestId": request})
	}
	c, err := r.Cookie("__Host-session")
	if err != nil || c.Value == "" || r.Method != "GET" || r.URL.Path != "/api/v2/servers" || r.URL.RawQuery != "" ||
		r.TLS == nil || "https://"+r.Host != s.origin || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != s.origin) {
		fail(403, "forbidden")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	tx, err := s.db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		fail(503, "unavailable")
		return
	}
	defer tx.Rollback()
	var role, record string
	err = tx.QueryRowContext(ctx, `SELECT a.role,a.record FROM accounts a JOIN sessions s ON a.id=s.account_id
		WHERE s.id=? AND revoked=0 AND expires>?`, sum(c.Value), s.now().UnixMilli()).Scan(&role, &record)
	if err != nil || (role != "owner" && role != "viewer" && role != "operator") {
		fail(403, "forbidden")
		return
	}
	rows, err := tx.QueryContext(ctx, `SELECT s.id,s.kind,json_extract(s.record,'$.name'),coalesce(json_extract(s.record,'$.version'),''),
		(SELECT max(json_extract(b.record,'$.at')) FROM backups b WHERE b.server_id=s.id AND json_type(b.record,'$.at')='integer')
		FROM servers s WHERE ?='owner' OR s.id IN (SELECT value FROM json_each(?,'$.servers')) ORDER BY s.id LIMIT 501`, role, record)
	if err != nil {
		fail(503, "unavailable")
		return
	}
	defer rows.Close()
	cards := []serverCard{}
	for rows.Next() {
		card := serverCard{State: "unknown"}
		if rows.Scan(&card.ID, &card.Game, &card.Name, &card.Version, &card.BackupAt) != nil || len(cards) >= 500 || len(card.Name) > 512 || len(card.Version) > 256 {
			fail(503, "inventory_invalid")
			return
		}
		if allowed(role, "read", card.ID, record) {
			cards = append(cards, card)
		}
	}
	if rows.Err() != nil {
		fail(503, "unavailable")
		return
	}
	json.NewEncoder(w).Encode(map[string]any{"servers": cards, "requestId": request})
}
