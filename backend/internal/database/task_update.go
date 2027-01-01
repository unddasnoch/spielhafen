package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	"regexp"
	"time"
)

// Each generation pairs an immutable artifact with its own writable data.
// The old generation remains fenced and unchanged until rollback or release.
type Generation struct{ Version, Image, Data string }
type UpdatePlan struct {
	Kind, Provider       string
	Old, Next            Generation
	From, Until          time.Time
	Warning              time.Duration
	Compatible, Verified bool
	// Provider-defined release order; version strings may be non-numeric.
	CurrentRevision, TargetRevision uint64
}
type UpdateState struct {
	Active                     Generation
	Backup                     string
	Warned                     time.Time
	Staged, Healthy, Confirmed bool
}

// All mutations are idempotent by task ID. Stage copies data before migrating.
// Activate and Revert switch the entire generation under the target lease.
type UpdateDriver interface {
	Plan(context.Context, Task) (UpdatePlan, error)
	Inspect(context.Context, string, UpdatePlan) (UpdateState, error)
	Warn(context.Context, string, UpdatePlan) error
	Backup(context.Context, string, UpdatePlan) error
	Stage(context.Context, string, UpdatePlan) error
	Activate(context.Context, string, UpdatePlan) error
	Probe(context.Context, string, Generation) error
	Confirm(context.Context, string, UpdatePlan) error
	Revert(context.Context, string, UpdatePlan) error
}
type UpdateExecutor struct {
	Queue                      *Queue
	Panel, Game, Mod, Software UpdateDriver
}

func (x UpdateExecutor) driver(kind string) UpdateDriver {
	switch kind {
	case "panel":
		return x.Panel
	case "game":
		return x.Game
	case "mod":
		return x.Mod
	case "software":
		return x.Software
	}
	return nil
}

