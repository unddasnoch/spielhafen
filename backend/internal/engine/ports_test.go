package engine

import (
	"os"
	"testing"
)

func TestStoppedPorts(t *testing.T) {
	if os.Getenv("SH_STOPPED_PORTS") != "1" {
		t.Skip("requires isolated stopped container")
	}
	e, err := New()
	check(t, err)
	defer e.Close()
	ports, err := (PortInventory{Engine: e}).Published(t.Context(), "local")
	check(t, err)
	found := map[string]bool{}
	for _, p := range ports {
		if p.Address.String() == "127.0.0.1" && p.Host == 39451 {
			found[p.Protocol] = true
		}
	}
	if !found["tcp"] || !found["udp"] {
		t.Fatal("missing stopped TCP/UDP bindings")
	}
}
