package database

import (
	"context"
	"database/sql"
	"encoding/json"
	"github.com/unddasnoch/spielhafen/backend/internal/registry"
)

// Account comes from the authenticated session. Keep 1.x drafts untouched.
func SaveConfigDraft(ctx context.Context, db *sql.DB, account, game string, revision int, values map[string]string, enabled []string) error {
	idx, e := registry.Load()
	if e != nil {
		return e
	}
	for _, g := range idx.Games {
		if g.ID != game {
			continue
		}
		d, e := g.Restore(1, values, enabled)
		if e != nil {
			return e
		}
		raw, e := json.Marshal(d)
		if e != nil {
			return e
		}
		var result sql.Result
		if revision == 0 {
			result, e = db.ExecContext(ctx, "INSERT INTO config_drafts VALUES(?,?,1,?) ON CONFLICT DO NOTHING", account, game, string(raw))
		} else {
			result, e = db.ExecContext(ctx, "UPDATE config_drafts SET revision=revision+1,record=? WHERE account=? AND game=? AND revision=?", string(raw), account, game, revision)
		}
		if e != nil {
			return e
		}
		if n, _ := result.RowsAffected(); n != 1 {
			return ErrConflict
		}
		return nil
	}
	return ErrInvalid
}
func LoadConfigDraft(ctx context.Context, db *sql.DB, account, game string) (registry.Draft, int, error) {
	var d registry.Draft
	var revision int
	var raw string
	if e := db.QueryRowContext(ctx, "SELECT revision,record FROM config_drafts WHERE account=? AND game=?", account, game).Scan(&revision, &raw); e != nil {
		return d, 0, e
	}
	if json.Unmarshal([]byte(raw), &d) != nil || d.Game != game {
		return registry.Draft{}, 0, ErrInvalid
	}
	idx, e := registry.Load()
	if e != nil {
		return registry.Draft{}, 0, e
	}
	for _, g := range idx.Games {
		if g.ID != game {
			continue
		}
		var enabled []string
		for _, k := range d.Missing {
			for _, f := range g.Options {
				if f.Secret && f.ID == k {
					enabled = append(enabled, k)
				}
			}
		}
		clean, e := g.Restore(d.Version, d.Values, enabled)
		return clean, revision, e
	}
	return registry.Draft{}, 0, ErrInvalid
}
