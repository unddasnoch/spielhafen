package system

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/moby/moby/api/types/system"
	"github.com/unddasnoch/spielhafen/backend/internal/engine"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

const gb = 1 << 30

func sample() Budget {
	now := time.Now()
	r := Report{At: now, ConfirmPlatform: true}
	r.daemon(system.Info{OSType: "linux", OperatingSystem: "Docker Desktop", Architecture: "x86_64", NCPU: 4, MemTotal: 8 * gb, SystemTime: now.Format(time.RFC3339Nano)}, now)
	r.Panel.Memory = read(int64(128<<20), "panel", now)
	return Budget{Report: r, Free: read(Resources{7 * gb, 3000, 40 * gb}, "fixture", now), Reserve: Resources{gb, 500, gb}, Committed: Resources{gb, 500, gb}}
}
func TestScope(t *testing.T) {
	b := sample()
	var p Planner
	if b.Report.Host.Memory.Known() || b.Report.VM.Memory.Known() || !b.Report.ConfirmPlatform || b.Report.VM.OS.Confidence != "inferred" {
		t.Fatal("host inference")
	}
	raw, _ := json.Marshal(b.Report.Host.Memory)
	if !strings.Contains(string(raw), `"Value":null`) {
		t.Fatal("unknown displayed as zero")
	}
	if b.Report.Confirm("invalid") || !b.Report.Confirm("windows") || b.Report.ConfirmPlatform || b.Report.Host.Memory.Known() {
		t.Fatal("confirmation")
	}
	b.Report.Host.Memory = read(int64(32*gb), "agent", time.Now())
	g := Game{Minimum: Resources{12 * gb, 1000, gb}}
	d := p.Reserve("download", b, g)
	if d.Allow || d.Code != "engine_memory" || !strings.Contains(d.DE, "WSL") || d.EN == "" || len(p.pending) != 0 {
		t.Fatal(d)
	}
}
func TestCompatibility(t *testing.T) {
	var p Planner
	g := Game{Minimum: Resources{gb, 500, gb}, Architecture: "amd64", AVX2: true}
	b := sample()
	check := func(code string) {
		t.Helper()
		d := p.Check(b, g)
		if d.Code != code || d.Allow != (code == "ok") {
			t.Fatal(d, code)
		}
	}
	b.Report.Panel.AVX2 = read(true, "panel", time.Now())
	check("avx2_unknown")
	b.Report.Engine.Arch.Value = arch("aarch64")
	check("architecture")
	b.Report.Engine.Arch.Value = "amd64"
	b.Report.Engine.AVX2 = flags("flags: avx2 sse\nflags: sse avx", time.Now())
	check("avx2")
	b.Report.Engine.AVX2 = flags("flags: sse avx2", time.Now())
	check("ok")
	b.Report.daemon(system.Info{SystemTime: time.Now().Add(time.Minute).Format(time.RFC3339Nano)}, time.Now())
	check("clock")
	b.Report.ClockWarning = false
	b.Free.At = time.Now().Add(-2 * time.Minute)
	check("unknown")
	if quota("max", "100000", "test", time.Now()).Known() || quota("50000", "100000", "test", time.Now()).Value != 500 {
		t.Fatal("quota")
	}
}
func TestReservations(t *testing.T) {
	b := sample()
	g := Game{Minimum: Resources{3 * gb, 500, gb}}
	var p Planner
	var wg sync.WaitGroup
	for i := range 16 {
		wg.Go(func() { p.Reserve(fmt.Sprint(i), b, g) })
	}
	wg.Wait()
	if len(p.pending) != 1 || p.Check(b, g).Code != "memory" {
		t.Fatal("overbooking")
	}
	for id := range p.pending {
		p.Release(id)
	}
	if d := p.Check(b, g); !d.Allow || d.Available.Memory != 5*gb {
		t.Fatal(d)
	}
	b.Limits.Memory = gb
	if p.Check(b, g).Code != "memory" {
		t.Fatal("lowered limit")
	}
	b.Limits.Memory = 4 * gb
	g.Preferred.Memory = 6 * gb
	if d := p.Check(b, g); !d.Allow || d.Suggested.Memory != 4*gb {
		t.Fatal("raised limit")
	}
	b.Free.Value.CPU = 1200
	if p.Check(b, g).Code != "cpu" {
		t.Fatal("load")
	}
	b.Free.Value.CPU = 3000
	b.Free.Value.Disk = gb
	if p.Check(b, g).Code != "disk" {
		t.Fatal("pool")
	}
}
func TestLiveLimits(t *testing.T) {
	if os.Getenv("SH_LIMIT_FIXTURE") != "1" {
		t.Skip("requires isolated Docker target")
	}
	sdk, err := engine.New()
	if err != nil {
		t.Fatal(err)
	}
	defer sdk.Close()
	ctx, cancel := context.WithTimeout(t.Context(), 20*time.Second)
	defer cancel()
	var planner Planner
	for _, want := range []int64{256 << 20, 512 << 20} {
		for {
			r := Probe(ctx, sdk, "/tmp")
			if ctx.Err() != nil {
				t.Fatal("limit timeout")
			}
			if r.Panel.Memory.Value != want {
				time.Sleep(100 * time.Millisecond)
				continue
			}
			free := r.SampleLocalEngine(ctx, "/tmp")
			if !free.Known() || r.Host.Memory.Known() || r.Engine.Memory.Value == want {
				t.Fatal("scope or load unavailable")
			}
			// This process explicitly plays the game target, not a sibling panel.
			b := Budget{Report: r, Free: free, Limits: Resources{Memory: want}}
			d := planner.Check(b, Game{Minimum: Resources{Memory: 384 << 20}})
			if d.Allow != (want == 512<<20) {
				t.Fatal(d)
			}
			t.Log("target", want, "available", d.Available.Memory, "result", d.Code)
			break
		}
	}
}
