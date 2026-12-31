package database

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func testQueue(t *testing.T) (*Queue, string) {
	t.Helper()
	o, _ := fixture(t, 0)
	must(t, o.Switch(t.Context(), false))
	file := active(t, o)
	db, e := openDB(file)
	must(t, e)
	q, e := NewQueue(db)
	must(t, e)
	t.Cleanup(func() { q.Close(); db.Close() })
	return q, file
}
func taskSpec(kind string) TaskSpec {
	return TaskSpec{Kind: kind, Server: uuid.NewString(), Host: "local", Image: fmt.Sprintf("%x", sha256.Sum256([]byte("image"))), Path: "/pool/" + uuid.NewString(), Ports: []uint16{30001, 30000}}
}
func submit(t *testing.T, q *Queue, s TaskSpec) string {
	t.Helper()
	id, e := q.Submit(t.Context(), uuid.NewString(), s)
	must(t, e)
	return id
}
func expectPhase(t *testing.T, q *Queue, id, want string) Task {
	t.Helper()
	j, e := q.Get(t.Context(), id)
	must(t, e)
	if j.Phase != want {
		t.Fatalf("expected %s got %s (%s)", want, j.Phase, j.Reason)
	}
	return j
}
func locks(t *testing.T, q *Queue, id string, want int) {
	var n int
	must(t, q.db.QueryRow("SELECT count(*) FROM task_locks WHERE owner=?", id).Scan(&n))
	if n != want {
		t.Fatalf("locks %d want %d", n, want)
	}
}
func TestTaskLocks(t *testing.T) {
	q, _ := testQueue(t)
	if _, e := NewQueue(q.db); !errors.Is(e, ErrBusy) {
		t.Fatal("second scheduler")
	}
	s := taskSpec("install")
	key := uuid.NewString()
	ids := make(chan string, 16)
	var wg sync.WaitGroup
	for range 16 {
		wg.Go(func() {
			id, e := q.Submit(t.Context(), key, s)
			if e != nil {
				t.Error(e)
			}
			ids <- id
		})
	}
	wg.Wait()
	close(ids)
	id := <-ids
	for other := range ids {
		if other != id {
			t.Fatal("duplicate")
		}
	}
	locks(t, q, id, 6)
	s.Kind = "restore"
	if _, e := q.Submit(t.Context(), key, s); e != ErrConflict {
		t.Fatal("reused key")
	}
	if _, e := q.Submit(t.Context(), uuid.NewString(), s); e != ErrBusy {
		t.Fatal("double install")
	}
	foreign := taskSpec("backup")
	foreign.Host = uuid.NewString()
	foreign.Image = ""
	peer := submit(t, q, foreign)
	must(t, q.Request(t.Context(), id, "cancel"))
	w := &testExecutor{dir: t.TempDir()}
	must(t, q.Step(t.Context(), id, w))
	must(t, q.Step(t.Context(), id, w))
	locks(t, q, id, 0)
	locks(t, q, peer, 5)
	for _, pair := range [][2]string{{"update", "restore"}, {"move", "backup"}} {
		s.Kind = pair[0]
		id = submit(t, q, s)
		s.Kind = pair[1]
		if _, e := q.Submit(t.Context(), uuid.NewString(), s); e != ErrBusy {
			t.Fatal(pair)
		}
		must(t, q.Request(t.Context(), id, "cancel"))
		must(t, q.Step(t.Context(), id, w))
		must(t, q.Step(t.Context(), id, w))
	}
}

type testExecutor struct {
	dir, crash string
	block      Outcome
}

