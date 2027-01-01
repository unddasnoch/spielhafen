package database

import (
	"crypto/tls"
	"crypto/x509"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/fleet"
	"io"
	"net/http"
	"slices"
	"time"
)

func fleetInput(w http.ResponseWriter, r *http.Request, target any) bool {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	d.DisallowUnknownFields()
	return r.Method == "POST" && r.TLS != nil && r.URL.RawQuery == "" && r.Header.Get("Content-Type") == "application/json" && d.Decode(target) == nil && d.Decode(new(any)) == io.EOF
}
func fleetPolicy(tx *sql.Tx, sid string, now int64) (policy, string, string, error) {
	var id, role, record, csrf string
	if tx.QueryRow(`SELECT a.id,a.role,a.record,s.csrf FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE s.id=? AND revoked=0 AND expires>?`, sid, now).Scan(&id, &role, &record, &csrf) != nil {
		return policy{}, "", "", denied
	}
	p, e := resolvePolicy(tx, id, role, record)
	return p, id, csrf, e
}

type fleetInputBody struct{ Operation, Host, Server, Name, Fingerprint, Request string }
type fleetItem struct {
	Host, Server, Name, State, Job string
	Seen                           int64
	Control, Revoked               bool
}

func (s *Security) Fleet(w http.ResponseWriter, r *http.Request) {
	var b fleetInputBody
	fail := func() { w.WriteHeader(403); io.WriteString(w, `{"code":"forbidden"}`) }
	c, e := r.Cookie("__Host-session")
	if !fleetInput(w, r, &b) || e != nil || c.Value == "" || "https://"+r.Host != s.origin || r.Header.Get("Origin") != s.origin {
		fail()
		return
	}
	s.output.Lock()
	defer s.output.Unlock()
	tx, e := s.db.BeginTx(r.Context(), nil)
	if e != nil {
		fail()
		return
	}
	defer tx.Rollback()
	now := s.now().UnixMilli()
	sid := sum(c.Value)
	p, id, csrf, e := fleetPolicy(tx, sid, now)
	if e != nil || !same(csrf, sum(r.Header.Get("X-CSRF-Token"))) {
		fail()
		return
	}
	out := map[string]any{"ok": true}
	switch b.Operation {
	case "list":
		items := []fleetItem{}
		rows, err := tx.Query(`SELECT f.host,f.server,json_extract(s.record,'$.name'),f.state,f.seen,f.revoked,coalesce((SELECT phase FROM fleet_jobs j WHERE j.host=f.host ORDER BY rowid DESC LIMIT 1),'') FROM fleet f JOIN servers s ON s.id=f.server AND s.host_id=f.host ORDER BY f.host`)
		if err != nil {
			fail()
			return
		}
		defer rows.Close()
		for rows.Next() {
			var v fleetItem
			if rows.Scan(&v.Host, &v.Server, &v.Name, &v.State, &v.Seen, &v.Revoked, &v.Job) != nil {
				fail()
				return
			}
			if !p.permits(v.Host, v.Server, "read") {
				continue
			}
			if v.Revoked || v.Seen == 0 || v.Seen > now || now-v.Seen > 15000 {
				v.State = "unknown"
			}
			v.Control = p.permits(v.Host, v.Server, "control") && v.State != "unknown"
			items = append(items, v)
		}
		if rows.Err() != nil {
			fail()
			return
		}
		out["items"] = items
	case "pair":
		pin, err := hex.DecodeString(b.Fingerprint)
		if p.role != "owner" || err != nil || len(pin) != 32 || !safeName.MatchString(b.Name) {
			fail()
			return
		}
		b.Host = uuid.NewString()
		b.Server = uuid.NewString()
		key := token()
		record, _ := json.Marshal(map[string]string{"name": b.Name})
		if _, e = tx.Exec("INSERT INTO hosts VALUES(?,?)", b.Host, string(record)); e == nil {
			_, e = tx.Exec("INSERT INTO servers VALUES(?,?,'remote',?)", b.Server, b.Host, string(record))
		}
		if e == nil {
			_, e = tx.Exec("INSERT INTO fleet(host,server,fingerprint,pairing,deadline) VALUES(?,?,?,?,?)", b.Host, b.Server, hex.EncodeToString(pin), sum(key), now+600000)
		}
		out["host"] = b.Host
		out["server"] = b.Server
		out["code"] = key
	case "revoke":
		if p.role != "owner" {
			fail()
			return
		}
		var n int
		e = tx.QueryRow("UPDATE fleet SET revoked=1,pairing=NULL,state='unknown' WHERE host=? AND server=? AND revoked=0 RETURNING 1", b.Host, b.Server).Scan(&n)
		if e == nil {
			_, e = tx.Exec(`UPDATE fleet_jobs SET phase=CASE phase WHEN 'queued' THEN 'cancelled' ELSE 'uncertain' END WHERE host=? AND phase IN ('queued','sent')`, b.Host)
		}
	case "start", "stop":
		if !p.check(tx, b.Host, b.Server, "control") || uuid.Validate(b.Request) != nil || len(b.Request) != 36 {
			fail()
			return
		}
		var state string
		if tx.QueryRow(`SELECT state FROM fleet WHERE host=? AND server=? AND pairing IS NULL AND revoked=0 AND seen BETWEEN ? AND ?
        AND NOT EXISTS(SELECT 1 FROM fleet_moves WHERE (source=? AND phase!='source') OR (destination=? AND phase!='destination'))
        AND NOT EXISTS(SELECT 1 FROM fleet_jobs WHERE host=? AND phase='uncertain')`, b.Host, b.Server, now-15000, now, b.Host, b.Host, b.Host).Scan(&state) != nil || b.Operation == "start" && state != "stopped" || b.Operation == "stop" && state != "running" {
			fail()
			return
		}
		_, e = tx.Exec("INSERT INTO fleet_jobs VALUES(?,?,?,?,?,'queued',?)", b.Request, b.Host, id, sid, b.Operation, now)
	default:
		fail()
		return
	}
	if e != nil || b.Operation != "list" && audit(tx, now, id, "fleet_"+b.Operation, b.Host) != nil || tx.Commit() != nil {
		fail()
		return
	}
	json.NewEncoder(w).Encode(out)
}

