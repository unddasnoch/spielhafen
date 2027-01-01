package database

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"io"
	"os"
	"path"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
)

type TaskSpec struct {
	Device                          string `json:",omitempty"`
	Kind, Server, Host, Image, Path string
	Ports                           []uint16
}
type Task struct {
	ID, Phase, Resume, Reason, Command string
	Spec                               TaskSpec
	Attempts                           int
	Wake, Bytes, Activity, Revision    int64
	Rate                               float64
}

// Observe must inspect the real resource, including ownership. Return Complete
// only for the exact expected outcome. An unknown result never authorizes Apply.
type Outcome string

const (
	Complete  Outcome = "complete"
	Needed    Outcome = "needed"
	Network   Outcome = "network"
	Window    Outcome = "maintenance_window"
	Capacity  Outcome = "capacity"
	Approval  Outcome = "approval"
	Uncertain Outcome = "unknown"
	Broken    Outcome = "failed"
)

type Executor interface {
	Observe(context.Context, Task) Outcome
	Apply(context.Context, Task, func(int64) error) Outcome
}
type Queue struct {
	db     *sql.DB
	lease  *os.File
	active sync.Map
	closed atomic.Bool
	now    func() time.Time
}

// Exactly one scheduler per SQLite file. The OS releases this lock on death.
func NewQueue(db *sql.DB) (*Queue, error) {
	var seq int
	var name, file string
	if db.QueryRow("PRAGMA database_list").Scan(&seq, &name, &file) != nil || name != "main" || file == "" {
		return nil, ErrInvalid
	}
	f, e := os.OpenFile(file+".scheduler", os.O_CREATE|os.O_RDWR|syscall.O_NOFOLLOW, 0600)
	if e != nil {
		return nil, e
	}
	if syscall.Flock(int(f.Fd()), syscall.LOCK_EX|syscall.LOCK_NB) != nil {
		f.Close()
		return nil, ErrBusy
	}
	return &Queue{db: db, lease: f, now: time.Now}, nil
}

