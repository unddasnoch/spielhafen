package database

import (
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/pquerna/otp/totp"
	"golang.org/x/crypto/argon2"
)

type Security struct {
	output               sync.RWMutex
	live                 *monitor
	db                   *sql.DB
	legacy, keys, origin string
	now                  func() time.Time
	point                func(string)
	localTrial           string
}

func NewSecurity(db *sql.DB, legacy, keys, origin string) (*Security, error) {
	u, e := url.Parse(origin)
	if e != nil || u.Scheme != "https" || u.Hostname() == "" || origin != "https://"+u.Host {
		return nil, denied
	}
	return &Security{db: db, legacy: legacy, keys: keys, origin: origin, now: time.Now}, nil
}

type credential struct{ Salt, Digest string }

func derive(password, salt string) string {
	raw := argon2.IDKey([]byte(password), []byte(salt), 3, 65536, 1, 32)
	defer clear(raw)
	return hex.EncodeToString(raw)
}
func NewCredential(password string) (string, error) {
	if utf8.RuneCountInString(password) < 12 || len(password) > 1024 || placeholder(password) {
		return "", denied
	}
	salt := token()
	b, e := json.Marshal(credential{salt, derive(password, salt)})
	return string(b), e
}
func sum(v string) string { b := sha256.Sum256([]byte(v)); return hex.EncodeToString(b[:]) }
func same(a, b string) bool {
	return len(a) > 0 && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

var nonCode = regexp.MustCompile(`[^A-Z0-9]`)

func recovery(code string) string {
	return sum("spielhafen-recovery:" + nonCode.ReplaceAllString(strings.ToUpper(code), ""))
}

type rescue struct {
	Hash string `json:"hash"`
	Used int64  `json:"usedAt,omitempty"`
}
type factor struct {
	Enabled   bool     `json:"enabled"`
	Last      int64    `json:"lastStep"`
	Confirmed int64    `json:"confirmedAt,omitempty"`
	Recovery  []rescue `json:"recovery"`
}

func factorIDs(id string) (string, string, string) {
	if id == "owner" {
		return "twoFactor", "panel-totp", "global"
	}
	return "twoFactor:" + id, "panel-member-totp", id
}
func step(secret, code string, now time.Time, last int64) int64 {
	for _, offset := range []int64{0, -1, 1} {
		n := now.Unix()/30 + offset
		value, e := totp.GenerateCode(secret, time.Unix(n*30, 0))
		if e == nil && n > last && same(code, value) {
			return n
		}
	}
	return 0
}
func saveFactor(tx *sql.Tx, k string, f factor) bool {
	b, _ := json.Marshal(f)
	_, e := tx.Exec("INSERT OR REPLACE INTO settings VALUES(?,?)", k, string(b))
	return e == nil
}
func (s *Security) verify(tx *sql.Tx, id, record, password, code string) bool {
	var c credential
	if json.Unmarshal([]byte(record), &c) != nil || len(c.Salt) < 8 || !same(derive(password, c.Salt), c.Digest) {
		return false
	}
	k, kind, scope := factorIDs(id)
	var raw string
	e := tx.QueryRow("SELECT v FROM settings WHERE k=?", k).Scan(&raw)
	if e == sql.ErrNoRows {
		return true
	}
	var f factor
	if e != nil || json.Unmarshal([]byte(raw), &f) != nil {
		return false
	}
	if !f.Enabled {
		return true
	}
	for i, r := range f.Recovery {
		if r.Used == 0 && same(r.Hash, recovery(code)) {
			f.Recovery[i].Used = s.now().UnixMilli()
			return saveFactor(tx, k, f)
		}
	}
	g, e := s.key(tx)
	if e != nil {
		return false
	}
	secret, e := decrypt(tx, g, kind, scope)
	defer clear(secret)
	if e != nil {
		return false
	}
	f.Last = step(string(secret), code, s.now(), f.Last)
	return f.Last != 0 && saveFactor(tx, k, f)
}
func (s *Security) limit(tx *sql.Tx, login string) bool {
	now := s.now().Unix()
	var count int
	e := tx.QueryRow(`INSERT INTO login_limits VALUES(?,?,1) ON CONFLICT(subject) DO UPDATE SET
 attempts=CASE WHEN started<=?-300 THEN 1 ELSE attempts+1 END,
 started=CASE WHEN started<=?-300 THEN ? ELSE started END RETURNING attempts`, sum(strings.ToLower(login)), now, now, now, now).Scan(&count)
	return e == nil && count <= 5
}

type input struct {
	Login, Password, Code, Server, Role, Value, Seed string
	Enabled                                          bool
}

func allowed(role, action, server, record string) bool {
	switch action {
	case "logout", "enroll":
		return defaults[role] != nil || strings.HasPrefix(role, "custom:")
	case "read", "control", "reveal", "store", "mask":
		if server == "" {
			return false
		}
		if role == "owner" {
			return true
		}
		var r struct{ Servers []string }
		if json.Unmarshal([]byte(record), &r) != nil || !slices.Contains(r.Servers, server) {
			return false
		}
		return action == "read" && (role == "viewer" || role == "operator") || action == "control" && role == "operator"
	}
	return false
}
func placeholder(v string) bool {
	v = strings.ToLower(strings.TrimSpace(v))
	return v == "" || strings.Trim(v, "*•●") == "" || v == "changeme" || v == "password" || v == "redacted" || strings.Contains(v, "${") || strings.Contains(v, "{{") || strings.ContainsAny(v, "\x00\r\n")
}

// This adapter is deliberately separate from the public diagnostic listener.
func (s *Security) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("Content-Type", "application/json")
	h.Set("X-Content-Type-Options", "nosniff")
	fail := func() { w.WriteHeader(403); _, _ = w.Write([]byte(`{"code":"denied"}`)) }
	if r.TLS == nil || r.Method != "POST" || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin || r.Header.Get("Content-Type") != "application/json" || r.URL.RawQuery != "" {
		fail()
		return
	}
	action, ok := strings.CutPrefix(r.URL.Path, "/api/v2/security/")
	var b input
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	dec.DisallowUnknownFields()
	if !ok || dec.Decode(&b) != nil || dec.Decode(new(any)) != io.EOF || len(b.Password) > 1024 || len(b.Login) > 256 {
		fail()
		return
	}
	if action == "logout" || action == "enroll" {
		s.output.Lock()
		defer s.output.Unlock()
	}
	tx, e := s.db.BeginTx(r.Context(), nil)
	if e != nil {
		fail()
		return
	}
	defer tx.Rollback()
	var id, role, record, login, csrf string
	result := map[string]any{"ok": true}
	var cookie *http.Cookie
	if action == "login" {
		ip, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil || net.ParseIP(ip) == nil {
			fail()
			return
		}
		if _, e = tx.Exec("DELETE FROM login_limits WHERE started<=?", s.now().Unix()-300); e != nil {
			fail()
			return
		}
		if !s.limit(tx, "peer:"+ip) || !s.limit(tx, "account:"+b.Login) {
			fail()
			return
		}
		e = tx.QueryRow("SELECT id,role,record FROM accounts WHERE login=?", b.Login).Scan(&id, &role, &record)
		if e == sql.ErrNoRows {
			derive(b.Password, "missing-account")
		}
		if e != nil || !allowed(role, "logout", "", "") || !s.verify(tx, id, record, b.Password, b.Code) {
			_ = tx.Commit()
			fail()
			return
		}
		if _, e = tx.Exec("DELETE FROM login_limits WHERE subject IN (?,?)", sum(strings.ToLower("account:"+b.Login)), sum(strings.ToLower("peer:"+ip))); e != nil {
			fail()
			return
		}
		sid := token()
		csrf = token()
		_, e = tx.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum(sid), id, s.now().Add(8*time.Hour).UnixMilli(), sum(csrf))
		if e == nil {
			_, e = tx.Exec("INSERT INTO devices VALUES(?,?,?)", sum(sid), uuid.NewString(), s.now().UnixMilli())
		}
		cookie = &http.Cookie{Name: "__Host-session", Value: sid, Secure: true, HttpOnly: true, Path: "/", SameSite: http.SameSiteStrictMode}
		result["csrf"] = csrf
	} else {
		c, err := r.Cookie("__Host-session")
		if err != nil {
			fail()
			return
		}
		sid := sum(c.Value)
		e = tx.QueryRow(`SELECT a.id,a.role,a.record,a.login,s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE s.id=? AND revoked=0 AND expires>?`, sid, s.now().UnixMilli()).Scan(&id, &role, &record, &login, &csrf)
		if e != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
			fail()
			return
		}
		if action != "logout" && action != "enroll" {
			p, err := resolvePolicy(tx, id, role, record)
			if err != nil || !slices.Contains([]string{"store", "mask", "reveal"}, action) || !p.check(tx, "local", b.Server, "secrets") {
				fail()
				return
			}
		}
		if action == "logout" {
			_, e = tx.Exec("UPDATE sessions SET revoked=1 WHERE id=?", sid)
		} else {
			var kind string
			if action != "enroll" {
				if tx.QueryRow("SELECT kind FROM servers WHERE id=?", b.Server).Scan(&kind) != nil || (b.Role != "join" && b.Role != "admin") {
					fail()
					return
				}
			}
			if action != "mask" {
				if !s.limit(tx, "reauth:"+login) || !s.verify(tx, id, record, b.Password, b.Code) {
					_ = tx.Commit()
					fail()
					return
				}
				if _, e = tx.Exec("DELETE FROM login_limits WHERE subject=?", sum(strings.ToLower("reauth:"+login))); e != nil {
					fail()
					return
				}
			}
			k := "game-password:" + b.Role
			switch action {
			case "mask":
				var n int
				e = tx.QueryRow("SELECT count(*) FROM secrets WHERE kind=? AND scope=?", k, b.Server).Scan(&n)
				result["configured"] = n == 1
			case "store", "reveal":
				g, err := s.key(tx)
				if err != nil {
					fail()
					return
				}
				if action == "reveal" {
					data, err := decrypt(tx, g, k, b.Server)
					defer clear(data)
					if err != nil {
						fail()
						return
					}
					result["value"] = string(data)
					result["seconds"] = 20
				} else if !b.Enabled {
					if kind != "terraria" || b.Role != "join" {
						fail()
						return
					}
					_, e = tx.Exec("DELETE FROM secrets WHERE kind=? AND scope=?", k, b.Server)
				} else {
					if placeholder(b.Value) || strings.ContainsAny(b.Value, "\x00\r\n") || len(b.Value) > 64 || (kind == "valheim" && utf8.RuneCountInString(b.Value) < 5) {
						fail()
						return
					}
					e = encrypt(tx, g, k, b.Server, []byte(b.Value))
				}
			case "enroll":
				key, kind, scope := factorIDs(id)
				var n int
				if tx.QueryRow("SELECT count(*) FROM settings WHERE k=? AND json_extract(v,'$.enabled')=1", key).Scan(&n) != nil || n != 0 {
					fail()
					return
				}
				f := factor{Enabled: true, Confirmed: s.now().UnixMilli(), Last: step(b.Seed, b.Code, s.now(), 0)}
				g, err := s.key(tx)
				if err != nil || len(b.Seed) < 32 || f.Last == 0 || encrypt(tx, g, kind, scope, []byte(b.Seed)) != nil {
					fail()
					return
				}
				var codes []string
				for range 10 {
					v := token()[:24]
					codes = append(codes, v)
					f.Recovery = append(f.Recovery, rescue{Hash: recovery(v)})
				}
				if !saveFactor(tx, key, f) {
					fail()
					return
				}
				_, e = tx.Exec("UPDATE sessions SET revoked=1 WHERE account_id=?", id)
				result["codes"] = codes
			default:
				fail()
				return
			}
		}
	}
	if e != nil || audit(tx, s.now().UnixMilli(), id, action, func() string {
		if action == "login" || action == "logout" || action == "enroll" {
			return ""
		}
		return b.Server
	}()) != nil || tx.Commit() != nil {
		fail()
		return
	}
	if cookie != nil {
		http.SetCookie(w, cookie)
	}
	_ = json.NewEncoder(w).Encode(result)
}
