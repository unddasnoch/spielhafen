package database

import (
	"context"
	"encoding/json"
	"filippo.io/age"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
	"os"
	"path/filepath"
	"testing"
	"time"
)

type backupFixture struct {
	src           *storage.Store
	active        bool
	stops, starts int
}

func (f *backupFixture) Running(context.Context) (bool, error) { return f.active, nil }
func (f *backupFixture) SaveAndStop(context.Context) error     { f.active = false; f.stops++; return nil }
func (f *backupFixture) Start(context.Context) error           { f.active = true; f.starts++; return nil }
func (f *backupFixture) Source(context.Context) (*storage.Store, error) {
	if f.active {
		return nil, ErrBusy
	}
	return f.src, nil
}
func backupRoot(t *testing.T, owner, volume string) (*storage.Store, string) {
	dir := t.TempDir()
	s, e := storage.Open(storage.Binding{Owner: owner, Volume: volume, PanelRoot: dir}, func() (storage.Evidence, error) {
		return storage.Evidence{Owner: owner, Volume: volume, Whole: true, Writable: true, Stopped: true}, nil
	})
	must(t, e)
	return s, dir
}
func TestBackupClock(t *testing.T) {
	q, _ := testQueue(t)
	spec := taskSpec("backup")
	spec.Ports = nil
	d := Daily{uuid.NewString(), "Europe/Berlin", 2, 30}
	tick := func(month time.Month, day, h, m int) string {
		id, e := q.DueBackup(t.Context(), spec, d, time.Date(2026, month, day, h, m, 0, 0, time.UTC))
		must(t, e)
		return id
	}
	if tick(3, 29, 0, 59) != "" || tick(3, 29, 1, 0) == "" {
		t.Fatal("spring gap")
	}
	q, _ = testQueue(t)
	spec = taskSpec("backup")
	spec.Ports = nil
	if a, b := tick(10, 25, 0, 30), tick(10, 25, 1, 30); a == "" || a != b {
		t.Fatal("duplicate")
	}
}

func TestBackupClockRestart(t *testing.T) {
	q, _ := testQueue(t)
	s := BackupSchedule{taskSpec("backup"), Daily{uuid.NewString(), "Europe/Berlin", 0, 0}}
	for range 2 {
		q.now = func() time.Time { return time.Date(2026, 10, 25, 1, 30, 0, 0, time.UTC) }
		ticks := make(chan time.Time)
		close(ticks)
		must(t, q.backupClock(t.Context(), func(context.Context) ([]BackupSchedule, error) { return []BackupSchedule{s}, nil }, ticks))
		var n int
		must(t, q.db.QueryRow("SELECT count(*) FROM tasks").Scan(&n))
		if n != 1 {
			t.Fatal("duplicate scheduled backup")
		}
	}
}

