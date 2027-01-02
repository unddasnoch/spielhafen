// Package engine only accepts targets from the trusted installation inventory.
package engine

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	"github.com/moby/moby/api/types/container"
	"github.com/moby/moby/api/types/mount"
	"github.com/moby/moby/api/types/system"
	"github.com/moby/moby/client"
	"io"
	"regexp"
	"sync"
	"time"
)

const label = "local.spielhafen.owner"

var conflict = errors.New("engine: ownership or configuration conflict")
var unavailable = errors.New("engine: unavailable")
var idPattern = regexp.MustCompile(`^[0-9a-f]{64}$`)

type Target struct{ Owner, ID, Image string }

func (t Target) name() string { return "spielhafen-" + t.Owner }
func (t Target) valid() bool {
	return len(t.Owner) == 36 && uuid.Validate(t.Owner) == nil && len(t.Image) == 71 && t.Image[:7] == "sha256:" && idPattern.MatchString(t.Image[7:])
}

type Engine struct {
	cli           *client.Client
	changes       sync.Mutex
	failedStarts  map[string][]time.Time
	blockedStarts map[string]bool
	mu            sync.RWMutex
	state         map[string]Status
	online        bool
}

func New() (*Engine, error) {
	c, e := client.New(client.WithHost("unix:///var/run/docker.sock"))
	if e != nil {
		return nil, e
	}
	return &Engine{cli: c, state: map[string]Status{}}, nil
}
func (e *Engine) Close() { e.cli.Close() }
func (e *Engine) SystemInfo(ctx context.Context) (system.Info, error) {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	r, err := e.cli.Info(ctx, client.InfoOptions{})
	return r.Info, err
}
func (e *Engine) Ping(ctx context.Context) bool {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	p, err := e.cli.Ping(ctx, client.PingOptions{})
	return err == nil && p.APIVersion != ""
}
func (e *Engine) resources(ctx context.Context, t Target) error {
	if !t.valid() {
		return conflict
	}
	img, err := e.cli.ImageInspect(ctx, t.Image)
	if err != nil {
		return err
	}
	if img.ID != t.Image || img.Config == nil || len(img.Config.Volumes) > 0 {
		return conflict
	}
	net, err := e.cli.NetworkInspect(ctx, "none", client.NetworkInspectOptions{})
	if err != nil {
		return err
	}
	if net.Network.Name != "none" || net.Network.Driver != "null" {
		return conflict
	}
	v, err := e.cli.VolumeInspect(ctx, t.name(), client.VolumeInspectOptions{})
	if err != nil {
		return err
	}
	if v.Volume.Name != t.name() || v.Volume.Driver != "local" || len(v.Volume.Options) > 0 || v.Volume.Labels[label] != t.Owner {
		return conflict
	}
	return nil
}
func matches(t Target, c container.InspectResponse) bool {
	if !t.valid() || !idPattern.MatchString(t.ID) || c.ID != t.ID || c.Name != "/"+t.name() || c.Image != t.Image || c.Config == nil || c.Config.Labels[label] != t.Owner || c.State == nil || len(c.Mounts) != 1 {
		return false
	}
	m := c.Mounts[0]
	return m.Type == mount.TypeVolume && m.Name == t.name() && m.Destination == "/game" && m.RW && isolatedTarget(c.HostConfig)
}

// Only applies to the isolated lifecycle targets, not read-only inventory.
func isolatedTarget(h *container.HostConfig) bool {
	if h == nil || h.Privileged || h.NetworkMode != "none" || h.PublishAllPorts || len(h.PortBindings) != 0 ||
		len(h.CapAdd) != 0 || len(h.Devices) != 0 || len(h.DeviceRequests) != 0 || len(h.DeviceCgroupRules) != 0 ||
		len(h.Binds) != 0 || len(h.VolumesFrom) != 0 || h.PidMode != "" || h.UTSMode != "" {
		return false
	}
	switch h.IpcMode {
	case "", "private", "none", "shareable":
		return true
	default:
		return false
	}
}
func (e *Engine) inspect(ctx context.Context, t Target) (container.InspectResponse, error) {
	if !idPattern.MatchString(t.ID) {
		return container.InspectResponse{}, conflict
	}
	r, err := e.cli.ContainerInspect(ctx, t.ID, client.ContainerInspectOptions{})
	if err != nil {
		return container.InspectResponse{}, err
	}
	if !matches(t, r.Container) {
		return container.InspectResponse{}, conflict
	}
	return r.Container, e.resources(ctx, t)
}
func (e *Engine) VerifiedState(ctx context.Context, t Target) string {
	c, err := e.inspect(ctx, t)
	if err != nil || c.State.Restarting || c.State.Paused || c.HostConfig.RestartPolicy.Name != "" && c.HostConfig.RestartPolicy.Name != "no" {
		return "unknown"
	}
	if c.State.Running {
		return "running"
	}
	if c.State.Status == "created" || c.State.Status == "exited" {
		return "stopped"
	}
	return "unknown"
}
func limits(memory int64) (container.Resources, error) {
	if memory < 32<<20 || memory > 1<<40 {
		return container.Resources{}, conflict
	}
	return container.Resources{Memory: memory, MemorySwap: memory, NanoCPUs: 1e9}, nil
}

