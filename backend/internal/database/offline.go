// Package database stages a version change on an isolated Linux filesystem.
// The caller must fence both runtimes and world writers for the entire operation.
// No public endpoint or automatic production activation is provided.
package database

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
)

var ErrChanged = errors.New("migration: state changed; manual reconciliation required")
var ErrSpace = errors.New("migration: insufficient space")
var ErrBusy = errors.New("migration: exclusive offline access required")

// Fence must keep v1, v2 and all world writers stopped until release. Snapshot
// returns a stable, sorted inventory including a revision of external data.
type Fence func(context.Context) (snapshot func() (Inventory, error), release func(), err error)
type Offline struct {
	Root       string
	Sources    []string
	KeyFile    string
	Fence      Fence
	checkpoint func(string)
	free       func(string) (uint64, error)
}

type manifest struct {
	Directory, Original, Snapshot, Target, Inventory string
}

func regular(path string) (int64, error) {
	fi, err := os.Lstat(path)
	if err != nil {
		return 0, err
	}
	if !fi.Mode().IsRegular() || fi.Sys().(*syscall.Stat_t).Nlink != 1 {
		return 0, ErrInvalid
	}
	return fi.Size(), nil
}

func digest(path string) (string, int64, error) {
	h := sha256.New()
	var total int64
	for _, suffix := range []string{"", "-wal", "-journal"} {
		n, err := regular(path + suffix)
		if suffix != "" && errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil {
			return "", 0, err
		}
		if suffix == "-journal" && n > 0 {
			return "", 0, ErrBusy
		}
		fmt.Fprintf(h, "%s:%d:", suffix, n)
		f, err := os.Open(path + suffix)
		if err != nil {
			return "", 0, err
		}
		copied, err := io.Copy(h, f)
		f.Close()
		if err != nil || copied != n {
			return "", 0, ErrChanged
		}
		total += n
	}
	return hex.EncodeToString(h.Sum(nil)), total, nil
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	_, err = io.Copy(out, in)
	if err == nil {
		err = out.Sync()
	}
	return errors.Join(err, out.Close())
}

func syncDir(dir string) error {
	d, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer d.Close()
	return d.Sync()
}

func publish(root string, m manifest) error {
	f, err := os.CreateTemp(root, ".switch-")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	err = json.NewEncoder(f).Encode(m)
	if err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		return err
	}
	if err = os.Rename(f.Name(), filepath.Join(root, "active.json")); err != nil {
		return err
	}
	return syncDir(root)
}

func current(root string) (manifest, error) {
	var m manifest
	path := filepath.Join(root, "active.json")
	if _, err := regular(path); errors.Is(err, os.ErrNotExist) {
		return m, nil
	} else if err != nil {
		return m, err
	}
	b, err := os.ReadFile(path)
	if err != nil || json.Unmarshal(b, &m) != nil || !regexp.MustCompile(`^generation-[0-9]+$`).MatchString(m.Directory) {
		return m, ErrInvalid
	}
	return m, nil
}

func space(root string) (uint64, error) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(root, &st); err != nil {
		return 0, err
	}
	return st.Bavail * uint64(st.Bsize), nil
}
func revision(inv Inventory) string {
	b, _ := json.Marshal(inv)
	return fmt.Sprintf("%x", sha256.Sum256(b))
}

func (o Offline) point(label string) {
	if o.checkpoint != nil {
		o.checkpoint(label)
	}
}

