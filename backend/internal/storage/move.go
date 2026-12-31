package storage

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"io"
	"io/fs"
	"os"
	"path"
	"slices"
	"time"
)

type entry struct {
	Name     string
	Dir      bool
	Mode     fs.FileMode
	Size     int64
	Hash     [32]byte
	Modified int64
}

func inventory(r *os.Root) ([]entry, error) {
	var list []entry
	err := fs.WalkDir(r.FS(), ".", func(name string, d fs.DirEntry, e error) error {
		if e != nil {
			return ErrAccess
		}
		if name == "." {
			return nil
		}
		if !safe(name, false) || d.Type()&os.ModeSymlink != 0 {
			return ErrAccess
		}
		st, e := d.Info()
		if e != nil {
			return ErrAccess
		}
		item := entry{Name: name, Dir: d.IsDir(), Mode: st.Mode().Perm(), Modified: st.ModTime().UnixNano()}
		if !item.Dir {
			f, _, e := regular(r, name)
			if e != nil {
				return e
			}
			h := sha256.New()
			item.Size, e = io.Copy(h, f)
			f.Close()
			if e != nil || item.Size != st.Size() {
				return ErrChanged
			}
			copy(item.Hash[:], h.Sum(nil))
		}
		list = append(list, item)
		return nil
	})
	return list, err
}

// Persist this checkpoint in trusted job storage before copying. The caller
// switches the engine binding only after Verify, while holding the same lease.
type Move struct {
	Source, Destination Binding
	Digest              [32]byte
}

func digest(list []entry) [32]byte {
	list = slices.Clone(list)
	for i := range list {
		// Directory timestamps can change asynchronously on NTFS. Compare
		// their names, permissions and entire contents instead.
		if list[i].Dir {
			list[i].Modified = 0
		}
	}
	data, _ := json.Marshal(list)
	return sha256.Sum256(data)
}
func roots(a, b *Store) (*os.Root, *os.Root, error) {
	if a.b.Owner != b.b.Owner || a.b.Volume == b.b.Volume || os.SameFile(a.identity, b.identity) {
		return nil, nil, ErrMount
	}
	x, e := a.root()
	if e != nil {
		return nil, nil, e
	}
	y, e := b.root()
	if e != nil {
		x.Close()
		return nil, nil, e
	}
	return x, y, nil
}
func Plan(a, b *Store) (Move, error) {
	gate.Lock()
	defer gate.Unlock()
	x, y, e := roots(a, b)
	if e != nil {
		return Move{}, e
	}
	defer x.Close()
	defer y.Close()
	current, e := inventory(y)
	if e != nil || len(current) != 0 {
		return Move{}, ErrChanged
	}
	list, e := inventory(x)
	if e != nil {
		return Move{}, e
	}
	return Move{a.b, b.b, digest(list)}, nil
}
func (m Move) Verify(a, b *Store) error {
	gate.Lock()
	defer gate.Unlock()
	return m.run(context.Background(), a, b, false)
}
func (m Move) Copy(ctx context.Context, a, b *Store) error {
	return m.CopyTracked(ctx, a, b, nil)
}
func (m Move) CopyTracked(ctx context.Context, a, b *Store, report func(int64) error) error {
	gate.Lock()
	defer gate.Unlock()
	return m.run(ctx, a, b, true, report)
}
func (m Move) run(ctx context.Context, a, b *Store, resume bool, reports ...func(int64) error) error {
	if m.Source != a.b || m.Destination != b.b {
		return ErrMount
	}
	x, y, e := roots(a, b)
	if e != nil {
		return e
	}
	defer x.Close()
	defer y.Close()
	list, e := inventory(x)
	if e != nil || digest(list) != m.Digest {
		return ErrChanged
	}
	partial, e := inventory(y)
	if e != nil {
		return e
	}
	if !resume {
		if digest(partial) != m.Digest {
			return ErrChanged
		}
		return nil
	}
	known := map[string]entry{}
	var copied int64
	var needed uint64
	for _, item := range list {
		known[item.Name] = item
		needed += uint64(item.Size)
	}
	for _, item := range partial {
		target, ok := known[item.Name]
		if !ok || target.Dir != item.Dir || !item.Dir && target != item {
			return ErrChanged
		}
		needed -= uint64(item.Size)
		copied += item.Size
		delete(known, item.Name)
	}
	if e = b.capacity(needed); e != nil {
		return e
	}
	for _, item := range list {
		if e = ctx.Err(); e != nil {
			return e
		}
		if _, ok := known[item.Name]; !ok {
			continue
		}
		if item.Dir {
			if y.Mkdir(item.Name, 0700) != nil {
				return ErrAccess
			}
			continue
		}
		f, _, err := regular(x, item.Name)
		if err != nil {
			return err
		}
		err = atomic(y, item.Name, item.Mode, f, func() error {
			if e := ctx.Err(); e != nil {
				return e
			}
			if _, e := y.Lstat(item.Name); !os.IsNotExist(e) {
				return ErrChanged
			}
			return b.validate()
		})
		f.Close()
		if err != nil {
			return err
		}
		t := time.Unix(0, item.Modified)
		if y.Chtimes(item.Name, t, t) != nil {
			return ErrAccess
		}
		copied += item.Size
		if len(reports) > 0 && reports[0] != nil {
			if err := reports[0](copied); err != nil {
				return err
			}
		}
	}
	for _, item := range slices.Backward(list) {
		if !item.Dir {
			continue
		}
		t := time.Unix(0, item.Modified)
		if y.Chmod(item.Name, item.Mode) != nil || y.Chtimes(item.Name, t, t) != nil {
			return ErrAccess
		}
		if e = flush(y, path.Dir(item.Name)); e != nil {
			return e
		}
	}
	if e = ctx.Err(); e != nil {
		return e
	}
	return m.run(ctx, a, b, false)
}

// Commit must compare-and-swap the durable volume pointer in one transaction
// while the caller still owns the stopped-server lease.
func (m Move) Switch(a, b *Store, back bool, commit func(Binding, Binding) error) error {
	gate.Lock()
	defer gate.Unlock()
	if commit == nil || b.b.Group == "backups" || a.b.Group == "backups" {
		return ErrMount
	}
	if err := m.run(context.Background(), a, b, false); err != nil {
		return err
	}
	if back {
		return commit(b.b, a.b)
	}
	return commit(a.b, b.b)
}
