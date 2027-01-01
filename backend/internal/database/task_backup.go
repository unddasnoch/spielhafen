package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"
	_ "time/tzdata"

	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
)

// Daily uses the local calendar day as the idempotency key. A skipped minute
// runs at the first subsequent tick. Repeated local times share one request.
type Daily struct {
	ID, Zone     string
	Hour, Minute int
}

func (q *Queue) DueBackup(ctx context.Context, s TaskSpec, d Daily, now time.Time) (string, error) {
	if s.Kind != "backup" || d.Hour < 0 || d.Hour >= 24 || d.Minute < 0 || d.Minute >= 60 || d.Zone == "" || d.Zone == "Local" {
		return "", ErrInvalid
	}
	zone, e := time.LoadLocation(d.Zone)
	if e != nil {
		return "", ErrInvalid
	}
	schedule, e := uuid.Parse(d.ID)
	if e != nil {
		return "", ErrInvalid
	}
	local := now.In(zone)
	if local.Hour()*60+local.Minute() < d.Hour*60+d.Minute {
		return "", nil
	}
	key := uuid.NewSHA1(schedule, []byte(s.Server+":"+local.Format("2006-01-02")))
	return q.Submit(ctx, key.String(), s)
}

// Runtime holds the exclusive game lease. Stop must flush game-specific
// saves if supported, then confirm the process has actually exited.
type BackupRuntime interface {
	Running(context.Context) (bool, error)
	SaveAndStop(context.Context) error
	Start(context.Context) error
	Source(context.Context) (*storage.Store, error)
}

type BackupSchedule struct {
	Task  TaskSpec
	Daily Daily
}

// RunBackupClock reads only explicitly enabled schedules. The task request
// survives scheduler restarts and prevents duplicate local-day submissions.
func (q *Queue) RunBackupClock(ctx context.Context, enabled func(context.Context) ([]BackupSchedule, error)) error {
	if enabled == nil {
		return ErrInvalid
	}
	tick := time.NewTicker(30 * time.Second)
	defer tick.Stop()
	return q.backupClock(ctx, enabled, tick.C)
}
func (q *Queue) backupClock(ctx context.Context, enabled func(context.Context) ([]BackupSchedule, error), ticks <-chan time.Time) error {
	for {
		list, err := enabled(ctx)
		if err != nil {
			return err
		}
		now := q.now()
		for _, schedule := range list {
			_, err = q.DueBackup(ctx, schedule.Task, schedule.Daily, now)
			if err != nil && !errors.Is(err, ErrBusy) {
				return err
			}
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case _, ok := <-ticks:
			if !ok {
				return nil
			}
		}
	}
}

type BackupJob struct {
	Runtime          BackupRuntime
	Repo             storage.Repository
	Variant, Version string
}
type BackupExecutor struct {
	Queue   *Queue
	Resolve func(context.Context, Task) (BackupJob, func(), error)
}
type backupPlan struct {
	Restart          bool
	Variant, Version string
	Archive          *storage.Archive
}