func (s *Security) Poll(roots *x509.CertPool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var b fleet.Report
		fail := func() { w.WriteHeader(403); io.WriteString(w, `{"code":"forbidden"}`) }
		if !fleetInput(w, r, &b) || roots == nil || r.TLS.Version != tls.VersionTLS13 || len(r.TLS.PeerCertificates) == 0 || "https://"+r.Host != s.origin || !slices.Contains([]string{"running", "stopped", "unknown"}, b.State) {
			fail()
			return
		}
		s.output.RLock()
		defer s.output.RUnlock()
		tx, e := s.db.BeginTx(r.Context(), nil)
		if e != nil {
			fail()
			return
		}
		defer tx.Rollback()
		now := s.now()
		cert := r.TLS.PeerCertificates[0]
		intermediate := x509.NewCertPool()
		for _, c := range r.TLS.PeerCertificates[1:] {
			intermediate.AddCert(c)
		}
		_, e = cert.Verify(x509.VerifyOptions{Roots: roots, CurrentTime: now, Intermediates: intermediate, KeyUsages: []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}})
		if e != nil || cert.IsCA || !now.Before(cert.NotAfter) {
			fail()
			return
		}
		var pairing sql.NullString
		var deadline int64
		if tx.QueryRow(`SELECT pairing,deadline FROM fleet WHERE host=? AND server=? AND fingerprint=? AND revoked=0`, b.Host, b.Server, sum(string(cert.Raw))).Scan(&pairing, &deadline) != nil {
			fail()
			return
		}
		if pairing.Valid {
			if deadline <= now.UnixMilli() || !same(pairing.String, sum(b.Code)) || b.Ack != "" {
				fail()
				return
			}
		} else if b.Code != "" {
			fail()
			return
		}
		if _, e = tx.Exec("UPDATE fleet SET pairing=NULL,seen=?,state=? WHERE host=?", now.UnixMilli(), b.State, b.Host); e != nil {
			fail()
			return
		}
		cmd := fleet.Command{Host: b.Host, Server: b.Server}
		if b.Ack != "" {
			if !slices.Contains([]string{"done", "failed", "uncertain"}, b.Result) {
				fail()
				return
			}
			var n int
			e = tx.QueryRow("UPDATE fleet_jobs SET phase=? WHERE host=? AND id=? AND phase='sent' RETURNING 1", b.Result, b.Host, b.Ack).Scan(&n)
		} else {
			var actor, sid, phase string
			var created int64
			e = tx.QueryRow(`SELECT id,actor,session,action,phase,created FROM fleet_jobs WHERE host=? AND phase IN ('queued','sent')`, b.Host).Scan(&cmd.ID, &actor, &sid, &cmd.Action, &phase, &created)
			if e == nil {
				p, id, _, err := fleetPolicy(tx, sid, now.UnixMilli())
				next := "sent"
				cmd.ReceiptOnly = phase == "sent"
				if err != nil || id != actor || !p.check(tx, b.Host, b.Server, "control") || now.UnixMilli()-created > 60000 || phase == "queued" && (cmd.Action == "start" && b.State != "stopped" || cmd.Action == "stop" && b.State != "running") {
					next = "cancelled"
					if phase == "sent" {
						next = "uncertain"
					}
				}
				_, e = tx.Exec("UPDATE fleet_jobs SET phase=? WHERE id=?", next, cmd.ID)
				if next != "sent" {
					cmd.ID = ""
					cmd.Action = ""
				}
				cmd.Until = min(now.Add(5*time.Second).UnixMilli(), cert.NotAfter.UnixMilli())
			} else if e == sql.ErrNoRows {
				e = nil
			}
		}
		if e != nil || tx.Commit() != nil {
			fail()
			return
		}
		json.NewEncoder(w).Encode(cmd)
	}
}
