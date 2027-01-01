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
	EditRelay bool   `json:"editRelay,omitempty"`
	Diagnosis string `json:"diagnosis,omitempty"`
	Loop      bool   `json:"loop,omitempty"`
	PortCheck bool   `json:"portCheck,omitempty"`
	ID        string `json:"id"`
	Name      string `json:"name"`
	Game      string `json:"game"`
	Version   string `json:"version,omitempty"`
	reading
	Addresses   []string       `json:"addresses,omitempty"`
	Connections []cardEndpoint `json:"connections,omitempty"`
	Capacity    *int           `json:"capacity,omitempty"`
	Update      string         `json:"update,omitempty"`
	Scheduled   *int           `json:"scheduled,omitempty"`
	Heap        *int           `json:"heap,omitempty"`
	BackupAt    *int64         `json:"backupAt"`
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
	var role, record, account string
	err = tx.QueryRowContext(ctx, `SELECT a.role,a.record,a.id FROM accounts a JOIN sessions s ON a.id=s.account_id
		WHERE s.id=? AND revoked=0 AND expires>?`, sum(c.Value), s.now().UnixMilli()).Scan(&role, &record, &account)
	p, policyErr := resolvePolicy(tx, account, role, record)
	if err != nil || policyErr != nil {
		fail(403, "forbidden")
		return
	}
	relay := relayAddresses(tx)
	rows, err := tx.QueryContext(ctx, `SELECT s.id,s.kind,s.engine_id,s.volume,coalesce(json_extract(s.record,'$.name'),s.kind),coalesce(json_extract(s.record,'$.release.version'),json_extract(s.record,'$.version'),json_extract(s.record,'$.engine'),''),
        (SELECT json_group_array(json_object('Address',address,'Protocol',protocol,'Role',role,'Port',port) ORDER BY CASE role WHEN 'game' THEN 0 WHEN 'query' THEN 1 ELSE 2 END,port,protocol,address) FROM ports WHERE host_id='local' AND server_id=s.id),
		CASE WHEN s.kind='minecraft' AND json_type(s.record,'$.heap')='integer' THEN json_extract(s.record,'$.heap') END,
		(SELECT nullif(count(*),0) FROM settings t,json_each(t.v) j WHERE t.k='automation:tasks' AND json_extract(j.value,'$.owner')=s.id AND json_extract(j.value,'$.kind')=s.kind),
		json_extract(s.record,'$.port'),json_extract(s.record,'$.maxPlayers'),json_extract(s.record,'$.exposure'),
		(SELECT max(json_extract(b.record,'$.at')) FROM backups b WHERE b.server_id=s.id AND json_type(b.record,'$.at')='integer'),
		COALESCE((SELECT CASE json_type(j.value,'$.available') WHEN 'true' THEN 'available' WHEN 'false' THEN 'current' END
		FROM settings u,json_each(u.v) j WHERE u.k='updateChecks' AND j.key=s.kind||':'||s.id AND json_extract(j.value,'$.at') BETWEEN ? AND ?
		AND json_extract(j.value,'$.error') IS NULL),'')
		FROM (`+targets+`) s WHERE ?='owner' OR (s.kind NOT IN ('software','database') AND (s.id IN (SELECT value FROM json_each(?,'$.servers')) OR s.id=?)) ORDER BY s.id LIMIT 501`, s.now().Add(-6*time.Hour).UnixMilli(), s.now().UnixMilli(), role, record, p.server)
	if err != nil {
		fail(503, "unavailable")
		return
	}
	defer rows.Close()
	cards := []serverCard{}
	for rows.Next() {
		var card serverCard
		var id, volume, bindings string
		var port sql.NullInt64
		var exposure sql.NullString
		if rows.Scan(&card.ID, &card.Game, &id, &volume, &card.Name, &card.Version, &bindings, &card.Heap, &card.Scheduled, &port, &card.Capacity, &exposure, &card.BackupAt, &card.Update) != nil || len(cards) >= 500 || len(card.Name) > 512 || len(card.Version) > 256 {
			fail(503, "inventory_invalid")
			return
		}
		if p.permits("local", card.ID, "read") {
			card.reading = s.live.get(identity{card.ID, card.Game, id, volume})
			can := func(action string) bool { return p.permits("local", card.ID, action) }
			if can("logs") {
				card.Diagnosis, card.Loop = diagnose(card.reading)
				card.PortCheck = can("network") && card.Diagnosis == "port" && port.Valid && port.Int64 >= 1024 && port.Int64 <= 65535
			}
			if !can("console") {
				card.Console = nil
				card.Truncated = false
			}
			if !can("files") {
				card.Files = nil
			}
			if !can("mods") {
				card.Extensions = nil
			}
			if !can("backup") {
				card.BackupAt = nil
			}
			if !can("players") {
				card.Players = nil
				card.Capacity = nil
			}
			if !can("control") {
				card.Scheduled = nil
				card.Heap = nil
			}
			if !can("logs") {
				card.History = nil
				card.Dropped = 0
			}
			if can("network") && card.Game != "database" && card.Game != "software" {
				var ports []cardBinding
				if json.Unmarshal([]byte(bindings), &ports) == nil {
					card.endpoints(port, exposure.String, ports, relay)
					card.EditRelay = role == "owner" && exposure.String == "playit" && len(card.Connections) > 0
				}
			}
			cards = append(cards, card)
		}
	}
	if rows.Err() != nil {
		fail(503, "unavailable")
		return
	}
	result := map[string]any{"servers": cards, "requestId": request, "canReview": role == "owner"}
	if role == "owner" && s.localTrial != "" && len(cards) == 0 {
		var count int
		if tx.QueryRow("SELECT count(*) FROM settings WHERE k=?", s.localTrial).Scan(&count) == nil && count == 0 {
			result["localTrial"] = true
		}
	}
	json.NewEncoder(w).Encode(result)
}
