package storage

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"github.com/google/uuid"
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"testing"
	"time"
)

func must(t *testing.T, e error) {
	t.Helper()
	if e != nil {
		t.Fatal(e)
	}
}
func fixture(t *testing.T, owner string, group string) (*Store, *Evidence) {
	t.Helper()
	base := t.TempDir()
	b := Binding{Owner: owner, Volume: "panel-" + uuid.NewString(), PanelRoot: base}
	v := &Evidence{Owner: owner, Volume: b.Volume, Whole: true, Writable: true, Stopped: true}
	if group != "" {
		b.EngineRoot = "/mnt/storage"
		b.Group = group
		b.Marker = uuid.NewString()
		v.Device = b.EngineRoot + "/" + group + "/" + b.Volume
		v.Marker = b.Marker
		must(t, os.MkdirAll(filepath.Join(base, group, b.Volume), 0700))
		must(t, os.WriteFile(filepath.Join(base, group, "."+b.Volume+".owner"), []byte(b.Marker), 0600))
	}
	s, e := Open(b, func() (Evidence, error) { return *v, nil })
	must(t, e)
	return s, v
}
func TestMissing(t *testing.T) {
	s, v := fixture(t, uuid.NewString(), "servers")
	must(t, s.Ready())
	v.Device = "/other"
	if s.Ready() != ErrMount {
		t.Fatal("device")
	}
	v.Device = "/mnt/storage/servers/" + v.Volume
	must(t, os.Rename(s.dir, s.dir+"-offline"))
	if s.Ready() != ErrMount {
		t.Fatal("offline")
	}
	if _, e := os.Stat(s.dir); !errors.Is(e, os.ErrNotExist) {
		t.Fatal("replacement")
	}
	must(t, os.Mkdir(s.dir, 0700))
	if s.Ready() != ErrMount {
		t.Fatal("empty substitute")
	}
}
func TestKeys(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux container")
	}
	games, backups, keys := t.TempDir(), t.TempDir(), t.TempDir()
	must(t, os.Chmod(keys, 0700))
	must(t, CheckRoots(games, backups, keys))
	if CheckRoots(games, backups, games) == nil {
		t.Fatal("shared keys")
	}
	nested := filepath.Join(games, "private")
	must(t, os.Mkdir(nested, 0700))
	if CheckRoots(games, backups, nested) == nil {
		t.Fatal("nested keys")
	}
	must(t, os.Chmod(keys, 0755))
	if CheckRoots(games, backups, keys) != ErrAccess {
		t.Fatal("unprotected keys")
	}
}
func TestRestrictedMount(t *testing.T) {
	if os.Getenv("SH_STORAGE_RESTRICTED") != "1" {
		t.Skip("requires isolated test mounts")
	}
	for _, tc := range []struct {
		dir  string
		want error
	}{{"/small", ErrSpace}, {"/readonly", ErrAccess}} {
		id := uuid.NewString()
		b := Binding{Owner: id, PanelRoot: tc.dir, Volume: "panel-" + id}
		s, e := Open(b, func() (Evidence, error) {
			return Evidence{Owner: id, Volume: b.Volume, Stopped: true, Whole: true, Writable: true}, nil
		})
		must(t, e)
		if got := s.Ready(); got != tc.want {
			t.Fatalf("%s: %v", tc.dir, got)
		}
	}
}
func TestEditor(t *testing.T) {
	s, v := fixture(t, uuid.NewString(), "")
	p := filepath.Join(s.dir, "world.ini")
	old := []byte("size=1")
	must(t, os.WriteFile(p, old, 0600))
	hash := sha256.Sum256(old)
	save := func() error { return s.Replace("world.ini", hash, []byte("size=2")) }
	v.Writable = false
	if save() != ErrAccess {
		t.Fatal("read-only")
	}
	v.Writable = true
	v.Stopped = false
	if save() != ErrMount {
		t.Fatal("running")
	}
	v.Stopped = true
	s.free = func(string) (uint64, error) { return 1, nil }
	if save() != ErrSpace {
		t.Fatal("space")
	}
	s.free = space
	for _, name := range []string{"../test.ini", "a\\b.txt", "/test.txt", ".env.txt", "a/../test.ini", "NUL.txt", "a:stream", "CON .txt", "setup-code.txt", "secret.json", "server.cfg", "payload.exe", "a.txt."} {
		if safe(name, true) {
			t.Fatal(name)
		}
	}
	if s.Replace("world.ini", hash, []byte("password=hidden")) != ErrAccess {
		t.Fatal("secret")
	}
	if runtime.GOOS == "linux" {
		must(t, os.Symlink(p, filepath.Join(s.dir, "link.ini")))
		if _, e := s.Read("link.ini"); e == nil {
			t.Fatal("link")
		}
	}
	must(t, os.Link(p, filepath.Join(s.dir, "alias.ini")))
	if _, e := s.Read("world.ini"); e == nil {
		t.Fatal("hardlink")
	}
	must(t, os.Remove(filepath.Join(s.dir, "alias.ini")))
	got, e := s.Read("world.ini")
	must(t, e)
	if string(got) != string(old) {
		t.Fatal("original")
	}
	var wg sync.WaitGroup
	results := make(chan error, 8)
	for range 8 {
		wg.Go(func() { results <- save() })
	}
	wg.Wait()
	close(results)
	n := 0
	for e := range results {
		if e == nil {
			n++
		} else if e != ErrChanged {
			t.Fatal(e)
		}
	}
	if n != 1 {
		t.Fatal(n)
	}
}
func TestResume(t *testing.T) {
	id := uuid.NewString()
	a, _ := fixture(t, id, "")
	b, _ := fixture(t, id, "servers")
	other, _ := fixture(t, uuid.NewString(), "backups")
	if _, e := Plan(a, other); e != ErrMount {
		t.Fatal("foreign")
	}
	for _, name := range []string{"one", "two"} {
		must(t, os.WriteFile(filepath.Join(a.dir, name), []byte(name), 0600))
	}
	m, e := Plan(a, b)
	must(t, e)
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	before := b.verify
	b.verify = func() (Evidence, error) {
		if _, e := os.Stat(filepath.Join(b.dir, "one")); e == nil {
			cancel()
		}
		return before()
	}
	if m.Copy(ctx, a, b) != context.Canceled {
		t.Fatal("interruption")
	}
	b.verify = before
	reopened, e := Open(b.b, b.verify)
	must(t, e)
	must(t, m.Copy(t.Context(), a, reopened))
	must(t, m.Verify(a, b))
	active := a.b
	switchTo := func(from, to Binding) error {
		if active != from {
			return ErrChanged
		}
		active = to
		return nil
	}
	must(t, m.Switch(a, b, false, switchTo))
	must(t, m.Switch(a, b, true, switchTo))
	if active != a.b {
		t.Fatal("rollback")
	}
	must(t, os.WriteFile(filepath.Join(b.dir, "one"), []byte("bad"), 0600))
	if m.Verify(a, b) != ErrChanged || m.Copy(t.Context(), a, b) != ErrChanged {
		t.Fatal("modified destination")
	}
	raw, e := os.ReadFile(filepath.Join(a.dir, "one"))
	must(t, e)
	if string(raw) != "one" {
		t.Fatal("source lost")
	}
}
func TestTiming(t *testing.T) {
	for n := range 3 {
		id := uuid.NewString()
		a, _ := fixture(t, id, "servers")
		b, _ := fixture(t, id, "backups")
		must(t, os.Mkdir(filepath.Join(a.dir, "world"), 0700))
		must(t, os.WriteFile(filepath.Join(a.dir, "world", "data.bin"), make([]byte, 1<<20), 0600))
		must(t, os.WriteFile(filepath.Join(a.dir, "config.ini"), []byte("size=1"), 0600))
		start := time.Now()
		data, e := a.Read("config.ini")
		must(t, e)
		r := time.Since(start)
		start = time.Now()
		must(t, a.Replace("config.ini", sha256.Sum256(data), []byte("size=2")))
		w := time.Since(start)
		start = time.Now()
		m, e := Plan(a, b)
		must(t, e)
		must(t, m.Copy(t.Context(), a, b))
		c := time.Since(start)
		start = time.Now()
		must(t, m.Verify(a, b))
		back := time.Since(start)
		fmt.Println(runtime.GOOS, n+1, r, w, c, back)
	}
}
