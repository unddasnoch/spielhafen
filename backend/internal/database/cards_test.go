package database

import (
	"bufio"
	"context"
	"encoding/json"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type stalledStream struct {
	*httptest.ResponseRecorder
	deadline time.Time
	writes   int
}

func (w *stalledStream) SetWriteDeadline(d time.Time) error { w.deadline = d; return nil }
func (w *stalledStream) Write(p []byte) (int, error) {
	w.writes++
	if w.deadline.IsZero() || time.Until(w.deadline) > 3*time.Second {
		return 0, io.ErrClosedPipe
	}
	time.Sleep(time.Until(w.deadline))
	return 0, context.DeadlineExceeded
}
func TestSlowInventoryReader(t *testing.T) {
	s, _ := securityFixture(t, 3)
	s.live = &monitor{data: map[identity]reading{}, streams: make(chan struct{}, 1)}
	_, err := s.db.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum("test-session"), "owner", s.now().Add(time.Hour).UnixMilli(), sum("csrf"))
	must(t, err)
	r := httptest.NewRequest("GET", origin+"/api/v2/events", nil)
	r.AddCookie(&http.Cookie{Name: "__Host-session", Value: "test-session"})
	w := &stalledStream{ResponseRecorder: httptest.NewRecorder()}
	start := time.Now()
	s.Events(w, r)
	if elapsed := time.Since(start); elapsed < 2900*time.Millisecond || elapsed > 6*time.Second || w.writes != 1 || len(s.live.streams) != 0 {
		t.Fatal("stalled subscription not released")
	}
}

func TestPreviewOwner(t *testing.T) {
	s, _ := securityFixture(t, 3)
	_, e := s.db.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum("preview"), "owner", s.now().Add(time.Hour).UnixMilli(), sum("csrf"))
	must(t, e)
	h := s.CleanupPreview(testImages{})
	check := func(method string, status int) {
		r := httptest.NewRequest(method, origin+"/api/v2/cleanup", nil)
		r.AddCookie(&http.Cookie{Name: "__Host-session", Value: "preview"})
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatal(w.Code)
		}
	}
	check("GET", 200)
	check("DELETE", 403)
	spareOwner(t, s)
	_, e = s.db.Exec("UPDATE accounts SET role='viewer' WHERE id='owner'")
	must(t, e)
	check("GET", 403)
}

func TestInventorySubscription(t *testing.T) {
	s, _ := securityFixture(t, 3)
	s.live = &monitor{data: map[identity]reading{}, streams: make(chan struct{}, 1)}
	_, err := s.db.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum("test-session"), "owner", s.now().Add(time.Hour).UnixMilli(), sum("csrf"))
	must(t, err)
	server := httptest.NewTLSServer(http.HandlerFunc(s.Events))
	defer server.Close()
	ctx, cancel := context.WithTimeout(t.Context(), 18*time.Second)
	defer cancel()
	open := func() *http.Response {
		req, err := http.NewRequestWithContext(ctx, "GET", server.URL+"/api/v2/events", nil)
		must(t, err)
		req.Host = "panel.test"
		req.AddCookie(&http.Cookie{Name: "__Host-session", Value: "test-session"})
		resp, err := server.Client().Do(req)
		must(t, err)
		return resp
	}
	resp := open()
	defer resp.Body.Close()
	reader := bufio.NewReader(resp.Body)
	frame := func() string {
		line, err := reader.ReadString('\n')
		must(t, err)
		_, err = reader.ReadString('\n')
		must(t, err)
		if !strings.HasPrefix(line, "data: ") || !json.Valid([]byte(line[6:])) {
			t.Fatal("bad frame")
		}
		return line
	}
	if !strings.Contains(frame(), "Hafen 0") {
		t.Fatal("initial")
	}
	extra := open()
	extra.Body.Close()
	if extra.StatusCode != 503 {
		t.Fatal("stream quota")
	}
	spareOwner(t, s)
	_, err = s.db.Exec(`UPDATE accounts SET role='viewer',record='{"servers":[]}' WHERE id='owner'`)
	must(t, err)
	if strings.Contains(frame(), "Hafen") {
		t.Fatal("stale authorization")
	}
	_, err = s.db.Exec("UPDATE sessions SET revoked=1")
	must(t, err)
	if _, err = reader.ReadByte(); err != io.EOF {
		t.Fatal("revocation", err)
	}
}

