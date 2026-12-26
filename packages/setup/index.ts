// Gemeinsame Logik für die Ersteinrichtung (First-Time-Setup): Wege, Systemcheck,
// Host-Filter und Setup-Datei. Muss frei von Node-Importen bleiben (läuft auch im Browser-Bundle).

export type SetupPath = "local" | "vps-panel" | "cgnat";
export type AccessMode = "local" | "lan" | "domain";
export type SetupIconName = "desktop" | "server" | "signal";

export interface SetupPathInfo {
  id: SetupPath;
  badge: string;
  title: string;
  subtitle: string;
  forYou: string;
  description: string;
  highlight?: string;
  facts: string[];
  icon: SetupIconName;
  accent: "mint" | "sky" | "gold";
}

export const SETUP_PATHS: SetupPathInfo[] = [
  {
    id: "local",
    badge: "EINFACH",
    title: "LOKAL",
    subtitle: "Panel + Spiele auf diesem PC",
    forYou: "Für dich, wenn alles auf einem Rechner oder NAS laufen soll.",
    description: "Das Panel und deine Spielserver laufen auf diesem Gerät (Docker). Mitspieler verbinden sich im Heimnetzwerk (LAN) – oder du richtest später Portfreigabe bzw. HTTPS ein.",
    facts: ["Panel & Spiele hier", "Docker nötig", "kein VPS"],
    icon: "desktop",
    accent: "mint",
  },
  {
    id: "vps-panel",
    badge: "PANEL ÜBERALL",
    title: "VPS-PANEL",
    subtitle: "Panel im Internet · Spiele zu Hause",
    forYou: "Für dich, wenn du das Panel von überall öffnen willst – die Spiele aber auf deinem PC laufen.",
    description: "Das Panel läuft auf einem VPS mit HTTPS und ist auch vom Handy erreichbar. Deine Spielserver bleiben zu Hause und bauen selbst einen Tunnel zum VPS auf.",
    facts: ["Panel auf VPS + HTTPS", "Spiele auf deinem PC", "kein Portforwarding"],
    icon: "server",
    accent: "sky",
  },
  {
    id: "cgnat",
    badge: "KEIN PORT MÖGLICH?",
    title: "LTE / 5G · CGNAT",
    subtitle: "Du kannst keine Ports freigeben – dein VPS/Cloud-Server schon",
    forYou: "Für dich, wenn dein Anschluss keine eigene IPv4 hat (LTE, 5G oder Router hinter CGNAT) und Spieler trotzdem von außen rein sollen.",
    description: "Ein VPS mit öffentlicher IPv4 übernimmt die öffentliche Adresse. Er leitet nur die Spielports verschlüsselt an deinen PC weiter – dein Router zu Hause muss nichts können.",
    highlight: "Kein Portforwarding möglich? Genau dafür ist der VPS als Türöffner da – HTTPS fürs Panel inklusive.",
    facts: ["VPS als Türöffner", "leitet nur Spielports weiter", "HTTPS inklusive"],
    icon: "signal",
    accent: "gold",
  },
];

export interface AccessModeInfo {
  id: AccessMode;
  title: string;
  description: string;
  icon: "laptop" | "wifi" | "globe";
}

export const ACCESS_MODES: AccessModeInfo[] = [
  { id: "local", title: "Nur dieser PC", description: "Nur auf diesem Rechner erreichbar: http://127.0.0.1:3000", icon: "laptop" },
  { id: "lan", title: "Heimnetz (LAN)", description: "Auch von anderen Geräten im gleichen Netz erreichbar, z. B. http://192.168.1.20:3000", icon: "wifi" },
  { id: "domain", title: "Domain / HTTPS", description: "Über eine eigene Domain mit HTTPS, z. B. https://panel.deinedomain.de (Reverse Proxy)", icon: "globe" },
];

