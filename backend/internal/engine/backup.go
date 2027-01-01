package engine

import (
	"context"
	"time"

	"github.com/moby/moby/client"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
)

// BackupTarget is used under a server lease. Flush is an optional trusted
// game adapter. Java launchers may report 143 after a clean SIGTERM.
type BackupTarget struct {
	Engine *Engine
	Target Target
	Store  *storage.Store
	Flush  func(context.Context) error
	Java   bool
}

func (b BackupTarget) Running(ctx context.Context) (bool, error) {
	if b.Engine == nil {
		return false, conflict
	}
	c, e := b.Engine.inspect(ctx, b.Target)
	if e != nil {
		return false, e
	}
	if c.State.Paused || c.State.Restarting || c.State.Dead {
		return false, conflict
	}
	return c.State.Running, nil
}
func (b BackupTarget) Source(ctx context.Context) (*storage.Store, error) {
	if active, e := b.Running(ctx); e != nil || active {
		return nil, conflict
	}
	binding, e := b.Store.BindingFor(b.Target.Owner)
	if e != nil || binding.Volume != b.Target.name() {
		return nil, conflict
	}
	return b.Store, nil
}
func (b BackupTarget) SaveAndStop(ctx context.Context) error {
	if active, e := b.Running(ctx); e != nil || !active {
		return conflict
	}
	if b.Flush != nil {
		if e := b.Flush(ctx); e != nil {
			return e
		}
	}
	b.Engine.changes.Lock()
	defer b.Engine.changes.Unlock()
	if active, e := b.Running(ctx); e != nil || !active {
		return conflict
	}
	ctx, cancel := context.WithTimeout(ctx, 100*time.Second)
	defer cancel()
	seconds := 90
	if _, e := b.Engine.cli.ContainerStop(ctx, b.Target.ID, client.ContainerStopOptions{Timeout: &seconds}); e != nil {
		return e
	}
	c, e := b.Engine.inspect(ctx, b.Target)
	if e != nil || c.State.Running || c.State.OOMKilled || c.State.Status != "exited" || c.State.ExitCode != 0 && !(b.Java && c.State.ExitCode == 143) {
		return conflict
	}
	return nil
}
func (b BackupTarget) Start(ctx context.Context) error {
	if b.Engine == nil {
		return conflict
	}
	if e := b.Engine.Change(ctx, b.Target, "start", 0); e != nil {
		return e
	}
	if active, e := b.Running(ctx); e != nil || !active {
		return conflict
	}
	return nil
}