func TestOfflinePanelPair(t *testing.T) {
	ctx := t.Context()
	o, _ := fixture(t, 1)
	must(t, o.Switch(ctx, false))
	owner := uuid.NewString()
	root := func() (*storage.Store, string) { return backupRoot(t, owner, "panel-"+uuid.NewString()) }
	panel, d := root()
	keys, k := root()
	dataTarget, _ := root()
	keyTarget, _ := root()
	must(t, copyFile(active(t, o), filepath.Join(d, "panel.db")))
	must(t, copyFile(o.KeyFile, filepath.Join(k, "panel.key")))
	first, e := age.GenerateX25519Identity()
	must(t, e)
	second, e := age.GenerateX25519Identity()
	must(t, e)
	data := storage.Repository{Target: dataTarget, Identity: first, Quota: 64 << 20}
	secrets := storage.Repository{Target: keyTarget, Identity: second, Quota: 1 << 20}
	a, b, e := storage.ExportPanel(ctx, panel, keys, data, secrets, "2")
	must(t, e)
	p2, d2 := root()
	k2, path := root()
	must(t, data.Stage(ctx, a, p2))
	must(t, secrets.Stage(ctx, b, k2))
	db, e := openDB(filepath.Join(d2, "panel.db"))
	must(t, e)
	defer db.Close()
	var status string
	must(t, db.QueryRow("PRAGMA integrity_check").Scan(&status))
	var n int
	must(t, db.QueryRow("SELECT count(*) FROM servers").Scan(&n))
	before, _, e := digest(o.KeyFile)
	must(t, e)
	after, _, e := digest(filepath.Join(path, "panel.key"))
	must(t, e)
	if before != after || status != "ok" || n != 1 {
		t.Fatal("panel recovery")
	}
}
func TestBackupRecovery(t *testing.T) {
	ctx := t.Context()
	o, inv := fixture(t, 1)
	must(t, o.Switch(ctx, false))
	db, e := openDB(active(t, o))
	must(t, e)
	defer db.Close()
	q, e := NewQueue(db)
	must(t, e)
	defer func() { q.Close() }()
	obj := inv.Objects[0]
	_, e = db.Exec(`UPDATE servers SET record=json_set(record,'$.port',25565,'$.exposure','network')`)
	must(t, e)
	src, dir := backupRoot(t, obj.Owner, obj.Volume)
	target, _ := backupRoot(t, obj.Owner, "repo-"+obj.Owner)
	key, e := age.GenerateX25519Identity()
	must(t, e)
	repo := storage.Repository{Target: target, Identity: key, Quota: 1 << 24}
	file := filepath.Join(dir, "world")
	must(t, os.WriteFile(file, []byte("original"), 0600))
	f := &backupFixture{src: src, active: true}
	job := BackupJob{f, repo, "minecraft.vanilla", "1"}
	spec := taskSpec("backup")
	spec.Path = dir
	spec.Server = obj.Owner
	spec.Ports = nil
	id := submit(t, q, spec)
	worker := BackupExecutor{q, func(context.Context, Task) (BackupJob, func(), error) { return job, func() {}, nil }}
	for range 4 {
		must(t, q.Step(ctx, id, worker))
	}
	expectPhase(t, q, id, "done")
	if f.stops != 1 || f.starts != 1 || !f.active {
		t.Fatal("restart")
	}
	var raw string
	must(t, db.QueryRow("SELECT record FROM backups WHERE id=?", id).Scan(&raw))
	var snap storage.Archive
	must(t, json.Unmarshal([]byte(raw), &snap))
	must(t, os.WriteFile(file, []byte("later"), 0600))
	stage, stageDir := backupRoot(t, obj.Owner, "stage-"+obj.Owner)
	swap := uuid.NewString()
	must(t, BeforeChange(ctx, job, func(point storage.Archive) error {
		return q.SwitchRestore(ctx, Restore{swap, src, stage, point, snap, repo, func(_ context.Context, b storage.Binding, a storage.Archive) (Prepared, error) {
			return Prepared{Owner: b.Owner, Container: "staged", Volume: b.Volume, Variant: a.Variant, Version: a.Version, Stopped: true, Private: true}, nil
		}})
	}))
	must(t, q.Close())
	q, e = NewQueue(db)
	must(t, e)
	pending, e := q.PendingSwaps(ctx)
	must(t, e)
	if len(pending) != 1 || pending[0] != swap {
		t.Fatal("missing journal")
	}
	for range 2 {
		must(t, q.RecoverSwap(ctx, swap, false, func(context.Context, string, string, string) error { return nil }))
	}
	var vol string
	must(t, db.QueryRow("SELECT volume FROM storage").Scan(&vol))
	if vol != obj.Volume {
		t.Fatal("rollback")
	}
	for name, want := range map[string]string{file: "later", filepath.Join(stageDir, "world"): "original"} {
		got, e := os.ReadFile(name)
		must(t, e)
		if string(got) != want {
			t.Fatal("world")
		}
	}
	clone, e := q.ClonePrivate(ctx, snap, repo, 26000, []network.Rule{{Protocol: "both", Role: "game", Internal: 25565, Required: true, Mutable: true}}, inventoryProbe{}, func(owner string) (*storage.Store, error) { s, _ := backupRoot(t, owner, "copy-"+owner); return s, nil }, func(_ context.Context, b storage.Binding, a storage.Archive, ports []network.Port) (Prepared, error) {
		return Prepared{b.Owner, "clone", b.Volume, a.Variant, a.Version, true, true, ports}, nil
	})
	must(t, e)
	var count int
	must(t, db.QueryRow(`SELECT count(*) FROM ports JOIN servers ON servers.id=ports.server_id WHERE server_id=? AND address='127.0.0.1' AND port=26000 AND json_extract(record,'$.exposure')='local'`, clone).Scan(&count))
	if count != 2 || clone == obj.Owner {
		t.Fatal("private clone")
	}
}
