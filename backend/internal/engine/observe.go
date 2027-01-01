package engine

import (
	"bufio"
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/moby/moby/client"
	"io"
	"net"
	"strings"
	"time"
)

// Observation is read-only. Legacy targets cannot be used for Engine.Change.
type Observation struct {
	Fault      string `json:"-"`
	Restarts   int    `json:"-"`
	counters   counters
	Files      []string `json:"files,omitempty"`
	Extensions []string `json:"extensions,omitempty"`
	Console    []string `json:"console,omitempty"`
	Truncated  bool     `json:"truncated,omitempty"`
	Disk       *int64   `json:"diskBytes,omitempty"`
	Players    *int     `json:"players,omitempty"`
	Ready      *bool    `json:"gameReady,omitempty"`
	State      string   `json:"state"`
	ObservedAt int64    `json:"observedAt,omitempty"`
	RAM        *uint64  `json:"ramBytes,omitempty"`
	CPU        *float64 `json:"cpuPercent,omitempty"`
}

// Only report recognized events. Chat, commands, names and untrusted log
// substrings never cross the boundary to the browser.
func consoleSummary(src io.Reader) ([]string, bool) {
	raw, err := io.ReadAll(io.LimitReader(src, 65537))
	if err != nil || len(raw) > 65536 {
		return nil, true
	}
	var result []string
	dropped := false
	for len(raw) > 0 {
		if len(raw) < 8 || raw[0] < 1 || raw[0] > 2 {
			return nil, true
		}
		n := int(binary.BigEndian.Uint32(raw[4:8]))
		if n > len(raw)-8 {
			return nil, true
		}
		line := raw[8 : 8+n]
		raw = raw[8+n:]
		code := ""
		switch {
		case bytes.Contains(line, []byte("FAILED TO BIND TO PORT")), bytes.Contains(line, []byte("Address already in use")):
			code = "port"
		case bytes.Contains(line, []byte("Failed to load level.dat")), bytes.Contains(line, []byte("Corrupt world")), bytes.Contains(line, []byte("Failed to read chunk")):
			code = "world"
		case bytes.Contains(line, []byte("Failed to parse configuration")), bytes.Contains(line, []byte("Invalid configuration")), bytes.Contains(line, []byte("Failed to load server.properties")):
			code = "config"
		case bytes.Contains(line, []byte("Network is unreachable")), bytes.Contains(line, []byte("Temporary failure in name resolution")):
			code = "network"
		case bytes.Contains(line, []byte("OutOfMemoryError")):
			code = "heap"
		case bytes.Contains(line, []byte("No space left on device")):
			code = "disk"
		case bytes.Contains(line, []byte("]: Done (")):
			code = "ready"
		case bytes.Contains(line, []byte("]: Saving chunks")):
			code = "saving"
		case bytes.Contains(line, []byte("]: Stopping server")):
			code = "stopping"
		case bytes.Contains(line, []byte("/WARN]")):
			code = "warning"
		case bytes.Contains(line, []byte("/ERROR]")):
			code = "error"
		default:
			continue
		}
		if len(result) == 16 {
			result = result[1:]
			dropped = true
		}
		result = append(result, code)
	}
	return result, dropped
}

func (e *Engine) javaDetails(ctx context.Context, id string, o *Observation) {
	ctx, cancel := context.WithTimeout(ctx, 350*time.Millisecond)
	defer cancel()
	for _, name := range []string{"server.properties", "server.jar", "mods", "plugins"} {
		entry, err := e.cli.ContainerStatPath(ctx, id, client.ContainerStatPathOptions{Path: "/game/" + name})
		if err != nil || entry.Stat.Name != name || entry.Stat.LinkTarget != "" {
			continue
		}
		if name == "mods" || name == "plugins" {
			if entry.Stat.Mode.IsDir() {
				o.Extensions = append(o.Extensions, name)
			}
		} else if entry.Stat.Mode.IsRegular() {
			o.Files = append(o.Files, name)
		}
	}
	if o.State != "running" {
		return
	}
	logs, err := e.cli.ContainerLogs(ctx, id, client.ContainerLogsOptions{ShowStdout: true, ShowStderr: true, Tail: "100"})
	if err != nil {
		return
	}
	defer logs.Close()
	o.Console, o.Truncated = consoleSummary(logs)
}

