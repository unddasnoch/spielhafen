package database

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/google/uuid"
	"github.com/unddasnoch/spielhafen/backend/internal/network"
	"github.com/unddasnoch/spielhafen/backend/internal/registry"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
)

// Plan is built by the trusted provider adapter. Never persist URLs with
// credentials, configuration contents, passwords or acceptance decisions.
type InstallPlan struct {
	Game, Variant, Version, Provider, Arch string
	Digest, Revision                       string
	Archive, Expanded, Reserve, Memory     int64
	Licenses                               map[string]string
	Files                                  []string
	Base                                   int
	Voice                                  bool
}
type Preflight struct {
	Arch, Revision                          string
	Available, Memory                       int64
	Accepted                                map[string]string
	Uploads, Access                         map[string]bool
	Ports                                   []uint16
	Bindings                                []network.Port
	Endpoint                                network.Endpoint
	Profile                                 network.Profile
	SourceVerified, LimitsVerified, Stopped bool
}
type InstallStatus struct{ Known, Started, Ready, Network, Joined bool }
type Installer interface {
	// Resolve pins a registered provider, version, artifact and configuration revision.
	Resolve(context.Context, Task) (InstallPlan, Preflight, error)
	Download(context.Context, InstallPlan) (io.ReadCloser, error)
	Configure(context.Context, Task, *os.Root) error
	Verify(context.Context, Task, *os.Root) error
	// Start must use a trusted launcher, never an imported command. Observe
	// and Stop must match the exact task, server and installation directory.
	Start(context.Context, Task, string) error
	Inspect(context.Context, Task, string) InstallStatus
	Stop(context.Context, Task, string) error
}
type InstallExecutor struct {
	Queue *Queue
	// Dedicated private staging parent held exclusively by this scheduler.
	Parent  string
	Adapter Installer
}
type stagedInstall struct{ Fingerprint, Directory, Owner string }

func fingerprint(p InstallPlan) string {
	raw, _ := json.Marshal(p)
	d := sha256.Sum256(raw)
	return hex.EncodeToString(d[:])
}
func validDigest(s string) bool {
	b, e := hex.DecodeString(s)
	return e == nil && len(b) == 32 && s == strings.ToLower(s)
}

// The embedded catalog is immutable for the lifetime of this process.
var installCatalog = sync.OnceValues(registry.Load)

