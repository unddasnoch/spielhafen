package database

import (
	"database/sql"
	"encoding/json"
	"github.com/google/uuid"
	"io"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"time"
)

var actions = []string{"read", "control", "logs", "console", "players", "files", "mods", "backup", "restore", "network", "secrets", "delete"}

// Device is resolved by the authenticated adapter. Internal maintenance
// jobs have no device and cannot be submitted by the HTTP request decoder.
func taskAllowed(tx *sql.Tx, s TaskSpec, now int64) bool {
	if s.Device == "" {
		return true
	}
	var id, role, record string
	if tx.QueryRow(`SELECT a.id,a.role,a.record FROM devices d JOIN sessions s ON d.session=s.id JOIN accounts a ON s.account_id=a.id WHERE d.handle=? AND s.revoked=0 AND s.expires>?`, s.Device, now).Scan(&id, &role, &record) != nil {
		return false
	}
	p, e := resolvePolicy(tx, id, role, record)
	if e != nil {
		return false
	}
	switch s.Kind {
	case "backup", "restore":
		return p.check(tx, s.Host, s.Server, s.Kind)
	case "update":
		if s.Path == "/mod" {
			return p.check(tx, s.Host, s.Server, "mods")
		}
		if s.Path == "/game" {
			return p.check(tx, s.Host, s.Server, "control") && p.check(tx, s.Host, s.Server, "backup")
		}
		return role == "owner"
	default:
		return role == "owner"
	}
}

var defaults = map[string][]string{
	"owner":     actions,
	"admin":     {"read", "control", "logs", "console", "players", "files", "mods", "backup", "restore", "network", "delete"},
	"manager":   {"read", "control", "logs", "console", "players", "files", "mods", "backup", "restore"},
	"moderator": {"read", "logs", "players"},
	"viewer":    {"read"},
	"operator":  {"read", "control"},
}

type policy struct {
	role, host, server string
	legacy             []string
	rights             []string
}

func resolvePolicy(tx *sql.Tx, id, role, record string) (policy, error) {
	p := policy{role: role, rights: defaults[role]}
	if p.rights == nil {
		var raw string
		if !strings.HasPrefix(role, "custom:") || tx.QueryRow("SELECT actions FROM access_roles WHERE id=?", role).Scan(&raw) != nil || json.Unmarshal([]byte(raw), &p.rights) != nil {
			return p, denied
		}
	}
	if role == "owner" {
		return p, nil
	}
	e := tx.QueryRow("SELECT host,server FROM access_scope WHERE account=?", id).Scan(&p.host, &p.server)
	if e == sql.ErrNoRows {
		if role == "operator" || role == "viewer" {
			var v struct{ Servers []string }
			if json.Unmarshal([]byte(record), &v) != nil {
				return p, denied
			}
			p.legacy = v.Servers
		}
		return p, nil
	}
	return p, e
}
func (p policy) permits(host, server, action string) bool {
	return host != "" && server != "" && slices.Contains(actions, action) && slices.Contains(p.rights, action) && (p.role == "owner" || p.host == host && p.server == server || host == "local" && slices.Contains(p.legacy, server))
}
func (p policy) check(tx *sql.Tx, host, server, action string) bool {
	var n int
	return p.permits(host, server, action) && tx.QueryRow("SELECT 1 FROM servers WHERE host_id=? AND id=?", host, server).Scan(&n) == nil
}
func audit(tx *sql.Tx, now int64, actor, event, target string) error {
	_, e := tx.Exec("INSERT INTO access_audit(at,actor,event,target) VALUES(?,?,?,?)", now, actor, event, target)
	return e
}

type accessInput struct {
	Operation, Host, Server, Action, Role, Target, Name, Invitation, Login, Password string
	Actions                                                                          []string
	Minutes                                                                          int
}

var safeName = regexp.MustCompile(`^[\p{L}\p{N}][\p{L}\p{N}_.-]{2,47}$`)

