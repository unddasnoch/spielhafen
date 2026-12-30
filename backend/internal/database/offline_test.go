package database

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func inventory(n int) Inventory {
	inv := Inventory{DataRevision: "world-a"}
	for i, k := range []string{"minecraft", "valheim", "terraria"}[:n] {
		id := fmt.Sprintf("12345678-0000-4000-8000-00000000000%d", i)
		volume := k + "-" + id
		if i == 0 {
			volume = "panel-" + id
		}
		inv.Objects = append(inv.Objects, Object{k, id, fmt.Sprintf("engine-%d", i), volume, volume})
	}
	return inv
}

func local(root string, inv *Inventory) Offline {
	return Offline{Root: root, Sources: []string{root + "/legacy.db"}, KeyFile: root + "/legacy.key", Fence: func(context.Context) (func() (Inventory, error), func(), error) {
		return func() (Inventory, error) { return *inv, nil }, func() {}, nil
	}}
}

func fixture(t *testing.T, n int) (Offline, *Inventory) {
	t.Helper()
	root := t.TempDir()
	must(t, os.Chmod(root, 0700))
	inv := inventory(n)
	o := local(root, &inv)
	if n == 3 {
		from := os.Getenv("SH_FIXTURE")
		if from == "" {
			t.Skip("requires Node fixture in Dockerfile.v2")
		}
		for _, ext := range []string{".db", ".db-wal", ".key"} {
			must(t, copyFile(from+"/panel"+ext, root+"/legacy"+ext))
		}
	} else {
		must(t, os.WriteFile(o.KeyFile, make([]byte, 32), 0600))
		must(t, os.WriteFile(o.Sources[0], nil, 0600))
		db, err := openDB(o.Sources[0])
		must(t, err)
		_, err = db.Exec("CREATE TABLE settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)")
		must(t, err)
		if n == 1 {
			_, err = db.Exec(`INSERT INTO settings VALUES('instance','{"owner":"12345678-0000-4000-8000-000000000000","container":"engine-0"}')`)
			must(t, err)
		}
		must(t, db.Close())
	}
	return o, &inv
}

func active(t *testing.T, o Offline) string {
	m, err := current(o.Root)
	must(t, err)
	if m.Directory == "" {
		return o.Sources[0]
	}
	return filepath.Join(o.Root, m.Directory, "panel.db")
}

func TestRoundtrip(t *testing.T) {
	for _, n := range []int{0, 1, 3} {
		t.Run(fmt.Sprint(n), func(t *testing.T) {
			o, _ := fixture(t, n)
			original, _, err := digest(o.Sources[0])
			must(t, err)
			must(t, o.Switch(t.Context(), false))
			if active(t, o) == o.Sources[0] {
				t.Fatal("not activated")
			}
			db, err := openDB(active(t, o))
			must(t, err)
			counts := map[string]int{"servers": n, "storage": n, "containers": n, "sessions": 0}
			if n == 3 {
				counts["accounts"] = 2
				counts["secrets"] = 2
				counts["jobs"] = 1
				counts["hosts"] = 2
				counts["drafts"] = 1
				counts["backups"] = 1
				counts["consents"] = 2
				counts["local_import"] = 1
			}
			for tbl, want := range counts {
				var got int
				must(t, db.QueryRow("SELECT count(*) FROM "+tbl).Scan(&got))
				if got != want {
					t.Fatalf("%s: %d != %d", tbl, got, want)
				}
			}
			if n == 1 {
				var port int
				must(t, db.QueryRow("SELECT json_extract(record,'$.port') FROM servers").Scan(&port))
				if port != 25565 {
					t.Fatal(port)
				}
			}
			if _, err = db.Exec("INSERT INTO storage VALUES('missing','local','oops')"); err == nil {
				t.Fatal("foreign key disabled")
			}
			must(t, db.Close())
			must(t, o.Switch(t.Context(), true))
			after, _, err := digest(active(t, o))
			must(t, err)
			if after != original {
				t.Fatal("legacy modified")
			}
		})
	}
}