func preflight(j Task, p InstallPlan, h Preflight) Outcome {
	if p.Version == "" || p.Arch == "" || p.Arch != h.Arch || !validDigest(p.Digest) || p.Revision == "" || p.Revision != h.Revision || !h.SourceVerified || !h.LimitsVerified || !h.Stopped {
		return Uncertain
	}
	if p.Archive <= 0 || p.Expanded <= 0 || p.Reserve < 0 || p.Memory <= 0 || p.Archive > 1<<40 || p.Expanded > 1<<40 || len(p.Files) == 0 || len(p.Files) > 50000 {
		return Broken
	}
	if h.Available < p.Archive+p.Expanded || h.Available-p.Archive-p.Expanded < p.Reserve || h.Memory < p.Memory {
		return Capacity
	}
	expected, actual := slices.Clone(j.Spec.Ports), slices.Clone(h.Ports)
	slices.Sort(expected)
	slices.Sort(actual)
	if len(expected) == 0 || !slices.Equal(expected, actual) {
		return Capacity
	}
	rules, err := network.Rules(p.Game, p.Voice)
	if err != nil || h.Endpoint.Validate(h.Profile) != nil {
		return Uncertain
	}
	group, err := network.Expand(p.Base, h.Endpoint.Address, rules)
	if err != nil || !slices.Equal(group, h.Bindings) {
		return Capacity
	}
	var ports []uint16
	for _, binding := range group {
		ports = append(ports, uint16(binding.Host))
	}
	slices.Sort(ports)
	if !slices.Equal(slices.Compact(ports), expected) {
		return Capacity
	}
	idx, e := installCatalog()
	if e != nil {
		return Broken
	}
	for _, g := range idx.Games {
		if g.ID != p.Game {
			continue
		}
		if p.Provider != g.Install.Source || p.Variant == "" {
			return Broken
		}
		found := false
		for _, raw := range g.Variants {
			var id string
			var profile struct{ ID string }
			if json.Unmarshal(raw, &id) != nil {
				if json.Unmarshal(raw, &profile) != nil {
					return Broken
				}
				id = profile.ID
			}
			if id == p.Variant {
				found = true
			}
		}
		if !found {
			return Broken
		}
		for _, r := range g.Requirements {
			switch r.Type {
			case "eula":
				if !validDigest(p.Licenses[r.ID]) || h.Accepted[r.ID] != p.Licenses[r.ID] {
					return Approval
				}
			case "upload":
				if r.Required && !h.Uploads[r.ID] {
					return Approval
				}
			case "secret":
				if !h.Access["requirement:"+r.ID] {
					return Approval
				}
			default:
				return Uncertain
			}
		}
		for _, o := range g.Options {
			if o.Required && !h.Access[o.ID] {
				return Approval
			}
		}
		return Complete
	}
	return Broken
}
func (x InstallExecutor) Observe(ctx context.Context, j Task) Outcome {
	return x.run(ctx, j, false, nil)
}
func (x InstallExecutor) Apply(ctx context.Context, j Task, report func(int64) error) Outcome {
	return x.run(ctx, j, true, report)
}
func (x InstallExecutor) run(ctx context.Context, j Task, apply bool, report func(int64) error) Outcome {
	if x.Queue == nil || x.Adapter == nil || j.Spec.Kind != "install" || j.Spec.Host != "local" || !filepath.IsAbs(x.Parent) || uuid.Validate(j.ID) != nil {
		return Uncertain
	}
	var s stagedInstall
	var raw string
	err := x.Queue.db.QueryRowContext(ctx, "SELECT plan FROM task_plans WHERE id=?", j.ID).Scan(&raw)
	if err == sql.ErrNoRows {
		if j.Phase == "rollback" {
			return Complete
		}
		if j.Phase != "checking" {
			return Uncertain
		}
		p, h, e := x.Adapter.Resolve(ctx, j)
		if e != nil {
			return Uncertain
		}
		if state := preflight(j, p, h); state != Complete {
			return state
		}
		if !apply {
			return Needed
		}
		s = stagedInstall{fingerprint(p), "install-" + j.ID + "-" + uuid.NewString(), uuid.NewString()}
		if _, e = x.Queue.db.ExecContext(ctx, "INSERT INTO install_journal VALUES(?,?,?,'reserved') ON CONFLICT(job) DO NOTHING", j.ID, s.Owner, s.Directory); e != nil {
			return Uncertain
		}
		if e = x.Queue.db.QueryRowContext(ctx, "SELECT owner,directory FROM install_journal WHERE job=? AND state='reserved'", j.ID).Scan(&s.Owner, &s.Directory); e != nil || uuid.Validate(s.Owner) != nil || filepath.Base(s.Directory) != s.Directory || !strings.HasPrefix(s.Directory, "install-"+j.ID+"-") {
			return Uncertain
		}
		dir := filepath.Join(x.Parent, s.Directory)
		if e = os.Mkdir(dir, 0700); e == nil {
			if os.WriteFile(filepath.Join(dir, ".owner"), []byte(s.Owner), 0600) != nil {
				return Uncertain
			}
		} else if errors.Is(e, fs.ErrExist) {
			info, err := os.Lstat(dir)
			if err != nil || !info.IsDir() {
				return Uncertain
			}
			marker, err := os.ReadFile(filepath.Join(dir, ".owner"))
			if err != nil || string(marker) != s.Owner {
				return Uncertain
			}
		} else {
			return Capacity
		}
		b, _ := json.Marshal(s)
		tx, e := x.Queue.db.BeginTx(ctx, nil)
		if e != nil {
			return Uncertain
		}
		defer tx.Rollback()
		if _, e = tx.ExecContext(ctx, "INSERT INTO task_plans VALUES(?,?)", j.ID, string(b)); e != nil {
			return Uncertain
		}
		if _, e = tx.ExecContext(ctx, "UPDATE install_journal SET state='staged' WHERE job=?", j.ID); e != nil || tx.Commit() != nil {
			return Uncertain
		}
		return Complete
	}
	if err != nil || json.Unmarshal([]byte(raw), &s) != nil || !strings.HasPrefix(s.Directory, "install-"+j.ID+"-") || filepath.Base(s.Directory) != s.Directory || uuid.Validate(s.Owner) != nil {
		return Uncertain
	}
	dir := filepath.Join(x.Parent, s.Directory)
	info, e := os.Lstat(dir)
	if j.Phase == "rollback" && errors.Is(e, fs.ErrNotExist) {
		return Complete
	}
	if e != nil || !info.IsDir() {
		return Uncertain
	}
	root, e := os.OpenRoot(dir)
	if e != nil {
		return Uncertain
	}
	defer root.Close()
	marker, e := root.ReadFile(".owner")
	if e != nil || string(marker) != s.Owner {
		return Uncertain
	}
	if j.Phase == "checking" {
		return Complete
	}
	game := filepath.Join(dir, "game")
	status := x.Adapter.Inspect(ctx, j, game)
	if !status.Known {
		return Uncertain
	}
	if j.Phase == "rollback" {
		if !apply {
			return Needed
		}
		if status.Started {
			if x.Adapter.Stop(ctx, j, game) != nil {
				return Uncertain
			}
			after := x.Adapter.Inspect(ctx, j, game)
			if !after.Known || after.Started {
				return Uncertain
			}
		}
		if os.RemoveAll(dir) != nil {
			return Uncertain
		}
		return Complete
	}
	if status.Started {
		proof, err := root.ReadFile("launch")
		if err != nil || string(proof) != s.Fingerprint || !status.Ready {
			return Uncertain
		}
		return Complete
	}
	if j.Phase != "running" {
		return Uncertain
	}
	if _, e = root.Lstat("launch"); !errors.Is(e, fs.ErrNotExist) {
		return Uncertain
	}
	if !apply {
		return Needed
	}
	p, h, e := x.Adapter.Resolve(ctx, j)
	if e != nil {
		return Uncertain
	}
	if state := preflight(j, p, h); state != Complete {
		return state
	}
	if fingerprint(p) != s.Fingerprint {
		return Approval
	}
	if report(j.Bytes) != nil || ctx.Err() != nil {
		return Uncertain
	}
	if root.RemoveAll("game") != nil || root.RemoveAll("archive") != nil || root.Mkdir("game", 0700) != nil {
		return Uncertain
	}
	state := x.extract(ctx, j, root, p, report)
	if state != Complete {
		return state
	}
	dest, e := root.OpenRoot("game")
	if e != nil {
		return Broken
	}
	defer dest.Close()
	if x.Adapter.Configure(ctx, j, dest) != nil || x.Adapter.Verify(ctx, j, dest) != nil {
		return Broken
	}
	latest, fresh, e := x.Adapter.Resolve(ctx, j)
	if e != nil || fingerprint(latest) != s.Fingerprint || !fresh.Stopped || !fresh.LimitsVerified || !fresh.SourceVerified || fresh.Revision != p.Revision {
		return Uncertain
	}
	// Already allocated archive and expanded files must not be charged twice.
	if fresh.Available < p.Reserve {
		return Capacity
	}
	fresh.Available = p.Archive + p.Expanded + p.Reserve
	if state = preflight(j, latest, fresh); state != Complete {
		return state
	}
	if report(j.Bytes+p.Archive+p.Expanded) != nil || ctx.Err() != nil {
		return Uncertain
	}
	if root.Remove("archive") != nil {
		return Uncertain
	}
	launch, err := root.OpenFile("launch", os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return Uncertain
	}
	_, err = launch.WriteString(s.Fingerprint)
	if err == nil {
		err = launch.Sync()
	}
	if launch.Close() != nil || err != nil {
		return Uncertain
	}
	if x.Adapter.Start(ctx, j, game) != nil {
		return Uncertain
	}
	return Complete
}