func (w *testExecutor) file(j Task) string { return filepath.Join(w.dir, j.ID+"-"+j.Phase) }
func (w *testExecutor) Observe(ctx context.Context, j Task) Outcome {
	if w.block != "" {
		return w.block
	}
	if j.Phase == "verifying" {
		if w.crash == "verifying" {
			os.Exit(74)
		}
		j.Phase = "running"
	}
	raw, e := os.ReadFile(w.file(j))
	if errors.Is(e, os.ErrNotExist) {
		return Needed
	}
	if e != nil || string(raw) != j.ID {
		return Uncertain
	}
	return Complete
}
func (w *testExecutor) Apply(ctx context.Context, j Task, report func(int64) error) Outcome {
	f, e := os.OpenFile(w.file(j), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return Uncertain
	}
	_, e = f.WriteString(j.ID)
	if errors.Join(e, f.Sync(), f.Close()) != nil {
		return Uncertain
	}
	if w.crash == j.Phase {
		os.Exit(74)
	}
	return Complete
}
func TestTaskCrash(t *testing.T) {
	if root := os.Getenv("SH_TASK_ROOT"); root != "" {
		db, e := openDB(filepath.Join(root, "panel.db"))
		must(t, e)
		q, e := NewQueue(db)
		must(t, e)
		w := &testExecutor{dir: root, crash: os.Getenv("SH_TASK_PHASE")}
		must(t, q.Step(t.Context(), os.Getenv("SH_TASK_ID"), w))
		os.Exit(75)
	}
	for _, state := range []string{"planned", "checking", "running", "verifying", "waiting", "paused", "rollback", "done", "failed", "cancelled"} {
		t.Run(state, func(t *testing.T) {
			q, file := testQueue(t)
			ctx := t.Context()
			id := submit(t, q, taskSpec("install"))
			w := &testExecutor{dir: filepath.Dir(file)}
			step := func() { must(t, q.Step(ctx, id, w)) }
			switch state {
			case "checking":
				step()
			case "running":
				step()
				step()
			case "verifying":
				step()
				step()
				step()
			case "waiting":
				step()
				w.block = Capacity
				step()
				w.block = ""
			case "paused":
				must(t, q.Request(ctx, id, "pause"))
				step()
			case "rollback", "cancelled":
				must(t, q.Request(ctx, id, "cancel"))
				step()
				if state == "cancelled" {
					step()
				}
			case "done":
				for range 4 {
					step()
				}
			case "failed":
				step()
				w.block = Broken
				step()
				w.block = ""
				step()
			}
			expectPhase(t, q, id, state)
			must(t, q.Close())
			cmd := exec.Command(os.Args[0], "-test.run=^TestTaskCrash$")
			cmd.Env = append(os.Environ(), "SH_TASK_ROOT="+w.dir, "SH_TASK_ID="+id, "SH_TASK_PHASE="+state)
			err := cmd.Run()
			var exit *exec.ExitError
			want := 75
			if state == "checking" || state == "running" || state == "rollback" {
				want = 74
			}
			if state == "verifying" {
				want = 74
			}
			if !errors.As(err, &exit) || exit.ExitCode() != want {
				t.Fatalf("unexpected exit %v", err)
			}
			q, e := NewQueue(q.db)
			must(t, e)
			defer q.Close()
			if state == "waiting" || state == "paused" {
				expectPhase(t, q, id, state)
				must(t, q.Request(ctx, id, "resume"))
				step()
			}
			for range 6 {
				step()
			}
			end := "done"
			if state == "failed" {
				end = "failed"
			}
			if state == "rollback" || state == "cancelled" {
				end = "cancelled"
			}
			expectPhase(t, q, id, end)
			locks(t, q, id, 0)
		})
	}
}
func TestWaitAndRecovery(t *testing.T) {
	q, _ := testQueue(t)
	ctx := t.Context()
	now := time.Now()
	q.now = func() time.Time { return now }
	id := submit(t, q, taskSpec("backup"))
	w := &testExecutor{dir: t.TempDir(), block: Network}
	step := func() { must(t, q.Step(ctx, id, w)) }
	step()
	for n := range 3 {
		step()
		j := expectPhase(t, q, id, "waiting")
		if j.Attempts != n+1 || j.Wake != now.Add(time.Second*(1<<n)).UnixMilli() {
			t.Fatal("backoff")
		}
		step()
		expectPhase(t, q, id, "waiting")
		now = now.Add(10 * time.Second)
		step()
	}
	step()
	expectPhase(t, q, id, "paused")
	for _, why := range []Outcome{Capacity, Approval} {
		w.block = why
		must(t, q.Request(ctx, id, "resume"))
		step()
		step()
		now = now.Add(time.Hour)
		step()
		j := expectPhase(t, q, id, "waiting")
		if j.Reason != string(why) {
			t.Fatal(j.Reason)
		}
	}
	must(t, q.Request(ctx, id, "cancel"))
	step()
	w.block = Network
	step()
	now = now.Add(time.Minute)
	step()
	w.block = ""
	step()
	expectPhase(t, q, id, "cancelled")
	locks(t, q, id, 0)
}
func TestProgress(t *testing.T) {
	q, _ := testQueue(t)
	ctx := t.Context()
	id := submit(t, q, taskSpec("install"))
	now := time.Now()
	q.now = func() time.Time { return now }
	j := expectPhase(t, q, id, "planned")
	update := q.progress(ctx, j)
	now = now.Add(2 * time.Second)
	var dst bytes.Buffer
	must(t, CopyProgress(ctx, &dst, bytes.NewReader(make([]byte, 8192)), 0, update))
	j = expectPhase(t, q, id, "planned")
	if j.Bytes != int64(dst.Len()) || j.Rate != 4096 || j.Activity != now.UnixMilli() {
		t.Fatal("rate")
	}
	must(t, q.Request(ctx, id, "cancel"))
	if update(9000) != ErrConflict {
		t.Fatal("cancel ignored")
	}
}