func TestCardsScope(t *testing.T) {
	s, _ := securityFixture(t, 3)
	_, err := s.db.Exec("INSERT INTO sessions VALUES(?,?,?,0,?)", sum("test-session"), "owner", s.now().Add(time.Hour).UnixMilli(), sum("csrf"))
	must(t, err)
	read := func(host string, want int) []serverCard {
		t.Helper()
		r := httptest.NewRequest("GET", host+"/api/v2/servers", nil)
		r.AddCookie(&http.Cookie{Name: "__Host-session", Value: "test-session"})
		w := httptest.NewRecorder()
		s.Cards(w, r)
		if w.Code != want || strings.Contains(w.Body.String(), "engine-") || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("unexpected inventory response: %d", w.Code)
		}
		var data struct{ Servers []serverCard }
		must(t, json.Unmarshal(w.Body.Bytes(), &data))
		return data.Servers
	}
	read("https://other.test", 403)
	s.live = &monitor{data: map[identity]reading{}}
	k := identity{inventory(3).Objects[0].Owner, "minecraft", "engine-0", "panel-" + inventory(3).Objects[0].Owner}
	for i := 0; i < 100000; i++ {
		state := "running"
		if i%2 == 1 {
			state = "stopped"
		}
		s.live.put(k, engine.Observation{State: state, ObservedAt: time.Now().UnixMilli()})
	}
	if got := s.live.get(k); len(got.History) != 64 || got.Dropped != 99936 {
		t.Fatal("unbounded history")
	}
	s.live.Lock()
	entry := s.live.data[k]
	entry.Console = []string{"ready"}
	entry.Files = []string{"server.properties"}
	entry.Extensions = []string{"mods"}
	s.live.data[k] = entry
	s.live.Unlock()
	all := read(origin, 200)
	if len(all) != 3 {
		t.Fatal("owner inventory")
	}
	if all[0].State != "stopped" || len(all[0].History) != 64 || len(all[0].Files) != 1 {
		t.Fatal("missing state")
	}
	t.Setenv("GAME_LAN_IP", "192.168.1.15")
	_, err = s.db.Exec(`UPDATE servers SET record=json_set(record,'$.exposure','playit','$.port',2456) WHERE id=?`, all[0].ID)
	must(t, err)
	_, err = s.db.Exec(`INSERT INTO ports(host_id,server_id,address,protocol,port,role) VALUES
	('local',?,'0.0.0.0','udp',2456,'game'),('local',?,'0.0.0.0','udp',2457,'query'),
	('local',?,'127.0.0.1','tcp',8080,'management')`, all[0].ID, all[0].ID, all[0].ID)
	must(t, err)
	_, err = s.db.Exec(`INSERT INTO settings VALUES('relayAddresses',json_object(?,'one.playit.gg:12345',?,'two.playit.gg:12346',?,'hidden.example:8080'))`, all[0].ID+":2456/udp", all[0].ID+":2457/udp", all[0].ID+":8080/tcp")
	must(t, err)
	got := read(origin, 200)[0]
	if len(got.Connections) != 4 || strings.Join(got.Addresses, ",") != "192.168.1.15:2456,one.playit.gg:12345,192.168.1.15:2457,two.playit.gg:12346" || got.Connections[3].Role != "query" {
		t.Fatal("incorrect endpoint mapping", got.Connections)
	}
	_, err = s.db.Exec(`INSERT INTO settings(k,v) VALUES('independent-databases','[{"id":"db","name":"Warehouse","engine":"postgres"}]'),('software','[{"id":"app","name":"Library","container":"private-engine-id","token":"hidden-test"}]')`)
	must(t, err)
	if len(read(origin, 200)) != 5 {
		t.Fatal("missing software or database")
	}
	spareOwner(t, s)
	_, err = s.db.Exec(`UPDATE accounts SET role='viewer',record=json_object('servers',json_array(?)) WHERE id='owner'`, all[0].ID)
	must(t, err)
	if got := read(origin, 200); len(got) != 1 || got[0].ID != all[0].ID || len(got[0].History) != 0 || len(got[0].Connections)+len(got[0].Addresses) != 0 || len(got[0].Files)+len(got[0].Console)+len(got[0].Extensions) != 0 {
		t.Fatal("viewer scope")
	}
	_, err = s.db.Exec("UPDATE sessions SET revoked=1")
	must(t, err)
	read(origin, 403)
}
