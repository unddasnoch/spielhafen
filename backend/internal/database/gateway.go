package database

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	n "github.com/unddasnoch/spielhafen/backend/internal/network"
	"net/netip"
	"sync"
	"time"
)

var gatewayLock sync.Mutex

type Gateways struct {
	DB     *sql.DB
	Router n.Gateway
	// Trusted adapters must re-read host identity and game readiness per operation.
	Environment func(context.Context, string) n.Environment
	Now         func() time.Time
}

func (g Gateways) save(l *n.Lease, state, reason string) error {
	l.State = state
	l.Problem = reason
	l.Checked = g.Now()
	if state != "active" {
		l.Verified = time.Time{}
	}
	b, e := json.Marshal(l)
	if e != nil {
		return e
	}
	_, e = g.DB.Exec(`INSERT INTO gateway_leases VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,record=excluded.record`, l.ID, l.Scope.Server, l.Scope.Host, l.Port.Protocol, l.Port.Host, state, string(b))
	return e
}
func (g Gateways) Outstanding(server string) ([]n.Lease, error) {
	rows, e := g.DB.Query("SELECT record FROM gateway_leases WHERE server=? AND state!='closed' ORDER BY rowid", server)
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	var out []n.Lease
	for rows.Next() {
		var raw string
		var l n.Lease
		if rows.Scan(&raw) != nil || json.Unmarshal([]byte(raw), &l) != nil {
			return nil, ErrInvalid
		}
		out = append(out, l)
	}
	return out, rows.Err()
}
func (g Gateways) owner(ctx context.Context, session string) bool {
	var ok int
	return g.DB.QueryRowContext(ctx, "SELECT 1 FROM sessions s JOIN accounts a ON s.account_id=a.id WHERE s.id=? AND s.revoked=0 AND s.expires>? AND a.role='owner'", session, g.Now().UnixMilli()).Scan(&ok) == nil
}
func (g Gateways) reserved(ctx context.Context, s n.Scope) bool {
	var raw, kind string
	if g.DB.QueryRowContext(ctx, "SELECT n.endpoint,s.kind FROM game_network n JOIN servers s ON s.id=n.server_id WHERE s.id=? AND s.host_id=?", s.Server, s.Host).Scan(&raw, &kind) != nil || kind != s.Game {
		return false
	}
	var ep n.Endpoint
	if json.Unmarshal([]byte(raw), &ep) != nil || ep.Mode != "public4" || ep.Address != s.Client {
		return false
	}
	rows, e := g.DB.QueryContext(ctx, "SELECT definition FROM ports WHERE server_id=? ORDER BY id", s.Server)
	if e != nil {
		return false
	}
	defer rows.Close()
	i := 0
	for rows.Next() {
		var p n.Port
		if rows.Scan(&raw) != nil || json.Unmarshal([]byte(raw), &p) != nil {
			return false
		}
		if p.CanForward() {
			if i >= len(s.Ports) || s.Ports[i] != p {
				return false
			}
			i++
		}
	}
	return rows.Err() == nil && i == len(s.Ports)
}
func (g Gateways) Open(ctx context.Context, session string, s n.Scope, c n.Consent) error {
	gatewayLock.Lock()
	defer gatewayLock.Unlock()
	if g.Router == nil || g.Environment == nil || !g.owner(ctx, session) {
		return denied
	}
	env := g.Environment(ctx, s.Server)
	if why := s.Check(env, c, true); why != "" {
		return errors.New(why)
	}
	if !g.reserved(ctx, s) {
		return denied
	}
	old, e := g.Outstanding(s.Server)
	if e != nil {
		return e
	}
	if len(old) > 0 {
		return ErrBusy
	}
	var group []n.Lease
	for _, p := range s.Ports {
		l := n.Lease{ID: uuid.NewString(), Scope: s, Consent: c, Port: p, Process: env.Process}
		rand.Read(l.Nonce[:])
		probe, end := context.WithTimeout(ctx, 3*time.Second)
		r, err := g.Router.Lookup(probe, l)
		end()
		if err != nil {
			return errors.New("router_unavailable")
		}
		if r.Present {
			if r.Address == s.Client && r.Internal == p.Host && r.External == p.External && r.Protocol == p.Protocol {
				return errors.New("external_management")
			}
			return ErrConflict
		}
		group = append(group, l)
	}
	for i := range group {
		l := &group[i]
		if e = g.save(l, "intent", ""); e == nil {
			e = g.apply(ctx, l, false)
		}
		if e != nil {
			var cleanup error
			for j := i; j >= 0; j-- {
				if j == i && l.State == "intent" {
					var exists int
					if g.DB.QueryRow("SELECT 1 FROM gateway_leases WHERE id=?", l.ID).Scan(&exists) != nil {
						continue
					}
				}
				cleanup = errors.Join(cleanup, g.close(ctx, &group[j]))
			}
			return errors.Join(e, cleanup)
		}
	}
	return nil
}
func (g Gateways) apply(ctx context.Context, l *n.Lease, renew bool) error {
	ctx, end := context.WithTimeout(ctx, 4*time.Second)
	defer end()
	env := g.Environment(ctx, l.Scope.Server)
	if l.Scope.Check(env, l.Consent, true) != "" || env.Process != l.Process || !g.reserved(ctx, l.Scope) {
		return denied
	}
	result, e := g.Router.Map(ctx, *l, renew)
	if e != nil || !l.Owns(result) || result.Seconds <= 0 || result.Seconds > l.Scope.Seconds {
		if result.Present && result.Nonce == l.Nonce && result.Address == l.Scope.Client && result.Internal == l.Port.Host && result.Protocol == l.Port.Protocol && result.External > 0 && result.External <= 65535 {
			l.Port.External = result.External
		}
		return errors.Join(ErrConflict, g.save(l, "uncertain", "unexpected_reply"))
	}
	current, e := g.Router.Lookup(ctx, *l)
	if e != nil || !l.Owns(current) || current.Public != result.Public || current.Seconds <= 0 || current.Seconds > result.Seconds {
		return errors.Join(ErrConflict, g.save(l, "uncertain", "verification"))
	}
	if l.Public != current.Public {
		l.Verified = time.Time{}
	}
	l.Public = current.Public
	duration := time.Second * time.Duration(current.Seconds)
	l.Expires = g.Now().Add(duration)
	l.Next = g.Now().Add(duration / 2)
	return g.save(l, "active", "")
}
func (g Gateways) close(ctx context.Context, l *n.Lease) error {
	reason := l.Problem
	if e := g.save(l, "revoking", reason); e != nil {
		return e
	}
	pending := func(why string) error {
		l.Next = g.Now().Add(time.Minute)
		return errors.Join(ErrBusy, g.save(l, "revoking", why))
	}
	ctx, end := context.WithTimeout(ctx, 4*time.Second)
	defer end()
	if !l.Scope.Matches(g.Environment(ctx, l.Scope.Server)) {
		return pending("network_changed")
	}
	r, e := g.Router.Lookup(ctx, *l)
	if e != nil {
		return pending("router_unavailable")
	}
	if r.Present {
		if !l.Owns(r) {
			return pending("ownership_unknown")
		}
		if g.Router.Delete(ctx, *l) != nil {
			return pending("delete_pending")
		}
		r, e = g.Router.Lookup(ctx, *l)
		if e != nil || r.Present {
			return pending("delete_pending")
		}
	}
	return g.save(l, "closed", reason)
}