func TestRefusals(t *testing.T) {
	for _, caseID := range []string{"missing-key", "wrong-key", "damaged", "future", "multiple", "space", "offline", "missing-volume", "rename", "orphan", "concurrent", "changed", "unknown-schema", "cancel"} {
		t.Run(caseID, func(t *testing.T) {
			n := 1
			if caseID == "wrong-key" {
				n = 3
			}
			o, inv := fixture(t, n)
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			want := ErrInvalid
			switch caseID {
			case "missing-key":
				must(t, os.Remove(o.KeyFile))
				want = ErrKey
			case "wrong-key":
				must(t, os.WriteFile(o.KeyFile, make([]byte, 32), 0600))
				want = ErrKey
			case "damaged":
				must(t, os.WriteFile(o.Sources[0], make([]byte, 4096), 0600))
			case "future", "unknown-schema":
				db, err := openDB(o.Sources[0])
				must(t, err)
				query := "PRAGMA user_version=9"
				if caseID == "unknown-schema" {
					query = "CREATE TABLE unexpected(x)"
				}
				_, err = db.Exec(query)
				must(t, err)
				must(t, db.Close())
			case "multiple":
				o.Sources = append(o.Sources, "other")
				want = ErrBusy
			case "space":
				o.free = func(string) (uint64, error) { return 1, nil }
				want = ErrSpace
			case "offline":
				o.Fence = nil
				want = ErrBusy
			case "missing-volume":
				inv.Objects[0].Volume = ""
				want = ErrConflict
			case "rename":
				inv.Objects[0].Name = "changed"
				want = ErrConflict
			case "orphan":
				*inv = inventory(3)
				want = ErrConflict
			case "concurrent":
				o.checkpoint = func(s string) {
					if s == "copied" {
						other := o
						other.checkpoint = nil
						if !errors.Is(other.Switch(ctx, false), ErrBusy) {
							t.Fatal("concurrent switch")
						}
						cancel()
					}
				}
				want = context.Canceled
			case "changed":
				o.checkpoint = func(s string) {
					if s == "before-switch" {
						inv.DataRevision = "modified"
					}
				}
				want = ErrChanged
			case "cancel":
				o.checkpoint = func(s string) {
					if s == "before-switch" {
						cancel()
					}
				}
				want = context.Canceled
			}
			if err := o.Switch(ctx, false); !errors.Is(err, want) {
				t.Fatalf("expected %v, got %v", want, err)
			}
			if active(t, o) != o.Sources[0] {
				t.Fatal("activated despite failure")
			}
		})
	}
}

func TestKeyChangedBeforeSwitch(t *testing.T) {
	o, _ := fixture(t, 1)
	o.checkpoint = func(s string) {
		if s == "before-switch" {
			key := make([]byte, 32)
			key[0] = 1
			must(t, os.WriteFile(o.KeyFile, key, 0600))
		}
	}
	if !errors.Is(o.Switch(t.Context(), false), ErrKey) || active(t, o) != o.Sources[0] {
		t.Fatal("key replacement ignored")
	}
}

func TestNoSilentRollback(t *testing.T) {
	for _, name := range []string{"world", "database", "source", "backup"} {
		t.Run(name, func(t *testing.T) {
			o, inv := fixture(t, 1)
			must(t, o.Switch(t.Context(), false))
			target := active(t, o)
			if name == "world" {
				inv.DataRevision = "new-world"
			} else {
				path := target
				if name == "source" {
					path = o.Sources[0]
				}
				if name == "backup" {
					path = filepath.Join(filepath.Dir(target), "original.db")
				}
				db, err := openDB(path)
				must(t, err)
				_, err = db.Exec(`INSERT INTO settings VALUES('new','true')`)
				must(t, err)
				must(t, db.Close())
			}
			if !errors.Is(o.Switch(t.Context(), true), ErrChanged) || active(t, o) != target {
				t.Fatal("silent rollback")
			}
		})
	}
}

func TestCrash(t *testing.T) {
	if point := os.Getenv("G03_CRASH_POINT"); point != "" {
		inv := inventory(1)
		o := local(os.Getenv("G03_TEMP_ROOT"), &inv)
		o.checkpoint = func(s string) {
			if s == point {
				os.Exit(73)
			}
		}
		must(t, o.Switch(t.Context(), os.Getenv("G03_BACK") == "true"))
		return
	}
	for _, point := range []string{"copied", "snapshot", "validated", "before-switch", "after-switch", "before-rollback", "after-rollback"} {
		t.Run(point, func(t *testing.T) {
			o, _ := fixture(t, 1)
			back := point == "before-rollback" || point == "after-rollback"
			if back {
				must(t, o.Switch(t.Context(), false))
			}
			cmd := exec.Command(os.Args[0], "-test.run=^TestCrash$")
			cmd.Env = append(os.Environ(), "G03_CRASH_POINT="+point, "G03_TEMP_ROOT="+o.Root, fmt.Sprintf("G03_BACK=%v", back))
			err := cmd.Run()
			var exit *exec.ExitError
			if !errors.As(err, &exit) || exit.ExitCode() != 73 {
				t.Fatalf("no crash: %v", err)
			}
			expected := point == "after-switch" || point == "before-rollback"
			if (active(t, o) != o.Sources[0]) != expected {
				t.Fatal("wrong generation")
			}
			if !expected {
				must(t, o.Switch(t.Context(), false))
			}
			must(t, o.Switch(t.Context(), true))
		})
	}
}
