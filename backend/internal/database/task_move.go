package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
)

// A resolver rechecks stopped state and returns owned roots under a stable
// lease, even after restart. The caller provides a target reserved for this job.
type MoveExecutor struct {
	Queue   *Queue
	Resolve func(context.Context, Task) (from, to *storage.Store, release func(), err error)
}

func (m MoveExecutor) Observe(ctx context.Context, j Task) Outcome {
	return m.execute(ctx, j, false, nil)
}
func (m MoveExecutor) Apply(ctx context.Context, j Task, progress func(int64) error) Outcome {
	return m.execute(ctx, j, true, progress)
}
func (m MoveExecutor) execute(ctx context.Context, j Task, apply bool, progress func(int64) error) Outcome {
	if j.Spec.Kind != "move" || j.Spec.Host != "local" || m.Resolve == nil || m.Queue == nil {
		return Uncertain
	}
	db := m.Queue.db
	var active string
	if db.QueryRowContext(ctx, "SELECT volume FROM storage WHERE server_id=? AND host_id='local'", j.Spec.Server).Scan(&active) != nil {
		return Uncertain
	}
	var raw string
	var plan storage.Move
	err := db.QueryRowContext(ctx, "SELECT plan FROM task_plans WHERE id=?", j.ID).Scan(&raw)
	if err == sql.ErrNoRows {
		if j.Phase == "rollback" {
			return Complete
		}
		if j.Phase != "checking" {
			return Uncertain
		}
		if !apply {
			return Needed
		}
	} else if err != nil || json.Unmarshal([]byte(raw), &plan) != nil || plan.Source.Owner != j.Spec.Server || plan.Destination.Owner != j.Spec.Server {
		return Uncertain
	}
	a, b, release, e := m.Resolve(ctx, j)
	if release != nil {
		defer release()
	}
	if e != nil || release == nil || a == nil || b == nil {
		return Uncertain
	}
	switch j.Phase {
	case "checking":
		if raw != "" {
			if active == plan.Source.Volume {
				return Complete
			}
			return Uncertain
		}
		plan, e = storage.Plan(a, b)
		if e != nil || plan.Source.Owner != j.Spec.Server || plan.Source.Volume != active || plan.Destination.Group == "backups" {
			return Uncertain
		}
		encoded, _ := json.Marshal(plan)
		if _, e = db.ExecContext(ctx, "INSERT INTO task_plans VALUES(?,?)", j.ID, string(encoded)); e != nil {
			return Uncertain
		}
		return Complete
	case "verifying":
		if active == plan.Destination.Volume && plan.Verify(a, b) == nil {
			return Complete
		}
		return Uncertain
	case "rollback", "running":
		back := j.Phase == "rollback"
		if back && active == plan.Source.Volume {
			return Complete
		}
		if !back && active == plan.Destination.Volume {
			if plan.Verify(a, b) == nil {
				return Complete
			}
			return Uncertain
		}
		if back && active != plan.Destination.Volume || !back && active != plan.Source.Volume {
			return Uncertain
		}
		if !apply {
			return Needed
		}
		if !back {
			e = plan.CopyTracked(ctx, a, b, progress)
			if errors.Is(e, storage.ErrSpace) {
				return Capacity
			}
			if e != nil {
				return Uncertain
			}
		}
		e = plan.Switch(a, b, back, func(from, to storage.Binding) error {
			result, err := db.ExecContext(ctx, `UPDATE storage SET volume=? WHERE server_id=? AND volume=? AND host_id='local'
 AND EXISTS(SELECT 1 FROM tasks WHERE id=? AND revision=? AND command='')`, to.Volume, j.Spec.Server, from.Volume, j.ID, j.Revision)
			if err != nil {
				return err
			}
			if n, _ := result.RowsAffected(); n != 1 {
				return ErrConflict
			}
			return nil
		})
		if e == nil {
			return Complete
		}
	}
	return Uncertain
}
