import {test} from "node:test";
import assert from "node:assert/strict";
import {ContainerNetworkTracker, parseDockerNetIO, parseDockerSize, parseDockerStatsOutput} from "../packages/system/network-usage.ts";
import type {ContainerNetCounters} from "../packages/system/network-usage.ts";

test("Container-Netzwerk: Docker-Größen und NetIO parsen", () => {
  assert.equal(parseDockerSize("126B"), 126);
  assert.equal(parseDockerSize("1.17kB"), 1170);
  assert.equal(parseDockerSize("2.78 MB"), 2_780_000);
  assert.equal(parseDockerSize("1.5GiB"), Math.round(1.5 * 1024 ** 3));
  assert.equal(parseDockerSize("0B"), 0);
  for (const bad of ["", "abc", "12XB", "-5B"]) assert.equal(parseDockerSize(bad), null, bad);
  assert.deepEqual(parseDockerNetIO("1.17kB / 126B"), { rx: 1170, tx: 126 });
  assert.deepEqual(parseDockerNetIO("0B / 0B"), { rx: 0, tx: 0 });
  assert.equal(parseDockerNetIO("1kB"), null);
  assert.equal(parseDockerNetIO("1kB / x"), null);

  const stats = parseDockerStatsOutput([
    "omp-1234|1.5kB / 500B",
    "panel-1|2MB / 1MB",
    "",
    "kaputt|keine zahlen",
    "omp-1234|9kB / 9kB", // Duplikat wird ignoriert
  ].join("\r\n"));
  assert.deepEqual(stats, [
    { name: "omp-1234", rx: 1500, tx: 500 },
    { name: "panel-1", rx: 2_000_000, tx: 1_000_000 },
  ]);
});

test("Container-Netzwerk: Raten, Sortierung, Reset und Cache", async () => {
  const samples: ContainerNetCounters[][] = [
    [{ name: "a", rx: 1000, tx: 500 }, { name: "b", rx: 5000, tx: 1000 }],
    [{ name: "a", rx: 3000, tx: 2500 }, { name: "b", rx: 6000, tx: 2000 }, { name: "neu", rx: 100, tx: 100 }],
    [{ name: "a", rx: 100, tx: 50 }], // Container "a" wurde neu gestartet → Zähler zurückgesetzt
  ];
  let reads = 0;
  // Pro Probe: erst Cache-Prüfung, dann Zeitstempel nach dem Lesen. Messung 2 liegt 2 s nach Messung 1,
  // Messung 3 (Reset) 4 s danach; der vierte Aufruf liegt im Cache-Fenster (500 ms nach Messung 3).
  const times = [1000, 3000, 5000, 5000, 7000, 9000, 9500];
  let timeIndex = 0;
  const tracker = new ContainerNetworkTracker({
    readStats: async () => samples[Math.min(reads++, samples.length - 1)],
    now: () => times[Math.min(timeIndex++, times.length - 1)],
    minIntervalMs: 1500,
  });
  const first = await tracker.sample();
  assert.equal(first.first, true);
  assert.equal(first.rates.every(r => r.rxBytesPerSec === null && r.txBytesPerSec === null), true, "erste Probe: noch keine Raten");
  assert.deepEqual(first.rates.map(r => r.name), ["a", "b"], "bei gleicher Rate alphabetisch");

  const second = await tracker.sample();
  assert.equal(second.first, false);
  const a = second.rates.find(r => r.name === "a")!;
  const b = second.rates.find(r => r.name === "b")!;
  const fresh = second.rates.find(r => r.name === "neu")!;
  assert.equal(a.rxBytesPerSec, 1000, "(3000-1000)/2 s");
  assert.equal(a.txBytesPerSec, 1000, "(2500-500)/2 s");
  assert.equal(b.rxBytesPerSec, 500);
  assert.equal(b.txBytesPerSec, 500);
  assert.equal(fresh.rxBytesPerSec, null, "neuer Container: erst beim nächsten Mal eine Rate");
  assert.deepEqual(second.rates.map(r => r.name), ["a", "b", "neu"], "Sortierung nach Gesamtrate");

  const third = await tracker.sample();
  assert.equal(third.rates.find(r => r.name === "a")!.rxBytesPerSec, 0, "Zähler-Reset wird auf 0 begrenzt");
  assert.equal(reads, 3);

  const readsBefore = reads;
  await tracker.sample();
  assert.equal(reads, readsBefore, "innerhalb von minIntervalMs wird der Cache verwendet");
});