// Create uses the image's fixed entrypoint. A name conflict never authorizes adoption.
func (e *Engine) Create(ctx context.Context, t Target, memory int64) (Target, error) {
	e.changes.Lock()
	defer e.changes.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	l, err := limits(memory)
	if err != nil || t.ID != "" {
		return t, conflict
	}
	if err = e.resources(ctx, t); err != nil {
		return t, err
	}
	r, err := e.cli.ContainerCreate(ctx, client.ContainerCreateOptions{Name: t.name(), Config: &container.Config{Image: t.Image, User: "1000:1000", Labels: map[string]string{label: t.Owner}}, HostConfig: &container.HostConfig{
		Resources: l, NetworkMode: "none", ReadonlyRootfs: true, SecurityOpt: []string{"no-new-privileges"}, CapDrop: []string{"ALL"},
		Mounts: []mount.Mount{{Type: mount.TypeVolume, Source: t.name(), Target: "/game", VolumeOptions: &mount.VolumeOptions{NoCopy: true}}},
	}})
	if err != nil {
		return t, err
	}
	t.ID = r.ID
	_, err = e.inspect(ctx, t)
	return t, err
}
func (e *Engine) Change(ctx context.Context, t Target, action string, memory int64) error {
	if action != "start" && action != "stop" && action != "limits" {
		return conflict
	}
	e.changes.Lock()
	defer e.changes.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 25*time.Second)
	defer cancel()
	c, err := e.inspect(ctx, t)
	if err != nil {
		return err
	}
	if c.State.Paused || c.State.Restarting {
		return conflict
	}
	switch action {
	case "start":
		if c.State.Running {
			return nil
		}
		if !e.allowStart(t.ID, time.Now(), c.State.OOMKilled, c.State.ExitCode, c.RestartCount) {
			return conflict
		}
		_, err = e.cli.ContainerStart(ctx, t.ID, client.ContainerStartOptions{})
	case "stop":
		if !c.State.Running {
			return nil
		}
		seconds := 15
		_, err = e.cli.ContainerStop(ctx, t.ID, client.ContainerStopOptions{Timeout: &seconds})
	case "limits":
		l, x := limits(memory)
		if x != nil {
			return x
		}
		_, err = e.cli.ContainerUpdate(ctx, t.ID, client.ContainerUpdateOptions{Resources: &l})
	default:
		return conflict
	}
	return err
}

// Called under changes. A successful clean stop clears earlier failures.
func (e *Engine) allowStart(id string, now time.Time, oom bool, exit, restarts int) bool {
	if e.failedStarts == nil {
		e.failedStarts = map[string][]time.Time{}
	}
	for key, attempts := range e.failedStarts {
		if now.Sub(attempts[len(attempts)-1]) >= 2*time.Minute {
			delete(e.failedStarts, key)
		}
	}
	if e.blockedStarts[id] || oom || exit != 0 && restarts >= 3 {
		return false
	}
	if exit == 0 {
		delete(e.failedStarts, id)
		return true
	}
	hits := e.failedStarts[id]
	for len(hits) > 0 && now.Sub(hits[0]) >= 2*time.Minute {
		hits = hits[1:]
	}
	if len(hits) >= 3 || len(hits) > 0 && now.Sub(hits[len(hits)-1]) < time.Second*(1<<len(hits)) {
		return false
	}
	e.failedStarts[id] = append(hits, now)
	return true
}

// Replace the observed safety interlocks as a single inventory snapshot.
func (e *Engine) SetStartBlocks(ids map[string]bool) {
	e.changes.Lock()
	defer e.changes.Unlock()
	e.blockedStarts = ids
}
func (e *Engine) Stats(ctx context.Context, t Target) (uint64, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if _, err := e.inspect(ctx, t); err != nil {
		return 0, err
	}
	r, err := e.cli.ContainerStats(ctx, t.ID, client.ContainerStatsOptions{})
	if err != nil {
		return 0, err
	}
	defer r.Body.Close()
	var data struct {
		Memory struct {
			Usage uint64 `json:"usage"`
		} `json:"memory_stats"`
	}
	err = json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&data)
	return data.Memory.Usage, err
}
func (e *Engine) Logs(ctx context.Context, t Target, filter func(io.Reader) ([]byte, error)) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if filter == nil {
		return nil, conflict
	}
	if _, err := e.inspect(ctx, t); err != nil {
		return nil, err
	}
	r, err := e.cli.ContainerLogs(ctx, t.ID, client.ContainerLogsOptions{ShowStdout: true, ShowStderr: true, Tail: "100"})
	if err != nil {
		return nil, err
	}
	defer r.Close()
	raw, err := io.ReadAll(io.LimitReader(r, 65537))
	if err != nil || len(raw) > 65536 {
		return nil, conflict
	}
	var text bytes.Buffer
	for len(raw) > 0 {
		if len(raw) < 8 || raw[0] < 1 || raw[0] > 2 {
			return nil, conflict
		}
		n := int(binary.BigEndian.Uint32(raw[4:8]))
		if n > len(raw)-8 {
			return nil, conflict
		}
		text.Write(raw[8 : 8+n])
		raw = raw[8+n:]
	}
	return filter(&text)
}