func (s *Security) Access(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	request := uuid.NewString()
	w.Header().Set("X-Request-ID", request)
	fail := func() {
		w.WriteHeader(403)
		json.NewEncoder(w).Encode(map[string]string{"code": "denied", "requestId": request})
	}
	var b accessInput
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	dec.DisallowUnknownFields()
	if r.Method != "POST" || r.URL.Path != "/api/v2/access" || r.URL.RawQuery != "" || r.TLS == nil || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin || r.Header.Get("Content-Type") != "application/json" || dec.Decode(&b) != nil || dec.Decode(new(any)) != io.EOF {
		fail()
		return
	}
	if b.Operation == "assign" || b.Operation == "remove" || b.Operation == "revoke" {
		s.output.Lock()
		defer s.output.Unlock()
	}
	tx, e := s.db.BeginTx(r.Context(), nil)
	if e != nil {
		fail()
		return
	}
	defer tx.Rollback()
	now := s.now().UnixMilli()
	result := map[string]any{"ok": true, "requestId": request}
	var actor, target string
	if b.Operation == "accept" {
		if !safeName.MatchString(b.Login) || len(b.Invitation) != 64 {
			fail()
			return
		}
		var host, server, role string
		if tx.QueryRow(`UPDATE invitations SET used=? WHERE digest=? AND used IS NULL AND expires>? AND issuer IN (SELECT id FROM accounts WHERE role='owner') RETURNING host,server,role`, now, sum(b.Invitation), now).Scan(&host, &server, &role) != nil || role == "owner" {
			fail()
			return
		}
		record, err := NewCredential(b.Password)
		if err != nil {
			fail()
			return
		}
		actor = uuid.NewString()
		target = server
		if _, e = tx.Exec("INSERT INTO accounts VALUES(?,?,?,?)", actor, b.Login, role, record); e == nil {
			_, e = tx.Exec("INSERT INTO access_scope VALUES(?,?,?)", actor, host, server)
		}
	} else {
		cookie, err := r.Cookie("__Host-session")
		if err != nil || cookie.Value == "" {
			fail()
			return
		}
		sid := sum(cookie.Value)
		var role, record, csrf string
		if tx.QueryRow(`SELECT a.id,a.role,a.record,s.csrf FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.id=? AND revoked=0 AND expires>?`, sid, now).Scan(&actor, &role, &record, &csrf) != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
			fail()
			return
		}
		p, err := resolvePolicy(tx, actor, role, record)
		if err != nil {
			fail()
			return
		}
		owner := role == "owner"
		switch b.Operation {
		case "check":
			if !p.check(tx, b.Host, b.Server, b.Action) {
				fail()
				return
			}
			target = b.Server
		case "overview":
			if e = overview(tx, actor, sid, owner, now, result); e != nil {
				fail()
				return
			}
		case "revoke":
			if tx.QueryRow(`UPDATE sessions SET revoked=1 WHERE id=(SELECT session FROM devices WHERE handle=?) AND revoked=0 AND (account_id=? OR ?) RETURNING account_id`, b.Target, actor, owner).Scan(&target) != nil {
				fail()
				return
			}
		case "custom":
			if !owner || !safeName.MatchString(b.Name) || !slices.Contains(b.Actions, "read") || len(b.Actions) > len(actions) {
				fail()
				return
			}
			for _, a := range b.Actions {
				if !slices.Contains(actions, a) {
					fail()
					return
				}
			}
			raw, _ := json.Marshal(b.Actions)
			target = "custom:" + uuid.NewString()
			_, e = tx.Exec("INSERT INTO access_roles VALUES(?,?,?)", target, b.Name, string(raw))
			result["role"] = target
		case "invite", "assign":
			if !owner || !p.check(tx, b.Host, b.Server, "read") {
				fail()
				return
			}
			var n int
			if defaults[b.Role] == nil && tx.QueryRow("SELECT 1 FROM access_roles WHERE id=?", b.Role).Scan(&n) != nil {
				fail()
				return
			}
			if b.Operation == "invite" {
				if b.Role == "owner" || b.Minutes < 1 || b.Minutes > 1440 {
					fail()
					return
				}
				key := token()
				target = b.Server
				expires := now + int64(b.Minutes)*time.Minute.Milliseconds()
				_, e = tx.Exec("INSERT INTO invitations VALUES(?,?,?,?,?,?,NULL)", sum(key), actor, b.Role, b.Host, b.Server, expires)
				result["invitation"] = key
				result["expires"] = expires
			} else {
				target = b.Target
				if tx.QueryRow("UPDATE accounts SET role=?,record=json_remove(record,'$.servers','$.Servers') WHERE id=? RETURNING 1", b.Role, target).Scan(&n) != nil {
					fail()
					return
				}
				if _, e = tx.Exec("DELETE FROM access_scope WHERE account=?", target); e == nil && b.Role != "owner" {
					_, e = tx.Exec("INSERT INTO access_scope VALUES(?,?,?)", target, b.Host, b.Server)
				}
				if e == nil {
					_, e = tx.Exec("DELETE FROM invitations WHERE issuer=?", target)
				}
				if e == nil {
					_, e = tx.Exec("UPDATE sessions SET revoked=1 WHERE account_id=?", target)
				}
			}
		case "remove":
			if !owner || tx.QueryRow("DELETE FROM accounts WHERE id=? RETURNING id", b.Target).Scan(&target) != nil {
				fail()
				return
			}
		default:
			fail()
			return
		}
	}
	if e != nil || b.Operation != "overview" && audit(tx, now, actor, b.Operation, target) != nil || tx.Commit() != nil {
		fail()
		return
	}
	json.NewEncoder(w).Encode(result)
}

