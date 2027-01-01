package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"net/netip"
	"strconv"
	"strings"
	"time"
)

type Bindings struct {
	Host, Server string
	Endpoint     network.Endpoint
	Profile      network.Profile
	Base         int
	Rules        []network.Rule
}
type Availability interface {
	// Include stopped and imported containers. Failure must not mean free.
	Published(context.Context, string) ([]network.Port, error)
	HostFree(context.Context, string, network.Port) bool
}
type Reservation struct {
	Base      int
	Ports     []network.Port
	Suggested bool
}

func ReservePorts(ctx context.Context, db *sql.DB, b Bindings, probe Availability) (Reservation, error) {
	return reserve(ctx, db, b, probe, false)
}
func reserve(ctx context.Context, db *sql.DB, b Bindings, probe Availability, preview bool) (Reservation, error) {
	var empty Reservation
	if probe == nil || b.Endpoint.Validate(b.Profile) != nil || b.Base < 1024 || b.Base > 65535 {
		return empty, ErrInvalid
	}
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	tx, e := db.BeginTx(ctx, nil)
	if e != nil {
		return empty, e
	}
	defer tx.Rollback()
	// Take the SQLite write lock before reading any existing reservation.
	if !preview {
		if _, e = tx.Exec("INSERT OR IGNORE INTO host_network(host_id) VALUES(?)", b.Host); e != nil {
			return empty, e
		}
	}
	var count int
	if tx.QueryRow("SELECT count(*) FROM servers WHERE id=? AND host_id=?", b.Server, b.Host).Scan(&count) != nil || count != 1 {
		return empty, ErrInvalid
	}
	if tx.QueryRow("SELECT count(*) FROM ports WHERE server_id=?", b.Server).Scan(&count) != nil || count != 0 && !preview {
		return empty, ErrBusy
	}
	occupied, e := probe.Published(ctx, b.Host)
	if e != nil {
		return empty, e
	}
	rows, e := tx.Query("SELECT address,protocol,port FROM ports WHERE host_id=?", b.Host)
	if e != nil {
		return empty, e
	}
	for rows.Next() {
		var address string
		var p network.Port
		if rows.Scan(&address, &p.Protocol, &p.Host) != nil {
			return empty, ErrInvalid
		}
		if p.Address, e = netip.ParseAddr(address); e != nil {
			return empty, ErrInvalid
		}
		p.Dual = p.Address.Is6() && p.Address.IsUnspecified()
		occupied = append(occupied, p)
	}
	if e = rows.Err(); e != nil {
		return empty, e
	}
	rows, e = tx.Query("SELECT protocol,port FROM gateway_leases WHERE host=? AND state!='closed'", b.Host)
	if e != nil {
		return empty, e
	}
	for rows.Next() {
		p := network.Port{Address: netip.IPv6Unspecified(), Dual: true}
		if rows.Scan(&p.Protocol, &p.Host) != nil {
			return empty, ErrInvalid
		}
		occupied = append(occupied, p)
	}
	if e = rows.Err(); e != nil {
		return empty, e
	}
	for _, p := range occupied {
		if !p.Address.IsValid() || p.Host < 1 || p.Host > 65535 || p.Protocol != "tcp" && p.Protocol != "udp" {
			return empty, ErrInvalid
		}
	}
	locks := map[int]bool{}
	prefix := "port:" + b.Host + ":"
	rows, e = tx.Query("SELECT resource FROM task_locks WHERE resource LIKE ?", prefix+"%")
	if e != nil {
		return empty, e
	}
	for rows.Next() {
		var key string
		if rows.Scan(&key) != nil {
			return empty, ErrInvalid
		}
		n, err := strconv.Atoi(strings.TrimPrefix(key, prefix))
		if err != nil {
			return empty, ErrInvalid
		}
		locks[n] = true
	}
	if e = rows.Err(); e != nil {
		return empty, e
	}
	fits := func(base int) ([]network.Port, bool) {
		ports, err := network.Expand(base, b.Endpoint.Address, b.Rules)
		if err != nil {
			return nil, false
		}
		for _, p := range ports {
			if locks[p.Host] {
				return nil, false
			}
			for _, x := range occupied {
				if p.Conflicts(x) || preview && p.Host == x.Host && p.Protocol == x.Protocol {
					return nil, false
				}
			}
		}
		for _, p := range ports {
			if !preview && !probe.HostFree(ctx, b.Host, p) {
				return nil, false
			}
		}
		return ports, true
	}
	ports, ok := fits(b.Base)
	if !ok || preview {
		for n := 1; n <= 64 && ctx.Err() == nil; n++ {
			for _, base := range []int{b.Base + n, b.Base - n, 20000 + n} {
				if alt, free := fits(base); free {
					return Reservation{base, alt, true}, ErrConflict
				}
			}
		}
		return empty, ErrConflict
	}
	for _, p := range ports {
		raw, _ := json.Marshal(p)
		if _, e = tx.Exec(`INSERT INTO ports(host_id,server_id,address,protocol,port,role,definition) VALUES(?,?,?,?,?,?,?)`, b.Host, b.Server, p.Address.String(), p.Protocol, p.Host, p.Role, string(raw)); e != nil {
			return empty, e
		}
	}
	endpoint, _ := json.Marshal(b.Endpoint)
	profile, _ := json.Marshal(b.Profile)
	if _, e = tx.Exec("INSERT INTO game_network VALUES(?,?,?)", b.Server, string(endpoint), string(profile)); e != nil {
		return empty, e
	}
	if e = tx.Commit(); e != nil {
		return empty, e
	}
	return Reservation{b.Base, ports, false}, nil
}