var updateName = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,127}$`)

func (p UpdatePlan) valid(t Task) bool {
	if p.CurrentRevision == 0 || p.TargetRevision <= p.CurrentRevision {
		return false
	}
	for _, g := range []Generation{p.Old, p.Next} {
		if !validDigest(g.Image) || !updateName.MatchString(g.Version) || uuid.Validate(g.Data) != nil {
			return false
		}
	}
	return p.Next.Image == t.Spec.Image && p.Old.Image != p.Next.Image && p.Old.Data != p.Next.Data && p.Old.Version != p.Next.Version && p.Verified && p.Compatible && updateName.MatchString(p.Provider) && p.Warning >= 0 && p.Warning <= 24*time.Hour && (p.Kind != "game" && p.Kind != "mod" || p.Warning > 0) && p.From.Before(p.Until) && p.Warning < p.Until.Sub(p.From)
}
func (x UpdateExecutor) Observe(ctx context.Context, t Task) Outcome { return x.run(ctx, t, false) }
func (x UpdateExecutor) Apply(ctx context.Context, t Task, _ func(int64) error) Outcome {
	return x.run(ctx, t, true)
}
func (x UpdateExecutor) run(ctx context.Context, t Task, apply bool) Outcome {
	if x.Queue == nil || t.Spec.Kind != "update" || t.Spec.Host != "local" || len(t.Spec.Path) < 2 {
		return Uncertain
	}
	db := x.Queue.db
	var raw string
	err := db.QueryRowContext(ctx, "SELECT plan FROM task_plans WHERE id=?", t.ID).Scan(&raw)
	var p UpdatePlan
	if errors.Is(err, sql.ErrNoRows) {
		if t.Phase == "rollback" {
			return Complete
		}
		if t.Phase != "checking" {
			return Uncertain
		}
		if !apply {
			return Needed
		}
		// Path is a logical lock namespace, never an executable or a download URL.
		driver := x.driver(t.Spec.Path[1:])
		if driver == nil {
			return Broken
		}
		p, err = driver.Plan(ctx, t)
		if err != nil || "/"+p.Kind != t.Spec.Path || !p.valid(t) {
			return Broken
		}
		data, e := json.Marshal(p)
		if e != nil {
			return Broken
		}
		tx, e := db.BeginTx(ctx, nil)
		if e != nil {
			return Uncertain
		}
		defer tx.Rollback()
		if _, e = tx.Exec("INSERT INTO task_plans VALUES(?,?)", t.ID, string(data)); e != nil {
			return Uncertain
		}
		if _, e = tx.Exec("INSERT INTO update_pins(job,image,target) VALUES(?,?,?)", t.ID, p.Old.Image, p.Next.Image); e != nil {
			return Uncertain
		}
		if tx.Commit() != nil {
			return Uncertain
		}
		return Complete
	}
	if err != nil || json.Unmarshal([]byte(raw), &p) != nil || !p.valid(t) || "/"+p.Kind != t.Spec.Path {
		return Uncertain
	}
	d := x.driver(p.Kind)
	if d == nil {
		return Uncertain
	}
	s, e := d.Inspect(ctx, t.ID, p)
	if e != nil || s.Active != p.Old && s.Active != p.Next {
		return Uncertain
	}
	if t.Phase == "rollback" {
		if s.Active == p.Old && (s.Confirmed || s.Backup == "" && s.Warned.IsZero()) && d.Probe(ctx, t.ID, p.Old) == nil {
			return Complete
		}
		if !apply {
			return Needed
		}
		if d.Revert(ctx, t.ID, p) != nil {
			return Uncertain
		}
		return Complete
	}
	if t.Phase == "checking" {
		if s.Active != p.Old {
			return Uncertain
		}
		return Complete
	}
	if s.Active == p.Next {
		if !s.Staged || !s.Healthy || d.Probe(ctx, t.ID, p.Next) != nil {
			return Broken
		}
		if s.Confirmed {
			return Complete
		}
		if !apply {
			return Needed
		}
		if d.Confirm(ctx, t.ID, p) != nil {
			return Broken
		}
		return Complete
	}
	if t.Phase != "running" {
		return Broken
	}
	now := x.Queue.now()
	if now.Before(p.From) {
		return Window
	}
	if !now.Before(p.Until) {
		return Broken
	}
	if !apply {
		return Needed
	}
	if p.Warning > 0 {
		if s.Warned.IsZero() {
			if d.Warn(ctx, t.ID, p) != nil {
				return Broken
			}
			return Window
		}
		if s.Warned.Before(p.From) || s.Warned.After(now) {
			return Broken
		}
		if now.Before(s.Warned.Add(p.Warning)) {
			return Window
		}
	}
	if s.Backup == "" {
		if d.Backup(ctx, t.ID, p) != nil {
			return Broken
		}
		s, e = d.Inspect(ctx, t.ID, p)
		if e != nil || s.Active != p.Old {
			return Uncertain
		}
	}
	if uuid.Validate(s.Backup) != nil {
		return Broken
	}
	result, e := db.ExecContext(ctx, "UPDATE update_pins SET backup=? WHERE job=? AND (backup='' OR backup=?)", s.Backup, t.ID, s.Backup)
	if e != nil {
		return Uncertain
	}
	if n, _ := result.RowsAffected(); n != 1 {
		return Uncertain
	}
	backup := s.Backup
	if !s.Staged && d.Stage(ctx, t.ID, p) != nil {
		return Broken
	}
	s, e = d.Inspect(ctx, t.ID, p)
	if e != nil || !s.Staged || s.Backup != backup || s.Active != p.Old || !x.Queue.now().Before(p.Until) {
		return Broken
	}
	var current int
	if db.QueryRowContext(ctx, "SELECT count(*) FROM tasks WHERE id=? AND revision=? AND command=''", t.ID, t.Revision).Scan(&current) != nil || current != 1 {
		return Broken
	}
	if d.Activate(ctx, t.ID, p) != nil {
		return Broken
	}
	s, e = d.Inspect(ctx, t.ID, p)
	if e != nil || s.Active != p.Next || !s.Healthy || d.Probe(ctx, t.ID, p.Next) != nil {
		return Broken
	}
	if d.Confirm(ctx, t.ID, p) != nil {
		return Broken
	}
	return Complete
}
