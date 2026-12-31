package storage

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"slices"
	"time"

	"filippo.io/age"
	"github.com/google/uuid"
)

// Archive is kept in the trusted catalog, never read from an uploaded file.
type Archive struct {
	Tree                                           [32]byte
	ID, Owner, Destination, Kind, Variant, Version string
	At                                             int64 `json:"at"`
	Size, Expanded                                 int64
	Hash                                           [32]byte
}
type manifest struct {
	Format                            int
	ID, Owner, Kind, Variant, Version string
	Entries                           []entry
}
type Repository struct {
	Target   *Store
	Identity *age.X25519Identity
	Quota    int64
}

func (a Archive) name() string { return a.ID + ".age" }
func (a Archive) valid() bool {
	return len(a.ID) == 36 && uuid.Validate(a.ID) == nil && len(a.Owner) == 36 && uuid.Validate(a.Owner) == nil &&
		slices.Contains([]string{"game", "panel", "keys"}, a.Kind) && a.Variant != "" && a.Version != "" && len(a.Version) <= 256 && len(a.Variant) <= 128
}
func (p Repository) open(a Archive) (*os.Root, error) {
	if p.Target == nil || p.Identity == nil || !a.valid() || p.Quota <= 0 || p.Target.b.Volume != a.Destination || p.Target.b.Owner != a.Owner || p.Target.b.Group == "servers" {
		return nil, ErrAccess
	}
	return p.Target.root()
}
func separate(a, b *Store) bool {
	if a == nil || b == nil || os.SameFile(a.identity, b.identity) {
		return false
	}
	x, e := filepath.Rel(a.dir, b.dir)
	y, f := filepath.Rel(b.dir, a.dir)
	return e == nil && f == nil && !filepath.IsLocal(x) && !filepath.IsLocal(y)
}

type budgetWriter struct {
	w    io.Writer
	left int64
}

func (b *budgetWriter) Write(v []byte) (int, error) {
	if int64(len(v)) > b.left {
		return 0, ErrSpace
	}
	n, e := b.w.Write(v)
	b.left -= int64(n)
	return n, e
}

type cancelReader struct {
	ctx context.Context
	r   io.Reader
}

func (c cancelReader) Read(v []byte) (int, error) {
	if e := c.ctx.Err(); e != nil {
		return 0, e
	}
	return c.r.Read(v)
}
func (p Repository) Create(ctx context.Context, src *Store, id, kind, variant, version string) (Archive, error) {
	return p.CreateTracked(ctx, src, id, kind, variant, version, nil)
}

// Record the verified digest in the job journal before publishing the name.
func (p Repository) CreateTracked(ctx context.Context, src *Store, id, kind, variant, version string, journal func(Archive) error) (Archive, error) {
	gate.Lock()
	defer gate.Unlock()
	if !separate(src, p.Target) || src.b.Owner != p.Target.b.Owner || src.b.Group == "backups" {
		return Archive{}, ErrMount
	}
	a := Archive{ID: id, Owner: src.b.Owner, Destination: p.Target.b.Volume, Kind: kind, Variant: variant, Version: version, At: time.Now().UnixMilli()}
	dst, e := p.open(a)
	if e != nil {
		return Archive{}, e
	}
	defer dst.Close()
	r, e := src.root()
	if e != nil {
		return Archive{}, e
	}
	defer r.Close()
	if _, e = dst.Lstat(a.name()); !errors.Is(e, fs.ErrNotExist) {
		return Archive{}, ErrChanged
	}
	list, e := inventory(r)
	if e != nil {
		return Archive{}, e
	}
	if len(list) == 0 || len(list) > 100000 {
		return Archive{}, ErrAccess
	}
	a.Tree = digest(list)
	header, e := json.Marshal(manifest{1, id, a.Owner, kind, variant, version, list})
	if e != nil || len(header) > 32<<20 {
		return Archive{}, ErrAccess
	}
	for _, item := range list {
		if item.Size < 0 || item.Size > p.Quota-a.Expanded {
			return Archive{}, ErrSpace
		}
		a.Expanded += item.Size
	}
	left := p.Quota
	files, e := fs.ReadDir(dst.FS(), ".")
	if e != nil {
		return Archive{}, e
	}
	for _, f := range files {
		st, e := f.Info()
		if e != nil || !st.Mode().IsRegular() {
			return Archive{}, ErrAccess
		}
		if st.Size() > left {
			return Archive{}, ErrSpace
		}
		left -= st.Size()
	}
	if left < a.Expanded || left-a.Expanded < int64(len(header)) || p.Target.capacity(uint64(a.Expanded)+uint64(len(header))+uint64(a.Expanded/1024)+65536) != nil {
		return Archive{}, ErrSpace
	}
	tmp := ".pending-" + uuid.NewString()
	out, e := dst.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if e != nil {
		return Archive{}, e
	}
	defer dst.Remove(tmp)
	defer out.Close()
	h := sha256.New()
	limit := &budgetWriter{io.MultiWriter(out, h), left}
	stream, e := age.Encrypt(limit, p.Identity.Recipient())
	if e != nil {
		return Archive{}, e
	}
	if e = binary.Write(stream, binary.BigEndian, uint32(len(header))); e != nil {
		return Archive{}, e
	}
	if _, e = stream.Write(header); e != nil {
		return Archive{}, e
	}
	for _, item := range list {
		if item.Dir {
			continue
		}
		file, _, e := regular(r, item.Name)
		if e != nil {
			return Archive{}, e
		}
		_, e = io.CopyN(stream, cancelReader{ctx, file}, item.Size)
		file.Close()
		if e != nil {
			return Archive{}, e
		}
	}
	if e = stream.Close(); e != nil {
		return Archive{}, e
	}
	if e = out.Sync(); e != nil {
		return Archive{}, e
	}
	if e = out.Close(); e != nil {
		return Archive{}, e
	}
	a.Size = left - limit.left
	copy(a.Hash[:], h.Sum(nil))
	if e = unpack(ctx, dst, tmp, p.Identity, a, nil); e != nil {
		return Archive{}, e
	}
	current, e := inventory(r)
	if e != nil || digest(current) != digest(list) || src.validate() != nil || p.Target.validate() != nil {
		return Archive{}, ErrChanged
	}
	if e = ctx.Err(); e != nil {
		return Archive{}, e
	}
	if journal != nil {
		if e = journal(a); e != nil {
			return Archive{}, e
		}
	}
	// Link rather than overwrite a concurrently published archive.
	if e = dst.Link(tmp, a.name()); e != nil {
		return Archive{}, e
	}
	if e = dst.Remove(tmp); e != nil {
		return Archive{}, e
	}
	if e = flush(dst, "."); e != nil {
		return Archive{}, e
	}
	return a, nil
}

