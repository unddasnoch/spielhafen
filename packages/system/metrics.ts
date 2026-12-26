// Host-Messwerte für die Startseite (CPU, RAM, Netzwerk). Nur serverseitig (Node) verwenden!
import {cpus, freemem, loadavg, platform, totalmem, uptime} from "node:os";
import {readFileSync} from "node:fs";
import {execFile} from "node:child_process";

export interface CpuSample { idle: number; total: number }
export interface NetworkCounters { rx: number; tx: number }
export interface HostMetricsSnapshot {
  cpu: { percent: number; cores: number; load1: number | null };
  memory: { totalBytes: number; usedBytes: number; freeBytes: number; percent: number };
  network: { available: boolean; rxBytesPerSec: number; txBytesPerSec: number };
  uptimeSeconds: number;
  platform: string;
}

/** Summe aller CPU-Kernzeiten (idle + gesamt) für die Delta-Berechnung. */
export function cpuSample(): CpuSample {
  let idle = 0, total = 0;
  for (const cpu of cpus()) {
    const t = cpu.times;
    idle += t.idle;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
  }
  return { idle, total };
}

/** Auslastung in Prozent zwischen zwei Kernzeit-Summen (0–100, eine Nachkommastelle). */
export function cpuPercent(previous: CpuSample, next: CpuSample): number {
  const totalDelta = next.total - previous.total;
  const idleDelta = next.idle - previous.idle;
  if (totalDelta <= 0) return 0;
  const value = (1 - idleDelta / totalDelta) * 100;
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

/** Liest Summen aus /proc/net/dev (Linux). Loopback und unplausible Zeilen werden übersprungen. */
export function parseProcNetDev(text: string): NetworkCounters | null {
  let rx = 0, tx = 0, found = false;
  for (const line of String(text).split(/\r?\n/)) {
    const match = /^\s*([^:]+):\s*(.*)$/.exec(line);
    if (!match) continue;
    const name = match[1].trim();
    if (!name || name === "lo") continue;
    const cols = match[2].trim().split(/\s+/).map(Number);
    if (cols.length < 16 || cols.slice(0, 16).some(n => !Number.isFinite(n) || n < 0)) continue;
    rx += cols[0]; // rx_bytes
    tx += cols[8]; // tx_bytes
    found = true;
  }
  return found ? { rx, tx } : null;
}

function execFileText(file: string, args: string[], timeout: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      if (error) reject(error); else resolve(String(stdout));
    });
  });
}

/**
 * Standard-Netzwerkzähler: Linux /proc/net/dev, Windows über PowerShell (Get-NetAdapterStatistics, Summe aller Adapter).
 * Ohne Netzwerk-Messung (z. B. macOS oder per PANEL_SKIP_NETWORK_METRICS=1) → null.
 */
async function defaultNetworkCounters(): Promise<NetworkCounters | null> {
  if (process.env.PANEL_SKIP_NETWORK_METRICS === "1") return null;
  if (process.platform === "linux") {
    try { return parseProcNetDev(readFileSync("/proc/net/dev", "utf8")); } catch { return null; }
  }
  if (process.platform === "win32") {
    try {
      const script = "Get-NetAdapterStatistics | ForEach-Object { [string]$_.ReceivedBytes + ' ' + [string]$_.SentBytes }";
      const out = await execFileText("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], 3000);
      let rx = 0, tx = 0, found = false;
      for (const line of out.split(/\r?\n/)) {
        const [a, b] = line.trim().split(/\s+/).map(Number);
        if (Number.isFinite(a) && Number.isFinite(b)) { rx += a; tx += b; found = true; }
      }
      return found ? { rx, tx } : null;
    } catch { return null; }
  }
  return null;
}

export interface HostMetricsOptions {
  cpuSample?: () => CpuSample;
  readNetwork?: () => Promise<NetworkCounters | null>;
  now?: () => number;
  cpuWindowMs?: number;
  maxAgeMs?: number;
}

/**
 * Sammelt Host-Messwerte. CPU wird über ein kurzes Delta zweier Kernzeitproben gemessen (Standard 150 ms);
 * Netzwerkraten über den Unterschied zweier Zählerproben. `sample()` wird von /api/overview bei Bedarf
 * (älter als maxAgeMs) aufgerufen – kein Dauer-Timer im Hintergrund.
 */
export class HostMetrics {
  private readonly readCpu: () => CpuSample;
  private readonly readNetwork: () => Promise<NetworkCounters | null>;
  private readonly now: () => number;
  private readonly cpuWindowMs: number;
  private readonly maxAgeMs: number;
  private previousCpu: CpuSample | null = null;
  private previousNet: { at: number; rx: number; tx: number } | null = null;
  private snapshot: HostMetricsSnapshot | null = null;
  private snapshotAt = 0;
  private inflight: Promise<HostMetricsSnapshot> | null = null;

  constructor(options: HostMetricsOptions = {}) {
    this.readCpu = options.cpuSample ?? cpuSample;
    this.readNetwork = options.readNetwork ?? defaultNetworkCounters;
    this.now = options.now ?? Date.now;
    this.cpuWindowMs = options.cpuWindowMs ?? 150;
    this.maxAgeMs = options.maxAgeMs ?? 2500;
  }

  latest(): HostMetricsSnapshot | null { return this.snapshot; }
  isFresh(): boolean { return !!this.snapshot && this.now() - this.snapshotAt < this.maxAgeMs; }

  async sample(): Promise<HostMetricsSnapshot> {
    if (this.inflight) return this.inflight;
    this.inflight = (async () => {
      const firstCpu = this.previousCpu ?? this.readCpu();
      const netTask = this.readNetwork().catch(() => null);
      await new Promise<void>(resolve => setTimeout(resolve, this.cpuWindowMs));
      const secondCpu = this.readCpu();
      this.previousCpu = secondCpu;
      const cpu = cpuPercent(firstCpu, secondCpu);
      const net = await netTask;
      const at = this.now();
      let network: HostMetricsSnapshot["network"] = { available: false, rxBytesPerSec: 0, txBytesPerSec: 0 };
      if (net) {
        if (this.previousNet && at > this.previousNet.at) {
          const seconds = (at - this.previousNet.at) / 1000;
          network = {
            available: true,
            rxBytesPerSec: Math.max(0, (net.rx - this.previousNet.rx) / seconds),
            txBytesPerSec: Math.max(0, (net.tx - this.previousNet.tx) / seconds),
          };
        } else {
          network = { available: true, rxBytesPerSec: 0, txBytesPerSec: 0 };
        }
        this.previousNet = { at, rx: net.rx, tx: net.tx };
      } else {
        this.previousNet = null;
      }
      const total = totalmem();
      const free = freemem();
      const used = Math.max(0, total - free);
      const memory = {
        totalBytes: total,
        usedBytes: used,
        freeBytes: free,
        percent: total > 0 ? Math.round((used / total) * 1000) / 10 : 0,
      };
      const loads = process.platform === "win32" ? [0, 0, 0] : loadavg();
      const snapshot: HostMetricsSnapshot = {
        cpu: { percent: cpu, cores: cpus().length, load1: loads[0] > 0 ? Math.round(loads[0] * 100) / 100 : null },
        memory,
        network,
        uptimeSeconds: Math.round(uptime()),
        platform: platform(),
      };
      this.snapshot = snapshot;
      this.snapshotAt = at;
      return snapshot;
    })();
    try { return await this.inflight; }
    finally { this.inflight = null; }
  }
}