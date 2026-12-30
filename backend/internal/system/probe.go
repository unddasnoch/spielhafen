// Package system keeps the panel's namespace separate from its Docker daemon.
package system

import (
	"bufio"
	"context"
	"encoding/json"
	"github.com/moby/moby/api/types/system"
	"net"
	"os"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type Reading[T any] struct {
	Value              T
	Source, Confidence string
	At                 time.Time
}

func (r Reading[T]) MarshalJSON() ([]byte, error) {
	if !r.Known() {
		return []byte(`{"Value":null,"Confidence":"unknown"}`), nil
	}
	type wire Reading[T]
	return json.Marshal(wire(r))
}

func read[T any](v T, source string, at time.Time) Reading[T] {
	return Reading[T]{v, source, "measured", at}
}
func (r Reading[T]) Known() bool { return r.Confidence != "" && r.Confidence != "unknown" }

type Layer struct {
	OS, Arch, Platform, StorageDriver, Cgroup            Reading[string]
	CPUsMilli, Memory, MemoryUsed, DiskFree              Reading[int64]
	Clock                                                Reading[time.Time]
	NetworkDrivers                                       Reading[[]string]
	AVX2, Root, StorageWritable, ReadInfo, MemoryControl Reading[bool]
}
type Report struct {
	Host, VM, Engine, Panel Layer
	ConfirmPlatform         bool
	ClockWarning            bool
	At                      time.Time
}

// Confirming a platform never promotes Linux guest measurements to host facts.
func (r *Report) Confirm(name string) bool {
	switch name {
	case "windows", "macos", "linux", "unraid", "synology", "qnap", "other":
		r.Host.Platform = Reading[string]{name, "user", "confirmed", time.Now().UTC()}
		r.ConfirmPlatform = false
		return true
	}
	return false
}

type Provider interface {
	SystemInfo(context.Context) (system.Info, error)
}

func arch(v string) string {
	switch strings.ToLower(v) {
	case "x86_64", "amd64":
		return "amd64"
	case "aarch64", "arm64":
		return "arm64"
	}
	return strings.ToLower(v)
}
func (r *Report) daemon(i system.Info, at time.Time) {
	d := &r.Engine
	d.ReadInfo = read(true, "docker.info", at)
	if i.OSType != "" {
		d.OS = read(i.OSType, "docker.OSType", at)
	}
	if i.OperatingSystem != "" {
		d.Platform = read(i.OperatingSystem, "docker.OperatingSystem", at)
	}
	if i.Architecture != "" {
		d.Arch = read(arch(i.Architecture), "docker.Architecture", at)
	}
	if i.NCPU > 0 {
		d.CPUsMilli = read(int64(i.NCPU)*1000, "docker.NCPU", at)
	}
	if i.MemTotal > 0 {
		d.Memory = read(i.MemTotal, "docker.MemTotal", at)
	}
	if i.Driver != "" {
		d.StorageDriver = read(i.Driver, "docker.Driver", at)
	}
	if i.CgroupVersion != "" {
		d.Cgroup = read(string(i.CgroupVersion), "docker.CgroupVersion", at)
	}
	d.MemoryControl = read(i.MemoryLimit, "docker.MemoryLimit", at)
	if i.Plugins.Network != nil {
		d.NetworkDrivers = read(i.Plugins.Network, "docker.Plugins.Network", at)
	}
	if stamp, e := time.Parse(time.RFC3339Nano, i.SystemTime); e == nil {
		d.Clock = read(stamp, "docker.SystemTime", at)
		r.ClockWarning = stamp.Sub(at).Abs() > 30*time.Second
	}
	if strings.EqualFold(i.OperatingSystem, "Docker Desktop") && i.OSType == "linux" {
		r.VM.OS = Reading[string]{"linux", "docker.OperatingSystem + OSType", "inferred", at}
	}
}
func file(path string) string {
	b, e := os.ReadFile(path)
	if e != nil {
		return ""
	}
	return strings.TrimSpace(string(b))
}
func number(path string, at time.Time) Reading[int64] {
	v, e := strconv.ParseInt(file(path), 10, 64)
	if e != nil || v < 0 || v >= 1<<60 {
		return Reading[int64]{}
	}
	return read(v, path, at)
}
func quota(q, p string, src string, at time.Time) Reading[int64] {
	a, x := strconv.ParseInt(q, 10, 64)
	b, y := strconv.ParseInt(p, 10, 64)
	if x != nil || y != nil || a <= 0 || b <= 0 || a > 1<<50 {
		return Reading[int64]{}
	}
	return read(a*1000/b, src, at)
}
func flags(raw string, at time.Time) Reading[bool] {
	var result Reading[bool]
	scanner := bufio.NewScanner(strings.NewReader(raw))
	for scanner.Scan() {
		k, v, ok := strings.Cut(scanner.Text(), ":")
		if !ok || strings.TrimSpace(k) != "flags" {
			continue
		}
		result = read(strings.Contains(" "+strings.Join(strings.Fields(v), " ")+" ", " avx2 "), "/proc/cpuinfo:flags", at)
		if !result.Value {
			return result
		}
	}
	if scanner.Err() != nil {
		return Reading[bool]{}
	}
	return result
}
func local(path string, at time.Time) Layer {
	p := Layer{OS: read(runtime.GOOS, "runtime.GOOS", at), Arch: read(runtime.GOARCH, "runtime.GOARCH", at), Root: read(os.Geteuid() == 0, "geteuid", at), Clock: read(at, "panel.clock", at)}
	const root = "/sys/fs/cgroup/"
	if file(root+"cgroup.controllers") != "" {
		p.Cgroup = read("2", root+"cgroup.controllers", at)
		p.Memory = number(root+"memory.max", at)
		p.MemoryUsed = number(root+"memory.current", at)
		if parts := strings.Fields(file(root + "cpu.max")); len(parts) == 2 {
			p.CPUsMilli = quota(parts[0], parts[1], root+"cpu.max", at)
		}
	} else if file(root+"memory/memory.limit_in_bytes") != "" {
		p.Cgroup = read("1", root+"memory", at)
		p.Memory = number(root+"memory/memory.limit_in_bytes", at)
		p.MemoryUsed = number(root+"memory/memory.usage_in_bytes", at)
		p.CPUsMilli = quota(file(root+"cpu/cpu.cfs_quota_us"), file(root+"cpu/cpu.cfs_period_us"), root+"cpu", at)
	}
	if runtime.GOARCH == "amd64" {
		p.AVX2 = flags(file("/proc/cpuinfo"), at)
	}
	var st syscall.Statfs_t
	if syscall.Statfs(path, &st) == nil {
		p.DiskFree = read(int64(st.Bavail)*st.Bsize, "statfs:panel-data", at)
		p.StorageWritable = read(syscall.Access(path, 2) == nil, "access:panel-data", at)
	}
	if nets, e := net.Interfaces(); e == nil {
		names := []string{}
		for _, n := range nets {
			if n.Flags&net.FlagUp != 0 {
				names = append(names, n.Name)
			}
		}
		p.NetworkDrivers = read(names, "panel.interfaces.up", at)
	}
	return p
}
func Probe(ctx context.Context, sdk Provider, data string) Report {
	at := time.Now().UTC()
	r := Report{At: at, ConfirmPlatform: true, Panel: local(data, at)}
	if sdk != nil {
		if info, e := sdk.SystemInfo(ctx); e == nil {
			r.daemon(info, time.Now().UTC())
		} else {
			r.Engine.ReadInfo = read(false, "docker.info", time.Now().UTC())
		}
	}
	return r
}
