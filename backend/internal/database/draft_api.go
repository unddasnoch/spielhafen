package database

import (
	"database/sql"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"github.com/unddasnoch/spielhafen/backend/internal/registry"
	"io"
	"net/http"
	"net/netip"
	"strings"
)

type editorDraft struct {
	Port    int               `json:"port"`
	Name    string            `json:"name"`
	Variant string            `json:"variant"`
	Mode    string            `json:"mode"`
	Values  map[string]string `json:"values"`
	Enabled []string          `json:"enabled"`
}

// Drafts are scoped to a signed-in owner. Secrets never enter the stored
// record, even when a client supplies them in the ordinary options map.
func (s *Security) Draft(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	id := uuid.NewString()
	w.Header().Set("X-Request-ID", id)
	fail := func(status int, code string) {
		w.WriteHeader(status)
		json.NewEncoder(w).Encode(map[string]string{"code": code, "requestId": id})
	}
	c, e := r.Cookie("__Host-session")
	if e != nil || c.Value == "" || r.Method != "POST" || r.URL.Path != "/api/v2/draft" || r.URL.RawQuery != "" || r.TLS == nil || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin || r.Header.Get("Content-Type") != "application/json" {
		fail(403, "denied")
		return
	}
	var b struct {
		Operation, Game string
		Revision        int
		editorDraft
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 131072))
	dec.DisallowUnknownFields()
	if dec.Decode(&b) != nil || dec.Decode(new(any)) != io.EOF {
		fail(400, "invalid")
		return
	}
	tx, e := s.db.BeginTx(r.Context(), nil)
	if e != nil {
		fail(503, "unavailable")
		return
	}
	defer tx.Rollback()
	var account, csrf string
	if tx.QueryRow(`SELECT a.id,s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE a.role='owner' AND s.id=? AND revoked=0 AND expires>?`, sum(c.Value), s.now().UnixMilli()).Scan(&account, &csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
		fail(403, "denied")
		return
	}
	idx, e := registry.Load()
	if e != nil {
		fail(503, "unavailable")
		return
	}
	for _, g := range idx.Games {
		if g.ID != b.Game {
			continue
		}
		var raw string
		var rev int
		var d editorDraft
		e = tx.QueryRow("SELECT revision,record FROM config_drafts WHERE account=? AND game=?", account, g.ID).Scan(&rev, &raw)
		if e != nil && e != sql.ErrNoRows {
			fail(503, "unavailable")
			return
		}
		switch b.Operation {
		case "read":
			if rev > 0 {
				var old registry.Draft
				if json.Unmarshal([]byte(raw), &d) != nil || json.Unmarshal([]byte(raw), &old) != nil {
					fail(400, "invalid")
					return
				}
				for _, key := range old.Missing {
					if !strings.HasPrefix(key, "requirement:") {
						d.Enabled = append(d.Enabled, key)
					}
				}
			}
		case "save", "reset":
			if b.Revision != rev {
				fail(409, "conflict")
				return
			}
			if b.Operation == "save" {
				d = b.editorDraft
			}
		default:
			fail(400, "invalid")
			return
		}
		if d.Mode == "" {
			d.Mode = "network"
		}
		if d.Mode != "network" && d.Mode != "playit" || len(d.Name) > 160 || strings.ContainsAny(d.Name, "\r\n\x00") {
			fail(400, "invalid")
			return
		}
		valid := false
		for _, v := range g.Variants {
			var name string
			if json.Unmarshal(v, &name) != nil {
				var item struct{ ID string }
				if json.Unmarshal(v, &item) != nil {
					continue
				}
				name = item.ID
			}
			if d.Variant == "" {
				d.Variant = name
			}
			if d.Variant == name {
				valid = true
			}
		}
		if d.Port != 0 {
			rules, err := network.Rules(g.ID, false)
			if err != nil {
				fail(400, "invalid")
				return
			}
			if _, err := network.Expand(d.Port, netip.IPv4Unspecified(), rules); err != nil {
				fail(400, "invalid")
				return
			}
		}
		clean, e := g.Restore(1, d.Values, d.Enabled)
		if !valid || e != nil {
			fail(400, "invalid")
			return
		}
		if b.Operation != "read" {
			data, _ := json.Marshal(struct {
				registry.Draft
				Name, Variant, Mode string
				Port                int
			}{clean, d.Name, d.Variant, d.Mode, d.Port})
			result, e := tx.Exec(`INSERT INTO config_drafts VALUES(?,?,1,?) ON CONFLICT(account,game) DO UPDATE SET revision=revision+1,record=excluded.record WHERE revision=?`, account, g.ID, string(data), rev)
			if e != nil {
				fail(409, "conflict")
				return
			}
			if n, _ := result.RowsAffected(); n != 1 {
				fail(409, "conflict")
				return
			}
			rev++
		}
		if tx.Commit() != nil {
			fail(503, "unavailable")
			return
		}
		if clean.Missing == nil {
			clean.Missing = []string{}
		}
		json.NewEncoder(w).Encode(map[string]any{"requestId": id, "revision": rev, "values": clean.Values, "missing": clean.Missing, "name": d.Name, "variant": d.Variant, "mode": d.Mode, "port": d.Port})
		return
	}
	fail(400, "invalid")
}