func javaStatus(c net.Conn) (*int, bool) {
	defer c.Close()
	if c.SetDeadline(time.Now().Add(650*time.Millisecond)) != nil {
		return nil, false
	}
	// Minecraft Java status handshake, protocol 47, address "localhost", port 25565.
	if _, err := c.Write([]byte{15, 0, 47, 9, 'l', 'o', 'c', 'a', 'l', 'h', 'o', 's', 't', 99, 221, 1, 1, 0}); err != nil {
		return nil, false
	}
	r := bufio.NewReader(c)
	length, err := binary.ReadUvarint(r)
	if err != nil || length > 65536 || length < 3 {
		return nil, false
	}
	id, err := r.ReadByte()
	if err != nil || id != 0 {
		return nil, false
	}
	n, err := binary.ReadUvarint(r)
	if err != nil || n > 65536 || n+1+uint64(len(binary.AppendUvarint(nil, n))) != length {
		return nil, false
	}
	raw := make([]byte, n)
	if _, err := io.ReadFull(r, raw); err != nil {
		return nil, false
	}
	var response struct {
		Players struct{ Online *int }
		Version struct{ Name string }
	}
	if json.Unmarshal(raw, &response) != nil || response.Version.Name == "" {
		return nil, false
	}
	if count := response.Players.Online; count != nil && *count >= 0 {
		return count, true
	}
	return nil, true
}

