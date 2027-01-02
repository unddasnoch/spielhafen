// Gemeinsame Logik für die Ersteinrichtung (First-Time-Setup): Wege, Systemcheck,
// Host-Filter und Setup-Datei. Muss frei von Node-Importen bleiben (läuft auch im Browser-Bundle).

export type SetupPath = "local" | "vps-panel" | "cgnat" | "ipv4" | "server" | "vpn" | "relay" | "fleet";
export type SetupPathGroup = "main" | "more";
export type AccessMode = "local" | "lan" | "domain";
export type SetupIconName = "desktop" | "server" | "signal" | "router" | "stack" | "lock" | "broadcast" | "network";
export type VpnProvider = "tailscale" | "zerotier";

export interface SetupPathInfo {
  id: SetupPath;
  /** main = die drei großen Hauptwege, more = weitere Optionen (aufklappbar). */
  group: SetupPathGroup;
  badge: string;
  title: string;
  subtitle: string;
  forYou: string;
  description: string;
  highlight?: string;
  facts: string[];
  icon: SetupIconName;
  accent: "mint" | "sky" | "gold" | "teal" | "indigo" | "pink" | "orange" | "violet";
}

export const SETUP_PATHS: SetupPathInfo[] = [
  {
    id: "local",
    group: "main",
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
    group: "main",
    badge: "PANEL ÜBERALL",
    title: "VPS-PANEL",
    subtitle: "Panel im Internet · Spiele zu Hause",
    forYou: "Für dich, wenn du das Panel von überall öffnen willst – die Spiele aber auf deinem PC laufen.",
    description: "Ein VPS stellt HTTPS bereit und leitet Anfragen durch einen ausgehenden Tunnel an dein Panel weiter. Panel und Spielserver bleiben auf dem Heimserver.",
    facts: ["Panel über VPS + HTTPS", "Panel und Spiele bleiben hier", "keine Router-Portfreigabe"],
    icon: "server",
    accent: "sky",
  },
  {
    id: "cgnat",
    group: "main",
    badge: "KEIN PORT MÖGLICH?",
    title: "LTE / 5G · CGNAT",
    subtitle: "Du kannst keine Ports freigeben – dein VPS/Cloud-Server schon",
    forYou: "Für dich, wenn dein Anschluss keine eigene IPv4 hat (LTE, 5G oder Router hinter CGNAT) und Spieler trotzdem von außen rein sollen.",
    description: "Ein VPS mit öffentlicher IPv4 leitet ausgewählte TCP- und UDP-Spielports verschlüsselt an deinen Heimserver weiter.",
    highlight: "Der VPS als Türöffner nimmt Verbindungen entgegen. Der Heimserver baut den Tunnel nach außen auf.",
    facts: ["VPS als Türöffner", "ausgewählte Spielports", "HTTPS fürs Panel optional"],
    icon: "signal",
    accent: "gold",
  },
  {
    id: "ipv4",
    group: "more",
    badge: "EIGENE IPv4",
    title: "EIGENE IPv4",
    subtitle: "Router öffnet die Ports – Spieler von außen",
    forYou: "Für dich, wenn dein Anschluss eine eigene öffentliche IPv4 hat und dein Router Ports weiterleiten kann.",
    description: "Panel und Spiele bleiben auf diesem PC. Im Router leitest du die Spielports an diesen Rechner weiter; Spieler verbinden sich mit deiner öffentlichen Adresse. HTTPS fürs Panel optional über Domain + Reverse Proxy.",
    facts: ["öffentliche IPv4 nötig", "Portfreigabe am Router", "kein VPS"],
    icon: "router",
    accent: "teal",
  },
  {
    id: "server",
    group: "more",
    badge: "ALLES AUF EINEM SERVER",
    title: "ALLES AUF DEM SERVER",
    subtitle: "Panel + Spiele auf VPS oder Root-Server",
    forYou: "Für dich, wenn alles öffentlich auf einem gemieteten Server laufen soll – rund um die Uhr, ohne Heim-PC.",
    description: "Du installierst Spielhafen mit ./install.sh auf dem Server. Dort laufen Panel und Spiele mit deiner Domain und HTTPS; Spieler verbinden sich mit Server-IP + Port.",
    facts: ["Panel + Spiele auf dem Server", "öffentliche IPv4", "Domain + HTTPS"],
    icon: "stack",
    accent: "indigo",
  },
  {
    id: "vpn",
    group: "more",
    badge: "NUR FÜR FREUNDE",
    title: "PRIVATES VPN",
    subtitle: "Tailscale / ZeroTier – ohne Portfreigabe, ohne VPS",
    forYou: "Für dich, wenn nur Freunde mitspielen sollen und jeder einmal eine VPN-App installieren kann.",
    description: "Tailscale oder ZeroTier baut ein verschlüsseltes privates Netz zwischen deinem PC und deinen Freunden auf. Panel und Spiele sind nur für Mitglieder erreichbar – kein Router-Port, kein VPS, kein öffentliches HTTPS nötig.",
    facts: ["Tailscale oder ZeroTier", "Mitglieder einladen", "kein Portforwarding"],
    icon: "lock",
    accent: "pink",
  },
  {
    id: "relay",
    group: "more",
    badge: "OHNE VPS",
    title: "RELAY-HOST (PLAYIT.GG)",
    subtitle: "Tunnel-Dienst veröffentlicht deine Spielports",
    forYou: "Für dich, wenn du keinen eigenen VPS hast und trotzdem Spieler von außen rein lassen willst (auch hinter CGNAT).",
    description: "Ein kleiner Relay-Agent auf deinem PC baut eine Verbindung zu playit.gg auf. Spieler verbinden sich mit der playit.gg-Adresse; der Dienst leitet den Verkehr an deine Spielports weiter. Drittanbieter mit kostenlosem Tarif und Limits.",
    highlight: "playit.gg ist ein Drittanbieter: Kostenloser Tarif möglich, aber geteilte Adressen, Latenz und Limits beachten.",
    facts: ["Relay-Host: playit.gg", "kein VPS nötig", "funktioniert hinter CGNAT"],
    icon: "broadcast",
    accent: "orange",
  },
  {
    id: "fleet",
    group: "more",
    badge: "NODES",
    title: "NODE-FLOTTE",
    subtitle: "Mehrere Hosts überwachen",
    forYou: "Verfügbarkeit und freien Arbeitsspeicher prüfen.",
    description: "Hosts unter System → Nodes koppeln. Für entfernte Hosts den bisherigen HTTPS-Zugriff beibehalten.",
    highlight: "Nur freigegebene Spielserver aus der Ferne starten und stoppen.",
    facts: ["mehrere Hosts", "Node-Agent", "Monitoring"],
    icon: "network",
    accent: "violet",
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

export interface SetupProfileDetails {
  vpnPanel?:boolean;
  vpnProvider?: VpnProvider;
  vpnAddress?: string;
}

export interface SetupProfile {
  path: SetupPath;
  access: AccessMode;
  publicHost?: string;
  vpsHost?: string;
  /** Pfadspezifische, nicht geheime Zusatzangaben (z. B. VPN-Anbieter und VPN-Adresse). */
  details?: SetupProfileDetails;
  completed: boolean;
  completedAt?: string;
  /** Bestehende Installationen vor 0.31 gelten automatisch als eingerichtet. */
  migrated?: boolean;
}

/** VPS als öffentlicher Einstieg für das Heimnetz. */
export function isVpsPath(path: SetupPath | undefined | null): boolean {
  return path === "vps-panel" || path === "cgnat";
}
/** Wege, für die eine Adresse eines externen Servers (VPS, Cloud-Server, Root-Server) geprüft wird. */
export function usesExternalServer(path: SetupPath | undefined | null): boolean {
  return path === "vps-panel" || path === "cgnat" || path === "server";
}
/** Wege, bei denen Spielserver auf DIESEM Rechner laufen – Docker und lokale Ressourcen sind nötig. */
export function needsLocalDocker(path: SetupPath | undefined | null): boolean {
  return path !== "server" && path !== "fleet";
}
/** Wege, bei denen das Panel selbst hier läuft und die Zugriffsart (Loopback/LAN/Domain) geprüft wird. */
export function isLocalPanelPath(path: SetupPath | undefined | null): boolean {
  return path === "local" || path === "ipv4" || path === "vpn" || path === "relay";
}
export const MAIN_SETUP_PATHS = SETUP_PATHS.filter(p => p.group === "main");
export const MORE_SETUP_PATHS = SETUP_PATHS.filter(p => p.group === "more");
export function isMorePath(path: SetupPath | undefined | null): boolean {
  return !!path && MORE_SETUP_PATHS.some(p => p.id === path);
}
export function setupPathInfo(path: SetupPath | undefined | null): SetupPathInfo | undefined {
  return SETUP_PATHS.find(p => p.id === path);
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
  /** VPN-Adresse (Tailscale/ZeroTier) – Zugriff über das private VPN ist immer erlaubt, wenn sie gespeichert ist. */
  vpnAddress?: string;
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
  if (o.vpnAddress) add(o.vpnAddress);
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
  kind: "local" | "lan" | "vpn" | "domain";
}

export function panelUrls(o: { access: AccessMode; port: number; lanIps: string[]; publicHost?: string; vpnAddress?: string; vpnProvider?: VpnProvider }): PanelUrl[] {
  const urls: PanelUrl[] = [{ label: "Dieser PC", url: `http://127.0.0.1:${o.port}`, kind: "local" }];
  if (o.access !== "local") {
    for (const ip of o.lanIps) urls.push({ label: "Heimnetz (LAN)", url: `http://${ip}:${o.port}`, kind: "lan" });
  }
  if (o.vpnAddress) urls.push({ label: `Über VPN (${o.vpnProvider === "zerotier" ? "ZeroTier" : "Tailscale"})`, url: `http://${o.vpnAddress}:${o.port}`, kind: "vpn" });
  if (o.publicHost) urls.push({ label: "Domain / HTTPS", url: `https://${o.publicHost}`, kind: "domain" });
  return urls;
}

/** Inhalt der Setup-Datei im Datenordner (wird vom Installationsskript gelesen). */
export function setupFileContent(code: string, link?: string): string {
  const address=link ? `Link: ${link}` : "Docker: Öffne die veröffentlichte Hostadresse und gib den Code ein. Für einen direkten Link PANEL_PUBLIC_HOST auf Host-IP:Host-Port setzen.";
  return ["Spielhafen – Ersteinrichtung", `Einrichtungscode: ${code}`, address, "Gültig: 15 Minuten nach Panel-Start", ""].join("\n");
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
  fleetOnline?:number;
  engineOS?:string;
  vpnDetected?:boolean;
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
  /** Nur Weg "vpn": Anbieter und eingetragene VPN-Adresse des Hosts. */
  vpnProvider?: VpnProvider;
  vpnAddress?: string;
  /** Erkannte Tailscale-Adresse auf dem Host (für Hinweise, falls noch nicht eingetragen). */
  tailscaleIp?: string;
  /** Nur Weg "relay": Ist das playit.gg Agent-Secret gespeichert, läuft der Relay-Agent? */
  relaySecretStored?: boolean;
  relayAgentRunning?: boolean;
}

export interface CheckReport {
  unverified?:boolean;
  missing: SetupCheck[];
  recommended: SetupCheck[];
  ready: SetupCheck[];
  info: SetupInfo[];
  blocker: boolean;
}
export function setupOutcome(path:SetupPath,report:CheckReport){
  const remote=new Set(["vpnAddress","vps","https","domain","publicHost","publicIpv4","lanBind"]);
  if(report.unverified||report.missing.some(item=>!remote.has(item.id)))return "blocked";
  if(path==="relay")return report.ready.some(c=>c.id==="relayAgent")?"relay":"blocked";
  if(path==="fleet")return report.info.some(i=>i.id==="fleet"&&i.tone==="ok")?"fleet":"pair";
  if(report.blocker||path!=="local")return "local";
  return "ready";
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
  const localEngine = needsLocalDocker(input.path);
  const localPanel = isLocalPanelPath(input.path);
  const externalServer = usesExternalServer(input.path);

  if (localEngine && input.docker.reachable) {
    list.push({ id: "docker", need: "required", status: "ok", title: "Docker läuft", detail: input.docker.version ? `Version ${input.docker.version}` : "Docker-Daemon ist erreichbar." });
  } else if (localEngine) {
    list.push({
      id: "docker", need: "required", status: "missing", title: "Docker nicht erreichbar", detail: input.docker.error || "Docker antwortet nicht.",
      hint: input.inContainer
        ? "Im Container: Der Docker-Socket muss eingebunden sein (/var/run/docker.sock). Das macht die docker-compose.yml automatisch – Container neu starten: docker compose up -d."
        : "Docker Desktop starten (Windows/macOS) oder Docker Engine starten (Linux: sudo systemctl start docker). Das Installationsskript installiert Docker auf Ubuntu/Debian automatisch.",
    });
  }

  if(localEngine&&input.docker.reachable&&input.engineOS){
    const linux=input.engineOS==="linux";
    list.push({id:"linux",need:"required",status:linux?"ok":"missing",title:"Linux-Container",detail:input.engineOS,
      hint:linux?undefined:"In Docker Desktop auf Linux-Container wechseln und erneut prüfen."});
  }
  if (localEngine && ["x64", "amd64", "x86_64"].includes(input.arch.toLowerCase())) {
    list.push({ id: "arch", need: "required", status: "ok", title: "Prozessor x86_64", detail: "Spielserver-Images werden unterstützt." });
  } else if (localEngine) {
    list.push({
      id: "arch", need: "required", status: "missing", title: `Prozessor ${input.arch}`, detail: "Spielserver-Images brauchen x86_64.",
      hint: "ARM-Geräte (z. B. Raspberry Pi) werden nicht unterstützt. Nutze einen x86_64-PC, Server oder VPS.",
    });
  }

  if ((localEngine||input.path==="fleet") && input.dataWritable) {
    list.push({ id: "data", need: "required", status: "ok", title: "Datenordner beschreibbar", detail: input.dataDir });
  } else if (localEngine||input.path==="fleet") {
    list.push({
      id: "data", need: "required", status: "missing", title: "Datenordner nicht beschreibbar", detail: input.dataDir,
      hint: "Schreibrechte für den Datenordner prüfen (im Container: /data).",
    });
  }

  if (localEngine) {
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
  }

  if (input.access === "lan" && localPanel) {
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

  // Domain/HTTPS für das Panel selbst nur bei Wegen, bei denen das Panel hier läuft; externe Server prüfen Domain/HTTPS unten.
  if (input.access === "domain" && localPanel) {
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

  // Weg "ipv4": eigene öffentliche IPv4 nötig, sonst keine Portfreigabe möglich.
  if (input.path === "ipv4") {
    const pub = input.publicIp;
    if (pub && pub.kind === "public") {
      list.push({ id: "publicIpv4", need: "required", status: "ok", title: "Eigene öffentliche IPv4", detail: `${pub.ip} – Portfreigaben am Router sind möglich.` });
    } else if (pub && pub.kind === "cgnat") {
      list.push({
        id: "publicIpv4", need: "required", status: "missing", title: "CGNAT – keine Portfreigabe möglich",
        detail: `Dein Anschluss (${pub.ip}) teilt sich eine IPv4 mit anderen (Bereich 100.64.0.0/10).`,
        hint: "Wähle „LTE / 5G · CGNAT“ (VPS als Türöffner) oder „Relay-Host (playit.gg)“ – oder frage deinen Internetanbieter nach einer eigenen öffentlichen IPv4.",
      });
    } else if (pub && pub.kind === "private") {
      list.push({
        id: "publicIpv4", need: "required", status: "missing", title: "Kein direkter Internetanschluss",
        detail: `${pub.ip} ist eine private Adresse – von außen ist dieser Anschluss so nicht erreichbar.`,
        hint: "Router/Anschluss prüfen. Ohne eigene öffentliche IPv4 nutzt du „LTE / 5G · CGNAT“ (VPS-Relay) oder „Relay-Host (playit.gg)“.",
      });
    } else {
      list.push({
        id: "publicIpv4", need: "recommended", status: "warn", title: "Öffentliche IPv4 nicht automatisch geprüft",
        detail: "Der Anschluss konnte nicht automatisch geprüft werden.",
        hint: "Im Router die WAN-Adresse mit einer IP-Anzeige (z. B. wieistmeineip.de) vergleichen: Sind beide gleich, hast du eine öffentliche IPv4; liegt sie zwischen 100.64 und 100.127, ist es CGNAT.",
      });
    }
  }

  // Externe Server: VPS-Relay, VPS-Panel oder „Alles auf dem Server“ prüfen Server-Adresse, Domain und HTTPS.
  if (externalServer) {
    const serverHost = input.path === "server";
    const label = serverHost ? "Server" : "VPS";
    if (!input.vpsHost) {
      list.push({
        id: "vps", need: "required", status: "missing", title: serverHost ? "Server-Adresse fehlt" : "VPS / Cloud-Server fehlt",
        detail: serverHost ? "Noch keine Adresse des Servers eingetragen." : "Noch keine VPS-Adresse eingetragen.",
        hint: serverHost
          ? "Auf dem Server ./install.sh ausführen und hier die Server-IP oder den Hostnamen eintragen – so wird geprüft, ob der Server erreichbar ist."
          : "VPS mit öffentlicher IPv4 eintragen und den Weg speichern. Danach kannst du die Tunnelpakete erstellen.",
      });
    } else if (input.vpsCheck?.resolved) {
      list.push({ id: "vps", need: "required", status: "ok", title: `${label}-Adresse aufgelöst`, detail: `${input.vpsHost} → ${input.vpsCheck.address}` });
    } else {
      list.push({
        id: "vps", need: "required", status: "missing", title: `${label}-Adresse nicht gefunden`, detail: `${input.vpsHost} konnte nicht aufgelöst werden.`,
        hint: serverHost ? "Schreibweise prüfen oder die IPv4-Adresse des Servers eintragen." : "Schreibweise prüfen oder stattdessen die IPv4-Adresse des VPS eintragen.",
      });
    }
    const targetName = serverHost ? "Server-IP" : "VPS-IP";
    if (!input.publicHost && input.path==="cgnat") {
      info.push({id:"panelPrivate",tone:"neutral",title:"Panel-HTTPS nicht ausgewählt",detail:"Der Spieltunnel benötigt keine Panel-Domain."});
    } else if (!input.publicHost) {
      list.push({
        id: "domain", need: "recommended", status: "warn", title: "Domain für HTTPS", detail: "Noch keine Domain eingetragen – du kannst sie später ergänzen.",
        hint: serverHost ? "Domain (z. B. panel.deinedomain.de) auf die Server-IP zeigen lassen und auf dem Server ./install.sh --public-host <Domain> nutzen." : "Für HTTPS eine Domain auf die VPS-IP zeigen lassen und das VPS-Paket starten.",
      });
    } else if(input.domainCheck?.address&&input.vpsCheck?.address&&input.domainCheck.address!==input.vpsCheck.address){
      list.push({id:"dnsTarget",need:"recommended",status:"warn",title:"DNS-Ziel weicht ab",detail:"Die geprüfte Domain zeigt auf eine andere IP als der VPS.",hint:"DNS-Einträge prüfen, bevor du das Panel veröffentlichst."});
    } else if (input.domainCheck?.https) {
      list.push({ id: "https", need: "recommended", status: "ok", title: serverHost ? "HTTPS auf dem Server erreichbar" : "HTTPS auf dem VPS erreichbar", detail: `https://${input.publicHost}` });
    } else if (input.domainCheck && !input.domainCheck.resolved) {
      list.push({
        id: "https", need: "recommended", status: "warn", title: "Domain noch nicht auflösbar", detail: `${input.publicHost} ist (noch) nicht im DNS zu finden.`,
        hint: `A/AAAA-Eintrag der Domain auf die ${targetName} zeigen lassen – DNS-Änderungen können etwas dauern.`,
      });
    } else {
      list.push({
        id: "https", need: "recommended", status: "warn", title: serverHost ? "HTTPS auf dem Server noch nicht aktiv" : "HTTPS auf dem VPS noch nicht aktiv", detail: `https://${input.publicHost} antwortet noch nicht.`,
        hint: serverHost
          ? "Domain auf die Server-IP zeigen lassen und HTTPS (Caddy/Let's Encrypt) auf dem Server einrichten."
          : "A-Eintrag, TCP 80/443 und den Caddy-Dienst aus dem VPS-Paket prüfen.",
      });
    }
  }

  // Weg "vpn": private VPN-Adresse (Tailscale/ZeroTier) als Pflichtangabe.
  if (input.path === "vpn") {
    const provider = input.vpnProvider === "zerotier" ? "ZeroTier" : "Tailscale";
    const address = String(input.vpnAddress ?? "").trim();
    if (!address) {
      list.push({
        id: "vpnAddress", need: "required", status: "missing", title: "VPN-Adresse fehlt",
        detail: "Ohne VPN-Adresse können Freunde Panel und Spiele nicht über das private Netz erreichen.",
        hint: input.tailscaleIp
          ? `Tailscale ist verbunden – erkannte Adresse: ${input.tailscaleIp}. Unter „Privates VPN“ auf „Adresse übernehmen“ klicken oder eintragen.`
          : "Tailscale unter „Privates VPN“ verbinden (Adresse wird automatisch erkannt) oder die Adresse manuell eintragen, z. B. 100.64.0.5 (Tailscale) bzw. die ZeroTier-Adresse.",
      });
    } else if (classifyIpv4(address) === "invalid") {
      list.push({
        id: "vpnAddress", need: "required", status: "missing", title: "VPN-Adresse ungültig", detail: `„${address}“ ist keine IPv4-Adresse.`,
        hint: "IPv4-Adresse eintragen, z. B. 100.64.0.5 – sie steht in der Tailscale-/ZeroTier-App unter diesem Gerät.",
      });
    } else {
      list.push({ id: "vpnAddress", need: "required", status: "ok", title: "VPN-Adresse eingetragen", detail: `${provider} · ${address}` });
      info.push({id:"vpnDevice",tone:input.vpnDetected?"ok":"neutral",title:input.vpnDetected?"Adresse am Gerät erkannt":"VPN-Verbindung ungeprüft",
        detail:"Gerät beim Anbieter autorisieren. Zugriff von einem zweiten zugelassenen Gerät testen."});
    }
  }

  // Weg "relay": playit.gg Agent-Secret und laufender Relay-Agent.
  if (input.path === "relay") {
    if (input.relaySecretStored) {
      list.push({ id: "relaySecret", need: "recommended", status: "ok", title: "playit.gg Agent-Secret gespeichert", detail: "Verschlüsselt im Tresor – der Relay-Agent kann starten." });
      if (input.relayAgentRunning) {
        list.push({ id: "relayAgent", need: "recommended", status: "ok", title: "Relay-Agent läuft", detail: "Container spielhafen-playit ist aktiv." });
      } else {
        list.push({
          id: "relayAgent", need: "recommended", status: "warn", title: "Relay-Agent ist noch nicht gestartet", detail: "Das Secret ist gespeichert, der Relay-Agent läuft aber noch nicht.",
          hint: "In Spielhafen unter „playit.gg · Docker“ auf „Relay-Agent starten“ klicken. Danach bei playit.gg den Online-Status prüfen und einen Spieltunnel anlegen.",
        });
      }
    } else {
      list.push({
        id: "relaySecret", need: "recommended", status: "warn", title: "playit.gg Agent-Secret fehlt", detail: "Ohne Agent-Secret kann der Relay-Agent nicht starten.",
        hint: "Bei playit.gg → Download → Other → Start Docker setup den Wert hinter SECRET_KEY= kopieren. In Spielhafen unter „playit.gg · Docker“ einfügen. Die Windows-App wird separat verwaltet.",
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
  if (input.path === "fleet") {
    info.push({
      id: "fleet", tone: input.fleetOnline?"ok":"warn", title: "Fleet",
      detail: input.fleetOnline?`${input.fleetOnline} aktive Verbindungen. Rechte je Standort prüfen.`:"Keine aktive Verbindung. Einmalcode erzeugen und das andere Panel koppeln.",
    });
  }

  if(input.path==="relay"||isVpsPath(input.path))info.push({id:"externalGame",tone:"neutral",title:"Spielzugriff von außen ungeprüft",
    detail:"Nach der Installation Spielport und Protokoll zuordnen und den Beitritt über ein anderes Netz testen."});
  return {
    missing: list.filter(c => c.status === "missing"),
    recommended: list.filter(c => c.need === "recommended" && c.status === "warn"),
    ready: list.filter(c => c.status === "ok"),
    info,
    blocker: list.some(c => c.need === "required" && c.status === "missing"),
  };
}