func overview(tx *sql.Tx, actor, sid string, owner bool, now int64, result map[string]any) error {
	result["owner"] = owner
	rows, e := tx.Query(`SELECT d.handle,a.login,d.created,s.expires,s.id=? FROM devices d JOIN sessions s ON d.session=s.id JOIN accounts a ON s.account_id=a.id WHERE revoked=0 AND expires>? AND (a.id=? OR ?) ORDER BY d.created DESC LIMIT 500`, sid, now, actor, owner)
	if e != nil {
		return e
	}
	defer rows.Close()
	devices := []map[string]any{}
	for rows.Next() {
		var handle, login string
		var created, expiry int64
		var current bool
		if e = rows.Scan(&handle, &login, &created, &expiry, &current); e != nil {
			return e
		}
		devices = append(devices, map[string]any{"handle": handle, "login": login, "created": created, "expires": expiry, "current": current})
	}
	result["devices"] = devices
	if e = rows.Err(); e != nil || !owner {
		return e
	}
	for _, q := range []struct{ name, sql string }{
		{"accounts", "SELECT id,login,role FROM accounts ORDER BY login LIMIT 500"},
		{"roles", "SELECT id,name,actions FROM access_roles ORDER BY name LIMIT 500"},
		{"audit", "SELECT CAST(at AS TEXT) AS at,actor,event,target FROM access_audit ORDER BY seq DESC LIMIT 100"},
	} {
		rows, e := tx.Query(q.sql)
		if e != nil {
			return e
		}
		cols, e := rows.Columns()
		if e != nil {
			rows.Close()
			return e
		}
		records := []map[string]string{}
		for rows.Next() {
			v := make([]string, len(cols))
			args := make([]any, len(cols))
			for i := range v {
				args[i] = &v[i]
			}
			if e = rows.Scan(args...); e != nil {
				rows.Close()
				return e
			}
			m := map[string]string{}
			for i, k := range cols {
				m[k] = v[i]
			}
			records = append(records, m)
		}
		if e = rows.Err(); e != nil {
			return e
		}
		result[q.name] = records
	}
	return nil
}
