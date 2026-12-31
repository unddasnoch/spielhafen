package database

import (
	"slices"
	"strings"
	"testing"
)

func TestConfigDraft(t *testing.T) {
	q, file := testQueue(t)
	_, e := q.db.Exec(`INSERT INTO accounts VALUES('owner','admin','owner','{}')`)
	must(t, e)
	ctx := t.Context()
	must(t, SaveConfigDraft(ctx, q.db, "owner", "ark-se", 0, map[string]string{"SessionSettings.SessionName": "Hafen 世界", "ServerSettings.ServerPassword": "marker-secret"}, nil))
	must(t, SaveConfigDraft(ctx, q.db, "owner", "fivem", 0, nil, nil))
	if SaveConfigDraft(ctx, q.db, "owner", "ark-se", 0, nil, nil) != ErrConflict {
		t.Fatal("lost update")
	}
	db, e := openDB(file)
	must(t, e)
	defer db.Close()
	var raw string
	must(t, db.QueryRow("SELECT record FROM config_drafts WHERE game='ark-se'").Scan(&raw))
	if strings.Contains(raw, "marker-secret") {
		t.Fatal("secret retained")
	}
	d, rev, e := LoadConfigDraft(ctx, db, "owner", "ark-se")
	must(t, e)
	if rev != 1 || d.Values["SessionSettings.SessionName"] != "Hafen 世界" || !slices.Contains(d.Missing, "ServerSettings.ServerPassword") {
		t.Fatal("resume")
	}
	d, _, e = LoadConfigDraft(ctx, db, "owner", "fivem")
	must(t, e)
	if !slices.Contains(d.Missing, "requirement:cfx-registration") {
		t.Fatal("token")
	}
}