// Keep only sizes for the explicitly managed volumes. Missing usage is unknown.
func (e *Engine) VolumeSizes(ctx context.Context, wanted map[string]bool) map[string]int64 {
	sizes := map[string]int64{}
	if len(wanted) == 0 {
		return sizes
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	usage, err := e.cli.DiskUsage(ctx, client.DiskUsageOptions{Volumes: true, Verbose: true})
	if err == nil {
		for _, v := range usage.Volumes.Items {
			if wanted[v.Name] && v.UsageData != nil && v.UsageData.Size >= 0 {
				sizes[v.Name] = v.UsageData.Size
			}
		}
	}
	return sizes
}

type counters struct {
	CPU struct {
		Total uint64 `json:"total_usage"`
	} `json:"cpu_usage"`
	System uint64 `json:"system_cpu_usage"`
	Online uint32 `json:"online_cpus"`
}

func sample(r io.Reader, o *Observation) {
	var v struct {
		Now    counters `json:"cpu_stats"`
		Prev   counters `json:"precpu_stats"`
		Memory struct {
			Usage *uint64 `json:"usage"`
		} `json:"memory_stats"`
	}
	if json.NewDecoder(io.LimitReader(r, 1<<20)).Decode(&v) != nil {
		return
	}
	o.RAM = v.Memory.Usage
	o.counters = v.Now
	o.Compare(Observation{counters: v.Prev})
}

func (o *Observation) Compare(previous Observation) {
	now, prev := o.counters, previous.counters
	if o.CPU == nil && now.System > prev.System && prev.System > 0 && now.CPU.Total >= prev.CPU.Total && now.Online > 0 {
		pct := 100 * float64(now.Online) * float64(now.CPU.Total-prev.CPU.Total) / float64(now.System-prev.System)
		o.CPU = &pct
	}
}

func (e *Engine) Observe(ctx context.Context, owner, kind, id, volume string) Observation {
	unknown := Observation{State: "unknown"}
	if uuid.Validate(owner) != nil || len(owner) != 36 {
		return unknown
	}
	key := "local.gameserverpanel." + kind
	switch kind {
	case "database":
		key = "spielhafen.database.owner"
		id = "spielhafen-db-" + owner
	case "minecraft":
		key = "local.gameserverpanel.owner"
	case "venice-unleashed":
		key = "local.gameserverpanel.venice"
	}
	if kind != "database" && !idPattern.MatchString(id) {
		return unknown
	}
	ctx, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
	defer cancel()
	var endpoint, fault string
	var restarts int
	inspect := func() (string, string) {
		result, err := e.cli.ContainerInspect(ctx, id, client.ContainerInspectOptions{})
		c := result.Container
		if err != nil || c.State == nil || c.Config == nil || !idPattern.MatchString(c.ID) || (kind != "database" && c.ID != id) {
			return "", ""
		}
		if c.Config.Labels[key] != owner && !(c.Config.Labels[label] == owner && volume == "spielhafen-"+owner) {
			return "", ""
		}
		if kind != "software" {
			found := false
			for _, m := range c.Mounts {
				if m.Type == "volume" && m.Name == volume && volume != "" {
					found = true
				}
			}
			if !found {
				return "", ""
			}
		}
		if kind == "minecraft" && c.NetworkSettings != nil {
			if bridge := c.NetworkSettings.Networks["bridge"]; bridge != nil && bridge.IPAddress.Is4() && bridge.IPAddress.IsPrivate() {
				endpoint = net.JoinHostPort(bridge.IPAddress.String(), "25565")
			}
		}
		restarts = c.RestartCount
		fault = exitFault(string(c.State.Status), c.State.Error, c.State.ExitCode, c.State.OOMKilled)
		switch c.State.Status {
		case "running":
			return c.ID, "running"
		case "restarting":
			return c.ID, "starting"
		case "exited", "created":
			return c.ID, "stopped"
		case "dead":
			return c.ID, "failed"
		}
		return "", ""
	}
	container, state := inspect()
	if container == "" {
		return unknown
	}
	o := Observation{State: state, Fault: fault, Restarts: restarts}
	if kind == "minecraft" {
		e.javaDetails(ctx, container, &o)
	}
	if fault == "exit" || state == "starting" && fault == "" {
		logs, err := e.cli.ContainerLogs(ctx, container, client.ContainerLogsOptions{ShowStdout: true, ShowStderr: true, Tail: "100"})
		if err == nil {
			events, _ := consoleSummary(logs)
			logs.Close()
			o.Fault = logFault(events, fault)
		}
	}
	if state == "running" {
		if endpoint != "" {
			d := net.Dialer{Timeout: 300 * time.Millisecond}
			if conn, err := d.DialContext(ctx, "tcp", endpoint); err == nil {
				if count, ok := javaStatus(conn); ok {
					o.Players = count
					o.Ready = &ok
				}
			}
		}
		stats, err := e.cli.ContainerStats(ctx, container, client.ContainerStatsOptions{})
		if err == nil {
			sample(stats.Body, &o)
			stats.Body.Close()
		}
		if after, status := inspect(); after != container || status != state {
			return unknown
		}
	}
	o.ObservedAt = time.Now().UnixMilli()
	return o
}

func exitFault(state, msg string, exit int, oom bool) string {
	if state == "running" {
		return ""
	}
	msg = strings.ToLower(msg)
	switch {
	case oom:
		return "oom"
	case strings.Contains(msg, "port is already allocated"), strings.Contains(msg, "address already in use"):
		return "port"
	case strings.Contains(msg, "no space left on device"):
		return "disk"
	case strings.Contains(msg, "network is unreachable"):
		return "network"
	case state == "dead" || exit != 0 || msg != "":
		return "exit"
	}
	return ""
}

func logFault(events []string, otherwise string) string {
	for _, priority := range []string{"world", "disk", "heap", "config", "port", "network"} {
		for _, v := range events {
			if v == priority {
				return v
			}
		}
	}
	return otherwise
}
