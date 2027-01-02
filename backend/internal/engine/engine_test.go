package engine

import (
	"context"
	"github.com/google/uuid"
	"github.com/moby/moby/api/types/container"
	"github.com/moby/moby/api/types/events"
	"github.com/moby/moby/client"
	"io"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"
)

func TestIsolatedTarget(t *testing.T) {
	base := container.HostConfig{NetworkMode: "none", IpcMode: "private"}
	if !isolatedTarget(&base) || isolatedTarget(nil) {
		t.Fatal("invalid baseline")
	}
	for name, change := range map[string]func(*container.HostConfig){
		"privileged": func(h *container.HostConfig) { h.Privileged = true },
		"caps":       func(h *container.HostConfig) { h.CapAdd = append(h.CapAdd, "SYS_ADMIN") },
		"host":       func(h *container.HostConfig) { h.NetworkMode = "host" },
		"publish":    func(h *container.HostConfig) { h.PublishAllPorts = true },
		"pid":        func(h *container.HostConfig) { h.PidMode = "host" },
		"uts":        func(h *container.HostConfig) { h.UTSMode = "host" },
		"ipc":        func(h *container.HostConfig) { h.IpcMode = "host" },
		"shared ipc": func(h *container.HostConfig) { h.IpcMode = "container:other" },
		"devices":    func(h *container.HostConfig) { h.DeviceRequests = []container.DeviceRequest{{}} },
		"rules":      func(h *container.HostConfig) { h.DeviceCgroupRules = []string{"a *:* rwm"} },
		"bind":       func(h *container.HostConfig) { h.Binds = []string{"/tmp:/tmp"} },
		"inherited":  func(h *container.HostConfig) { h.VolumesFrom = []string{"other"} },
	} {
		h := base
		change(&h)
		if isolatedTarget(&h) {
			t.Errorf("accepted %s", name)
		}
	}
	// No Docker client: unsupported requests must be rejected before inspection.
	e := &Engine{}
	target := Target{ID: strings.Repeat("a", 64)}
	for _, action := range []string{"", "exec", "remove", "restart", "start "} {
		if e.Change(t.Context(), target, action, 0) != conflict {
			t.Errorf("accepted %q", action)
		}
	}
}

