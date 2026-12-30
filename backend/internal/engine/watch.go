package engine

import (
	"context"
	"github.com/moby/moby/api/types/events"
	"github.com/moby/moby/client"
	"time"
)

type Status struct {
	State string
	OOM   bool
}

func (e *Engine) Status(id string) Status {
	e.mu.RLock()
	defer e.mu.RUnlock()
	if !e.online {
		return Status{State: "unknown"}
	}
	if s, ok := e.state[id]; ok {
		return s
	}
	return Status{State: "missing"}
}
func (e *Engine) offline() { e.mu.Lock(); e.online = false; e.mu.Unlock() }
func (e *Engine) sync(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	list, err := e.cli.ContainerList(ctx, client.ContainerListOptions{All: true, Filters: client.Filters{}.Add("label", label)})
	if err != nil {
		return err
	}
	next := map[string]Status{}
	for _, c := range list.Items {
		r, err := e.cli.ContainerInspect(ctx, c.ID, client.ContainerInspectOptions{})
		if err != nil {
			return err
		}
		t := Target{c.Labels[label], c.ID, c.ImageID}
		if !matches(t, r.Container) {
			next[c.ID] = Status{State: "conflict"}
			continue
		}
		state := r.Container.State
		next[c.ID] = Status{string(state.Status), state.OOMKilled}
	}
	e.mu.Lock()
	e.state = next
	e.online = true
	e.mu.Unlock()
	return nil
}

type eventID struct {
	id     string
	action events.Action
	at     int64
}
type recent struct {
	ring  [256]eventID
	index int
}

func (d *recent) accept(m events.Message) bool {
	if m.Type != events.ContainerEventType || m.Actor.Attributes[label] == "" {
		return false
	}
	k := eventID{m.Actor.ID, m.Action, m.TimeNano}
	for _, old := range d.ring {
		if k == old {
			return false
		}
	}
	d.ring[d.index] = k
	d.index = (d.index + 1) % len(d.ring)
	return true
}
func (e *Engine) stream(ctx context.Context, d *recent) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	stream := e.cli.Events(ctx, client.EventsListOptions{Filters: client.Filters{}.Add("type", "container").Add("label", label)})
	if err := e.sync(ctx); err != nil {
		return err
	}
	tick := time.NewTicker(30 * time.Second)
	defer tick.Stop()
	heartbeat := time.NewTicker(5 * time.Second)
	defer heartbeat.Stop()
	var pending <-chan time.Time
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-stream.Err:
			return unavailable
		case <-heartbeat.C:
			if !e.Ping(ctx) {
				return unavailable
			}
			continue
		case m, ok := <-stream.Messages:
			if !ok {
				return unavailable
			}
			if d.accept(m) && pending == nil {
				pending = time.After(100 * time.Millisecond)
			}
			continue
		case <-tick.C:
		case <-pending:
			pending = nil
		}
		if err := e.sync(ctx); err != nil {
			return err
		}
	}
}

// Observe only. Losing the stream never implies that containers were deleted.
func (e *Engine) Watch(ctx context.Context) {
	var d recent
	for ctx.Err() == nil {
		_ = e.stream(ctx, &d)
		e.offline()
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Second):
		}
	}
}