// Switch activates a new generation or rolls back an untouched generation.
// An interrupted staging directory is never used again or deleted implicitly.
func (o Offline) Switch(ctx context.Context, rollback bool) error {
	if len(o.Sources) != 1 || o.Fence == nil {
		return ErrBusy
	}
	source := o.Sources[0]
	for _, path := range []string{o.Root, source, o.KeyFile} {
		resolved, err := filepath.EvalSymlinks(path)
		if !filepath.IsAbs(path) || err != nil || resolved != path {
			if path == o.KeyFile {
				return ErrKey
			}
			return ErrInvalid
		}
	}
	dir, err := os.Open(o.Root)
	if err != nil {
		return err
	}
	defer dir.Close()
	st, err := dir.Stat()
	if err != nil || !st.IsDir() || st.Mode().Perm()&0077 != 0 || st.Sys().(*syscall.Stat_t).Uid != uint32(os.Getuid()) {
		return ErrInvalid
	}
	if syscall.Flock(int(dir.Fd()), syscall.LOCK_EX|syscall.LOCK_NB) != nil {
		return ErrBusy
	}
	snapshot, release, err := o.Fence(ctx)
	if err != nil {
		return err
	}
	if release == nil {
		return ErrBusy
	}
	defer release()
	if snapshot == nil {
		return ErrBusy
	}
	inv, err := snapshot()
	if err != nil || inv.DataRevision == "" {
		return ErrBusy
	}
	if n, err := regular(o.KeyFile); err != nil || n != 32 {
		return ErrKey
	}
	key, err := os.ReadFile(o.KeyFile)
	if err != nil {
		return ErrKey
	}
	defer clear(key)
	checkKey := func() error {
		if n, e := regular(o.KeyFile); e != nil || n != 32 {
			return ErrKey
		}
		now, e := os.ReadFile(o.KeyFile)
		defer clear(now)
		if e != nil || subtle.ConstantTimeCompare(now, key) != 1 {
			return ErrKey
		}
		return nil
	}
	original, size, err := digest(source)
	if err != nil {
		return err
	}
	m, err := current(o.Root)
	if err != nil {
		return err
	}
	if m.Directory != "" {
		if !rollback {
			return ErrBusy
		}
		base := filepath.Join(o.Root, m.Directory)
		if resolved, err := filepath.EvalSymlinks(base); err != nil || resolved != base {
			return ErrInvalid
		}
		target, _, e1 := digest(filepath.Join(base, "panel.db"))
		backup, _, e2 := digest(filepath.Join(base, "original.db"))
		if e1 != nil || e2 != nil || target != m.Target || backup != m.Snapshot || original != m.Original || revision(inv) != m.Inventory {
			return ErrChanged
		}
		db, err := openDB(filepath.Join(base, "panel.db"))
		if err != nil {
			return err
		}
		err = checkVault(db, key)
		db.Close()
		if err != nil {
			return err
		}
		if err = ctx.Err(); err != nil {
			return err
		}
		o.point("before-rollback")
		if err = checkKey(); err != nil {
			return err
		}
		again, err := snapshot()
		if err != nil || revision(again) != m.Inventory {
			return ErrChanged
		}
		if err = os.Rename(filepath.Join(o.Root, "active.json"), filepath.Join(base, "retired.json")); err != nil {
			return err
		}
		if err = syncDir(o.Root); err != nil {
			return err
		}
		if err = syncDir(base); err != nil {
			return err
		}
		o.point("after-rollback")
		return nil
	}
	if rollback {
		return ErrBusy
	}
	if o.free == nil {
		o.free = space
	}
	available, err := o.free(o.Root)
	if err != nil || size < 100 || available < 32<<20 || uint64(size) > (available-(32<<20))/5 {
		return ErrSpace
	}
	stage, err := os.MkdirTemp(o.Root, "generation-")
	if err != nil {
		return err
	}
	backup := filepath.Join(stage, "original.db")
	target := filepath.Join(stage, "panel.db")
	if err = copyFile(source, backup); err != nil {
		return err
	}
	if n, e := regular(source + "-wal"); e == nil && n > 0 {
		if err = copyFile(source+"-wal", backup+"-wal"); err != nil {
			return err
		}
	} else if e != nil && !errors.Is(e, os.ErrNotExist) {
		return e
	}
	o.point("copied")
	if err = consolidate(backup); err != nil {
		return err
	}
	if err = copyFile(backup, target); err != nil {
		return err
	}
	o.point("snapshot")
	db, err := openDB(target)
	if err != nil {
		return err
	}
	err = upgrade(ctx, db, key, inv)
	if err == nil {
		err = compareLegacy(db, backup)
	}
	if closeErr := db.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	o.point("validated")
	m = manifest{Directory: filepath.Base(stage), Original: original, Inventory: revision(inv)}
	if m.Snapshot, _, err = digest(backup); err != nil {
		return err
	}
	if m.Target, _, err = digest(target); err != nil {
		return err
	}
	if err = syncDir(stage); err != nil {
		return err
	}
	if err = syncDir(o.Root); err != nil {
		return err
	}
	o.point("before-switch")
	if err = checkKey(); err != nil {
		return err
	}
	again, err := snapshot()
	if err != nil || revision(again) != m.Inventory {
		return ErrChanged
	}
	if now, _, err := digest(source); err != nil || now != original {
		return ErrChanged
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	if err = publish(o.Root, m); err != nil {
		return err
	}
	o.point("after-switch")
	return nil
}

func consolidate(path string) error {
	db, err := openDB(path)
	if err != nil {
		return err
	}
	defer db.Close()
	if err = validateSource(db); err != nil {
		return err
	}
	var mode string
	if err = db.QueryRow("PRAGMA journal_mode=DELETE").Scan(&mode); err != nil || mode != "delete" {
		return ErrInvalid
	}
	return integrity(db)
}

func compareLegacy(db *sql.DB, backup string) error {
	if _, err := db.Exec("ATTACH DATABASE ? AS old", backup); err != nil {
		return err
	}
	for name := range legacyColumns {
		var count int
		if err := db.QueryRow("SELECT count(*) FROM old.sqlite_schema WHERE type='table' AND name=?", name).Scan(&count); err != nil {
			return err
		}
		if count == 0 {
			continue
		}
		for _, pair := range [][2]string{{"main", "old"}, {"old", "main"}} {
			// Include multiplicity: consents can contain identical records.
			cols := legacyColumns[name]
			q := fmt.Sprintf("SELECT %s,count(*) FROM %%s.%s GROUP BY %s", cols, name, cols)
			diff := strings.Join([]string{fmt.Sprintf(q, pair[0]), fmt.Sprintf(q, pair[1])}, " EXCEPT ")
			if err := db.QueryRow("SELECT count(*) FROM (" + diff + ")").Scan(&count); err != nil || count != 0 {
				return ErrChanged
			}
		}
	}
	return nil
}
