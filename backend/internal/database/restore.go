package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/netip"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"github.com/unddasnoch/spielhafen/backend/internal/storage"
)

// A prepared container is stopped and unattached to any public network.
// The trusted adapter verifies the engine ID, volume, version and published ports.
type Prepared struct {
	Owner, Container, Volume, Variant, Version string
	Stopped, Private                           bool
	Ports                                      []network.Port
}
type Restore struct {
	Job        string
	Source     *storage.Store
	Stage      *storage.Store
	Checkpoint storage.Archive
	Snapshot   storage.Archive
	Repo       storage.Repository
	Prepare    func(context.Context, storage.Binding, storage.Archive) (Prepared, error)
}

func (q *Queue) SwitchRestore(ctx context.Context, r Restore) error {
	a := r.Snapshot
	if uuid.Validate(r.Job) != nil || r.Prepare == nil || a.Kind != "game" || a.Owner != r.Checkpoint.Owner || a.Variant != r.Checkpoint.Variant || r.Checkpoint.Kind != "game" || a.ID == r.Checkpoint.ID {
		return ErrInvalid
	}
	old, e := r.Source.BindingFor(a.Owner)
	if e != nil {
		return e
	}
	dst, e := r.Stage.BindingFor(a.Owner)
	if e != nil || old.Volume == dst.Volume {
		return ErrInvalid
	}
	if e = r.Repo.Verify(ctx, r.Checkpoint); e != nil {
		return e
	}
	if tree, e := r.Source.Seal(); e != nil || tree != r.Checkpoint.Tree {
		return ErrConflict
	}
	if e = r.Repo.Stage(ctx, a, r.Stage); e != nil {
		return e
	}
	seal, e := r.Stage.Seal()
	if e != nil {
		return e
	}
	p, e := r.Prepare(ctx, dst, a)
	if e != nil || !p.Stopped || p.Container == "" || p.Owner != a.Owner || p.Volume != dst.Volume || p.Variant != a.Variant || p.Version != a.Version {
		return ErrConflict
	}
	if now, e := r.Stage.Seal(); e != nil || now != seal {
		return ErrConflict
	}
	tx, e := q.db.BeginTx(ctx, nil)
	if e != nil {
		return e
	}
	defer tx.Rollback()
	var container, record string
	if tx.QueryRow(`SELECT c.engine_id,s.record FROM servers s JOIN containers c ON c.server_id=s.id JOIN storage v ON v.server_id=s.id
 WHERE s.host_id='local' AND s.id=? AND v.volume=?`, a.Owner, old.Volume).Scan(&container, &record) != nil || container == p.Container {
		return ErrConflict
	}
	data, _ := json.Marshal(r.Checkpoint)
	if _, e = tx.Exec("INSERT INTO backups VALUES(?,?,?) ON CONFLICT DO NOTHING", a.Owner, r.Checkpoint.ID, string(data)); e != nil {
		return e
	}
	var saved string
	if tx.QueryRow("SELECT record FROM backups WHERE server_id=? AND id=?", a.Owner, r.Checkpoint.ID).Scan(&saved) != nil || saved != string(data) {
		return ErrConflict
	}
	if _, e = tx.Exec("INSERT INTO backup_swaps VALUES(?,?,?,?,?,?,?,?,'switched')", r.Job, a.Owner, old.Volume, container, record, dst.Volume, p.Container, r.Checkpoint.ID); e != nil {
		return e
	}
	if _, e = tx.Exec("UPDATE storage SET volume=? WHERE server_id=?", dst.Volume, a.Owner); e != nil {
		return e
	}
	if _, e = tx.Exec("UPDATE containers SET engine_id=? WHERE server_id=?", p.Container, a.Owner); e != nil {
		return e
	}
	if _, e = tx.Exec(`UPDATE servers SET record=json_set(record,'$.container',?,'$.version',?,'$.release.version',?) WHERE id=?`, p.Container, a.Version, a.Version, a.Owner); e != nil {
		return e
	}
	if tree, e := r.Source.Seal(); e != nil || tree != r.Checkpoint.Tree {
		return ErrConflict
	}
	if _, e = r.Stage.BindingFor(a.Owner); e != nil {
		return e
	}
	return tx.Commit()
}

// RecoverSwap is idempotent. A crash before confirmation defaults to the
// retained original. The adapter fences both writers before changing bindings.
func (q *Queue) RecoverSwap(ctx context.Context, job string, confirm bool, fence func(context.Context, string, string, string) error) error {
	tx, e := q.db.BeginTx(ctx, nil)
	if e != nil {
		return e
	}
	defer tx.Rollback()
	var owner, old, oldID, record, next, nextID, state string
	e = tx.QueryRow("SELECT server_id,previous_volume,previous_container,previous_record,new_volume,new_container,state FROM backup_swaps WHERE job=?", job).Scan(&owner, &old, &oldID, &record, &next, &nextID, &state)
	if e != nil {
		return e
	}
	want := "reverted"
	if confirm {
		want = "confirmed"
	}
	if state == want {
		return nil
	}
	if state != "switched" || fence == nil || fence(ctx, owner, oldID, nextID) != nil {
		return ErrConflict
	}
	var current, id string
	if tx.QueryRow("SELECT volume,engine_id FROM storage JOIN containers USING(server_id) WHERE server_id=?", owner).Scan(&current, &id) != nil || current != next || id != nextID {
		return ErrConflict
	}
	if !confirm {
		if _, e = tx.Exec("UPDATE storage SET volume=? WHERE server_id=?", old, owner); e != nil {
			return e
		}
		if _, e = tx.Exec("UPDATE containers SET engine_id=? WHERE server_id=?", oldID, owner); e != nil {
			return e
		}
		if _, e = tx.Exec("UPDATE servers SET record=? WHERE id=?", record, owner); e != nil {
			return e
		}
	}
	if _, e = tx.Exec("UPDATE backup_swaps SET state=? WHERE job=?", want, job); e != nil {
		return e
	}
	return tx.Commit()
}

