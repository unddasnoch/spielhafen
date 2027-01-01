package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"net/http"
	"strings"
	"time"
)

type Resource struct {
	ID, Owner, Kind, Tag, State string
	KeepUntil                   int64
}
type Candidate struct {
	Resource
	Reason string
	Bytes  *int64
}
type CleanupInventory interface {
	Usage(context.Context) (map[string]engine.ImageUsage, error)
	RemoveOwned(context.Context, string, string, string) error
}

// Only immutable image artifacts may enter the cleanup journal. Install
// and build entries describe task-owned images, never host paths or volumes.
func (q *Queue) RecordResource(ctx context.Context, r Resource) error {
	if uuid.Validate(r.Owner) != nil || !strings.HasPrefix(r.ID, "sha256:") || !validDigest(r.ID[7:]) || !strings.HasPrefix(r.Tag, "spielhafen-") || len(r.Tag) > 200 || strings.ContainsAny(r.Tag, "/ @\r\n") || r.State == "removed" {
		return ErrInvalid
	}
	res, e := q.db.ExecContext(ctx, `INSERT INTO resource_journal(id,owner,kind,tag,keep_until,state) VALUES(?,?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET state=excluded.state,keep_until=max(resource_journal.keep_until,excluded.keep_until)
 WHERE owner=excluded.owner AND tag=excluded.tag AND kind=excluded.kind AND resource_journal.state<>'removed'`, r.ID, r.Owner, r.Kind, r.Tag, r.KeepUntil, r.State)
	if e != nil {
		return e
	}
	if n, _ := res.RowsAffected(); n != 1 {
		return ErrConflict
	}
	return nil
}
func (q *Queue) Review(ctx context.Context, inv CleanupInventory, remove bool) ([]Candidate, error) {
	if inv == nil {
		return nil, ErrInvalid
	}
	tx, e := q.db.BeginTx(ctx, &sql.TxOptions{})
	if e != nil {
		return nil, e
	}
	defer tx.Rollback()
	now := q.now().UnixMilli()
	if remove {
		if _, e = tx.Exec("UPDATE resource_journal SET reviewed=? WHERE state<>'removed'", now); e != nil {
			return nil, e
		}
	}
	usage, e := inv.Usage(ctx)
	if e != nil {
		return nil, e
	}
	rows, e := tx.Query(`SELECT id,owner,kind,tag,state,keep_until,EXISTS(SELECT 1 FROM update_pins WHERE released=0 AND (id='sha256:'||image OR id='sha256:'||target)),EXISTS(SELECT 1 FROM task_locks WHERE resource='image:'||substr(id,8)) FROM resource_journal WHERE state<>'removed' ORDER BY id`)
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	out := []Candidate{}
	for rows.Next() {
		var c Candidate
		var pin, locked bool
		if e = rows.Scan(&c.ID, &c.Owner, &c.Kind, &c.Tag, &c.State, &c.KeepUntil, &pin, &locked); e != nil {
			return nil, e
		}
		i, ok := usage[c.ID]
		switch {
		case !ok:
			c.Reason = "missing"
		case i.ID != c.ID || i.Owner != c.Owner:
			c.Reason = "ownership"
		case len(i.Tags) != 1 || i.Tags[0] != c.Tag:
			c.Reason = "tags"
		case i.References != 0:
			c.Reason = "referenced"
		case pin:
			c.Reason = "rollback"
		case locked:
			c.Reason = "busy"
		case c.State == "active":
			c.Reason = "active"
		case c.KeepUntil > now:
			c.Reason = "retention"
		default:
			if i.Shared >= 0 && i.Size >= i.Shared {
				n := i.Size - i.Shared
				c.Bytes = &n
			}
		}
		out = append(out, c)
	}
	if e = rows.Err(); e != nil {
		return nil, e
	}
	if !remove {
		return out, nil
	}
	for j := range out {
		c := &out[j]
		if remove && c.Reason == "" {
			if inv.RemoveOwned(ctx, c.ID, c.Owner, c.Tag) != nil {
				c.Reason = "changed"
				c.Bytes = nil
			} else {
				c.State = "removed"
			}
		}
		if _, e = tx.Exec("UPDATE resource_journal SET state=?,bytes=? WHERE id=?", c.State, c.Bytes, c.ID); e != nil {
			return nil, e
		}
	}
	return out, tx.Commit()
}

func (s *Security) CleanupPreview(inv CleanupInventory) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		id := uuid.NewString()
		w.Header().Set("X-Request-ID", id)
		fail := func(status int, code string) {
			w.WriteHeader(status)
			json.NewEncoder(w).Encode(map[string]string{"code": code, "requestId": id})
		}
		cookie, e := r.Cookie("__Host-session")
		if e != nil || cookie.Value == "" || r.Method != "GET" || r.URL.Path != "/api/v2/cleanup" || r.URL.RawQuery != "" || r.TLS == nil || "https://"+r.Host != s.origin || r.Header.Get("Origin") != "" && r.Header.Get("Origin") != s.origin {
			fail(403, "forbidden")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		allowed := func() bool {
			var role string
			return s.db.QueryRowContext(ctx, `SELECT a.role FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE s.id=? AND revoked=0 AND expires>?`, sum(cookie.Value), s.now().UnixMilli()).Scan(&role) == nil && role == "owner"
		}
		if !allowed() {
			fail(403, "forbidden")
			return
		}
		q := Queue{db: s.db, now: s.now}
		items, e := q.Review(ctx, inv, false)
		if e != nil {
			fail(503, "unavailable")
			return
		}
		if !allowed() {
			fail(403, "forbidden")
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"items": items, "requestId": id})
	}
}
func (q *Queue) Sweep(ctx context.Context, inv CleanupInventory, events <-chan Resource) error {
	tick := time.NewTicker(time.Hour)
	defer tick.Stop()
	for {
		if _, e := q.Review(ctx, inv, true); e != nil {
			return e
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-tick.C:
		case r, ok := <-events:
			if !ok {
				return nil
			}
			if e := q.RecordResource(ctx, r); e != nil {
				return e
			}
		}
	}
}