func TestScheduledMove(t *testing.T) {
	o, inv := fixture(t, 1)
	ctx := t.Context()
	must(t, o.Switch(ctx, false))
	db, e := openDB(active(t, o))
	must(t, e)
	defer db.Close()
	q, e := NewQueue(db)
	must(t, e)
	obj := inv.Objects[0]
	root := func(volume string) (*storage.Store, string) {
		dir := t.TempDir()
		b := storage.Binding{Owner: obj.Owner, Volume: volume, PanelRoot: dir}
		s, e := storage.Open(b, func() (storage.Evidence, error) {
			return storage.Evidence{Owner: b.Owner, Volume: b.Volume, Whole: true, Writable: true, Stopped: true}, nil
		})
		must(t, e)
		return s, dir
	}
	a, original := root(obj.Volume)
	b, target := root("moved-" + obj.Owner)
	content := bytes.Repeat([]byte("world"), 4096)
	must(t, os.WriteFile(filepath.Join(original, "data"), content, 0600))
	spec := taskSpec("move")
	spec.Server = obj.Owner
	spec.Path = original
	id := submit(t, q, spec)
	worker := MoveExecutor{Queue: q, Resolve: func(context.Context, Task) (*storage.Store, *storage.Store, func(), error) {
		return a, b, func() {}, nil
	}}
	must(t, q.Step(ctx, id, worker))
	must(t, q.Step(ctx, id, worker))
	must(t, q.Close())
	q, e = NewQueue(db)
	must(t, e)
	defer q.Close()
	worker.Queue = q
	must(t, q.Step(ctx, id, worker))
	if expectPhase(t, q, id, "verifying").Bytes != int64(len(content)) {
		t.Fatal("byte count")
	}
	var v string
	must(t, db.QueryRow("SELECT volume FROM storage").Scan(&v))
	if v != "moved-"+obj.Owner {
		t.Fatal(v)
	}
	must(t, q.Request(ctx, id, "cancel"))
	run, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- q.Run(run, worker) }()
	for run.Err() == nil {
		j, err := q.Get(ctx, id)
		must(t, err)
		if j.Phase == "cancelled" {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	cancel()
	if err := <-done; !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	expectPhase(t, q, id, "cancelled")
	locks(t, q, id, 0)
	must(t, db.QueryRow("SELECT volume FROM storage").Scan(&v))
	if v != obj.Volume {
		t.Fatal("rollback")
	}
	for _, dir := range []string{original, target} {
		raw, err := os.ReadFile(filepath.Join(dir, "data"))
		must(t, err)
		if !bytes.Equal(raw, content) {
			t.Fatal("file changed")
		}
	}
}