// ClonePrivate creates a clean record. It never inherits gateway, relay, VPN,
// scheduled tasks, credentials or application-level network configuration.
func (q *Queue) ClonePrivate(ctx context.Context, a storage.Archive, repo storage.Repository, base int, rules []network.Rule, probe Availability,
	allocate func(string) (*storage.Store, error), prepare func(context.Context, storage.Binding, storage.Archive, []network.Port) (Prepared, error)) (string, error) {
	if a.Kind != "game" || probe == nil || allocate == nil || prepare == nil || base < 1024 {
		return "", ErrInvalid
	}
	ports, e := network.Expand(base, netip.MustParseAddr("127.0.0.1"), rules)
	if e != nil || len(ports) == 0 {
		return "", ErrInvalid
	}
	id := uuid.NewString()
	dst, e := allocate(id)
	if e != nil {
		return "", e
	}
	binding, e := dst.BindingFor(id)
	if e != nil {
		return "", e
	}
	if e = repo.Stage(ctx, a, dst); e != nil {
		return "", e
	}
	check := func(external []network.Port) error {
		for _, p := range ports {
			if !p.Address.IsLoopback() || !probe.HostFree(ctx, "local", p) {
				return ErrBusy
			}
			for _, other := range external {
				if other.Host == p.Host {
					return ErrBusy
				}
			}
		}
		return nil
	}
	external, e := probe.Published(ctx, "local")
	if e != nil || check(external) != nil {
		return "", ErrBusy
	}
	p, e := prepare(ctx, binding, a, slices.Clone(ports))
	if e != nil || !p.Private || !p.Stopped || p.Owner != id || p.Container == "" || p.Volume != binding.Volume || p.Version != a.Version || p.Variant != a.Variant || !slices.Equal(p.Ports, ports) {
		return "", ErrConflict
	}
	tx, e := q.db.BeginTx(ctx, &sql.TxOptions{})
	if e != nil {
		return "", e
	}
	defer tx.Rollback()
	var kind string
	var original int
	if tx.QueryRow("SELECT kind,json_extract(record,'$.port') FROM servers WHERE id=? AND host_id='local'", a.Owner).Scan(&kind, &original) != nil {
		return "", ErrInvalid
	}
	record, _ := json.Marshal(map[string]any{"owner": id, "container": p.Container, "name": "Restore " + id[:8], "exposure": "local", "port": base, "version": a.Version, "variant": a.Variant})
	if _, e = tx.Exec("INSERT INTO servers VALUES(?,'local',?,?)", id, kind, string(record)); e != nil {
		return "", e
	}
	if _, e = tx.Exec("INSERT INTO storage VALUES(?,'local',?)", id, p.Volume); e != nil {
		return "", e
	}
	if _, e = tx.Exec("INSERT INTO containers VALUES(?,'local',?)", id, p.Container); e != nil {
		return "", e
	}
	for _, port := range ports {
		var count int
		if port.Host == original || tx.QueryRow(`SELECT (SELECT count(*) FROM ports WHERE host_id='local' AND port=? AND server_id<>?)+(SELECT count(*) FROM gateway_leases WHERE host='local' AND port=? AND state!='closed')+(SELECT count(*) FROM task_locks WHERE resource='port:local:'||?)`, port.Host, id, port.Host, port.Host).Scan(&count) != nil || count != 0 {
			return "", ErrBusy
		}
		raw, _ := json.Marshal(port.Rule)
		if _, e = tx.Exec("INSERT INTO ports(host_id,server_id,address,protocol,port,role,definition) VALUES('local',?,'127.0.0.1',?,?,?,?)", id, port.Protocol, port.Host, port.Role, string(raw)); e != nil {
			return "", e
		}
	}
	if _, e = dst.BindingFor(id); e != nil {
		return "", e
	}
	if e = tx.Commit(); e != nil {
		return "", e
	}
	return id, nil
}

func (q *Queue) PendingSwaps(ctx context.Context) ([]string, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	rows, e := q.db.QueryContext(ctx, "SELECT job FROM backup_swaps WHERE state='switched' ORDER BY job")
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	var jobs []string
	for rows.Next() {
		var id string
		if e = rows.Scan(&id); e != nil {
			return nil, e
		}
		jobs = append(jobs, id)
	}
	return jobs, rows.Err()
}