func SetHostRole(ctx context.Context, db *sql.DB, host, role string) error {
	_, e := db.ExecContext(ctx, "INSERT INTO host_network(host_id,role) VALUES(?,?) ON CONFLICT(host_id) DO UPDATE SET role=excluded.role", host, role)
	return e
}

// Only the authenticated owner may stage a second listener. The old listener
// remains authoritative until the same session confirms over the new path.
func StagePanel(ctx context.Context, db *sql.DB, host, session string, ep network.Endpoint, p network.Profile) (string, error) {
	if ep.Validate(p) != nil || ep.Mode == "public4" || ep.Mode == "tunnel" {
		return "", ErrInvalid
	}
	now := time.Now().UnixMilli()
	raw, _ := json.Marshal(ep)
	code := token()
	r, e := db.ExecContext(ctx, `INSERT INTO host_network(host_id,candidate,challenge,session_id,expires)
 SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.id=? AND s.revoked=0 AND s.expires>? AND a.role='owner')
 ON CONFLICT(host_id) DO UPDATE SET candidate=excluded.candidate,challenge=excluded.challenge,session_id=excluded.session_id,expires=excluded.expires
 WHERE host_network.candidate IS NULL OR host_network.expires<=?`, host, string(raw), sum(code), session, now+60000, session, now, now)
	if e != nil {
		return "", e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return "", denied
	}
	return code, nil
}
func PanelAccess(ctx context.Context, db *sql.DB, host string) (network.Endpoint, *network.Endpoint, error) {
	var active network.Endpoint
	var raw string
	var next sql.NullString
	now := time.Now().UnixMilli()
	_, e := db.ExecContext(ctx, `UPDATE host_network SET candidate=NULL,challenge=NULL,session_id=NULL,expires=NULL WHERE host_id=? AND candidate IS NOT NULL AND (expires<=? OR NOT EXISTS(SELECT 1 FROM sessions s JOIN accounts a ON s.account_id=a.id WHERE s.id=host_network.session_id AND s.revoked=0 AND s.expires>? AND a.role='owner'))`, host, now, now)
	if e != nil {
		return active, nil, e
	}
	e = db.QueryRowContext(ctx, "SELECT panel,candidate FROM host_network WHERE host_id=?", host).Scan(&raw, &next)
	if e == sql.ErrNoRows {
		return network.Standard(), nil, nil
	}
	if e != nil || json.Unmarshal([]byte(raw), &active) != nil {
		return active, nil, ErrInvalid
	}
	if !next.Valid {
		return active, nil, nil
	}
	var ep network.Endpoint
	if json.Unmarshal([]byte(next.String), &ep) != nil {
		return active, nil, ErrInvalid
	}
	return active, &ep, nil
}
func ConfirmPanel(ctx context.Context, db *sql.DB, host, session, code string, via network.Endpoint) error {
	raw, _ := json.Marshal(via)
	now := time.Now().UnixMilli()
	r, e := db.ExecContext(ctx, `UPDATE host_network SET panel=candidate,candidate=NULL,challenge=NULL,session_id=NULL,expires=NULL
 WHERE host_id=? AND candidate=? AND challenge=? AND session_id=? AND expires>? AND EXISTS(SELECT 1 FROM sessions s JOIN accounts a ON s.account_id=a.id WHERE s.id=? AND s.revoked=0 AND s.expires>? AND a.role='owner')`, host, string(raw), sum(code), session, now, session, now)
	if e != nil {
		return e
	}
	if n, _ := r.RowsAffected(); n != 1 {
		return denied
	}
	return nil
}
