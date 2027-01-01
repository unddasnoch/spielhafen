package database

import (
	"errors"
	"os"
	"testing"
)

// Only the disposable container in check-upgrade supplies these read-only mounts.
func TestPublishedUpgrade(t *testing.T) {
	if os.Getenv("SH_PUBLISHED_COPY") != "1" {
		t.Skip("requires disposable published panel")
	}
	root := t.TempDir()
	must(t, os.Chmod(root, 0700))
	inv := inventory(0)
	o := local(root, &inv)
	for _, suffix := range []string{"", "-wal"} {
		path := "/old-data/panel.db" + suffix
		if _, e := os.Stat(path); suffix != "" && os.IsNotExist(e) {
			continue
		}
		must(t, copyFile(path, o.Sources[0]+suffix))
	}
	must(t, copyFile("/old-keys/panel.key", o.KeyFile))
	before, _, e := digest(o.Sources[0])
	must(t, e)
	must(t, o.Switch(t.Context(), false))
	must(t, o.Switch(t.Context(), true))
	after, _, e := digest(active(t, o))
	must(t, e)
	if before != after || active(t, o) != o.Sources[0] {
		t.Fatal("legacy database changed")
	}
	must(t, o.Switch(t.Context(), false))
	db, e := openDB(active(t, o))
	must(t, e)
	must(t, os.Mkdir(root+"/keys", 0700))
	s, e := NewSecurity(db, o.KeyFile, root+"/keys", origin)
	must(t, e)
	b := browser{t: t, s: s}
	b.call("login", input{Login: "admin", Password: "G23-disposable-panel-42!"}, 200)
	must(t, db.Close())
	if !errors.Is(o.Switch(t.Context(), true), ErrChanged) || active(t, o) == o.Sources[0] {
		t.Fatal("rollback must not discard the new session")
	}
}
