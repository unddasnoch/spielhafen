// Portprüfung für Katalog-Formulare und Server-Einstellungen (rein logisch, ohne Node-Importe – auch im Browser nutzbar).
export type PortProtocol = "tcp" | "udp";

export interface PortUse { port: number; protocol: PortProtocol }
export interface ReservedPort extends PortUse { owner: string; kind: string; name: string; basePort: number }
export interface PortConflict { type: "server" | "panel" | "process"; port: number; protocol: PortProtocol; name?: string; kind?: string }
export interface PortCheckResult {
  ok: boolean;
  port: number;
  code: "free" | "unchanged" | "server_conflict" | "host_conflict" | "range";
  protocols: string[];
  ports: PortUse[];
  message: string;
  conflict?: PortConflict;
  conflicts?: PortConflict[];
}

function joinGerman(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} und ${items[items.length - 1]}`;
}

export function formatPortList(ports: PortUse[]): string {
  return joinGerman(ports.map(p => `${p.protocol.toUpperCase()} ${p.port}`));
}

/**
 * Kandidatenports eines Spiels aus dem Grundport und den Template-Ports bilden (inkl. hostOffset).
 * Liefert ok=false, wenn ein benötigter Port außerhalb von 1024–65535 liegt.
 */
export function buildCandidatePorts(base: number, defs: { protocol: string; hostOffset?: number }[]): { ok: true; ports: PortUse[] } | { ok: false; min: number; max: number } {
  const ports: PortUse[] = [];
  const seen = new Set<string>();
  for (const def of defs) {
    const protocol = String(def.protocol ?? "").toLowerCase();
    if (protocol !== "tcp" && protocol !== "udp") continue;
    const port = base + (def.hostOffset ?? 0);
    const key = `${port}/${protocol}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ports.push({ port, protocol });
  }
  if (!ports.length) return { ok: false, min: base, max: base };
  const numbers = ports.map(p => p.port);
  const min = Math.min(...numbers), max = Math.max(...numbers);
  if (min < 1024 || max > 65535) return { ok: false, min, max };
  return { ok: true, ports };
}

export function freeMessage(base: number, ports: PortUse[]): string {
  if (!ports.length) return `${base} ist frei.`;
  if (ports.length === 1) return `${base} ist frei (${ports[0].protocol.toUpperCase()}).`;
  if (ports.every(p => p.port === base)) {
    const protocols = [...new Set(ports.map(p => p.protocol.toUpperCase()))].join("/");
    return `${base} ist frei (${protocols}).`;
  }
  return `${base} ist frei – ${formatPortList(ports)} sind verfügbar.`;
}

export function conflictMessage(conflict: PortConflict): string {
  const protocol = conflict.protocol.toUpperCase();
  if (conflict.type === "panel") return `${conflict.port} ist nicht frei: Das Spielhafen-Panel selbst nutzt ${protocol} ${conflict.port}.`;
  if (conflict.type === "server") return `${conflict.port} ist nicht frei: Der Server „${conflict.name ?? "Unbekannt"}“ belegt Port ${conflict.port} bereits.`;
  return `${conflict.port} ist nicht frei: Ein anderes Programm oder ein Container belegt ${protocol} ${conflict.port} auf diesem Rechner.`;
}

export function rangeMessage(base: number, min: number, max: number): string {
  if (max > 65535) return `Der Port ${base} ist zu hoch: Dieser Server benötigt zusätzlich Ports bis ${max} (erlaubt sind 1024–65535).`;
  if (min < 1024) return `Der Port ${base} ist zu niedrig: Dieser Server benötigt Ports ab ${min} (erlaubt sind 1024–65535).`;
  return `Der Port ${base} liegt außerhalb des erlaubten Bereichs (1024–65535).`;
}

export interface CheckPortsOptions {
  base: number;
  candidates: PortUse[];
  reserved: ReservedPort[];
  /** Eigentümer des Servers, dessen Port geändert wird (eigene Reservierungen werden ignoriert). */
  owner?: string;
  /** Grundport entspricht dem aktuellen Port dieses Servers. */
  unchanged?: boolean;
  panelPort?: number;
  isFree: (port: number, protocol: PortProtocol) => Promise<boolean>;
}

/** Prüft Kandidatenports gegen Server-Reservierungen des Panels und die lokale Belegung (TCP/UDP). */
export async function checkPorts(o: CheckPortsOptions): Promise<PortCheckResult> {
  const protocols = [...new Set(o.candidates.map(c => c.protocol.toUpperCase()))];
  if (o.unchanged) {
    return { ok: true, port: o.base, code: "unchanged", protocols, ports: o.candidates, message: `${o.base} ist der aktuelle Port dieses Servers (${protocols.join("/")}).` };
  }
  const others = o.reserved.filter(r => !o.owner || r.owner !== o.owner);
  const conflicts:PortConflict[]=[];
  for (const candidate of o.candidates) {
    // 1a) Anderer Server nutzt denselben Port mit demselben Protokoll (auch Offset-Ports).
    // 1b) Grundport eines anderen Servers ist panelweit für die Basisport-Nummer reserviert.
    const server = others.find(r => r.port === candidate.port && r.protocol === candidate.protocol)
      ?? (candidate.port === o.base ? others.find(r => r.basePort === candidate.port) : undefined);
    if (server) {
      const conflict: PortConflict = { type: "server", port: candidate.port, protocol: candidate.protocol, name: server.name, kind: server.kind };
      conflicts.push(conflict);
      continue;
    }
    if (o.panelPort !== undefined && candidate.protocol === "tcp" && candidate.port === o.panelPort) {
      const conflict: PortConflict = { type: "panel", port: candidate.port, protocol: candidate.protocol };
      conflicts.push(conflict);
      continue;
    }
    if (!await o.isFree(candidate.port, candidate.protocol)) {
      const conflict: PortConflict = { type: "process", port: candidate.port, protocol: candidate.protocol };
      conflicts.push(conflict);
    }
  }
  if(conflicts.length){
    const conflict=conflicts[0];
    return {ok:false,port:o.base,code:conflict.type==="server"?"server_conflict":"host_conflict",
      protocols,ports:o.candidates,conflict,conflicts,message:conflictMessage(conflict)+
        (conflicts.length>1?` Weitere Konflikte: ${formatPortList(conflicts.slice(1))}.`:"")};
  }
  return { ok: true, port: o.base, code: "free", protocols, ports: o.candidates, message: freeMessage(o.base, o.candidates) };
}
