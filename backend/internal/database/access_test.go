package database

import (
	"bytes"
	"encoding/json"
	"github.com/google/uuid"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"
)

func (b *browser) access(in accessInput, want int) map[string]any {
	b.t.Helper()
	data, _ := json.Marshal(in)
	r := httptest.NewRequest("POST", b.s.origin+"/api/v2/access", bytes.NewReader(data))
	r.Header.Set("Origin", b.s.origin)
	r.Header.Set("Content-Type", "application/json")
	if b.c != nil {
		r.AddCookie(b.c)
		r.Header.Set("X-CSRF-Token", b.csrf)
	}
	w := httptest.NewRecorder()
	b.s.Access(w, r)
	if w.Code != want || strings.Contains(w.Body.String(), marker) || strings.Contains(w.Body.String(), "fixture-only-password") {
		b.t.Fatalf("%s %s: %d want %d", in.Operation, in.Action, w.Code, want)
	}
	var v map[string]any
	must(b.t, json.Unmarshal(w.Body.Bytes(), &v))
	return v
}
func member(t *testing.T, s *Security, id string) *browser {
	sid := token()
	_, e := s.db.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum(sid), id, s.now().Add(time.Hour).UnixMilli(), sum("csrf"))
	must(t, e)
	_, e = s.db.Exec("INSERT INTO devices VALUES(?,?,?)", sum(sid), uuid.NewString(), s.now().UnixMilli())
	must(t, e)
	return &browser{t, s, &http.Cookie{Name: "__Host-session", Value: sid}, "csrf"}
}
func TestAccessMatrix(t *testing.T) {
	s, _ := securityFixture(t, 3)
	owner := member(t, s, "owner")
	first := inventory(3).Objects[0].Owner
	second := inventory(3).Objects[1].Owner
	_, e := s.db.Exec(`INSERT OR IGNORE INTO hosts VALUES('remote','{}');INSERT INTO servers VALUES('remote-server','remote','test','{}')`)
	must(t, e)
	custom := owner.access(accessInput{Operation: "custom", Name: "Archiv", Actions: []string{"read", "backup"}}, 200)["role"].(string)
	for role, rights := range map[string]string{
		"owner":     "read control logs console players files mods backup restore network secrets delete",
		"admin":     "read control logs console players files mods backup restore network delete",
		"manager":   "read control logs console players files mods backup restore",
		"moderator": "read logs players", "viewer": "read", "operator": "read control", custom: "read backup"} {
		b := owner
		if role != "owner" {
			id := uuid.NewString()
			_, e = s.db.Exec("INSERT INTO accounts VALUES(?,?,?,'{}')", id, id, role)
			must(t, e)
			_, e = s.db.Exec("INSERT INTO access_scope VALUES(?,'local',?)", id, first)
			must(t, e)
			b = member(t, s, id)
			b.call("mask", input{Server: first, Role: "join"}, 403)
			b.call("mask", input{Server: second, Role: "join"}, 403)
			b.access(accessInput{Operation: "remove", Target: "owner"}, 403)
			b.access(accessInput{Operation: "custom", Name: "Abc", Actions: actions}, 403)
			b.access(accessInput{Operation: "invite", Host: "local", Server: first, Role: "viewer", Minutes: 1}, 403)
		}
		for _, target := range [][2]string{{"local", first}, {"local", second}, {"remote", first}, {"remote", "remote-server"}, {"local", "absent"}} {
			for _, action := range append(slices.Clone(actions), "unknown") {
				want := 403
				if slices.Contains(strings.Fields(rights), action) && (target == [2]string{"local", first} || role == "owner" && (target == [2]string{"local", second} || target == [2]string{"remote", "remote-server"})) {
					want = 200
				}
				b.access(accessInput{Operation: "check", Host: target[0], Server: target[1], Action: action}, want)
			}
		}
	}
	remoteID := uuid.NewString()
	_, e = s.db.Exec("INSERT INTO accounts VALUES(?,?,'manager','{}')", remoteID, remoteID)
	must(t, e)
	_, e = s.db.Exec("INSERT INTO access_scope VALUES(?,'remote','remote-server')", remoteID)
	must(t, e)
	remote := member(t, s, remoteID)
	remote.access(accessInput{Operation: "check", Host: "remote", Server: "remote-server", Action: "backup"}, 200)
	remote.access(accessInput{Operation: "check", Host: "local", Server: "remote-server", Action: "backup"}, 403)
	remote.access(accessInput{Operation: "check", Host: "local", Server: first, Action: "backup"}, 403)
}
func TestInviteAndRevoke(t *testing.T) {
	s, _ := securityFixture(t, 3)
	now := time.Now()
	s.now = func() time.Time { return now }
	b := member(t, s, "owner")
	server := inventory(3).Objects[0].Owner
	invite := accessInput{Operation: "invite", Role: "manager", Host: "local", Server: server, Minutes: 1}
	b.access(accessInput{Operation: "remove", Target: "owner"}, 403)
	b.access(accessInput{Operation: "assign", Role: "viewer", Target: "owner", Host: "local", Server: server}, 403)
	join := accessInput{Operation: "accept", Login: "NewUser", Password: "fixture-only-password", Invitation: b.access(invite, 200)["invitation"].(string)}
	guest := &browser{t: t, s: s}
	now = now.Add(time.Minute)
	guest.access(join, 403)
	join.Invitation = b.access(invite, 200)["invitation"].(string)
	guest.access(join, 200)
	join.Login = "Replay"
	guest.access(join, 403)
	guest.call("login", input{Login: "NewUser", Password: join.Password}, 200)
	view := guest.access(accessInput{Operation: "overview"}, 200)
	if view["accounts"] != nil || view["audit"] != nil {
		t.Fatal("owner data")
	}
	handle := view["devices"].([]any)[0].(map[string]any)["handle"].(string)
	q, e := NewQueue(s.db)
	must(t, e)
	defer q.Close()
	q.now = s.now
	spec := taskSpec("backup")
	spec.Server = server
	spec.Device = handle
	spec.Ports = nil
	id := submit(t, q, spec)
	must(t, q.Step(t.Context(), id, nil))
	j := expectPhase(t, q, id, "checking")
	j.Resume = "checking"
	j.Wake = now.UnixMilli()
	must(t, q.transition(t.Context(), j, "waiting", "network"))
	b.access(accessInput{Operation: "revoke", Target: handle}, 200)
	guest.access(accessInput{Operation: "overview"}, 403)
	must(t, q.Step(t.Context(), id, nil))
	expectPhase(t, q, id, "cancelled")
	if _, e = q.Submit(t.Context(), uuid.NewString(), spec); e == nil {
		t.Fatal("revoked submit")
	}
	report, _ := json.Marshal(b.access(accessInput{Operation: "overview"}, 200))
	for _, v := range []string{join.Invitation, sum(join.Invitation), guest.c.Value, sum(guest.c.Value), guest.csrf, join.Password} {
		if bytes.Contains(report, []byte(v)) {
			t.Fatal("sensitive audit")
		}
	}
}

