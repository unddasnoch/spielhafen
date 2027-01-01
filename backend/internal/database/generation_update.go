package database

import (
	"context"
	"encoding/json"
	"github.com/google/uuid"
	"os"
	"path/filepath"
	"time"
)

// GenerationDriver runs outside the replaced process under an exclusive
// deployment lease. The journal lives outside both database generations.
// Launch reconciles the actual process with the durable selection on restart.
type GenerationDriver struct {
	Root        string
	Resolve     func(context.Context, Task) (UpdatePlan, error)
	Notify      func(context.Context, string, time.Duration) error
	Snapshot    func(context.Context, string, Generation) (string, error)
	MigrateCopy func(context.Context, string, Generation, Generation) error
	Launch      func(context.Context, Generation) error
	Check       func(context.Context, Generation) error
	Now         func() time.Time
}
type selection struct {
	Job string
	UpdateState
}

func (d GenerationDriver) read() (selection, error) {
	var v selection
	file := filepath.Join(d.Root, "selection.json")
	if size, e := regular(file); e != nil || size > 16384 {
		return v, ErrInvalid
	}
	raw, e := os.ReadFile(file)
	if e != nil {
		return v, e
	}
	return v, json.Unmarshal(raw, &v)
}
func (d GenerationDriver) write(v selection) error {
	raw, e := json.Marshal(v)
	if e != nil {
		return e
	}
	f, e := os.CreateTemp(d.Root, ".update-")
	if e != nil {
		return e
	}
	defer os.Remove(f.Name())
	_, e = f.Write(raw)
	if e == nil {
		e = f.Sync()
	}
	if x := f.Close(); e == nil {
		e = x
	}
	if e != nil {
		return e
	}
	if e = os.Rename(f.Name(), filepath.Join(d.Root, "selection.json")); e != nil {
		return e
	}
	return syncDir(d.Root)
}
func (d GenerationDriver) Plan(ctx context.Context, t Task) (UpdatePlan, error) {
	if d.Resolve == nil || d.Check == nil || d.Snapshot == nil || d.Launch == nil || d.MigrateCopy == nil || d.Now == nil || !filepath.IsAbs(d.Root) {
		return UpdatePlan{}, ErrInvalid
	}
	return d.Resolve(ctx, t)
}
func (d GenerationDriver) Inspect(ctx context.Context, id string, p UpdatePlan) (UpdateState, error) {
	v, e := d.read()
	if e != nil {
		return UpdateState{}, e
	}
	if v.Job != id {
		if v.Active != p.Old || !v.Confirmed {
			return UpdateState{}, ErrConflict
		}
		return UpdateState{Active: v.Active}, nil
	}
	return v.UpdateState, nil
}
func (d GenerationDriver) Warn(ctx context.Context, id string, p UpdatePlan) error {
	s, e := d.Inspect(ctx, id, p)
	if e != nil || s.Active != p.Old || d.Notify == nil {
		return ErrConflict
	}
	if e = d.Notify(ctx, id, p.Warning); e != nil {
		return e
	}
	s.Warned = d.Now()
	return d.write(selection{id, s})
}
func (d GenerationDriver) Backup(ctx context.Context, id string, p UpdatePlan) error {
	s, e := d.Inspect(ctx, id, p)
	if e != nil || s.Active != p.Old {
		return ErrConflict
	}
	s.Backup, e = d.Snapshot(ctx, id, p.Old)
	if e != nil || uuid.Validate(s.Backup) != nil {
		return ErrInvalid
	}
	return d.write(selection{id, s})
}
func (d GenerationDriver) Stage(ctx context.Context, id string, p UpdatePlan) error {
	s, e := d.Inspect(ctx, id, p)
	if e != nil || s.Active != p.Old || s.Backup == "" {
		return ErrConflict
	}
	if e = d.MigrateCopy(ctx, id, p.Old, p.Next); e != nil {
		return e
	}
	s.Staged = true
	return d.write(selection{id, s})
}
func (d GenerationDriver) Activate(ctx context.Context, id string, p UpdatePlan) error {
	s, e := d.Inspect(ctx, id, p)
	if e != nil || !s.Staged || s.Active != p.Old {
		return ErrConflict
	}
	s.Active = p.Next
	if e = d.write(selection{id, s}); e != nil {
		return e
	}
	if e = d.Launch(ctx, p.Next); e != nil {
		return e
	}
	if e = d.Check(ctx, p.Next); e != nil {
		return e
	}
	s.Healthy = true
	return d.write(selection{id, s})
}
func (d GenerationDriver) Probe(ctx context.Context, _ string, g Generation) error {
	return d.Check(ctx, g)
}
func (d GenerationDriver) Confirm(ctx context.Context, id string, p UpdatePlan) error {
	s, e := d.Inspect(ctx, id, p)
	if e != nil || !s.Healthy || s.Active != p.Next {
		return ErrConflict
	}
	if e = d.Check(ctx, p.Next); e != nil {
		return e
	}
	s.Confirmed = true
	return d.write(selection{id, s})
}
func (d GenerationDriver) Revert(ctx context.Context, id string, p UpdatePlan) error {
	s, e := d.Inspect(ctx, id, p)
	if e != nil {
		return e
	}
	s.Active = p.Old
	s.Healthy = false
	s.Confirmed = false
	if e = d.write(selection{id, s}); e != nil {
		return e
	}
	if e = d.Launch(ctx, p.Old); e != nil {
		return e
	}
	if e = d.Check(ctx, p.Old); e != nil {
		return e
	}
	s.Healthy = true
	s.Confirmed = true
	return d.write(selection{id, s})
}