func (x InstallExecutor) extract(ctx context.Context, j Task, root *os.Root, p InstallPlan, report func(int64) error) Outcome {
	src, e := x.Adapter.Download(ctx, p)
	if e != nil {
		return Network
	}
	defer src.Close()
	f, e := root.OpenFile("archive", os.O_CREATE|os.O_EXCL|os.O_RDWR, 0600)
	if e != nil {
		return Capacity
	}
	defer f.Close()
	hash := sha256.New()
	if CopyProgress(ctx, io.MultiWriter(f, hash), io.LimitReader(src, p.Archive+1), j.Bytes, report) != nil {
		return Network
	}
	size, e := f.Seek(0, io.SeekCurrent)
	if e != nil || size != p.Archive || hex.EncodeToString(hash.Sum(nil)) != p.Digest {
		return Broken
	}
	z, e := zip.NewReader(f, size)
	if e != nil || len(z.File) != len(p.Files) {
		return Broken
	}
	allowed := map[string]bool{}
	for _, name := range p.Files {
		allowed[name] = true
	}
	used := map[string]bool{}
	offset := int64(0)
	for _, entry := range z.File {
		name := entry.Name
		key := strings.ToLower(name)
		if !allowed[name] || used[key] || !entry.Mode().IsRegular() || !fs.ValidPath(name) || name == "." || strings.ContainsAny(name, "\\:\x00\r\n") || entry.UncompressedSize64 > uint64(p.Expanded-offset) {
			return Broken
		}
		used[key] = true
		path := "game/" + name
		if root.MkdirAll(filepath.Dir(path), 0700) != nil {
			return Broken
		}
		out, e := root.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if e != nil {
			return Broken
		}
		in, e := entry.Open()
		if e != nil {
			out.Close()
			return Broken
		}
		err := CopyProgress(ctx, out, in, j.Bytes+p.Archive+offset, report)
		in.Close()
		closeErr := out.Close()
		if err != nil || closeErr != nil {
			return Broken
		}
		offset += int64(entry.UncompressedSize64)
	}
	if offset != p.Expanded {
		return Broken
	}
	return Complete
}