// BindingFor returns only verified stopped mounts, including after a crash.
func (s *Store) BindingFor(owner string) (Binding, error) {
	if s == nil || s.b.Owner != owner {
		return Binding{}, ErrMount
	}
	if err := s.validate(); err != nil {
		return Binding{}, err
	}
	return s.b, nil
}

// Seal lets the job verify a staged tree again after interruption.
func (s *Store) Seal() ([32]byte, error) {
	gate.Lock()
	defer gate.Unlock()
	r, e := s.root()
	if e != nil {
		return [32]byte{}, e
	}
	defer r.Close()
	list, e := inventory(r)
	if e != nil {
		return [32]byte{}, e
	}
	return digest(list), s.validate()
}

// ExportPanel is used under the offline fence, with separate recovery keys.
func ExportPanel(ctx context.Context, panel, keys *Store, dataRepo, keyRepo Repository, version string) (Archive, Archive, error) {
	var empty Archive
	all := []*Store{panel, keys, dataRepo.Target, keyRepo.Target}
	for i, a := range all {
		for _, b := range all[i+1:] {
			if !separate(a, b) {
				return empty, empty, ErrMount
			}
		}
	}
	if dataRepo.Identity == nil || keyRepo.Identity == nil || dataRepo.Identity.Recipient().String() == keyRepo.Identity.Recipient().String() {
		return empty, empty, ErrAccess
	}
	a, e := dataRepo.Create(ctx, panel, uuid.NewString(), "panel", "spielhafen", version)
	if e != nil {
		return empty, empty, e
	}
	b, e := keyRepo.Create(ctx, keys, uuid.NewString(), "keys", "spielhafen", version)
	if e != nil {
		return empty, empty, e
	}
	return a, b, nil
}

