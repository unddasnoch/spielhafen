package database

import (
	"bytes"
	"encoding/json"
	"github.com/unddasnoch/spielhafen/backend/internal/registry"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
)

func TestWorkspaceDrafts(t *testing.T) {
	s, o := securityFixture(t, 3)
	owner := member(t, s, "owner")
	guest := member(t, s, "guest-id")
	idx, e := registry.Load()
	must(t, e)
	type response struct {
		Revision            int
		Port                int
		Name, Mode, Variant string
		Values              map[string]string
		Missing             []string
	}
	call := func(b *browser, op, game string, rev int, values map[string]string, want int) response {
		port := 0
		if game == "valheim" {
			port = 2458
		}
		if game == "valheim" && want == 400 {
			port = 65535
		}
		data, _ := json.Marshal(map[string]any{"operation": op, "game": game, "revision": rev, "values": values, "mode": "playit", "name": "Hafen 19", "port": port})
		r := httptest.NewRequest("POST", origin+"/api/v2/draft", bytes.NewReader(data))
		r.Header.Set("Origin", origin)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-CSRF-Token", b.csrf)
		r.AddCookie(b.c)
		w := httptest.NewRecorder()
		s.Draft(w, r)
		if w.Code != want || strings.Contains(w.Body.String(), marker) {
			t.Fatal(game, op, w.Code)
		}
		var v response
		must(t, json.Unmarshal(w.Body.Bytes(), &v))
		return v
	}
	call(guest, "read", "minecraft", 0, nil, http.StatusForbidden)
	call(owner, "save", "valheim", 0, nil, 400)
	call(guest, "save", "minecraft", 0, nil, http.StatusForbidden)
	call(owner, "save", "minecraft", 0, map[string]string{"unknown": marker}, 400)
	secrets := 0
	for _, g := range idx.Games {
		values := map[string]string{}
		for _, f := range g.Options {
			if f.Secret {
				values[f.ID] = marker
				secrets++
			}
		}
		if g.ID == "minecraft" {
			values["motd"] = "Hafen 19"
		}
		v := call(owner, "save", g.ID, 0, values, 200)
		if v.Revision != 1 || v.Variant == "" {
			t.Fatal("not saved")
		}
	}
	if secrets != 54 {
		t.Fatal("update password matrix", secrets)
	}
	call(owner, "save", "minecraft", 0, nil, 409)
	var count int
	must(t, s.db.QueryRow("SELECT count(*) FROM config_drafts WHERE instr(record,?)>0", marker).Scan(&count))
	if count != 0 {
		t.Fatal("secret persisted")
	}
	must(t, s.db.Close())
	s.db, e = openDB(active(t, o))
	must(t, e)
	defer s.db.Close()
	for _, g := range idx.Games {
		v := call(owner, "read", g.ID, 0, nil, 200)
		if g.ID == "valheim" && v.Port != 2458 {
			t.Fatal("lost game port")
		}
		if v.Name != "Hafen 19" || v.Mode != "playit" || v.Revision != 1 || g.ID == "minecraft" && v.Values["motd"] != "Hafen 19" {
			t.Fatal("lost draft", g.ID)
		}
		for _, f := range g.Options {
			if f.Secret && (!slices.Contains(v.Missing, f.ID) || v.Values[f.ID] != "") {
				t.Fatal("not requested", g.ID, f.ID)
			}
		}
	}
	v := call(owner, "reset", "minecraft", 1, nil, 200)
	if v.Name != "" || len(v.Values) != 0 || v.Mode != "network" || v.Revision != 2 {
		t.Fatal("reset")
	}
}