func TestDedupe(t *testing.T) {
	var d recent
	m := events.Message{Type: events.ContainerEventType, TimeNano: 123, Actor: events.Actor{ID: "test", Attributes: map[string]string{label: "test"}}}
	if !d.accept(m) || d.accept(m) {
		t.Fatal("duplicate")
	}
	m.TimeNano++
	if !d.accept(m) {
		t.Fatal("lost event")
	}
}
func check(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
func wait(t *testing.T, fn func() bool) {
	t.Helper()
	limit := time.Now().Add(20 * time.Second)
	for !fn() {
		if time.Now().After(limit) {
			t.Fatal("state timeout")
		}
		time.Sleep(100 * time.Millisecond)
	}
}
func TestEngineLive(t *testing.T) {
	if os.Getenv("SH_ENGINE_TEST") != "1" {
		t.Skip("requires disposable fixtures")
	}
	e, err := New()
	check(t, err)
	defer e.Close()
	ctx, cancel := context.WithTimeout(t.Context(), 150*time.Second)
	defer cancel()
	done := make(chan struct{})
	go func() { defer close(done); e.Watch(ctx) }()
	defer func() { cancel(); <-done }()
	if !e.Ping(ctx) {
		t.Fatal("ping")
	}
	makeTarget := func(tag string) Target {
		img, err := e.cli.ImageInspect(ctx, "spielhafen-v2:g05-"+tag)
		check(t, err)
		a := Target{Owner: uuid.NewString(), Image: img.ID}
		_, err = e.cli.VolumeCreate(ctx, client.VolumeCreateOptions{Name: a.name(), Labels: map[string]string{label: a.Owner}})
		check(t, err)
		t.Cleanup(func() {
			clean, err := New()
			if err != nil {
				t.Error(err)
				return
			}
			defer clean.Close()
			c, end := context.WithTimeout(context.Background(), 20*time.Second)
			defer end()
			if a.ID != "" {
				r, x := clean.cli.ContainerInspect(c, a.ID, client.ContainerInspectOptions{})
				if x == nil && matches(a, r.Container) {
					if _, x = clean.cli.ContainerRemove(c, a.ID, client.ContainerRemoveOptions{Force: true}); x != nil {
						t.Error(x)
					}
				}
			}
			if clean.resources(c, a) == nil {
				if _, x := clean.cli.VolumeRemove(c, a.name(), client.VolumeRemoveOptions{}); x != nil {
					t.Error(x)
				}
			}
		})
		a, err = e.Create(ctx, a, 64<<20)
		check(t, err)
		return a
	}
	a := makeTarget("normal")
	b := makeTarget("normal")
	if a.Image != b.Image {
		t.Fatal("not shared")
	}
	r, err := e.inspect(ctx, a)
	check(t, err)
	r.Config.Labels[label] = b.Owner
	if matches(a, r) {
		t.Fatal("foreign label")
	}
	r.Config.Labels[label] = a.Owner
	r.Mounts[0].Destination = "/other"
	if matches(a, r) {
		t.Fatal("wrong mount")
	}
	impostor := a
	impostor.ID = b.ID
	if e.Change(ctx, impostor, "start", 0) == nil {
		t.Fatal("identity")
	}
	duplicate := a
	duplicate.ID = ""
	if _, err = e.Create(ctx, duplicate, 64<<20); err == nil {
		t.Fatal("name collision")
	}
	results := make(chan error, 4)
	for range 4 {
		go func() { results <- e.Change(ctx, a, "start", 0) }()
	}
	for range 4 {
		check(t, <-results)
	}
	state := func(want string) { t.Helper(); wait(t, func() bool { return e.Status(a.ID).State == want }) }
	state("running")
	check(t, e.Change(ctx, a, "limits", 96<<20))
	r, err = e.inspect(ctx, a)
	check(t, err)
	if r.HostConfig.Memory != 96<<20 {
		t.Fatal("memory")
	}
	if live := e.Observe(ctx, a.Owner, "minecraft", a.ID, a.name()); live.State != "running" || live.RAM == nil || *live.RAM == 0 {
		t.Fatal("live inventory missing", live)
	}
	if live := e.Observe(ctx, b.Owner, "minecraft", a.ID, a.name()); live.State != "unknown" {
		t.Fatal("foreign inventory")
	}
	if _, err = e.Stats(ctx, a); err != nil {
		t.Fatal(err)
	}
	wait(t, func() bool {
		v, x := e.Logs(ctx, a, io.ReadAll)
		return x == nil && strings.Contains(string(v), "fixture-ready")
	})
	flushed := false
	backup := BackupTarget{Engine: e, Target: a, Flush: func(context.Context) error { flushed = true; return nil }}
	check(t, backup.SaveAndStop(ctx))
	if active, x := backup.Running(ctx); x != nil || active || !flushed {
		t.Fatal("backup stop")
	}
	check(t, backup.Start(ctx))
	state("running")
	_, err = e.cli.ContainerPause(ctx, a.ID, client.ContainerPauseOptions{})
	check(t, err)
	state("paused")
	_, err = e.cli.ContainerUnpause(ctx, a.ID, client.ContainerUnpauseOptions{})
	check(t, err)
	state("running")
	_, err = e.cli.ContainerStop(ctx, a.ID, client.ContainerStopOptions{})
	check(t, err)
	state("exited")
	if o := e.Observe(ctx, a.Owner, "minecraft", a.ID, a.name()); o.State != "stopped" || o.CPU != nil || o.RAM != nil {
		t.Fatal("external stop not reflected", o)
	}
	if os.Getenv("SH_DISPOSABLE_RUNNER") == "1" {
		if os.Getenv("GITHUB_ACTIONS") != "true" || os.Getenv("RUNNER_ENVIRONMENT") != "github-hosted" {
			t.Fatal("requires disposable GitHub runner")
		}
		// Only on a dedicated ephemeral CI VM, never on a developer's Docker host.
		run := func(args ...string) {
			t.Helper()
			out, err := exec.CommandContext(ctx, "sudo", args...).CombinedOutput()
			if err != nil {
				t.Fatalf("%v: %v %s", args, err, out)
			}
		}
		run("systemctl", "stop", "docker.socket", "docker.service")
		state("unknown")
		run("systemctl", "start", "docker.service")
		state("exited")
		func() {
			run("systemctl", "kill", "--kill-whom=main", "-s", "STOP", "docker.service")
			defer run("systemctl", "kill", "--kill-whom=main", "-s", "CONT", "docker.service")
			if e.Ping(ctx) {
				t.Fatal("paused daemon reachable")
			}
			state("unknown")
		}()
		state("exited")
		run("systemctl", "restart", "docker.service")
		wait(t, func() bool { return e.Ping(ctx) })
		state("exited")
	}
	check(t, e.Change(ctx, a, "start", 0))
	state("running")
	check(t, e.Change(ctx, a, "stop", 0))
	if live := e.Observe(ctx, a.Owner, "minecraft", a.ID, a.name()); live.State != "stopped" || live.RAM != nil {
		t.Fatal("stale inventory", live)
	}
	state("exited")
	if _, err = e.inspect(ctx, a); err != nil {
		t.Fatal(err)
	}
	_, err = e.cli.ContainerRemove(ctx, a.ID, client.ContainerRemoveOptions{})
	check(t, err)
	state("missing")
	if _, err = e.inspect(ctx, b); err != nil {
		t.Fatal("shared image or peer lost", err)
	}
	oom := makeTarget("oom")
	check(t, e.Change(ctx, oom, "start", 0))
	wait(t, func() bool { return e.Status(oom.ID).OOM })
}