// Call Reconcile on startup, periodically and before releasing any port.
// keep requires current server policy; deletion or missing consent means revoke.
func (g Gateways) Reconcile(ctx context.Context, server string, keep *n.Consent) error {
	gatewayLock.Lock()
	defer gatewayLock.Unlock()
	leases, e := g.Outstanding(server)
	if e != nil {
		return e
	}
	var failures error
	revoke := keep == nil
	if len(leases) > 0 && len(leases) != len(leases[0].Scope.Ports) {
		revoke = true
	}
	for _, l := range leases {
		env := g.Environment(ctx, server)
		if keep == nil || *keep != l.Consent || l.Scope.Check(env, l.Consent, true) != "" || l.Process != env.Process || l.State != "active" || !g.reserved(ctx, l.Scope) {
			revoke = true
			break
		}
	}
	if !revoke {
		for i := range leases {
			l := &leases[i]
			check, end := context.WithTimeout(ctx, 3*time.Second)
			r, err := g.Router.Lookup(check, *l)
			end()
			if err != nil || !l.Owns(r) || r.Public != l.Public || r.Seconds <= 0 || r.Seconds > l.Scope.Seconds || !g.Now().Before(l.Expires) {
				revoke = true
				break
			}
			remaining := time.Duration(r.Seconds) * time.Second
			if earlier := g.Now().Add(remaining); earlier.Before(l.Expires) {
				l.Expires = earlier
				if next := g.Now().Add(remaining / 2); next.Before(l.Next) {
					l.Next = next
				}
			}
			if l.Scope.Renew && (!g.Now().Before(l.Next) || remaining <= 15*time.Second) {
				if err = g.apply(ctx, l, true); err != nil {
					failures = errors.Join(failures, err)
					revoke = true
					break
				}
			} else if err = g.save(l, "active", l.Problem); err != nil {
				failures = errors.Join(failures, err)
				revoke = true
				break
			}
		}
	}
	if revoke {
		for i := range leases {
			failures = errors.Join(failures, g.close(ctx, &leases[i]))
		}
	}
	return failures
}

