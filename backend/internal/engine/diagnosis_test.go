package engine

import (
	"bytes"
	"encoding/binary"
	"testing"
	"time"
)

func TestFaultSignals(t *testing.T) {
	if exitFault("exited", "", 137, false) != "exit" || exitFault("exited", "", 137, true) != "oom" || exitFault("created", "port is already allocated", 0, false) != "port" || exitFault("exited", "", 0, false) != "" {
		t.Fatal("exit classification")
	}
	for msg, want := range map[string]string{"Network is unreachable": "network", "Failed to read chunk": "world", "Failed to parse configuration": "config", "Address already in use": "port", "No space left on device": "disk", "OutOfMemoryError": "heap"} {
		line := []byte(msg + " secret-marker")
		frame := make([]byte, 8)
		frame[0] = 1
		binary.BigEndian.PutUint32(frame[4:], uint32(len(line)))
		events, _ := consoleSummary(bytes.NewReader(append(frame, line...)))
		if len(events) != 1 || events[0] != want || logFault(events, "exit") != want {
			t.Fatal(want)
		}
	}
}
func TestStartBrake(t *testing.T) {
	e := Engine{}
	e.SetStartBlocks(map[string]bool{"world": true})
	if e.allowStart("world", time.Now(), false, 0, 0) {
		t.Fatal("blocked target started")
	}
	now := time.Now()
	for _, n := range []int{0, 2, 6} {
		at := now.Add(time.Duration(n) * time.Second)
		if !e.allowStart("a", at, false, 1, 0) || e.allowStart("a", at, false, 1, 0) {
			t.Fatal(n)
		}
	}
	if e.allowStart("a", now.Add(20*time.Second), false, 1, 0) || e.allowStart("b", now, true, 137, 0) || e.allowStart("c", now, false, 1, 3) {
		t.Fatal("unsafe start")
	}
	if !e.allowStart("a", now.Add(3*time.Minute), false, 1, 0) {
		t.Fatal("cooldown")
	}
}
