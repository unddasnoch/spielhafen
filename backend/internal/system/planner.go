package system

import (
	"sync"
	"time"
)

// Bytes and thousandths of a CPU. Disk is measured on the intended game pool.
type Resources struct{ Memory, CPU, Disk int64 }

func (r Resources) valid() bool { return r.Memory >= 0 && r.CPU >= 0 && r.Disk >= 0 }
func (r Resources) subtract(x Resources) Resources {
	return Resources{max(0, r.Memory-x.Memory), max(0, r.CPU-x.CPU), max(0, r.Disk-x.Disk)}
}

type Game struct {
	Minimum      Resources
	Preferred    Resources
	Architecture string
	AVX2         bool
}
type Budget struct {
	Report Report
	// Free already excludes active usage. Committed counts only outstanding
	// allocations not included in that measurement, e.g. stopped servers.
	Free               Reading[Resources]
	Committed, Reserve Resources
	// Optional game-specific hard limits. Never pass the panel cgroup here.
	Limits Resources
}
type Decision struct {
	Allow        bool
	Code, DE, EN string
	Available    Resources
	Suggested    Resources
}

func (d Decision) reason(code, de, en string) Decision {
	d.Code = code
	d.DE = de
	d.EN = en
	return d
}
func capValue(x, limit int64) int64 {
	if limit > 0 {
		return min(x, limit)
	}
	return x
}
func fresh(now, stamp time.Time) bool { return !stamp.After(now) && now.Sub(stamp) <= time.Minute }
func evaluate(now time.Time, b Budget, g Game, pending map[string]Resources) Decision {
	d := Decision{}
	r := b.Report
	unknown := d.reason("unknown", "Messwerte fehlen oder sind veraltet. Systemprüfung wiederholen.", "Missing or stale metrics. Run the system check again.")
	if !g.Minimum.valid() || g.Minimum.Memory == 0 || !b.Reserve.valid() || !b.Committed.valid() || !b.Limits.valid() || !r.Engine.Memory.Known() || !fresh(now, r.Engine.Memory.At) {
		return unknown
	}
	if g.Minimum.Memory > r.Engine.Memory.Value {
		if r.Engine.Platform.Value == "Docker Desktop" {
			return d.reason("engine_memory", "Docker Desktop: Speicherlimit der Docker-VM oder WSL erhöhen und erneut prüfen.", "Increase the Docker Desktop VM or WSL memory limit and check again.")
		}
		return d.reason("engine_memory", "Der Docker Engine steht zu wenig RAM zur Verfügung. Limit prüfen.", "Docker Engine has insufficient RAM. Check its limit.")
	}
	if r.ClockWarning {
		return d.reason("clock", "Uhrzeit von Panel und Docker synchronisieren.", "Synchronize panel and Docker clocks.")
	}
	if g.Architecture != "" {
		if !r.Engine.Arch.Known() || !fresh(now, r.Engine.Arch.At) {
			return unknown
		}
		if arch(g.Architecture) != r.Engine.Arch.Value {
			return d.reason("architecture", "Passende Spielversion für die Docker-Architektur wählen.", "Select a game build for the Docker architecture.")
		}
	}
	if g.AVX2 {
		// A panel may run on another node. Panel CPU flags are never evidence about a game.
		if !r.Engine.AVX2.Known() || !fresh(now, r.Engine.AVX2.At) {
			return d.reason("avx2_unknown", "AVX2 auf dem Zielsystem prüfen.", "Verify AVX2 on the target system.")
		}
		if !r.Engine.AVX2.Value {
			return d.reason("avx2", "Das Spiel benötigt AVX2. Anderen Host wählen.", "This game requires AVX2. Select another host.")
		}
	}
	if !b.Free.Known() || !fresh(now, b.Free.At) || !b.Free.Value.valid() || !r.Engine.CPUsMilli.Known() || !fresh(now, r.Engine.CPUsMilli.At) {
		return unknown
	}
	a := b.Free.Value
	a.Memory = min(a.Memory, r.Engine.Memory.Value)
	a.CPU = min(a.CPU, r.Engine.CPUsMilli.Value)
	for _, layer := range []Layer{r.Host, r.VM} {
		if layer.Memory.Known() {
			if !fresh(now, layer.Memory.At) || layer.Memory.Value <= 0 {
				return unknown
			}
			a.Memory = min(a.Memory, layer.Memory.Value)
		}
	}
	a = a.subtract(b.Reserve).subtract(b.Committed)
	for _, p := range pending {
		a = a.subtract(p)
	}
	d.Available = Resources{capValue(a.Memory, b.Limits.Memory), capValue(a.CPU, b.Limits.CPU), capValue(a.Disk, b.Limits.Disk)}
	if d.Available.Memory < g.Minimum.Memory {
		return d.reason("memory", "RAM-Limit und Reservierungen prüfen oder Speicher freigeben.", "Check RAM limits and reservations or free memory.")
	}
	if d.Available.CPU < g.Minimum.CPU {
		return d.reason("cpu", "CPU-Limit und Auslastung prüfen.", "Check CPU quota and load.")
	}
	if d.Available.Disk < g.Minimum.Disk {
		return d.reason("disk", "Speicherplatz im Spielverzeichnis prüfen.", "Check free space in game storage.")
	}
	d.Allow = true
	d.Suggested = Resources{
		min(d.Available.Memory, max(g.Minimum.Memory, g.Preferred.Memory)),
		min(d.Available.CPU, max(g.Minimum.CPU, g.Preferred.CPU)),
		min(d.Available.Disk, max(g.Minimum.Disk, g.Preferred.Disk)),
	}
	return d.reason("ok", "Mindestbedarf gedeckt.", "Minimum requirements met.")
}

// One planner per engine/pool. A reservation is released only after cancellation
// or handover to the persistent inventory. Refresh never mutates a running game.
type Planner struct {
	mu      sync.Mutex
	pending map[string]Resources
}

func (p *Planner) Check(b Budget, g Game) Decision {
	p.mu.Lock()
	defer p.mu.Unlock()
	return evaluate(time.Now(), b, g, p.pending)
}
func (p *Planner) Reserve(id string, b Budget, g Game) Decision {
	p.mu.Lock()
	defer p.mu.Unlock()
	if _, exists := p.pending[id]; id == "" || exists {
		return Decision{}.reason("request", "Auftragskennung prüfen.", "Check the job identifier.")
	}
	d := evaluate(time.Now(), b, g, p.pending)
	if d.Allow {
		if p.pending == nil {
			p.pending = map[string]Resources{}
		}
		p.pending[id] = d.Suggested
	}
	return d
}
func (p *Planner) Release(id string) { p.mu.Lock(); defer p.mu.Unlock(); delete(p.pending, id) }
