// Netzwerk-Auslastung je Docker-Container (für die Aufschlüsselung auf der Startseite). Nur serverseitig!
import {execFile} from "node:child_process";

export interface ContainerNetCounters { name: string; rx: number; tx: number }
export interface ContainerNetRate {
  name: string;
  /** null = noch keine zweite Messung für diesen Container (Rate unbekannt). */
  rxBytesPerSec: number | null;
  txBytesPerSec: number | null;
  rxBytes: number;
  txBytes: number;
}

const UNITS: Record<string, number> = {
  "": 1, b: 1,
  kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, pb: 1e15,
  kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3, tib: 1024 ** 4, pib: 1024 ** 5,
};

/** Docker-Größenangabe (z. B. „1.17kB“, „126B“, „2.78MB“, auch KiB/MiB) in Bytes umrechnen. */
export function parseDockerSize(value: string): number | null {
  const match = /^\s*([0-9]+(?:\.[0-9]+)?)\s*([A-Za-z]*)\s*$/.exec(String(value ?? ""));
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const factor = UNITS[unit];
  if (!Number.isFinite(amount) || amount < 0 || factor === undefined) return null;
  return Math.round(amount * factor);
}

/** „docker stats“-Feld NetIO („<empfangen> / <gesendet>“) auswerten. */
export function parseDockerNetIO(value: string): { rx: number; tx: number } | null {
  const parts = String(value ?? "").split("/");
  if (parts.length !== 2) return null;
  const rx = parseDockerSize(parts[0]);
  const tx = parseDockerSize(parts[1]);
  return rx === null || tx === null ? null : { rx, tx };
}

/** Ausgabe von `docker stats --no-stream --format '{{.Name}}|{{.NetIO}}'` zeilenweise parsen. */
export function parseDockerStatsOutput(text: string): ContainerNetCounters[] {
  const out: ContainerNetCounters[] = [];
  const seen = new Set<string>();
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const separator = trimmed.indexOf("|");
    const name = (separator === -1 ? trimmed : trimmed.slice(0, separator)).trim();
    if (!name || seen.has(name)) continue;
    const io = separator === -1 ? "" : (trimmed.slice(separator + 1).split("|")[0] ?? "");
    const parsed = parseDockerNetIO(io);
    if (!parsed) continue;
    seen.add(name);
    out.push({ name, rx: parsed.rx, tx: parsed.tx });
  }
  return out;
}

function execFileText(file: string, args: string[], timeout: number): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      if (error) reject(error); else resolve(String(stdout));
    });
  });
}

async function defaultReadStats(): Promise<ContainerNetCounters[]> {
  const out = await execFileText("docker", ["stats", "--no-stream", "--format", "{{.Name}}|{{.NetIO}}"], 8000);
  return parseDockerStatsOutput(out);
}

export interface ContainerNetworkTrackerOptions {
  readStats?: () => Promise<ContainerNetCounters[]>;
  now?: () => number;
  /** Innerhalb dieser Zeit wird das letzte Ergebnis wiederverwendet (schont `docker stats`). */
  minIntervalMs?: number;
}

/**
 * Rechnet aus zwei `docker stats`-Proben (kumulative Zähler) die aktuellen Byte-Raten je Container aus.
 * Negative Deltas (Container-Neustart, Zähler zurückgesetzt) werden auf 0 begrenzt; neue Container
 * erhalten beim ersten Mal `null` als Rate. Sortierung: größter Gesamtdurchsatz zuerst.
 */
export class ContainerNetworkTracker {
  private readonly readStats: () => Promise<ContainerNetCounters[]>;
  private readonly now: () => number;
  private readonly minIntervalMs: number;
  private previous: { at: number; byName: Map<string, { rx: number; tx: number }> } | null = null;
  private cached: { at: number; rates: ContainerNetRate[]; first: boolean } | null = null;
  private inflight: Promise<{ rates: ContainerNetRate[]; first: boolean }> | null = null;

  constructor(options: ContainerNetworkTrackerOptions = {}) {
    this.readStats = options.readStats ?? defaultReadStats;
    this.now = options.now ?? Date.now;
    this.minIntervalMs = options.minIntervalMs ?? 1000;
  }

  async sample(): Promise<{ rates: ContainerNetRate[]; first: boolean }> {
    const now = this.now();
    if (this.cached && now - this.cached.at < this.minIntervalMs) return { rates: this.cached.rates, first: this.cached.first };
    if (this.inflight) return this.inflight;
    this.inflight = (async () => {
      const counters = await this.readStats();
      const at = this.now();
      const previous = this.previous;
      const first = !previous;
      const seconds = previous && at > previous.at ? (at - previous.at) / 1000 : 0;
      const rates: ContainerNetRate[] = counters.map(counter => {
        const before = previous?.byName.get(counter.name);
        const rate = (value: number, old: number | undefined) => {
          if (first || !before || old === undefined || seconds <= 0) return null;
          return Math.max(0, (value - old) / seconds);
        };
        return {
          name: counter.name,
          rxBytesPerSec: rate(counter.rx, before?.rx),
          txBytesPerSec: rate(counter.tx, before?.tx),
          rxBytes: counter.rx,
          txBytes: counter.tx,
        };
      });
      rates.sort((a, b) => ((b.rxBytesPerSec ?? 0) + (b.txBytesPerSec ?? 0)) - ((a.rxBytesPerSec ?? 0) + (a.txBytesPerSec ?? 0)) || a.name.localeCompare(b.name));
      this.previous = { at, byName: new Map(counters.map(counter => [counter.name, { rx: counter.rx, tx: counter.tx }])) };
      this.cached = { at, rates, first };
      return { rates, first };
    })();
    try { return await this.inflight; }
    finally { this.inflight = null; }
  }
}