// Close only after draining all workers.
func (q *Queue) Close() error { q.closed.Store(true); return q.lease.Close() }
func resources(s TaskSpec) ([]string, error) {
	if !slices.Contains([]string{"install", "update", "restore", "move", "backup"}, s.Kind) || uuid.Validate(s.Server) != nil || len(s.Server) != 36 || s.Server != strings.ToLower(s.Server) || s.Host != "local" && (uuid.Validate(s.Host) != nil || len(s.Host) != 36 || s.Host != strings.ToLower(s.Host)) {
		return nil, ErrInvalid
	}
	if s.Path == "/" || !path.IsAbs(s.Path) || path.Clean(s.Path) != s.Path || strings.ContainsAny(s.Path, "\\:\x00\n\r") {
		return nil, ErrInvalid
	}
	keys := []string{"server:" + s.Server}
	// One exclusive host mutation at a time; separate hosts may proceed concurrently.
	keys = append(keys, "host:"+s.Host, fmt.Sprintf("path:%x", sha256.Sum256([]byte(strings.ToLower(s.Path)))))
	if s.Image != "" {
		raw, e := hex.DecodeString(s.Image)
		if e != nil || len(raw) != 32 || s.Image != strings.ToLower(s.Image) {
			return nil, ErrInvalid
		}
		keys = append(keys, "image:"+s.Image)
	}
	for _, port := range s.Ports {
		if port == 0 {
			return nil, ErrInvalid
		}
		keys = append(keys, fmt.Sprintf("port:%s:%d", s.Host, port))
	}
	slices.Sort(keys)
	return slices.Compact(keys), nil
}
func (q *Queue) Submit(ctx context.Context, key string, s TaskSpec) (string, error) {
	if uuid.Validate(key) != nil || len(key) != 36 {
		return "", ErrInvalid
	}
	key = strings.ToLower(key)
	s.Ports = slices.Clone(s.Ports)
	slices.Sort(s.Ports)
	s.Ports = slices.Compact(s.Ports)
	keys, e := resources(s)
	if e != nil {
		return "", e
	}
	spec, _ := json.Marshal(s)
	tx, e := q.db.BeginTx(ctx, nil)
	if e != nil {
		return "", e
	}
	defer tx.Rollback()
	if !taskAllowed(tx, s, q.now().UnixMilli()) {
		return "", denied
	}
	id := uuid.NewString()
	now := q.now().UnixMilli()
	result, e := tx.Exec("INSERT INTO tasks(id,request,spec,phase,activity) VALUES(?,?,?,'planned',?) ON CONFLICT(request) DO NOTHING", id, key, string(spec), now)
	if e != nil {
		return "", e
	}
	if n, _ := result.RowsAffected(); n == 0 {
		var stored string
		if tx.QueryRow("SELECT id,spec FROM tasks WHERE request=?", key).Scan(&id, &stored) != nil || stored != string(spec) {
			return "", ErrConflict
		}
		return id, nil
	}
	for _, port := range s.Ports {
		var count int
		if err := tx.QueryRow("SELECT count(*) FROM ports WHERE host_id=? AND port=? AND server_id<>?", s.Host, port, s.Server).Scan(&count); err != nil {
			return "", err
		}
		if count > 0 {
			return "", ErrBusy
		}
	}
	for _, k := range keys {
		r, e := tx.Exec("INSERT INTO task_locks VALUES(?,?) ON CONFLICT DO NOTHING", k, id)
		if e != nil {
			return "", e
		}
		if n, _ := r.RowsAffected(); n != 1 {
			return "", ErrBusy
		}
	}
	if _, e = tx.Exec("INSERT INTO task_history VALUES(?,1,'planned','',?)", id, now); e != nil {
		return "", e
	}
	return id, tx.Commit()
}
func (q *Queue) Get(ctx context.Context, id string) (Task, error) {
	var j Task
	var raw string
	e := q.db.QueryRowContext(ctx, `SELECT id,spec,phase,resume,reason,attempts,wake,command,bytes,rate,activity,revision FROM tasks WHERE id=?`, id).Scan(&j.ID, &raw, &j.Phase, &j.Resume, &j.Reason, &j.Attempts, &j.Wake, &j.Command, &j.Bytes, &j.Rate, &j.Activity, &j.Revision)
	if e == nil {
		e = json.Unmarshal([]byte(raw), &j.Spec)
	}
	return j, e
}
func terminal(p string) bool { return p == "failed" || p == "done" || p == "cancelled" }
func (q *Queue) Request(ctx context.Context, id, cmd string) error {
	if !slices.Contains([]string{"cancel", "pause", "resume"}, cmd) {
		return ErrInvalid
	}
	r, e := q.db.ExecContext(ctx, `UPDATE tasks SET command=? WHERE id=? AND command='' AND phase NOT IN ('done','cancelled','failed','rollback')
 AND (?!='resume' OR phase IN ('paused','waiting')) AND (?!='pause' OR phase NOT IN ('paused','waiting'))`, cmd, id, cmd, cmd)
	if e != nil {
		return e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return ErrConflict
	}
	return nil
}
func (q *Queue) transition(ctx context.Context, j Task, next, reason string) error {
	tx, e := q.db.BeginTx(ctx, nil)
	if e != nil {
		return e
	}
	defer tx.Rollback()
	now := q.now().UnixMilli()
	r, e := tx.Exec(`UPDATE tasks SET phase=?,resume=?,reason=?,attempts=?,wake=?,activity=?,revision=revision+1,command='',rate=0 WHERE id=? AND revision=? AND command=?`,
		next, j.Resume, reason, j.Attempts, j.Wake, now, j.ID, j.Revision, j.Command)
	if e != nil {
		return e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return ErrConflict
	}
	if _, e = tx.Exec("INSERT INTO task_history VALUES(?,?,?,?,?)", j.ID, j.Revision+1, next, reason, now); e != nil {
		return e
	}
	if terminal(next) {
		if j.Spec.Kind == "install" {
			state := "removed"
			if next == "done" {
				state = "installed"
			}
			if _, e = tx.Exec("UPDATE install_journal SET state=? WHERE job=? AND state='staged'", state, j.ID); e != nil {
				return e
			}
		}
		if _, e = tx.Exec("DELETE FROM task_locks WHERE owner=?", j.ID); e != nil {
			return e
		}
	}
	return tx.Commit()
}
func (q *Queue) progress(ctx context.Context, j Task) func(int64) error {
	last, at := j.Bytes, q.now()
	return func(total int64) error {
		if total < last {
			return ErrInvalid
		}
		now := q.now()
		rate := float64(0)
		if elapsed := now.Sub(at).Seconds(); elapsed > 0 {
			rate = float64(total-last) / elapsed
		}
		r, e := q.db.ExecContext(ctx, "UPDATE tasks SET bytes=?,rate=?,activity=? WHERE id=? AND revision=? AND command='' AND bytes<=?", total, rate, now.UnixMilli(), j.ID, j.Revision, total)
		if e != nil {
			return e
		}
		if n, _ := r.RowsAffected(); n != 1 {
			return ErrConflict
		}
		last, at = total, now
		return nil
	}
}

