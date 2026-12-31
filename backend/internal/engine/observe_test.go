package engine

import (
	"bytes"
	"encoding/binary"
	"io"
	"net"
	"strings"
	"testing"
)

func TestBoundedConsole(t *testing.T) {
	var chunk bytes.Buffer
	for i := 0; i < 100; i++ {
		line := []byte("[main/WARN]: private data\n")
		chunk.Write([]byte{1, 0, 0, 0})
		binary.Write(&chunk, binary.BigEndian, uint32(len(line)))
		chunk.Write(line)
	}
	for i := 0; i < 1000; i++ {
		lines, truncated := consoleSummary(bytes.NewReader(chunk.Bytes()))
		if !truncated || len(lines) != 16 || strings.Contains(strings.Join(lines, ""), "private") {
			t.Fatal("unbounded log output")
		}
	}
	if lines, truncated := consoleSummary(strings.NewReader(strings.Repeat("x", 70000))); !truncated || len(lines) != 0 {
		t.Fatal("overflow")
	}
}

func TestGameReadings(t *testing.T) {
	for _, raw := range []string{`{"version":{"name":"test"},"players":{"online":0}}`, `{"version":{"name":"test"}}`, `{`} {
		a, b := net.Pipe()
		go func() {
			defer b.Close()
			io.ReadFull(b, make([]byte, 18))
			b.Write(append([]byte{byte(len(raw) + 2), 0, byte(len(raw))}, raw...))
		}()
		count, ready := javaStatus(a)
		if ready != (raw != "{") || (count != nil) != strings.Contains(raw, "online") || count != nil && *count != 0 {
			t.Fatal("game status")
		}
	}
	var sampleData Observation
	sample(strings.NewReader(`{"cpu_stats":{"cpu_usage":{"total_usage":50},"system_cpu_usage":240,"online_cpus":2},"precpu_stats":{"cpu_usage":{"total_usage":40},"system_cpu_usage":200},"memory_stats":{"usage":0}}`), &sampleData)
	if sampleData.CPU == nil || *sampleData.CPU != 50 || sampleData.RAM == nil || *sampleData.RAM != 0 {
		t.Fatal("CPU or memory")
	}
}
