package database

import (
	"encoding/json"
	"io"
	"strings"
)

// Only structured, non-secret fields may leave the control plane. Raw database
// exports and command lines are not diagnostics. Secret delivery needs a file.
type PublicFields struct {
	Port    uint16 `json:"port"`
	Enabled bool   `json:"enabled"`
}

func PublicOutput(channel string, f PublicFields) ([]byte, error) {
	switch channel {
	case "draft", "diagnostic", "export":
		return json.Marshal(f)
	case "argv":
		return []byte("--config=/run/spielhafen/server.conf"), nil
	}
	return nil, denied
}

// Buffer one bounded log frame (including all of its lines) before emitting
// anything. Drop the whole frame when a known value spans lines or chunks.
func FilterLog(src io.Reader, values [][]byte) ([]byte, error) {
	raw, e := io.ReadAll(io.LimitReader(src, 65537))
	if e != nil || len(raw) > 65536 || values == nil {
		return nil, denied
	}
	compact := func(b []byte) string { return strings.Join(strings.Fields(string(b)), "") }
	text := compact(raw)
	for _, v := range values {
		if len(v) > 0 && strings.Contains(text, compact(v)) {
			clear(raw)
			return []byte("[redacted]"), nil
		}
	}
	return raw, nil
}