// CopyProgress counts bytes accepted by the destination, not requested bytes.
func CopyProgress(ctx context.Context, dst io.Writer, src io.Reader, offset int64, report func(int64) error) error {
	buf := make([]byte, 256<<10)
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		n, e := src.Read(buf)
		if n > 0 {
			w, err := dst.Write(buf[:n])
			offset += int64(w)
			if x := report(offset); x != nil {
				return x
			}
			if err != nil {
				return err
			}
			if w != n {
				return io.ErrShortWrite
			}
		}
		if e == io.EOF {
			return nil
		}
		if e != nil {
			return e
		}
		if n == 0 {
			return io.ErrNoProgress
		}
	}
}

// Step executes at most one checkpoint. A restarted process uses Observe even
// if the previous worker died between the external effect and the SQL commit.
func (q *Queue) Step(ctx context.Context, id string, worker Executor) error {
	if q.closed.Load() {
		return ErrBusy
	}
	if _, busy := q.active.LoadOrStore(id, true); busy {
		return ErrBusy
	}
	defer q.active.Delete(id)
	j, e := q.Get(ctx, id)
	if e != nil {
		return e
	}
	if terminal(j.Phase) {
		return nil
	}
	keys, err := resources(j.Spec)
	if err != nil {
		return err
	}
	var held int
	if err = q.db.QueryRowContext(ctx, "SELECT count(*) FROM task_locks WHERE owner=?", id).Scan(&held); err != nil {
		return err
	}
	if held != len(keys) {
		return ErrInvalid
	}
	for _, key := range keys {
		var owner string
		if q.db.QueryRowContext(ctx, "SELECT owner FROM task_locks WHERE resource=?", key).Scan(&owner) != nil || owner != id {
			return ErrInvalid
		}
	}
	change := func(next, reason string) error { return q.transition(ctx, j, next, reason) }
	authorized := func() bool {
		if j.Spec.Device == "" || j.Phase == "rollback" {
			return true
		}
		tx, err := q.db.BeginTx(ctx, nil)
		if err != nil {
			return false
		}
		defer tx.Rollback()
		return taskAllowed(tx, j.Spec, q.now().UnixMilli())
	}
	if !authorized() {
		if j.Phase == "planned" || j.Phase == "checking" || j.Phase == "waiting" && j.Resume == "checking" {
			return change("cancelled", "access_revoked")
		}
		return change("rollback", "cancel")
	}
	switch j.Command {
	case "pause":
		j.Resume = j.Phase
		return change("paused", "operator")
	case "cancel":
		if j.Resume == "rollback" {
			return change("paused", "cleanup_required")
		}
		j.Resume = "cancelled"
		j.Attempts = 0
		return change("rollback", "cancel")
	case "resume":
		if j.Resume == "rollback" {
			return change("rollback", j.Reason)
		}
		return change(j.Resume, "")
	}
	switch j.Phase {
	case "paused":
		return nil
	case "waiting":
		if j.Wake == 0 || j.Wake > q.now().UnixMilli() {
			return nil
		}
		return change(j.Resume, "")
	case "planned":
		return change("checking", "")
	}
	if worker == nil {
		return ErrInvalid
	}
	phase, stop := context.WithTimeout(ctx, 2*time.Minute)
	defer stop()
	result := worker.Observe(phase, j)
	if result == Needed && phase.Err() == nil {
		if j.Phase == "verifying" {
			result = Broken
		} else {
			if !authorized() {
				return change("rollback", "cancel")
			}
			result = worker.Apply(phase, j, q.progress(phase, j))
			if result == Complete {
				result = worker.Observe(phase, j)
			}
		}
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if phase.Err() != nil {
		result = Uncertain
	}
	if result == Complete {
		j.Attempts = 0
		j.Wake = 0
		switch j.Phase {
		case "checking":
			return change("running", "")
		case "running":
			return change("verifying", "")
		case "verifying":
			return change("done", "")
		case "rollback":
			var cancelled int
			if err := q.db.QueryRowContext(ctx, "SELECT count(*) FROM task_history WHERE id=? AND phase='rollback' AND reason='cancel'", id).Scan(&cancelled); err != nil {
				return err
			}
			if cancelled > 0 {
				return change("cancelled", "operator")
			}
			return change("failed", "rolled_back")
		}
		return ErrInvalid
	}
	if result == Broken && j.Phase != "rollback" {
		j.Resume = "failed"
		j.Attempts = 0
		return change("rollback", "failed")
	}
	j.Resume = j.Phase
	j.Wake = 0
	switch result {
	case Window:
		j.Wake = q.now().Add(time.Second).UnixMilli()
		return change("waiting", string(result))
	case Approval, Capacity:
		return change("waiting", string(result))
	case Network:
		if j.Attempts >= 3 {
			return change("paused", "retry_limit")
		}
		j.Wake = q.now().Add(time.Second * (1 << j.Attempts)).UnixMilli()
		j.Attempts++
		return change("waiting", "network")
	default:
		return change("paused", "inspection_required")
	}
}

func (q *Queue) Run(ctx context.Context, worker Executor) error {
	if worker == nil || q.closed.Load() {
		return ErrInvalid
	}
	tick := time.NewTicker(250 * time.Millisecond)
	defer tick.Stop()
	var wg sync.WaitGroup
	defer wg.Wait()
	slots := make(chan struct{}, 4)
	failures := make(chan error, 4)
	for {
		rows, e := q.db.QueryContext(ctx, `SELECT id FROM tasks WHERE command!='' OR phase IN ('planned','checking','running','verifying','rollback') OR (phase='waiting' AND wake>0 AND wake<=?) ORDER BY activity,id LIMIT 32`, q.now().UnixMilli())
		if e != nil {
			return e
		}
		var ids []string
		for rows.Next() {
			var id string
			if e = rows.Scan(&id); e != nil {
				rows.Close()
				return e
			}
			ids = append(ids, id)
		}
		if e = rows.Err(); e != nil {
			return e
		}
		for _, id := range ids {
			if _, active := q.active.Load(id); active {
				continue
			}
			select {
			case slots <- struct{}{}:
				wg.Go(func() {
					defer func() { <-slots }()
					if err := q.Step(ctx, id, worker); err != nil && !errors.Is(err, ErrConflict) && !errors.Is(err, ErrBusy) {
						select {
						case failures <- err:
						default:
						}
					}
				})
			default:
			}
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case e := <-failures:
			return e
		case <-tick.C:
		}
	}
}