func unpack(ctx context.Context, r *os.Root, name string, key *age.X25519Identity, a Archive, dst *os.Root) error {
	f, st, e := regular(r, name)
	if e != nil {
		return e
	}
	defer f.Close()
	if st.Size() != a.Size || a.Size <= 0 || a.Expanded < 0 {
		return ErrChanged
	}
	hash := sha256.New()
	reader, e := age.Decrypt(io.TeeReader(cancelReader{ctx, f}, hash), key)
	if e != nil {
		return ErrChanged
	}
	var size uint32
	if binary.Read(reader, binary.BigEndian, &size) != nil || size > 32<<20 {
		return ErrChanged
	}
	raw := make([]byte, size)
	var m manifest
	if _, e = io.ReadFull(reader, raw); e != nil || json.Unmarshal(raw, &m) != nil || m.Format != 1 || m.ID != a.ID || m.Owner != a.Owner || m.Kind != a.Kind || m.Variant != a.Variant || m.Version != a.Version || len(m.Entries) == 0 || len(m.Entries) > 100000 {
		return ErrChanged
	}
	if digest(m.Entries) != a.Tree {
		return ErrChanged
	}
	left := a.Expanded
	for _, item := range m.Entries {
		if !safe(item.Name, false) || item.Size < 0 || item.Size > left || item.Mode != item.Mode.Perm() {
			return ErrAccess
		}
		if item.Dir {
			if dst != nil {
				if e = dst.Mkdir(item.Name, 0700); e != nil {
					return e
				}
			}
			continue
		}
		left -= item.Size
		h := sha256.New()
		var w io.Writer = h
		var out *os.File
		if dst != nil {
			out, e = dst.OpenFile(item.Name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
			if e != nil {
				return e
			}
			w = io.MultiWriter(out, h)
		}
		_, e = io.CopyN(w, reader, item.Size)
		if out != nil {
			if e == nil {
				e = out.Chmod(item.Mode)
			}
			if e == nil {
				e = out.Sync()
			}
			if ce := out.Close(); e == nil {
				e = ce
			}
		}
		if e != nil || [32]byte(h.Sum(nil)) != item.Hash {
			return ErrChanged
		}
		if dst != nil {
			stamp := time.Unix(0, item.Modified)
			if e = dst.Chtimes(item.Name, stamp, stamp); e != nil {
				return e
			}
			if e = flush(dst, path.Dir(item.Name)); e != nil {
				return e
			}
		}
	}
	var tail [1]byte
	if n, e := reader.Read(tail[:]); n != 0 || e != io.EOF || left != 0 || [32]byte(hash.Sum(nil)) != a.Hash {
		return ErrChanged
	}
	if dst != nil {
		for _, item := range slices.Backward(m.Entries) {
			if item.Dir {
				if e = dst.Chmod(item.Name, item.Mode); e != nil {
					return e
				}
				if e = flush(dst, item.Name); e != nil {
					return e
				}
			}
		}
		check, e := inventory(dst)
		if e != nil || digest(check) != digest(m.Entries) {
			return ErrChanged
		}
		return flush(dst, ".")
	}
	return nil
}
func (p Repository) Verify(ctx context.Context, a Archive) error {
	gate.Lock()
	defer gate.Unlock()
	return p.verify(ctx, a)
}

// Retire only explicit catalog entries, after checking every retained copy.
// Callers exclude pinned return points and persist successful removals.
func (p Repository) Retire(ctx context.Context, records []Archive, keep int) ([]Archive, error) {
	gate.Lock()
	defer gate.Unlock()
	if keep < 1 || len(records) == 0 {
		return nil, ErrAccess
	}
	records = slices.Clone(records)
	slices.SortStableFunc(records, func(a, b Archive) int { return time.UnixMilli(b.At).Compare(time.UnixMilli(a.At)) })
	first := records[0]
	seen := map[string]bool{}
	for _, a := range records {
		if a.Kind != first.Kind || a.Owner != first.Owner || a.Variant != first.Variant || seen[a.ID] {
			return nil, ErrAccess
		}
		seen[a.ID] = true
		if e := p.verify(ctx, a); e != nil {
			return nil, e
		}
	}
	if len(records) <= keep {
		return nil, nil
	}
	r, e := p.open(first)
	if e != nil {
		return nil, e
	}
	defer r.Close()
	var removed []Archive
	for _, a := range records[keep:] {
		if ctx.Err() != nil || p.Target.validate() != nil {
			return removed, ErrChanged
		}
		if e = r.Remove(a.name()); e != nil {
			return removed, e
		}
		removed = append(removed, a)
	}
	return removed, flush(r, ".")
}
func (p Repository) verify(ctx context.Context, a Archive) error {
	r, e := p.open(a)
	if e != nil {
		return e
	}
	defer r.Close()
	if e = unpack(ctx, r, a.name(), p.Identity, a, nil); e != nil {
		return e
	}
	return p.Target.validate()
}

// Stage requires an empty, unbound, independently leased destination.
func (p Repository) Stage(ctx context.Context, a Archive, dst *Store) error {
	gate.Lock()
	defer gate.Unlock()
	if !separate(p.Target, dst) || dst.b.Group == "backups" || a.Kind != "game" && dst.b.Owner != a.Owner {
		return ErrAccess
	}
	if e := p.verify(ctx, a); e != nil {
		return e
	}
	r, e := p.open(a)
	if e != nil {
		return e
	}
	defer r.Close()
	out, e := dst.root()
	if e != nil {
		return e
	}
	defer out.Close()
	files, e := fs.ReadDir(out.FS(), ".")
	if e != nil || len(files) != 0 {
		return ErrAccess
	}
	if e = dst.capacity(uint64(a.Expanded)); e != nil {
		return e
	}
	if e = unpack(ctx, r, a.name(), p.Identity, a, out); e != nil {
		return e
	}
	if p.Target.validate() != nil || dst.validate() != nil {
		return ErrMount
	}
	return ctx.Err()
}
