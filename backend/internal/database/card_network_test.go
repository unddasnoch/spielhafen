package database

import (
	"database/sql"
	"encoding/json"
	"testing"
)

func TestCardNetwork(t *testing.T) {
	t.Setenv("GAME_LAN_IP", "192.168.10.8")
	c := serverCard{ID: "a", Game: "valheim"}
	relay := map[string]json.RawMessage{"a:2456/udp": json.RawMessage(`["first.playit.gg","second.playit.gg:3000","first.playit.gg","user:secret@example.org:5555","127.0.0.1:8080","https://secret.test"]`)}
	c.endpoints(sql.NullInt64{Int64: 2456, Valid: true}, "playit", nil, relay)
	if len(c.Connections) != 4 || len(c.Addresses) != 4 || c.Addresses[0] != "192.168.10.8:2456" || c.Addresses[1] != "first.playit.gg" || c.Addresses[2] != "second.playit.gg:3000" || c.Addresses[3] != "192.168.10.8:2457" {
		t.Fatal(c.Connections)
	}
	t.Setenv("GAME_LAN_IP", "")
	c = serverCard{ID: "a", Game: "valheim"}
	c.endpoints(sql.NullInt64{Int64: 2456, Valid: true}, "network", nil, relay)
	if len(c.Connections) != 2 || len(c.Addresses) != 0 || c.Connections[1].LocalPort != 2457 {
		t.Fatal(c.Connections)
	}
}
