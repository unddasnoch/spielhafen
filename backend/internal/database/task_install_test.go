package database

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"github.com/unddasnoch/spielhafen/backend/internal/registry"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"testing"
)

const configFixture = "seed=Hafen-世界\nplayers=8\n"

func TestWorldProcess(t *testing.T) {
	if os.Getenv("SH_G13_WORLD") != "1" {
		t.Skip("controlled child only")
	}
	data, e := os.ReadFile("settings")
	must(t, e)
	if string(data) != configFixture {
		t.Fatal("not configured")
	}
	world, e := os.OpenFile("world", os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	must(t, e)
	_, e = world.Write(data)
	must(t, e)
	must(t, world.Close())
}

type installLab struct {
	p                        InstallPlan
	h                        Preflight
	archive                  []byte
	downloads, starts, stops int
	corrupt, online          bool
	path                     string
	onStart                  func()
}

func (l *installLab) Resolve(context.Context, Task) (InstallPlan, Preflight, error) {
	return l.p, l.h, nil
}
func (l *installLab) Download(context.Context, InstallPlan) (io.ReadCloser, error) {
	l.downloads++
	return io.NopCloser(bytes.NewReader(l.archive)), nil
}
func (l *installLab) Configure(_ context.Context, _ Task, r *os.Root) error {
	if l.corrupt {
		return r.WriteFile("settings", []byte("?"), 0600)
	}
	return r.WriteFile("settings", []byte(configFixture), 0600)
}
func (l *installLab) Verify(_ context.Context, _ Task, r *os.Root) error {
	raw, e := r.ReadFile("settings")
	if e != nil || string(raw) != configFixture {
		return ErrInvalid
	}
	return nil
}
func (l *installLab) Start(ctx context.Context, _ Task, dir string) error {
	l.starts++
	c := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestWorldProcess$")
	c.Dir = dir
	c.Env = []string{"SH_G13_WORLD=1", "GORACE=atexit_sleep_ms=0"}
	if e := c.Run(); e != nil {
		return e
	}
	l.path = dir
	l.online = true
	if l.onStart != nil {
		l.onStart()
	}
	return nil
}
func (l *installLab) Inspect(_ context.Context, _ Task, dir string) InstallStatus {
	data, e := os.ReadFile(filepath.Join(dir, "world"))
	return InstallStatus{Known: true, Started: l.online && l.path == dir, Ready: e == nil && string(data) == configFixture}
}
func (l *installLab) Stop(context.Context, Task, string) error {
	l.stops++
	l.online = false
	return nil
}
func labGame(t *testing.T, g registry.Game) *installLab {
	l := &installLab{}
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	f, e := z.Create("data/base")
	must(t, e)
	_, e = f.Write(bytes.Repeat([]byte("X"), 70000))
	must(t, e)
	must(t, z.Close())
	l.archive = b.Bytes()
	digest := fmt.Sprintf("%x", sha256.Sum256(l.archive))
	l.p = InstallPlan{Game: g.ID, Provider: g.Install.Source, Version: "fixture", Arch: "amd64", Digest: digest, Revision: "draft-1", Archive: int64(b.Len()), Expanded: 70000, Reserve: 500, Memory: 256, Files: []string{"data/base"}, Licenses: map[string]string{}}
	if json.Unmarshal(g.Variants[0], &l.p.Variant) != nil {
		l.p.Variant = "paper"
	}
	l.h = Preflight{Arch: "amd64", Revision: l.p.Revision, Available: 100000, Memory: 512, Accepted: map[string]string{}, Access: map[string]bool{}, Uploads: map[string]bool{}, Ports: []uint16{30001, 30000}, SourceVerified: true, LimitsVerified: true, Stopped: true}
	for _, r := range g.Requirements {
		switch r.Type {
		case "eula":
			l.p.Licenses[r.ID] = digest
			l.h.Accepted[r.ID] = digest
		case "upload":
			l.h.Uploads[r.ID] = true
		case "secret":
			l.h.Access["requirement:"+r.ID] = true
		}
	}
	for _, f := range g.Options {
		if f.Required {
			l.h.Access[f.ID] = true
		}
	}
	rules, err := network.Rules(g.ID, false)
	must(t, err)
	l.p.Base = rules[0].Internal
	l.h.Endpoint = network.Standard()
	l.h.Bindings, err = network.Expand(l.p.Base, l.h.Endpoint.Address, rules)
	must(t, err)
	l.h.Ports = nil
	for _, b := range l.h.Bindings {
		l.h.Ports = append(l.h.Ports, uint16(b.Host))
	}
	slices.Sort(l.h.Ports)
	l.h.Ports = slices.Compact(l.h.Ports)
	return l
}
func installation(t *testing.T, q *Queue, l *installLab) (InstallExecutor, string) {
	spec := taskSpec("install")
	spec.Ports = l.h.Ports
	id := submit(t, q, spec)
	x := InstallExecutor{Queue: q, Parent: t.TempDir(), Adapter: l}
	must(t, q.Step(t.Context(), id, x))
	return x, id
}
func TestInstallSources(t *testing.T) {
	idx, e := registry.Load()
	must(t, e)
	q, _ := testQueue(t)
	seen := map[string]bool{}
	total := 0
	for _, g := range idx.Games {
		for _, variant := range g.Variants {
			l := labGame(t, g)
			var profile struct{ ID string }
			if json.Unmarshal(variant, &l.p.Variant) != nil {
				must(t, json.Unmarshal(variant, &profile))
				l.p.Variant = profile.ID
			}
			spec := taskSpec("install")
			spec.Ports = l.h.Ports
			if state := preflight(Task{Spec: spec}, l.p, l.h); state != Complete {
				t.Fatal(g.ID, state)
			}
			total++
			seen[g.Install.Source] = true
			x, id := installation(t, q, l)
			for range 3 {
				must(t, q.Step(t.Context(), id, x))
			}
			j := expectPhase(t, q, id, "done")
			if j.Bytes != l.p.Archive+l.p.Expanded || l.starts != 1 || l.downloads != 1 {
				t.Fatal(g.ID, j)
			}
			state := l.Inspect(t.Context(), j, l.path)
			if !state.Ready || state.Joined || state.Network {
				t.Fatal("evidence")
			}
		}
	}
	if len(seen) != 12 || total != 51 {
		t.Fatal(seen)
	}
}
func TestInstallSafety(t *testing.T) {
	idx, e := registry.Load()
	must(t, e)
	var game registry.Game
	for _, g := range idx.Games {
		if g.ID == "venice-unleashed" {
			game = g
		}
	}
	for _, name := range []string{"license", "file", "memory", "disk", "arch", "access", "ports", "source", "config", "digest", "download", "extract", "start", "pause", "foreign", "traversal", "symlink"} {
		t.Run(name, func(t *testing.T) {
			q, _ := testQueue(t)
			ctx := t.Context()
			l := labGame(t, game)
			x, id := installation(t, q, l)
			sentinel := filepath.Join(x.Parent, "foreign")
			must(t, os.WriteFile(sentinel, []byte("keep"), 0600))
			denied := true
			switch name {
			case "license":
				l.h.Accepted["ea-user-agreement"] = "old"
			case "file":
				delete(l.h.Uploads, "server-key")
			case "memory":
				l.h.Memory = 0
			case "disk":
				l.h.Available = l.p.Expanded + l.p.Archive
			case "arch":
				l.h.Arch = "arm64"
			case "access":
				clear(l.h.Access)
			case "ports":
				l.h.Ports = nil
			case "source":
				l.h.SourceVerified = false
			default:
				denied = false
			}
			if name == "traversal" || name == "symlink" {
				var b bytes.Buffer
				z := zip.NewWriter(&b)
				header := &zip.FileHeader{Name: "../foreign"}
				if name == "symlink" {
					header.Name = "link"
					header.SetMode(os.ModeSymlink | 0777)
				}
				w, e := z.CreateHeader(header)
				must(t, e)
				_, e = w.Write([]byte("evil"))
				must(t, e)
				must(t, z.Close())
				l.archive = b.Bytes()
				l.p.Files = []string{header.Name}
				l.p.Archive = int64(b.Len())
				l.p.Expanded = 4
				l.p.Digest = fmt.Sprintf("%x", sha256.Sum256(l.archive))
			}
			must(t, q.Step(ctx, id, x))
			if denied {
				j, e := q.Get(ctx, id)
				must(t, e)
				if j.Phase != "waiting" && j.Phase != "paused" || l.downloads != 0 {
					t.Fatal(j)
				}
				return
			}
			j := expectPhase(t, q, id, "running")
			if name == "foreign" {
				dirs, e := filepath.Glob(filepath.Join(x.Parent, "install-*"))
				must(t, e)
				must(t, os.WriteFile(filepath.Join(dirs[0], ".owner"), []byte("other"), 0600))
				must(t, q.Request(ctx, id, "cancel"))
				must(t, q.Step(ctx, id, x))
				must(t, q.Step(ctx, id, x))
				expectPhase(t, q, id, "paused")
				if _, e = os.Stat(dirs[0]); e != nil {
					t.Fatal("removed foreign stage")
				}
				return
			}
			if name == "config" {
				l.corrupt = true
			}
			if name == "digest" {
				l.archive[0] ^= 1
			}
			if name == "config" || name == "digest" || name == "traversal" || name == "symlink" {
				must(t, q.Step(ctx, id, x))
				must(t, q.Step(ctx, id, x))
				expectPhase(t, q, id, "failed")
				if l.starts != 0 {
					t.Fatal("unsafe start")
				}
			} else {
				cmd := "cancel"
				if name == "pause" {
					cmd = "pause"
				}
				if name == "start" {
					l.onStart = func() { must(t, q.Request(ctx, id, cmd)) }
				}
				if name == "start" {
					if err := q.Step(ctx, id, x); !errors.Is(err, ErrConflict) {
						t.Fatal(err)
					}
				} else {
					at := l.p.Archive
					if name == "extract" {
						at++
					}
					report := q.progress(ctx, j)
					x.Apply(ctx, j, func(n int64) error {
						if n >= at {
							must(t, q.Request(ctx, id, cmd))
						}
						return report(n)
					})
				}
				must(t, q.Step(ctx, id, x))
				if name == "pause" {
					expectPhase(t, q, id, "paused")
					must(t, q.Request(ctx, id, "resume"))
					for range 3 {
						must(t, q.Step(ctx, id, x))
					}
					expectPhase(t, q, id, "done")
					return
				}
				must(t, q.Step(ctx, id, x))
				expectPhase(t, q, id, "cancelled")
				if name == "start" && l.stops != 1 {
					t.Fatal("not stopped")
				}
			}
			raw, e := os.ReadFile(sentinel)
			must(t, e)
			entries, e := os.ReadDir(x.Parent)
			must(t, e)
			if string(raw) != "keep" || len(entries) != 1 {
				t.Fatal("cleanup")
			}
			var state string
			must(t, q.db.QueryRow("SELECT state FROM install_journal WHERE job=?", id).Scan(&state))
			if state != "removed" {
				t.Fatal("missing cleanup record")
			}
		})
	}
}