export interface SetupProfile {
  path: SetupPath;
  access: AccessMode;
  publicHost?: string;
  vpsHost?: string;
  completed: boolean;
  completedAt?: string;
  /** Bestehende Installationen vor 0.31 gelten automatisch als eingerichtet. */
  migrated?: boolean;
}

export function isVpsPath(path: SetupPath | undefined | null): boolean {
  return path === "vps-panel" || path === "cgnat";
}

// ---------- IP- und Anschluss-Erkennung ----------

export type IpKind = "public" | "cgnat" | "private" | "invalid";
export type PublicIpInfo = { ip: string; kind: "public" | "cgnat" | "private" } | { ip: null; kind: "unknown"; error: string };

/** IPv4 klassifizieren. 100.64.0.0/10 ist der Shared Address Space (RFC 6598) – typisch für CGNAT bei LTE/5G. */
export function classifyIpv4(value: string): IpKind {
  const parts = String(value).trim().split(".");
  if (parts.length !== 4) return "invalid";
  const a = parts.map(p => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  if (a.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return "invalid";
  const [x, y] = a;
  if (x === 100 && y >= 64 && y <= 127) return "cgnat";
  if (x === 0 || x === 10 || x === 127 || x >= 224) return "private";
  if (x === 169 && y === 254) return "private";
  if (x === 192 && y === 168) return "private";
  if (x === 172 && y >= 16 && y <= 31) return "private";
  return "public";
}

/** Empfohlener Weg anhand der Anschlusserkennung; null = keine Empfehlung möglich. */
export function recommendPath(publicIp?: PublicIpInfo | null): SetupPath | null {
  if (!publicIp || publicIp.kind === "unknown") return null;
  return publicIp.kind === "cgnat" ? "cgnat" : "local";
}

// ---------- Hosts, Domain-Prüfung und Host-Filter ----------

const HOST_LABEL = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

export interface SplitHost {
  hostname: string;
  port?: number;
}

/** Host oder Host:Port prüfen und normalisieren (klein, ohne Schema/Pfad/Zugangsdaten). */
export function splitHost(value: string): SplitHost | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw || raw.length > 255) return null;
  if (/[\s/\\@?#]/.test(raw)) return null;
  let hostname = raw;
  let port: number | undefined;
  const idx = raw.lastIndexOf(":");
  if (idx !== -1) {
    const p = raw.slice(idx + 1);
    if (!/^\d{1,5}$/.test(p)) return null;
    port = Number(p);
    if (port < 1 || port > 65535) return null;
    hostname = raw.slice(0, idx);
  }
  hostname = hostname.replace(/\.$/, "");
  if (!hostname) return null;
  if (classifyIpv4(hostname) !== "invalid") return { hostname, port };
  if (!HOST_LABEL.test(hostname)) return null;
  return { hostname, port };
}

export function normalizeHost(value: string): string | null {
  const parsed = splitHost(value);
  if (!parsed) return null;
  return parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
}

/** Alle Schreibweisen, die ein Browser im Host-Header für diesen Host senden kann. */
export function hostVariants(value: string): string[] {
  const parsed = splitHost(value);
  if (!parsed) return [];
  const out = new Set<string>();
  const { hostname, port } = parsed;
  out.add(hostname);
  if (port) out.add(`${hostname}:${port}`);
  else { out.add(`${hostname}:80`); out.add(`${hostname}:443`); }
  return [...out];
}

export interface AllowedHostOptions {
  port: number;
  listenHost: string;
  configuredHost?: string;
  lanIps: string[];
  access: AccessMode;
  /** Solange noch kein Admin-Konto existiert, ist LAN-Zugriff für die Ersteinrichtung immer erlaubt. */
  setupMode: boolean;
  publicHost?: string;
}

/**
 * Dynamische Host-Allowlist (Schutz vor DNS-Rebinding und fremden Origins):
 * Loopback immer, LAN nur während der Einrichtung oder wenn Zugriff = LAN/Domain,
 * dazu ausdrücklich konfigurierte Hosts (PANEL_PUBLIC_HOST) und die gespeicherte Domain.
 */
export function allowedHosts(o: AllowedHostOptions): Set<string> {
  const out = new Set<string>();
  const add = (value?: string) => { if (value) for (const v of hostVariants(value)) out.add(v); };
  add(`127.0.0.1:${o.port}`);
  add(`localhost:${o.port}`);
  for (const v of ["[::1]", "[::1]:80", "[::1]:443", `[::1]:${o.port}`]) out.add(v);
  const lh = String(o.listenHost ?? "").trim().toLowerCase();
  if (lh && !["0.0.0.0", "::", "127.0.0.1", "localhost", "::1"].includes(lh)) {
    add(lh.includes(":") && !lh.startsWith("[") ? `[${lh}]:${o.port}` : `${lh}:${o.port}`);
  }
  add(o.configuredHost);
  if (o.publicHost) add(o.publicHost);
  if (o.setupMode || o.access !== "local") {
    for (const ip of o.lanIps) add(`${ip}:${o.port}`);
  }
  return out;
}

/** Hostname aus einem Host-/Origin-Header ohne Port (IPv6 in Klammern bleibt erhalten). */
export function hostnameOfHostHeader(header: string): string {
  const raw = String(header ?? "").trim().toLowerCase();
  if (!raw) return "";
  if (raw.startsWith("[")) {
    const end = raw.indexOf("]");
    return end === -1 ? raw : raw.slice(0, end + 1);
  }
  const idx = raw.lastIndexOf(":");
  return idx === -1 ? raw : raw.slice(0, idx);
}

/**
 * Host-Header gegen die Allowlist prüfen. Der Port bleibt bewusst außen vor:
 * Im Container veröffentlicht Docker oft einen anderen Host-Port als 3000,
 * und Browser lassen den Port bei 80/443 weg – geprüft wird deshalb der Hostname.
 */
export function isAllowedHost(hostHeader: string, allowed: Set<string>): boolean {
  const hostname = hostnameOfHostHeader(hostHeader);
  return Boolean(hostname) && allowed.has(hostname);
}

/** URL-Liste für Zusammenfassung und Systemseite. */
export interface PanelUrl {
  label: string;
  url: string;
  kind: "local" | "lan" | "domain";
}

export function panelUrls(o: { access: AccessMode; port: number; lanIps: string[]; publicHost?: string }): PanelUrl[] {
  const urls: PanelUrl[] = [{ label: "Dieser PC", url: `http://127.0.0.1:${o.port}`, kind: "local" }];
  if (o.access !== "local") {
    for (const ip of o.lanIps) urls.push({ label: "Heimnetz (LAN)", url: `http://${ip}:${o.port}`, kind: "lan" });
  }
  if (o.publicHost) urls.push({ label: "Domain / HTTPS", url: `https://${o.publicHost}`, kind: "domain" });
  return urls;
}

/** Inhalt der Setup-Datei im Datenordner (wird vom Installationsskript gelesen). */
export function setupFileContent(code: string, link: string): string {
  return ["Spielhafen – Ersteinrichtung", `Einrichtungscode: ${code}`, `Link: ${link}`, "Gültig: 15 Minuten nach Panel-Start", ""].join("\n");
}

// ---------- Systemcheck ----------

export type CheckStatus = "ok" | "warn" | "missing";
export type CheckNeed = "required" | "recommended";

export interface SetupCheck {
  id: string;
  title: string;
  detail: string;
  hint?: string;
  need: CheckNeed;
  status: CheckStatus;
}

export interface SetupInfo {
  id: string;
  title: string;
  detail: string;
  tone: "ok" | "warn" | "neutral";
}

export interface VpsCheck {
  host: string;
  resolved: boolean;
  address?: string;
}

export interface DomainCheck {
  host: string;
  resolved: boolean;
  address?: string;
  https: boolean;
}

export interface CheckInput {
  path: SetupPath;
  access: AccessMode;
  platform: string;
  arch: string;
  docker: { reachable: boolean; version?: string; error?: string };
  totalMemoryMiB: number;
  freeDiskGiB: number | null;
  dataWritable: boolean;
  dataDir: string;
  port: number;
  inContainer: boolean;
  listenHost: string;
  publicBind?: string;
  lanIps: string[];
  publicHost?: string;
  vpsHost?: string;
  publicIp?: PublicIpInfo | null;
  vpsCheck?: VpsCheck;
  domainCheck?: DomainCheck;
  tls: boolean;
}

export interface CheckReport {
  missing: SetupCheck[];
  recommended: SetupCheck[];
  ready: SetupCheck[];
  info: SetupInfo[];
  blocker: boolean;
}

function platformLabel(platform: string): string {
  return ({ win32: "Windows", linux: "Linux", darwin: "macOS", freebsd: "FreeBSD" } as Record<string, string>)[platform] ?? platform;
}

const isLoopbackBind = (value?: string) => !!value && ["127.0.0.1", "localhost", "::1", "[::1]"].includes(value.trim().toLowerCase());

/**
 * Bewertet die Systemumgebung für den gewählten Weg und sortiert in:
 * missing = Pflicht fehlt, recommended = Empfehlung offen, ready = erledigt, info = Zusatzinfos.
 */
export function evaluateChecks(input: CheckInput): CheckReport {
  const list: SetupCheck[] = [];
  const info: SetupInfo[] = [];
  const vps = isVpsPath(input.path);

  if (input.docker.reachable) {
    list.push({ id: "docker", need: "required", status: "ok", title: "Docker läuft", detail: input.docker.version ? `Version ${input.docker.version}` : "Docker-Daemon ist erreichbar." });
  } else {
    list.push({
      id: "docker", need: "required", status: "missing", title: "Docker nicht erreichbar", detail: input.docker.error || "Docker antwortet nicht.",
      hint: input.inContainer
        ? "Im Container: Der Docker-Socket muss eingebunden sein (/var/run/docker.sock). Das macht die docker-compose.yml automatisch – Container neu starten: docker compose up -d."
        : "Docker Desktop starten (Windows/macOS) oder Docker Engine starten (Linux: sudo systemctl start docker). Das Installationsskript installiert Docker auf Ubuntu/Debian automatisch.",
    });
  }

  if (input.arch === "x64") {
    list.push({ id: "arch", need: "required", status: "ok", title: "Prozessor x86_64", detail: "Spielserver-Images werden unterstützt." });
  } else {
    list.push({
      id: "arch", need: "required", status: "missing", title: `Prozessor ${input.arch}`, detail: "Spielserver-Images brauchen x86_64.",
      hint: "ARM-Geräte (z. B. Raspberry Pi) werden nicht unterstützt. Nutze einen x86_64-PC, Server oder VPS.",
    });
  }

  if (input.dataWritable) {
    list.push({ id: "data", need: "required", status: "ok", title: "Datenordner beschreibbar", detail: input.dataDir });
  } else {
    list.push({
      id: "data", need: "required", status: "missing", title: "Datenordner nicht beschreibbar", detail: input.dataDir,
      hint: "Schreibrechte für den Datenordner prüfen (im Container: /data).",
    });
  }

  const memoryGb = Math.round((input.totalMemoryMiB / 1024) * 10) / 10;
  if (input.totalMemoryMiB >= 8192) {
    list.push({ id: "memory", need: "recommended", status: "ok", title: "Arbeitsspeicher", detail: `${memoryGb} GB – empfohlen sind mindestens 8 GB.` });
  } else {
    list.push({
      id: "memory", need: "recommended", status: "warn", title: "Arbeitsspeicher", detail: `Nur ${memoryGb} GB erkannt.`,
      hint: "8 GB oder mehr werden empfohlen – große Spiele (z. B. ARK, Palworld) brauchen mehr.",
    });
  }

  if (input.freeDiskGiB !== null && Number.isFinite(input.freeDiskGiB)) {
    const free = Math.round(input.freeDiskGiB);
    if (free >= 50) {
      list.push({ id: "disk", need: "recommended", status: "ok", title: "Freier Speicher", detail: `${free} GB frei – empfohlen sind mindestens 50 GB.` });
    } else {
      list.push({
        id: "disk", need: "recommended", status: "warn", title: "Freier Speicher", detail: `Nur ${free} GB frei.`,
        hint: "Spiele, Welten und Backups brauchen Platz – empfohlen sind 50 GB oder mehr.",
      });
    }
  }

  if (input.access === "lan") {
    const effectiveBind = input.inContainer ? input.publicBind : input.listenHost;
    if (isLoopbackBind(effectiveBind)) {
      list.push({
        id: "lanBind", need: "required", status: "missing", title: "Panel lauscht nur lokal",
        detail: `Der Port ${input.port} ist nur auf 127.0.0.1 veröffentlicht – andere Geräte im Heimnetz erreichen das Panel nicht.`,
        hint: input.inContainer
          ? "In der .env PANEL_BIND=0.0.0.0 setzen (macht das Installationsskript automatisch) und neu starten: docker compose up -d."
          : "Panel mit PANEL_HOST=0.0.0.0 starten – oder Zugriff „Nur dieser PC“ wählen.",
      });
    } else {
      list.push({
        id: "lanBind", need: "required", status: "ok", title: "LAN-Zugriff aktiv",
        detail: input.lanIps.length ? input.lanIps.map(ip => `http://${ip}:${input.port}`).join(" · ") : "Panel lauscht auf allen Schnittstellen.",
      });
    }
  }

  // Domain/HTTPS für das Panel selbst nur beim lokalen Weg; VPS-Wege prüfen Domain/HTTPS unten im VPS-Block.
  if (input.access === "domain" && !vps) {
    if (!input.publicHost) {
      list.push({
        id: "publicHost", need: "required", status: "missing", title: "Domain fehlt", detail: "Für den Zugriff über eine Domain wird eine Adresse gebraucht.",
        hint: "Domain eintragen, z. B. panel.deinedomain.de, und im DNS auf dieses Panel zeigen lassen (Reverse Proxy mit HTTPS).",
      });
    } else {
      const httpsOk = input.tls || input.domainCheck?.https === true;
      if (httpsOk) {
        list.push({ id: "https", need: "recommended", status: "ok", title: "HTTPS aktiv", detail: `https://${input.publicHost}` });
      } else if (input.domainCheck && !input.domainCheck.resolved) {
        list.push({
          id: "https", need: "recommended", status: "warn", title: "Domain noch nicht auflösbar", detail: `${input.publicHost} ist (noch) nicht im DNS zu finden.`,
          hint: "A/AAAA-Eintrag der Domain auf die Adresse des Panels zeigen lassen – DNS-Änderungen können etwas dauern.",
        });
      } else {
        list.push({
          id: "https", need: "recommended", status: "warn", title: "HTTPS noch nicht aktiv", detail: `HTTPS für ${input.publicHost} antwortet noch nicht.`,
          hint: "Reverse Proxy (z. B. Caddy) mit dieser Domain verbinden – Caddy holt das Let's-Encrypt-Zertifikat automatisch.",
        });
      }
    }
  }

  if (vps) {
    if (!input.vpsHost) {
      list.push({
        id: "vps", need: "required", status: "missing", title: "VPS / Cloud-Server fehlt", detail: "Noch keine VPS-Adresse eingetragen.",
        hint: "VPS mit öffentlicher IPv4 besorgen (z. B. Hetzner, Netcup, IONOS) und IP oder Hostname eintragen. Die automatische VPS-Einrichtung folgt in Etappe 2.",
      });
    } else if (input.vpsCheck?.resolved) {
      list.push({ id: "vps", need: "required", status: "ok", title: "VPS erreichbar", detail: `${input.vpsHost} → ${input.vpsCheck.address}` });
    } else {
      list.push({
        id: "vps", need: "required", status: "missing", title: "VPS-Adresse nicht gefunden", detail: `${input.vpsHost} konnte nicht aufgelöst werden.`,
        hint: "Schreibweise prüfen oder stattdessen die IPv4-Adresse des VPS eintragen.",
      });
    }
    if (!input.publicHost) {
      list.push({
        id: "domain", need: "recommended", status: "warn", title: "Domain für HTTPS", detail: "Noch keine Domain eingetragen – du kannst sie später ergänzen.",
        hint: "Domain (z. B. panel.deinedomain.de) auf die VPS-IP zeigen lassen. HTTPS übernimmt später der VPS.",
      });
    } else if (input.domainCheck?.https) {
      list.push({ id: "https", need: "recommended", status: "ok", title: "HTTPS auf dem VPS erreichbar", detail: `https://${input.publicHost}` });
    } else if (input.domainCheck && !input.domainCheck.resolved) {
      list.push({
        id: "https", need: "recommended", status: "warn", title: "Domain noch nicht auflösbar", detail: `${input.publicHost} ist (noch) nicht im DNS zu finden.`,
        hint: "A/AAAA-Eintrag der Domain auf die VPS-IP zeigen lassen – DNS-Änderungen können etwas dauern.",
      });
    } else {
      list.push({
        id: "https", need: "recommended", status: "warn", title: "HTTPS auf dem VPS noch nicht aktiv", detail: `https://${input.publicHost} antwortet noch nicht.`,
        hint: "Domain auf die VPS-IP zeigen lassen und HTTPS (Caddy/Let's Encrypt) auf dem VPS einrichten – die automatische Einrichtung folgt in Etappe 2.",
      });
    }
  }

  info.push({
    id: "system", tone: "neutral", title: "System",
    detail: `${platformLabel(input.platform)} · ${input.inContainer ? "Panel im Container" : "Panel nativ"} · Panel-Port ${input.port}`,
  });
  if (!input.publicIp) {
    info.push({ id: "connection", tone: "neutral", title: "Internetanschluss", detail: "Nicht geprüft – wähle den Weg, der zu deinem Anschluss passt." });
  } else if (input.publicIp.kind === "unknown") {
    info.push({ id: "connection", tone: "neutral", title: "Internetanschluss", detail: `Prüfung nicht möglich (${input.publicIp.error}). Wähle den Weg, der zu deinem Anschluss passt.` });
  } else if (input.publicIp.kind === "cgnat") {
    info.push({
      id: "connection", tone: "warn", title: "CGNAT erkannt",
      detail: `Dein Anschluss (${input.publicIp.ip}) hat keine eigene öffentliche IPv4 – Portfreigaben sind nicht möglich. Weg 3 passt: Ein VPS mit öffentlicher IPv4 übernimmt die öffentliche Adresse.`,
    });
  } else if (input.publicIp.kind === "public") {
    info.push({
      id: "connection", tone: "ok", title: "Öffentliche IPv4 erkannt",
      detail: `${input.publicIp.ip} – Portfreigaben am Router sind grundsätzlich möglich (Weg 1), falls dein Router sie zulässt.`,
    });
  } else {
    info.push({ id: "connection", tone: "warn", title: "Kein direkter Internetzugang", detail: `${input.publicIp.ip} ist eine private Adresse.` });
  }
  info.push({
    id: "lan", tone: "neutral", title: "LAN-Adressen",
    detail: input.lanIps.length ? input.lanIps.map(ip => `http://${ip}:${input.port}`).join(" · ") : "Keine private IPv4-Schnittstelle gefunden.",
  });

  return {
    missing: list.filter(c => c.status === "missing"),
    recommended: list.filter(c => c.need === "recommended" && c.status === "warn"),
    ready: list.filter(c => c.status === "ok"),
    info,
    blocker: list.some(c => c.need === "required" && c.status === "missing"),
  };
}