func (b BackupExecutor) Observe(ctx context.Context, t Task) Outcome { return b.run(ctx, t, false) }
func (b BackupExecutor) Apply(ctx context.Context, t Task, _ func(int64) error) Outcome {
	return b.run(ctx, t, true)
}
func (b BackupExecutor) run(ctx context.Context, t Task, apply bool) Outcome {
	if t.Spec.Kind != "backup" || t.Spec.Host != "local" || b.Queue == nil || b.Resolve == nil {
		return Uncertain
	}
	db := b.Queue.db
	var plan backupPlan
	var raw string
	e := db.QueryRowContext(ctx, "SELECT plan FROM task_plans WHERE id=?", t.ID).Scan(&raw)
	if e == sql.ErrNoRows && t.Phase == "rollback" {
		return Complete
	}
	if e != nil && (e != sql.ErrNoRows || t.Phase != "checking") {
		return Uncertain
	}
	if e == nil && json.Unmarshal([]byte(raw), &plan) != nil {
		return Uncertain
	}
	job, release, e := b.Resolve(ctx, t)
	if release != nil {
		defer release()
	}
	if e != nil || release == nil || job.Runtime == nil || job.Repo.Target == nil {
		return Uncertain
	}
	running, e := job.Runtime.Running(ctx)
	if e != nil {
		return Uncertain
	}
	if t.Phase == "checking" {
		if raw != "" {
			return Complete
		}
		if !apply {
			return Needed
		}
		data, _ := json.Marshal(backupPlan{Restart: running, Variant: job.Variant, Version: job.Version})
		if _, e = db.ExecContext(ctx, "INSERT INTO task_plans VALUES(?,?)", t.ID, string(data)); e != nil {
			return Uncertain
		}
		return Complete
	}
	restart := func() Outcome {
		if !plan.Restart || running {
			return Complete
		}
		if !apply {
			return Needed
		}
		if job.Runtime.Start(ctx) != nil {
			return Uncertain
		}
		return Complete
	}
	if t.Phase == "rollback" {
		return restart()
	}
	if job.Variant != plan.Variant || job.Version != plan.Version {
		return Uncertain
	}
	if plan.Archive != nil {
		a := *plan.Archive
		if a.ID != t.ID || a.Owner != t.Spec.Server {
			return Uncertain
		}
		if job.Repo.Verify(ctx, a) != nil {
			return Broken
		}
		var stored string
		e = db.QueryRowContext(ctx, "SELECT record FROM backups WHERE server_id=? AND id=?", a.Owner, a.ID).Scan(&stored)
		data, _ := json.Marshal(a)
		if e == sql.ErrNoRows {
			if !apply {
				return Needed
			}
			if _, e = db.ExecContext(ctx, "INSERT INTO backups VALUES(?,?,?)", a.Owner, a.ID, string(data)); e != nil {
				return Uncertain
			}
		} else if e != nil || stored != string(data) {
			return Uncertain
		}
		return restart()
	}
	if t.Phase != "running" {
		return Uncertain
	}
	if !apply {
		return Needed
	}
	if running {
		if !plan.Restart || job.Runtime.SaveAndStop(ctx) != nil {
			return Broken
		}
		running, e = job.Runtime.Running(ctx)
		if e != nil || running {
			return Uncertain
		}
	}
	if plan.Restart {
		defer func() {
			if running {
				return
			}
			recovery, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Minute)
			defer cancel()
			if active, err := job.Runtime.Running(recovery); err == nil && !active {
				_ = job.Runtime.Start(recovery)
			}
		}()
	}
	src, e := job.Runtime.Source(ctx)
	if e != nil {
		return Broken
	}
	binding, e := src.BindingFor(t.Spec.Server)
	if e != nil || binding.PanelRoot != t.Spec.Path {
		return Broken
	}
	_, e = job.Repo.CreateTracked(ctx, src, t.ID, "game", job.Variant, job.Version, func(a storage.Archive) error {
		plan.Archive = &a
		data, _ := json.Marshal(plan)
		result, e := db.ExecContext(ctx, "UPDATE task_plans SET plan=? WHERE id=? AND plan=?", string(data), t.ID, raw)
		if e != nil {
			return e
		}
		if n, _ := result.RowsAffected(); n != 1 {
			return ErrConflict
		}
		return nil
	})
	if e != nil {
		if errors.Is(e, storage.ErrSpace) {
			if restart() != Complete {
				return Uncertain
			}
			return Capacity
		}
		return Broken
	}
	// Publish in the catalog before restarting; recovery rechecks the digest.
	data, _ := json.Marshal(plan.Archive)
	if _, e = db.ExecContext(ctx, "INSERT INTO backups VALUES(?,?,?)", t.Spec.Server, t.ID, string(data)); e != nil {
		return Uncertain
	}
	return restart()
}

// BeforeChange fails closed: the mutating caller retains the game lease
// and receives a verified return point, never a partial backup.
func BeforeChange(ctx context.Context, job BackupJob, change func(storage.Archive) error) (err error) {
	if job.Runtime == nil || change == nil {
		return ErrInvalid
	}
	running, e := job.Runtime.Running(ctx)
	if e != nil {
		return e
	}
	if running {
		defer func() {
			recoverCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Minute)
			defer cancel()
			active, e := job.Runtime.Running(recoverCtx)
			if e == nil && !active {
				e = job.Runtime.Start(recoverCtx)
			}
			err = errors.Join(err, e)
		}()
		if e = job.Runtime.SaveAndStop(ctx); e != nil {
			return e
		}
	}
	source, e := job.Runtime.Source(ctx)
	if e != nil {
		return e
	}
	a, e := job.Repo.Create(ctx, source, uuid.NewString(), "game", job.Variant, job.Version)
	if e != nil {
		return e
	}
	if e = job.Repo.Verify(ctx, a); e != nil {
		return fmt.Errorf("backup: %w", e)
	}
	if e = ctx.Err(); e != nil {
		return e
	}
	return change(a)
}
