package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
)

// For pre-mounted, independently verified stores only. No path is accepted
// from the network. The inactive side stays fenced even after cutover.
func (s *Security) bothStopped(tx *sql.Tx, a, b string) bool {
	var n int
	now := s.now().UnixMilli()
	return tx.QueryRow(`SELECT count(*) FROM fleet f WHERE host IN (?,?) AND revoked=0 AND pairing IS NULL AND state='stopped' AND seen BETWEEN ? AND ?
 AND NOT EXISTS(SELECT 1 FROM fleet_jobs j WHERE j.host=f.host AND phase IN ('queued','sent','uncertain'))`, a, b, now-15000, now).Scan(&n) == nil && n == 2
}
func (s *Security) PlanFleetMove(ctx context.Context, source, destination string, a, b *storage.Store) (string, error) {
	if a == nil || b == nil || source == destination {
		return "", ErrInvalid
	}
	plan, e := storage.Plan(a, b)
	if e != nil {
		return "", e
	}
	tx, e := s.db.BeginTx(ctx, nil)
	if e != nil {
		return "", e
	}
	defer tx.Rollback()
	if !s.bothStopped(tx, source, destination) {
		return "", ErrBusy
	}
	var n int
	if tx.QueryRow(`SELECT count(*) FROM fleet_moves WHERE source IN (?,?) OR destination IN (?,?)`, source, destination, source, destination).Scan(&n) != nil || n != 0 {
		return "", ErrBusy
	}
	raw, e := json.Marshal(plan)
	if e != nil {
		return "", e
	}
	id := uuid.NewString()
	if _, e = tx.Exec("INSERT INTO fleet_moves VALUES(?,?,?,?,'copying')", id, source, destination, string(raw)); e != nil {
		return "", e
	}
	return id, tx.Commit()
}
func (s *Security) SwitchFleetMove(ctx context.Context, id string, a, b *storage.Store, back bool) error {
	if a == nil || b == nil {
		return ErrInvalid
	}
	var plan storage.Move
	var raw, src, dst, phase string
	if s.db.QueryRowContext(ctx, "SELECT source,destination,plan,phase FROM fleet_moves WHERE id=?", id).Scan(&src, &dst, &raw, &phase) != nil || json.Unmarshal([]byte(raw), &plan) != nil {
		return ErrInvalid
	}
	if back && phase != "destination" || !back && phase != "copying" && phase != "source" {
		return ErrConflict
	}
	if phase == "copying" {
		check := func(_ int64) error {
			tx, e := s.db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
			if e != nil {
				return e
			}
			defer tx.Rollback()
			if !s.bothStopped(tx, src, dst) {
				return ErrBusy
			}
			return nil
		}
		if e := check(0); e != nil {
			return e
		}
		if e := plan.CopyTracked(ctx, a, b, check); e != nil {
			return e
		}
	}
	return plan.Switch(a, b, back, func(_, _ storage.Binding) error {
		tx, e := s.db.BeginTx(ctx, nil)
		if e != nil {
			return e
		}
		defer tx.Rollback()
		if !s.bothStopped(tx, src, dst) {
			return ErrBusy
		}
		next := "destination"
		if back {
			next = "source"
		}
		res, e := tx.Exec("UPDATE fleet_moves SET phase=? WHERE id=? AND phase=?", next, id, phase)
		if e != nil {
			return e
		}
		if n, _ := res.RowsAffected(); n != 1 {
			return ErrConflict
		}
		return tx.Commit()
	})
}
