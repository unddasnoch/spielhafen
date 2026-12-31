// Package storage works only on existing authorized roots. Keep a stopped-server
// lease across calls; container writers cannot participate in file versioning.
package storage

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"github.com/google/uuid"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"unicode/utf8"
)

var (
	ErrMount   = errors.New("Speicherzuordnung prüfen. Server bleibt gestoppt.")
	ErrAccess  = errors.New("Pfad, Dateityp oder Schreibrechte prüfen.")
	ErrSpace   = errors.New("Zu wenig freier Speicher. Speicherplatz und Reserve prüfen.")
	ErrChanged = errors.New("Datei oder Speicherziel wurde geändert. Neu laden und vergleichen.")
	gate       sync.Mutex
	volumeName = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,175}$`)
	device     = regexp.MustCompile(`(?i)^(con(in\$|out\$)?|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])([ .]|$)`)
	sensitive  = regexp.MustCompile(`(?i)(pass(word|code|wd)|token|secret|credential|private|api[_-]?key|license|auth|setup[_ -]?code|invite[_ -]?code|bearer |\.key|\.pem|\.pfx|\.db|server\.cfg)`)
)

const maxText = 1 << 20

type Binding struct {
	Owner, Volume, PanelRoot, EngineRoot, Group, Marker string
}

// Configure only after all three roots exist. Never put keys under a pool
// or expose them through a nested backup tree.
func CheckRoots(games, backups, keys string) error {
	dirs := []string{games, backups, keys}
	for i, dir := range dirs {
		st, e := os.Lstat(dir)
		if !canonical(dir) || e != nil || !st.IsDir() {
			return ErrMount
		}
		if i == 2 && !private(st) {
			return ErrAccess
		}
		for j, other := range dirs {
			if i == j {
				continue
			}
			if info, err := os.Stat(other); err != nil || os.SameFile(st, info) {
				return ErrMount
			}
			rel, e := filepath.Rel(dir, other)
			if e == nil && filepath.IsLocal(rel) {
				return ErrMount
			}
		}
	}
	return nil
}

// Evidence must be obtained independently from inspect, never from browser input.
type Evidence struct {
	Owner, Volume, Device, Marker string
	Whole, Writable, Stopped      bool
}
type Verify func() (Evidence, error)
type Store struct {
	b        Binding
	verify   Verify
	dir      string
	identity fs.FileInfo
	free     func(string) (uint64, error)
}

func canonical(p string) bool {
	real, e := filepath.EvalSymlinks(p)
	return e == nil && filepath.IsAbs(p) && filepath.Clean(p) == p && real == p && filepath.Dir(p) != p
}
func Open(b Binding, verify Verify) (*Store, error) {
	if verify == nil || !canonical(b.PanelRoot) || !volumeName.MatchString(b.Volume) || len(b.Owner) != 36 || uuid.Validate(b.Owner) != nil {
		return nil, ErrMount
	}
	dir := b.PanelRoot
	if b.EngineRoot != "" {
		if b.Group != "servers" && b.Group != "backups" || len(b.Marker) != 36 || uuid.Validate(b.Marker) != nil || !path.IsAbs(b.EngineRoot) || path.Clean(b.EngineRoot) != b.EngineRoot || b.EngineRoot == "/" || strings.ContainsAny(b.EngineRoot, `,\:*`) {
			return nil, ErrMount
		}
		dir = filepath.Join(dir, b.Group, b.Volume)
	} else if b.Marker != "" || b.Group != "" {
		return nil, ErrMount
	}
	st, e := os.Lstat(dir)
	if e != nil || !st.IsDir() {
		return nil, ErrMount
	}
	s := &Store{b, verify, dir, st, space}
	if e = s.validate(); e != nil {
		return nil, e
	}
	return s, nil
}
func (s *Store) validate() error {
	b := s.b
	v, e := s.verify()
	if e != nil || v.Owner != b.Owner || v.Volume != b.Volume || !v.Whole || !v.Stopped || v.Marker != b.Marker {
		return ErrMount
	}
	if !v.Writable {
		return ErrAccess
	}
	st, e := os.Lstat(s.dir)
	if e != nil || !canonical(s.dir) || !os.SameFile(st, s.identity) {
		return ErrMount
	}
	if b.EngineRoot == "" {
		if v.Device != "" {
			return ErrMount
		}
		return nil
	}
	if v.Device != path.Join(b.EngineRoot, b.Group, b.Volume) {
		return ErrMount
	}
	marker := filepath.Join(filepath.Dir(s.dir), "."+b.Volume+".owner")
	m, e := os.Lstat(marker)
	if e != nil || !m.Mode().IsRegular() || m.Size() != 36 {
		return ErrMount
	}
	raw, e := os.ReadFile(marker)
	if e != nil || string(raw) != b.Marker {
		return ErrMount
	}
	return nil
}
func (s *Store) root() (*os.Root, error) {
	if e := s.validate(); e != nil {
		return nil, e
	}
	r, e := os.OpenRoot(s.dir)
	if e != nil {
		return nil, ErrMount
	}
	st, e := r.Stat(".")
	if e != nil || !os.SameFile(st, s.identity) {
		r.Close()
		return nil, ErrMount
	}
	return r, nil
}
func (s *Store) capacity(n uint64) error {
	avail, e := s.free(s.dir)
	if e != nil || avail < n || avail-n < 16<<20 {
		return ErrSpace
	}
	return nil
}
func safe(name string, editor bool) bool {
	if name == "." || !fs.ValidPath(name) || strings.ContainsAny(name, "\\:*?\"<>|") || strings.IndexFunc(name, func(r rune) bool { return r < 32 || r == 127 }) >= 0 {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if device.MatchString(part) || strings.HasPrefix(part, " ") || strings.HasSuffix(part, ".") || strings.HasSuffix(part, " ") || editor && (strings.HasPrefix(part, ".") || sensitive.MatchString(part)) {
			return false
		}
	}
	return !editor || regexp.MustCompile(`(?i)\.(txt|ini|json|yaml|yml|toml|properties|cfg)$`).MatchString(name)
}
func regular(r *os.Root, name string) (*os.File, fs.FileInfo, error) {
	if !safe(name, false) {
		return nil, nil, ErrAccess
	}
	parts := strings.Split(name, "/")
	for i := range parts {
		st, e := r.Lstat(strings.Join(parts[:i+1], "/"))
		if e != nil || st.Mode()&os.ModeSymlink != 0 || i < len(parts)-1 && !st.IsDir() || i == len(parts)-1 && !st.Mode().IsRegular() {
			return nil, nil, ErrAccess
		}
	}
	f, e := r.Open(name)
	if e != nil {
		return nil, nil, ErrAccess
	}
	st, e := f.Stat()
	if e != nil || !st.Mode().IsRegular() || !single(f) {
		f.Close()
		return nil, nil, ErrAccess
	}
	return f, st, nil
}
func text(v []byte) bool {
	return len(v) <= maxText && utf8.Valid(v) && !bytes.ContainsRune(v, 0) && !sensitive.Match(v)
}
func read(r *os.Root, name string) ([]byte, fs.FileMode, error) {
	if !safe(name, true) {
		return nil, 0, ErrAccess
	}
	f, st, e := regular(r, name)
	if e != nil {
		return nil, 0, e
	}
	defer f.Close()
	v, e := io.ReadAll(io.LimitReader(f, maxText+1))
	if e != nil || !text(v) {
		return nil, 0, ErrAccess
	}
	return v, st.Mode().Perm(), nil
}
func (s *Store) Read(name string) ([]byte, error) {
	r, e := s.root()
	if e != nil {
		return nil, e
	}
	defer r.Close()
	b, _, e := read(r, name)
	return b, e
}
func (s *Store) Replace(name string, expected [32]byte, data []byte) error {
	gate.Lock()
	defer gate.Unlock()
	if !text(data) {
		return ErrAccess
	}
	r, e := s.root()
	if e != nil {
		return e
	}
	defer r.Close()
	old, mode, e := read(r, name)
	if e != nil {
		return e
	}
	if mode&0222 == 0 {
		return ErrAccess
	}
	if sha256.Sum256(old) != expected {
		return ErrChanged
	}
	if e = s.capacity(uint64(len(data))); e != nil {
		return e
	}
	return atomic(r, name, mode, bytes.NewReader(data), func() error {
		if e := s.validate(); e != nil {
			return e
		}
		v, m, e := read(r, name)
		if e != nil || m != mode || sha256.Sum256(v) != expected {
			return ErrChanged
		}
		return nil
	})
}
func atomic(r *os.Root, name string, mode fs.FileMode, src io.Reader, validate func() error) error {
	dir := path.Dir(name)
	tmp := path.Join(dir, ".sh-"+uuid.NewString())
	f, e := r.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return ErrAccess
	}
	defer r.Remove(tmp)
	_, e = io.Copy(f, src)
	if e == nil {
		e = f.Chmod(mode)
	}
	if errors.Join(e, f.Sync(), f.Close()) != nil {
		return ErrAccess
	}
	if e = validate(); e != nil {
		return e
	}
	if r.Rename(tmp, name) != nil {
		return ErrAccess
	}
	return flush(r, dir)
}

// Ready must succeed before a world start. Test the actual panel runtime user.
func (s *Store) Ready() error {
	gate.Lock()
	defer gate.Unlock()
	r, e := s.root()
	if e != nil {
		return e
	}
	defer r.Close()
	if e = s.capacity(1); e != nil {
		return e
	}
	name := ".probe-" + uuid.NewString()
	if e = atomic(r, name, 0600, strings.NewReader("x"), s.validate); e != nil {
		return e
	}
	return r.Remove(name)
}