// Sweep reads the journal rather than the live server list: deleted servers
// still need revocation. A failed policy lookup never authorizes renewal.
func (g Gateways) Sweep(ctx context.Context, policy func(string) *n.Consent) error {
	rows, e := g.DB.QueryContext(ctx, "SELECT DISTINCT server FROM gateway_leases WHERE state!='closed'")
	if e != nil {
		return e
	}
	var ids []string
	for rows.Next() {
		var id string
		if e = rows.Scan(&id); e != nil {
			rows.Close()
			return e
		}
		ids = append(ids, id)
	}
	if e = rows.Err(); e != nil {
		return e
	}
	var failures error
	for _, id := range ids {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		failures = errors.Join(failures, g.Reconcile(ctx, id, policy(id)))
	}
	return failures
}

// RunHost reconciles existing grants only. A host event (stop, deletion,
// network change or withdrawal) wakes the loop without waiting for the timer.
// The caller must wait for shutdown cleanup before closing the database.
func (g Gateways) RunHost(ctx context.Context, events <-chan struct{}, policy func(string) *n.Consent, report func(error)) error {
	if g.DB == nil || g.Router == nil || g.Environment == nil || g.Now == nil || policy == nil || report == nil {
		return ErrInvalid
	}
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()
	for ctx.Err() == nil {
		if err := g.Sweep(ctx, policy); err != nil {
			report(err)
		}
		select {
		case <-ctx.Done():
		case <-ticker.C:
		case _, ok := <-events:
			if !ok {
				events = nil
			}
		}
	}
	cleanup, end := context.WithTimeout(context.WithoutCancel(ctx), 15*time.Second)
	defer end()
	return g.Sweep(cleanup, func(string) *n.Consent { return nil })
}

// A verifier is configured by the operator. There is no browser-supplied target.
type Witness interface {
	VerifyGame(context.Context, string, string, netip.AddrPort) bool
}

func (g Gateways) Verify(ctx context.Context, session, server, id string, w Witness) error {
	gatewayLock.Lock()
	defer gatewayLock.Unlock()
	if w == nil || !g.owner(ctx, session) {
		return denied
	}
	leases, e := g.Outstanding(server)
	if e != nil {
		return e
	}
	for _, l := range leases {
		if l.ID != id {
			continue
		}
		env := g.Environment(ctx, server)
		if !l.Consent.ExternalCheck || !n.PublicIPv4(l.Public) || l.Status(g.Now(), env, l.Public) == "unchecked" || !g.reserved(ctx, l.Scope) || g.Now().Sub(l.LastProbe) < time.Minute {
			return denied
		}
		if l.Scope.Game != "minecraft" || l.Port.Protocol != "tcp" || l.Port.Role != "game" {
			return denied
		}
		l.LastProbe = g.Now()
		l.Verified = time.Time{}
		if e = g.save(&l, "active", ""); e != nil {
			return e
		}
		check, end := context.WithTimeout(ctx, 3*time.Second)
		defer end()
		current, err := g.Router.Lookup(check, l)
		if err != nil || !l.Owns(current) || current.Public != l.Public {
			return denied
		}
		if !w.VerifyGame(check, l.Scope.Game, l.Port.Protocol, netip.AddrPortFrom(l.Public, uint16(l.Port.External))) {
			return g.save(&l, "active", "unconfirmed")
		}
		if check.Err() != nil || l.Status(g.Now(), g.Environment(ctx, server), l.Public) == "unchecked" {
			return denied
		}
		l.Verified = g.Now()
		return g.save(&l, "active", "")
	}
	return denied
}
