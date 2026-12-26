import {test} from "node:test";
import assert from "node:assert/strict";
import {HostMetrics, cpuPercent, parseProcNetDev} from "../packages/system/metrics.ts";
import type {CpuSample} from "../packages/system/metrics.ts";

test("Metriken: /proc/net/dev summiert RX/TX ohne Loopback", () => {
  const sample = [
    "Inter-|   Receive                                                |  Transmit",
    " face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed",
    "    lo: 1000       10    0    0    0     0          0         0     1000       10    0    0    0     0       0          0",
    "  eth0: 1500       15    0    0    0     0          0         0      500        5    0    0    0     0       0          0",
    "docker0: 200       2    0    0    0     0          0         0      100        1    0    0    0     0       0          0",
    "   bad: kaputt",
  ].join("\n");
  assert.deepEqual(parseProcNetDev(sample), { rx: 1700, tx: 600 });
  assert.equal(parseProcNetDev("keine Daten"), null);
  assert.equal(parseProcNetDev("    lo: 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16"), null, "nur Loopback zählt nicht");
});

test("Metriken: CPU-Prozent aus Kernzeit-Delta", () => {
  assert.equal(cpuPercent({ idle: 100, total: 200 }, { idle: 120, total: 260 }), 66.7);
  assert.equal(cpuPercent({ idle: 100, total: 200 }, { idle: 200, total: 200 }), 0, "kein Delta → 0");
  assert.equal(cpuPercent({ idle: 100, total: 200 }, { idle: 100, total: 300 }), 100);
  assert.equal(cpuPercent({ idle: 100, total: 200 }, { idle: 90, total: 180 }), 0, "negative Werte werden begrenzt");
});

test("Metriken: HostMetrics berechnet CPU, RAM und Netzwerkraten über zwei Proben", async () => {
  const cpuSeq: CpuSample[] = [
    { idle: 100, total: 200 },
    { idle: 120, total: 260 }, // Sample 1: 66,7 %
    { idle: 130, total: 360 }, // Sample 2 (Delta zu oben): 90 %
  ];
  const netSeq = [{ rx: 1000, tx: 500 }, { rx: 3000, tx: 2500 }];
  const times = [1000, 3000];
  let nowIndex = 0;
  const metrics = new HostMetrics({
    cpuSample: () => cpuSeq.shift()!,
    readNetwork: async () => netSeq.shift() ?? null,
    now: () => times[Math.min(nowIndex++, times.length - 1)],
    cpuWindowMs: 5,
    maxAgeMs: 5000,
  });
  const first = await metrics.sample();
  assert.equal(first.cpu.percent, 66.7);
  assert.ok(first.cpu.cores >= 1);
  assert.ok(first.memory.totalBytes > 0);
  assert.ok(first.memory.usedBytes > 0 && first.memory.usedBytes <= first.memory.totalBytes);
  assert.ok(first.memory.percent > 0 && first.memory.percent <= 100);
  assert.deepEqual(first.network, { available: true, rxBytesPerSec: 0, txBytesPerSec: 0 }, "erste Probe hat noch keine Rate");
  assert.equal(metrics.isFresh(), true);
  assert.equal(metrics.latest()?.cpu.percent, 66.7);

  const second = await metrics.sample();
  assert.equal(second.cpu.percent, 90);
  assert.deepEqual(second.network, { available: true, rxBytesPerSec: 1000, txBytesPerSec: 1000 });
  assert.equal(metrics.latest(), second);

  // Ohne Netzwerkzähler bleibt network verfügbar=false, CPU/RAM funktionieren weiter.
  const offline = new HostMetrics({ cpuSample: () => ({ idle: 10, total: 20 }), readNetwork: async () => null, cpuWindowMs: 2 });
  const snap = await offline.sample();
  assert.equal(snap.network.available, false);
  assert.equal(snap.cpu.percent, 0);
  // Zwei gleichzeitige Aufrufe teilen sich eine Messung und liefern dasselbe Ergebnis.
  const [shared, shared2] = await Promise.all([offline.sample(), offline.sample()]);
  assert.equal(shared, shared2);
});