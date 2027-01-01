package database

import (
	"bytes"
	"context"
	"encoding/json"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type identity struct{ Owner, Kind, ID, Volume string }
type reading struct {
	Unexpected []int64 `json:"-"`
	Locked     bool    `json:"-"`
	engine.Observation
	History []string `json:"history,omitempty"`
	Dropped int      `json:"dropped,omitempty"`
}
type monitor struct {
	sync.RWMutex
	data    map[identity]reading
	streams chan struct{}
}

func (m *monitor) put(k identity, o engine.Observation) {
	m.Lock()
	defer m.Unlock()
	old := m.data[k]
	if o.ObservedAt > 0 {
		cut := o.ObservedAt - 120000
		for len(old.Unexpected) > 0 && old.Unexpected[0] < cut {
			old.Unexpected = old.Unexpected[1:]
		}
		if (old.State == "running" || old.State == "starting") && (o.State == "failed" || o.State == "stopped" && o.Fault != "") {
			old.Unexpected = append(old.Unexpected, o.ObservedAt)
		}
		if len(old.Unexpected) >= 3 || o.State == "starting" && o.Restarts >= 3 {
			old.Locked = true
		}
		if o.State == "running" && len(old.Unexpected) == 0 && old.State == "running" && o.Restarts == old.Restarts {
			old.Locked = false
		}
	}
	if old.State == "running" && o.State == "running" && o.ObservedAt-old.ObservedAt <= 30000 {
		o.Compare(old.Observation)
	}
	if old.State != o.State {
		if len(old.History) >= 64 {
			old.History = old.History[1:]
			old.Dropped++
		}
		old.History = append(append([]string(nil), old.History...), time.Now().UTC().Format(time.RFC3339)+" "+o.State)
	}
	old.Observation = o
	m.data[k] = old
}
func (m *monitor) get(k identity) reading {
	if m != nil {
		m.RLock()
		v, ok := m.data[k]
		m.RUnlock()
		if ok {
			if time.Since(time.UnixMilli(v.ObservedAt)) > 30*time.Second {
				v.Observation = engine.Observation{State: "unknown"}
			}
			return v
		}
	}
	return reading{Observation: engine.Observation{State: "unknown"}}
}

const targets = `SELECT s.id,s.kind,c.engine_id,v.volume,s.record FROM servers s
 JOIN containers c ON c.server_id=s.id JOIN storage v ON v.server_id=s.id WHERE s.host_id='local'
 UNION ALL SELECT json_extract(j.value,'$.id'),CASE k WHEN 'software' THEN 'software' ELSE 'database' END,
 coalesce(json_extract(j.value,'$.container'),''),CASE k WHEN 'software' THEN '' ELSE 'spielhafen-db-'||json_extract(j.value,'$.id') END,j.value
 FROM settings,json_each(settings.v) j WHERE k IN ('software','independent-databases')`

func (s *Security) track(ctx context.Context, e *engine.Engine) {
	timer := time.NewTicker(5 * time.Second)
	defer timer.Stop()
	var sizes map[string]int64
	var next time.Time
	for {
		rows, err := s.db.QueryContext(ctx, "SELECT id,kind,engine_id,volume FROM ("+targets+") LIMIT 500")
		if err == nil {
			batch := make(chan identity, 500)
			present := map[identity]bool{}
			for rows.Next() {
				var k identity
				if rows.Scan(&k.Owner, &k.Kind, &k.ID, &k.Volume) == nil {
					batch <- k
					present[k] = true
				}
			}
			rows.Close()
			close(batch)
			s.live.Lock()
			for k := range s.live.data {
				if !present[k] {
					delete(s.live.data, k)
				}
			}
			s.live.Unlock()
			if time.Now().After(next) {
				wanted := map[string]bool{}
				for k := range present {
					if k.Volume != "" {
						wanted[k.Volume] = true
					}
				}
				sizes = e.VolumeSizes(ctx, wanted)
				next = time.Now().Add(5 * time.Minute)
			}
			var group sync.WaitGroup
			for i := 0; i < 4; i++ {
				group.Go(func() {
					for k := range batch {
						if ctx.Err() != nil {
							return
						}
						o := e.Observe(ctx, k.Owner, k.Kind, k.ID, k.Volume)
						if size, ok := sizes[k.Volume]; ok && o.State != "unknown" {
							o.Disk = &size
						}
						s.live.put(k, o)
					}
				})
			}
			group.Wait()
			blocks := map[string]bool{}
			s.live.RLock()
			for k, v := range s.live.data {
				if v.Locked || v.Fault == "world" || v.Fault == "oom" || v.Fault == "disk" || v.Fault == "config" || v.Fault == "heap" {
					blocks[k.ID] = true
				}
			}
			s.live.RUnlock()
			e.SetStartBlocks(blocks)
		}
		select {
		case <-ctx.Done():
			return
		case <-timer.C:
		}
	}
}

// OpenInventory only opens a previously activated v2 generation. No v1 writes or automatic migration.
func OpenInventory(ctx context.Context, root, legacy, keys, origin string, e *engine.Engine) (*Security, func(), error) {
	m, err := current(root)
	if err != nil || m.Directory == "" || e == nil || !filepath.IsAbs(root) {
		return nil, nil, ErrInvalid
	}
	dir := filepath.Join(root, m.Directory)
	info, err := os.Lstat(dir)
	if err != nil || !info.IsDir() {
		return nil, nil, ErrInvalid
	}
	path := filepath.Join(dir, "panel.db")
	if _, err = regular(path); err != nil {
		return nil, nil, err
	}
	db, err := openDB(path)
	if err != nil {
		return nil, nil, err
	}
	s, err := NewSecurity(db, legacy, keys, origin)
	if err != nil || integrity(db) != nil {
		db.Close()
		return nil, nil, ErrInvalid
	}
	var version int
	if db.QueryRow("PRAGMA user_version").Scan(&version) != nil || version < 2 {
		db.Close()
		return nil, nil, ErrInvalid
	}
	s.live = &monitor{data: map[identity]reading{}, streams: make(chan struct{}, 32)}
	run, cancel := context.WithCancel(ctx)
	done := make(chan struct{})
	go func() { defer close(done); s.track(run, e) }()
	return s, func() { cancel(); <-done; db.Close() }, nil
}

// Stream fresh snapshots directly. No per-client backlog, even on a stalled socket.
func (s *Security) Events(w http.ResponseWriter, r *http.Request) {
	if s.live == nil || r.Method != "GET" || r.URL.RawQuery != "" {
		http.Error(w, "unavailable", 503)
		return
	}
	select {
	case s.live.streams <- struct{}{}:
		defer func() { <-s.live.streams }()
	default:
		http.Error(w, "busy", 503)
		return
	}
	controller := http.NewResponseController(w)
	tick := time.NewTicker(5 * time.Second)
	defer tick.Stop()
	started := false
	for {
		if !func() bool {
			// Revocation commits between frames. The write deadline bounds the lock.
			s.output.RLock()
			defer s.output.RUnlock()
			body, code := s.snapshot(r)
			if code != 200 {
				if !started {
					http.Error(w, "forbidden", code)
				}
				return false
			}
			if !started {
				w.Header().Set("Content-Type", "text/event-stream")
				w.Header().Set("Cache-Control", "no-store")
				started = true
			}
			if controller.SetWriteDeadline(time.Now().Add(3*time.Second)) != nil {
				return false
			}
			if _, err := w.Write(append(append([]byte("data: "), body...), '\n', '\n')); err != nil || controller.Flush() != nil {
				return false
			}
			if controller.SetWriteDeadline(time.Time{}) != nil {
				return false
			}
			return true
		}() {
			return
		}
		select {
		case <-r.Context().Done():
			return
		case <-tick.C:
		}
	}
}

type buffer struct {
	header http.Header
	body   []byte
	code   int
}

func (b *buffer) Header() http.Header            { return b.header }
func (b *buffer) WriteHeader(code int)           { b.code = code }
func (b *buffer) Write(data []byte) (int, error) { b.body = data; return len(data), nil }
func (s *Security) snapshot(r *http.Request) ([]byte, int) {
	clone := r.Clone(r.Context())
	clone.URL.Path = "/api/v2/servers"
	b := &buffer{header: make(http.Header), code: 200}
	s.Cards(b, clone)
	if !json.Valid(b.body) {
		return nil, 503
	}
	return bytes.TrimSpace(b.body), b.code
}
