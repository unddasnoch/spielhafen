package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/pressly/goose/v3"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"time"
)

// Only an explicitly provisioned empty directory can become a fresh installation.
func Fresh(ctx context.Context, root string) error {
	info, e := os.Lstat(root)
	if e != nil || !filepath.IsAbs(root) || !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return ErrInvalid
	}
	m, e := current(root)
	if e != nil || m.Directory != "" {
		return e
	}
	entries, e := os.ReadDir(root)
	if e != nil || len(entries) != 0 {
		return ErrInvalid
	}
	dir := filepath.Join(root, "generation-0")
	if e = os.Mkdir(dir, 0700); e != nil {
		return e
	}
	path := filepath.Join(dir, "panel.db")
	if e = os.WriteFile(path, nil, 0600); e != nil {
		return e
	}
	db, e := openDB(path)
	if e != nil {
		return e
	}
	defer db.Close()
	migrations, e := fs.Sub(schema, "schema")
	if e != nil {
		return e
	}
	p, e := goose.NewProvider(goose.DialectSQLite3, db, migrations)
	if e != nil {
		return e
	}
	if _, e = p.Up(ctx); e != nil {
		return e
	}
	if _, e = db.Exec(`INSERT INTO hosts VALUES('local','{}');
 INSERT INTO host_network(host_id) VALUES('local');
 INSERT INTO settings VALUES('setup:v2','{"step":0,"mode":"standard","goal":"lan"}')`); e != nil {
		return e
	}
	if integrity(db) != nil || db.Close() != nil {
		return ErrInvalid
	}
	return publish(root, manifest{Directory: filepath.Base(dir)})
}

type onboarding struct {
	Step int    `json:"step"`
	Mode string `json:"mode"`
	Goal string `json:"goal"`
	CPUs int    `json:"cpus,omitempty"`
	Free int64  `json:"free,omitempty"`
}

// A short-lived code lives exclusively in a private local file. Rotation
// uses atomic replacement and does not change the saved wizard step.
func setupCode(root string, now time.Time, rotate bool) string {
	path := filepath.Join(root, "setup-code.txt")
	if st, e := os.Lstat(path); e == nil && st.Mode().IsRegular() && st.Mode().Perm() == 0600 && st.Size() == 64 && !now.Before(st.ModTime()) && now.Sub(st.ModTime()) < 10*time.Minute {
		if b, e := os.ReadFile(path); e == nil {
			return string(b)
		}
	}
	if !rotate {
		return ""
	}
	f, e := os.CreateTemp(root, ".setup-")
	if e != nil {
		return ""
	}
	defer os.Remove(f.Name())
	key := token()
	_, e = f.WriteString(key)
	if f.Close() != nil || e != nil || os.Rename(f.Name(), path) != nil {
		return ""
	}
	return key
}

func (s *Security) Setup(root string, ping func(context.Context) bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "application/json")
		fail := func() { w.WriteHeader(403); io.WriteString(w, `{"code":"forbidden"}`) }
		var b struct{ Operation, Code, Login, Password, Mode, Goal string }
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
		dec.DisallowUnknownFields()
		if r.Method != "POST" || r.TLS == nil || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin || r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" || dec.Decode(&b) != nil || dec.Decode(new(any)) != io.EOF {
			fail()
			return
		}
		tx, e := s.db.BeginTx(r.Context(), nil)
		if e != nil {
			fail()
			return
		}
		defer tx.Rollback()
		var raw string
		var a onboarding
		var count int
		e = tx.QueryRow("SELECT v FROM settings WHERE k='setup:v2'").Scan(&raw)
		if e == sql.ErrNoRows && b.Operation == "status" {
			io.WriteString(w, `{"step":5}`)
			return
		}
		if e != nil || json.Unmarshal([]byte(raw), &a) != nil || tx.QueryRow("SELECT count(*) FROM accounts").Scan(&count) != nil {
			fail()
			return
		}
		now := s.now()
		if a.Step == 0 {
			info, err := os.Lstat(root)
			m, loadErr := current(root)
			if count != 0 || err != nil || !info.IsDir() || info.Mode().Perm()&0077 != 0 || loadErr != nil || m.Directory != "generation-0" {
				fail()
				return
			}
			code := setupCode(root, now, true)
			if code == "" {
				fail()
				return
			}
			if b.Operation == "claim" {
				if !same(code, b.Code) || !safeName.MatchString(b.Login) {
					fail()
					return
				}
				record, e := NewCredential(b.Password)
				if e != nil {
					fail()
					return
				}
				id := uuid.NewString()
				if _, e = tx.Exec("INSERT INTO accounts VALUES(?,?,'owner',?)", id, b.Login, record); e != nil || audit(tx, now.UnixMilli(), id, "setup", "local") != nil {
					fail()
					return
				}
				a.Step = 1
			} else if b.Operation != "status" {
				fail()
				return
			}
		} else {
			c, e := r.Cookie("__Host-session")
			var csrf string
			if e != nil || tx.QueryRow(`SELECT csrf FROM sessions JOIN accounts ON accounts.id=account_id WHERE sessions.id=? AND revoked=0 AND expires>? AND role='owner'`, sum(c.Value), now.UnixMilli()).Scan(&csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
				if b.Operation == "status" {
					io.WriteString(w, `{"step":5}`)
					return
				}
				fail()
				return
			}
			a.CPUs = runtime.NumCPU()
			free, err := space(root)
			if err != nil {
				fail()
				return
			}
			a.Free = int64(free >> 20)
			switch {
			case b.Operation == "status":
			case b.Operation == "mode" && a.Step == 1 && slices.Contains([]string{"standard", "vpn", "tunnel", "vps", "fleet"}, b.Mode):
				a.Mode = b.Mode
				a.Step++
			case b.Operation == "configure" && a.Step == 2 && slices.Contains([]string{"local", "lan", "friends"}, b.Goal):
				a.Goal = b.Goal
				a.Step++
			case b.Operation == "back" && a.Step >= 2 && a.Step <= 4:
				a.Step--
			case (b.Operation == "test" && a.Step == 3) || (b.Operation == "finish" && a.Step == 4):
				if free < 64<<20 || !ping(r.Context()) || !engine.LocalStatusTest(r.Context()) {
					fail()
					return
				}
				a.Step++
			default:
				fail()
				return
			}
		}
		if b.Operation != "status" {
			saved := a
			saved.Free = 0
			saved.CPUs = 0
			data, _ := json.Marshal(saved)
			res, e := tx.Exec("UPDATE settings SET v=? WHERE k='setup:v2' AND v=?", string(data), raw)
			if e != nil {
				fail()
				return
			}
			if n, _ := res.RowsAffected(); n != 1 || tx.Commit() != nil {
				fail()
				return
			}
			if b.Operation == "claim" {
				os.Remove(filepath.Join(root, "setup-code.txt"))
			}
		}
		json.NewEncoder(w).Encode(a)
	}
}
