package database

import (
	"context"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestGenerationProcess(t *testing.T) {
	path := os.Getenv("SH_G17_DB")
	if path == "" {
		t.Skip("child only")
	}
	db, e := openDB(path)
	must(t, e)
	defer db.Close()
	var version, world string
	must(t, db.QueryRow("SELECT version,world FROM app").Scan(&version, &world))
	if version != os.Getenv("SH_G17_VERSION") || world != "world-147258369" {
		t.Fatal("incompatible generation")
	}
	var columns int
	must(t, db.QueryRow("SELECT count(*) FROM pragma_table_info('app')").Scan(&columns))
	if version == "1" && columns != 2 || version == "2" && columns != 3 {
		t.Fatal("schema mismatch")
	}
}
func TestUpdatePair(t *testing.T) {
	for _, kind := range []string{"panel", "game", "mod", "software"} {
		for _, fail := range []string{"before", "after", "probe", "none"} {
			t.Run(kind+"/"+fail, func(t *testing.T) {
				ctx := t.Context()
				q, _ := testQueue(t)
				now := time.Now().UTC()
				q.now = func() time.Time { return now }
				spec := taskSpec("update")
				spec.Path = "/" + kind
				spec.Ports = nil
				old := Generation{"1", strings.Repeat("a", 64), uuid.NewString()}
				next := Generation{"2", spec.Image, uuid.NewString()}
				p := UpdatePlan{kind, "fixture", old, next, now.Add(-time.Minute), now.Add(time.Hour), 0, true, true, 1, 2}
				if kind == "game" || kind == "mod" {
					p.Warning = 10 * time.Second
				}
				bad := p
				bad.CurrentRevision = 3
				if bad.valid(Task{Spec: spec}) {
					t.Fatal("downgrade")
				}
				dir := t.TempDir()
				path := func(g Generation) string { return filepath.Join(dir, g.Data+".db") }
				must(t, os.WriteFile(path(old), nil, 0600))
				db, e := openDB(path(old))
				must(t, e)
				_, e = db.Exec("CREATE TABLE app(version TEXT,world TEXT);INSERT INTO app VALUES('1','world-147258369')")
				must(t, e)
				must(t, db.Close())
				live := old
				warnings := 0
				d := GenerationDriver{Root: dir, Now: q.now, Resolve: func(context.Context, Task) (UpdatePlan, error) { return p, nil },
					Notify: func(context.Context, string, time.Duration) error { warnings++; return nil },
					Snapshot: func(_ context.Context, id string, g Generation) (string, error) {
						return id, copyFile(path(g), filepath.Join(dir, id+".bak"))
					},
					MigrateCopy: func(_ context.Context, id string, a, b Generation) error {
						if fail == "before" {
							return ErrConflict
						}
						if e := copyFile(filepath.Join(dir, id+".bak"), path(b)); e != nil {
							return e
						}
						db, e := openDB(path(b))
						if e != nil {
							return e
						}
						defer db.Close()
						_, e = db.Exec("ALTER TABLE app ADD COLUMN extra TEXT;UPDATE app SET version='2'")
						if fail == "after" {
							return ErrConflict
						}
						return e
					},
					Launch: func(_ context.Context, g Generation) error { live = g; return nil },
					Check: func(ctx context.Context, g Generation) error {
						if live != g || fail == "probe" && g == next {
							return ErrConflict
						}
						cmd := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestGenerationProcess$")
						cmd.Env = append(os.Environ(), "GORACE=atexit_sleep_ms=0", "SH_G17_DB="+path(g), "SH_G17_VERSION="+g.Version)
						return cmd.Run()
					}}
				must(t, d.write(selection{"", UpdateState{Active: old, Confirmed: true, Healthy: true}}))
				worker := UpdateExecutor{Queue: q}
				switch kind {
				case "panel":
					worker.Panel = d
				case "game":
					worker.Game = d
				case "mod":
					worker.Mod = d
				case "software":
					worker.Software = d
				}
				id := submit(t, q, spec)
				for range 12 {
					must(t, q.Step(ctx, id, worker))
					j, e := q.Get(ctx, id)
					must(t, e)
					if terminal(j.Phase) {
						break
					}
					now = now.Add(11 * time.Second)
				}
				want := old
				phase := "failed"
				if fail == "none" {
					want = next
					phase = "done"
				}
				expectPhase(t, q, id, phase)
				v, e := d.read()
				must(t, e)
				if live != want || v.Active != want || !v.Confirmed || (warnings == 1) != (p.Warning > 0) {
					t.Fatal("wrong selection", v, warnings)
				}
				must(t, d.Check(ctx, want))
				if _, e = os.Stat(filepath.Join(dir, id+".bak")); e != nil {
					t.Fatal("missing recovery copy")
				}
			})
		}
	}
}

type testImages map[string]engine.ImageUsage

func (i testImages) Usage(context.Context) (map[string]engine.ImageUsage, error) { return i, nil }
func (i testImages) RemoveOwned(_ context.Context, id, owner, tag string) error {
	v := i[id]
	if v.Owner != owner || v.References != 0 || v.Tags[0] != tag {
		return ErrConflict
	}
	delete(i, id)
	return nil
}
func TestCleanupJournal(t *testing.T) {
	q, _ := testQueue(t)
	ctx := t.Context()
	images := testImages{}
	owner := uuid.NewString()
	add := func(kind string) Resource {
		id := "sha256:" + strings.ReplaceAll(uuid.NewString()+uuid.NewString(), "-", "")
		r := Resource{id, owner, kind, "spielhafen-fixture:" + id[7:], "aborted", 0}
		images[id] = engine.ImageUsage{ID: id, Owner: owner, Tags: []string{r.Tag}, Size: 100, Shared: 80}
		must(t, q.RecordResource(ctx, r))
		return r
	}
	shared := add("image")
	foreign := add("image")
	pin := add("image")
	held := add("image")
	held.KeepUntil = time.Now().Add(time.Hour).UnixMilli()
	must(t, q.RecordResource(ctx, held))
	f := images[foreign.ID]
	f.Owner = uuid.NewString()
	images[foreign.ID] = f
	job := submit(t, q, taskSpec("update"))
	_, e := q.db.Exec("INSERT INTO update_pins(job,image,target) VALUES(?,?,?)", job, pin.ID[7:], "other")
	must(t, e)
	for range 20 {
		add("build")
		add("install")
	}
	for _, kind := range []string{"volume", "cache"} {
		bad := foreign
		bad.Kind = kind
		if q.RecordResource(ctx, bad) == nil {
			t.Fatal("unsafe kind")
		}
	}
	for _, refs := range []int64{2, 1, 0} {
		v := images[shared.ID]
		v.References = refs
		images[shared.ID] = v
		preview, e := q.Review(ctx, images, false)
		must(t, e)
		var total int64
		for _, c := range preview {
			if c.Bytes != nil {
				total += *c.Bytes
			}
		}
		if refs == 2 && total != 800 || refs == 1 && total != 0 || refs == 0 && total != 20 {
			t.Fatal("space", total)
		}
		_, e = q.Review(ctx, images, true)
		must(t, e)
		if _, ok := images[shared.ID]; ok != (refs > 0) {
			t.Fatal("reference")
		}
	}
	if len(images) != 3 {
		t.Fatal("protected images", len(images))
	}
}
