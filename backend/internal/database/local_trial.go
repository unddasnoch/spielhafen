package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
)

type trialEngine interface {
	Create(context.Context, engine.Target, int64) (engine.Target, error)
	Change(context.Context, engine.Target, string, int64) error
	VerifiedState(context.Context, engine.Target) string
}

// Only the host supplies the prepared volume and immutable image ID at startup.
func (s *Security) LocalTrial(e trialEngine, owner, image string) http.HandlerFunc {
	if uuid.Validate(owner) != nil || len(owner) != 36 || image == "" {
		return http.NotFound
	}
	s.localTrial = "trial:openmp:" + owner
	return func(w http.ResponseWriter, r *http.Request) {
		id := uuid.NewString()
		w.Header().Set("X-Request-ID", id)
		fail := func(status int, code string) {
			w.WriteHeader(status)
			json.NewEncoder(w).Encode(map[string]string{"code": code, "requestId": id})
		}
		c, err := r.Cookie("__Host-session")
		var input struct {
			Confirm string `json:"confirm"`
		}
		if !fleetInput(w, r, &input) || input.Confirm != "openmp-offline" || err != nil || c.Value == "" || r.URL.Path != "/api/v2/local-trial" || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin {
			fail(403, "denied")
			return
		}
		authorize := func(tx *sql.Tx) string {
			var actor, csrf string
			if tx.QueryRow(`SELECT a.id,s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE a.role='owner' AND s.id=? AND revoked=0 AND expires>?`, sum(c.Value), s.now().UnixMilli()).Scan(&actor, &csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
				return ""
			}
			return actor
		}
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		tx, err := s.db.BeginTx(ctx, nil)
		if err != nil {
			fail(503, "unavailable")
			return
		}
		defer tx.Rollback()
		actor := authorize(tx)
		if actor == "" {
			fail(403, "denied")
			return
		}
		// Persist the reservation before any effects. Interrupted attempts require review.
		var n int
		if tx.QueryRow("SELECT count(*) FROM servers").Scan(&n) != nil || n != 0 {
			fail(409, "conflict")
			return
		}
		if _, err = tx.Exec(`INSERT INTO settings(k,v) VALUES(?, '"reserved"')`, s.localTrial); err != nil || audit(tx, s.now().UnixMilli(), actor, "trial-reserved", owner) != nil || tx.Commit() != nil {
			fail(409, "conflict")
			return
		}
		target, err := e.Create(ctx, engine.Target{Owner: owner, Image: image}, 512<<20)
		if err != nil || target.ID == "" || target.Owner != owner || target.Image != image || e.VerifiedState(ctx, target) != "stopped" {
			fail(409, "conflict")
			return
		}
		record, _ := json.Marshal(map[string]string{"owner": owner, "container": target.ID, "name": "open.mp · Offline", "exposure": "isolated"})
		tx, err = s.db.BeginTx(ctx, nil)
		if err != nil {
			fail(503, "unavailable")
			return
		}
		defer tx.Rollback()
		if authorize(tx) != actor {
			fail(403, "denied")
			return
		}
		if _, err = tx.Exec(`INSERT INTO servers VALUES(?,'local','openmp',?)`, owner, string(record)); err == nil {
			_, err = tx.Exec(`INSERT INTO containers VALUES(?,'local',?)`, owner, target.ID)
		}
		if err == nil {
			_, err = tx.Exec(`INSERT INTO storage VALUES(?,'local',?)`, owner, "spielhafen-"+owner)
		}
		if err != nil || audit(tx, s.now().UnixMilli(), actor, "trial-created", owner) != nil || tx.Commit() != nil {
			fail(409, "conflict")
			return
		}
		if e.Change(ctx, target, "start", 0) != nil || e.VerifiedState(ctx, target) != "running" {
			fail(503, "unavailable")
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"requestId": id, "state": "running"})
	}
}
