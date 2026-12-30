package database

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"syscall"
)

var denied = errors.New("access denied")

func token() string { var b [32]byte; rand.Read(b[:]); return hex.EncodeToString(b[:]) }
func binding(kind, scope string) []byte {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	_ = enc.Encode([]string{kind, scope})
	return bytes.TrimSuffix(b.Bytes(), []byte("\n"))
}
func (s *Security) key(tx *sql.Tx) (cipher.AEAD, error) {
	var name string
	if tx.QueryRow("SELECT file FROM key_generation WHERE singleton=1").Scan(&name) != nil {
		return nil, ErrKey
	}
	path := s.legacy
	if name != "legacy" {
		if !regexp.MustCompile(`^[0-9a-f]{64}$`).MatchString(name) {
			return nil, ErrKey
		}
		path = filepath.Join(s.keys, name)
	}
	info, e := os.Lstat(path)
	if e != nil || !info.Mode().IsRegular() || info.Mode().Perm()&0077 != 0 || info.Size() != 32 || info.Sys().(*syscall.Stat_t).Nlink != 1 {
		return nil, ErrKey
	}
	raw, e := os.ReadFile(path)
	defer clear(raw)
	if e != nil || len(raw) != 32 {
		return nil, ErrKey
	}
	block, e := aes.NewCipher(raw)
	if e != nil {
		return nil, ErrKey
	}
	return cipher.NewGCM(block)
}
func decrypt(tx *sql.Tx, g cipher.AEAD, k, id string) ([]byte, error) {
	var iv, tag, data []byte
	if tx.QueryRow("SELECT iv,tag,cipher FROM secrets WHERE kind=? AND scope=?", k, id).Scan(&iv, &tag, &data) != nil || len(iv) != g.NonceSize() || len(tag) != g.Overhead() {
		return nil, ErrKey
	}
	return g.Open(nil, iv, append(data, tag...), binding(k, id))
}
func encrypt(tx *sql.Tx, g cipher.AEAD, k, id string, data []byte) error {
	iv := make([]byte, g.NonceSize())
	rand.Read(iv)
	b := g.Seal(nil, iv, data, binding(k, id))
	n := len(b) - g.Overhead()
	_, e := tx.Exec(`INSERT INTO secrets(kind,scope,iv,tag,cipher) VALUES(?,?,?,?,?)
 ON CONFLICT(kind,scope) DO UPDATE SET iv=excluded.iv,tag=excluded.tag,cipher=excluded.cipher`, k, id, iv, b[n:], b[:n])
	return e
}

// Called only by the offline maintenance adapter. Preserve prior key files for backups.
func (s *Security) RotateOffline() error {
	tx, e := s.db.Begin()
	if e != nil {
		return e
	}
	defer tx.Rollback()
	old, e := s.key(tx)
	if e != nil {
		return e
	}
	info, e := os.Lstat(s.keys)
	if e != nil || !info.IsDir() || info.Mode().Perm()&0077 != 0 || info.Sys().(*syscall.Stat_t).Uid != uint32(os.Getuid()) {
		return ErrKey
	}
	name := token()
	f, e := os.OpenFile(filepath.Join(s.keys, name), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return ErrKey
	}
	var raw [32]byte
	rand.Read(raw[:])
	defer clear(raw[:])
	_, e = f.Write(raw[:])
	if errors.Join(e, f.Sync(), f.Close(), syncDir(s.keys)) != nil {
		return ErrKey
	}
	if s.point != nil {
		s.point("key")
	}
	if _, e = tx.Exec("UPDATE key_generation SET file=?", name); e != nil {
		return e
	}
	next, e := s.key(tx)
	if e != nil {
		return e
	}
	rows, e := tx.Query("SELECT kind,scope FROM secrets")
	if e != nil {
		return e
	}
	var ids [][2]string
	for rows.Next() {
		var pair [2]string
		if rows.Scan(&pair[0], &pair[1]) != nil {
			rows.Close()
			return ErrKey
		}
		ids = append(ids, pair)
	}
	if rows.Err() != nil {
		return ErrKey
	}
	for _, pair := range ids {
		k, id := pair[0], pair[1]
		data, e := decrypt(tx, old, k, id)
		if e != nil {
			return ErrKey
		}
		e = encrypt(tx, next, k, id, data)
		check, err := decrypt(tx, next, k, id)
		ok := e == nil && err == nil && bytes.Equal(check, data)
		clear(data)
		clear(check)
		if !ok {
			return ErrKey
		}
		if s.point != nil {
			s.point("row")
		}
	}
	if e = tx.Commit(); e != nil {
		return e
	}
	if s.point != nil {
		s.point("committed")
	}
	return nil
}
