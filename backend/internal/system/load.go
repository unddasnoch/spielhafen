package system

import (
	"context"
	"strconv"
	"strings"
	"syscall"
	"time"
)

func cpuSample() (int64, int64, bool) {
	first, _, _ := strings.Cut(file("/proc/stat"), "\n")
	parts := strings.Fields(first)
	if len(parts) < 9 || parts[0] != "cpu" {
		return 0, 0, false
	}
	var total, idle int64
	for i, v := range parts[1:9] {
		n, e := strconv.ParseInt(v, 10, 64)
		if e != nil || n < 0 {
			return 0, 0, false
		}
		total += n
		if i == 3 {
			idle = n
		}
	}
	return total, idle, true
}
func memAvailable(total int64) int64 {
	var ram, free int64
	for _, line := range strings.Split(file("/proc/meminfo"), "\n") {
		p := strings.Fields(line)
		if len(p) != 3 || p[2] != "kB" {
			continue
		}
		n, e := strconv.ParseInt(p[1], 10, 64)
		if e != nil {
			continue
		}
		switch p[0] {
		case "MemTotal:":
			ram = n * 1024
		case "MemAvailable:":
			free = n * 1024
		}
	}
	if ram != total || free > total || free < 0 {
		return -1
	}
	return free
}

// Only call from a verified same-kernel agent with the intended game pool mounted.
// Matching a CPU count or memory size alone is not proof of co-location.
func (r *Report) SampleLocalEngine(ctx context.Context, pool string) Reading[Resources] {
	var missing Reading[Resources]
	d := &r.Engine
	if d.OS.Value != "linux" || d.Arch.Value != r.Panel.Arch.Value || !d.CPUsMilli.Known() || !d.Memory.Known() {
		return missing
	}
	total, idle, ok := cpuSample()
	if !ok {
		return missing
	}
	select {
	case <-ctx.Done():
		return missing
	case <-time.After(250 * time.Millisecond):
	}
	end, rest, ok := cpuSample()
	free := memAvailable(d.Memory.Value)
	var st syscall.Statfs_t
	if !ok || end <= total || rest < idle || rest-idle > end-total || free < 0 || syscall.Statfs(pool, &st) != nil || syscall.Access(pool, 2) != nil {
		return missing
	}
	at := time.Now().UTC()
	d.AVX2 = r.Panel.AVX2
	d.MemoryUsed = read(d.Memory.Value-free, "local-agent:MemTotal-MemAvailable", at)
	disk := int64(st.Bavail) * st.Bsize
	d.DiskFree = read(disk, "local-agent:statfs(game-pool)", at)
	return read(Resources{free, d.CPUsMilli.Value * (rest - idle) / (end - total), disk}, "local-agent:meminfo,stat(250ms),statfs", at)
}