func TestRoleChangeInvalidatesSession(t *testing.T) {
	s, _ := securityFixture(t, 3)
	owner := member(t, s, "owner")
	first := inventory(3).Objects[0].Owner
	second := inventory(3).Objects[1].Owner
	guest := member(t, s, "guest-id")
	change := accessInput{Operation: "assign", Host: "local", Server: first, Target: "guest-id", Role: "manager"}
	guest.access(change, 403)
	owner.access(change, 200)
	guest.access(accessInput{Operation: "overview"}, 403)
	guest = member(t, s, "guest-id")
	guest.access(accessInput{Operation: "check", Host: "local", Server: first, Action: "restore"}, 200)
	guest.access(accessInput{Operation: "check", Host: "local", Server: second, Action: "restore"}, 403)
	change.Role = "viewer"
	change.Server = second
	owner.access(change, 200)
	guest.access(accessInput{Operation: "overview"}, 403)
	guest = member(t, s, "guest-id")
	guest.access(accessInput{Operation: "check", Host: "local", Server: first, Action: "read"}, 403)
	guest.access(accessInput{Operation: "check", Host: "local", Server: second, Action: "read"}, 200)
	guest.access(accessInput{Operation: "check", Host: "local", Server: second, Action: "restore"}, 403)
	owner.access(accessInput{Operation: "remove", Target: "guest-id"}, 200)
	guest.access(accessInput{Operation: "overview"}, 403)
}
