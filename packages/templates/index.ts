import { parseDocument } from "yaml";
import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9-]{0,62}$/);
const text = z.string().trim().min(1).max(256);
const path = z.string().max(256).regex(/^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/);
const unique = (items: string[]) => new Set(items).size === items.length;
const field = {
  key: z.array(text.refine(k => !["__proto__", "prototype", "constructor"].includes(k))).min(1),
  label: z.object({ de: text }).catchall(text)
};
const option = z.discriminatedUnion("type", [
  z.strictObject({ ...field, type: z.literal("boolean") }),
  z.strictObject({ ...field, type: z.literal("integer"), min: z.int(), max: z.int() }),
  z.strictObject({ ...field, type: z.literal("number"), min: z.number().optional(), max: z.number().optional() }),
  z.strictObject({ ...field, type: z.literal("choice"), values: z.array(text).min(2).refine(unique) }),
  z.strictObject({ ...field, type: z.literal("text"), maxLength: z.int().min(1).max(256) }),
  z.strictObject({ ...field, type: z.literal("password"), maxLength: z.int().min(1).max(256) })
]).refine(o => o.type === "number" ? (o.min === undefined || o.max === undefined || o.min <= o.max)
  : o.type !== "integer" || o.min <= o.max, "Ungültiger Zahlenbereich");

const config = z.strictObject({
  path,
  format: z.enum(["properties", "ini", "json", "yaml", "source", "palworld", "propertyxml", "lines", "terraria", "vu", "cod", "unknown"]),
  options: z.array(option).default([])
}).refine(c => unique(c.options.map(o => JSON.stringify(o.key))) &&
  c.options.every(o => c.format !== "unknown" &&
    (!["properties", "source", "propertyxml", "lines", "terraria", "vu", "cod"].includes(c.format) || o.key.length === 1) &&
    (c.format !== "ini" || o.key.length <= 2)), "Ungültige oder doppelte Optionsschlüssel");

const prompt = { id, label: text, purpose: text, url: z.url({ protocol: /^https$/ }) };
const requirement = z.discriminatedUnion("type", [
  z.strictObject({ ...prompt, type: z.literal("eula"), revision: z.literal("content-sha256") }),
  z.strictObject({ ...prompt, type: z.literal("secret"),
    validator: z.enum(["curseforge-api-key", "steam-token", "cfx-registration-key", "server-key", "game-key", "ea-token","klei-token","hytale-session","hytale-identity"]) }),
  z.strictObject({ ...prompt, type: z.literal("upload"), required: z.boolean(),
    validator: z.enum(["gamemode", "game-files", "key-file"]) }),
  z.strictObject({ ...prompt, type: z.literal("pack"), validator: z.literal("catalog") })
]);
const heap = z.strictObject({ label: text, min: z.int().positive(), default: z.int(),
  max: z.int().max(1048576) }).refine(h => h.min <= h.default && h.default <= h.max);
const template = z.strictObject({
  schema: z.literal(2), id, name: text,
  experimental: z.boolean().default(false),
  source: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("paper"), provider: z.literal("fill-v3"),
      version: z.literal("latest-stable"), channel: z.literal("STABLE") }),
    z.strictObject({ kind: z.literal("modpack"), provider: z.enum(["modrinth", "curseforge"]),
      loader: z.literal("auto") }),
    z.strictObject({ kind: z.literal("openmp") }),
    z.strictObject({ kind: z.literal("hytale") }),
    z.strictObject({ kind: z.literal("venice-unleashed") }),
    z.strictObject({ kind: z.literal("fivem"), edition: z.enum(["legacy", "enhanced"]) }),
    z.strictObject({ kind: z.literal("terraria") }),
    z.strictObject({ kind: z.literal("bedrock") }),
    z.strictObject({ kind: z.literal("factorio") }),
    z.strictObject({ kind: z.literal("windrose") }),
    z.strictObject({ kind: z.literal("cod"), profile: z.enum(["cod", "cod-uo", "cod2", "cod4x", "cod-waw", "cod-bo3"]) }),
    z.strictObject({ kind: z.literal("steamcmd"), appId: z.int().positive().max(4294967295),
      branch: id.optional() })
  ]),
  requirements: z.array(requirement).default([]),
  diskMiB: z.union([z.literal("auto"), z.int().positive()]).optional(),
  runtime: z.enum(["java-auto", "linux", "wine", "proton"]),
  heapMiB: heap.optional(),
  start: z.union([z.tuple([z.literal("java"), z.literal("-Xmx{heapMiB}M"),
    z.literal("-jar"), z.literal("server.jar"), z.literal("--nogui")]),
     z.enum(["modpack", "openmp", "enshrouded", "cs2", "csgo-legacy", "venice-unleashed", "fivem", "terraria",
       "bedrock", "factorio", "windrose", "cod", "v-rising", "sons-of-the-forest","garrys-mod","dont-starve-together","hytale","dayz","arma-3","ark-survival-ascended","space-engineers",
       "tf2", "palworld", "valheim", "satisfactory", "project-zomboid", "seven-days-to-die",
       "unturned", "core-keeper", "soulmask", "rust", "ark-se", "conan-exiles", "arma-reforger", "csgo-legacy"])]),
  ports: z.array(z.strictObject({ id, container: z.int().min(1).max(65535),
    protocol: z.enum(["tcp", "udp"]), hostOffset: z.int().min(0).max(65535).default(0) })).min(1),
  protected: z.array(path).min(1),
  configs: z.array(config)
}).superRefine((t, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  if (!unique(t.ports.map(p => p.id)) || !unique(t.ports.map(p => `${p.container}/${p.protocol}`)) ||
    !unique(t.ports.map(p => `${p.hostOffset}/${p.protocol}`)))
    fail("Doppelte Portbelegung");
  const files = t.configs.map(c => c.path.toLowerCase());
  const overlaps = (a: string, b: string) =>
    a === b || a.startsWith(b + "/") || b.startsWith(a + "/");
  if (files.some((f, i) => [...files.slice(0, i), ...t.protected, "eula.txt", "server.jar"]
    .some(p => overlaps(f, p.toLowerCase())))) fail("Konfigurationspfad kollidiert mit reserviertem Pfad");
  const req = t.requirements;
  if (!unique(req.map(r => r.id)) || (!["openmp", "terraria"].includes(t.source.kind) && !req.some(r => r.type === "eula")))
    fail("EULA fehlt oder doppelte ID");
  const secret = (key: string) => req.some(r => r.type === "secret" && r.validator === key);
  const windows = t.runtime === "wine" || t.runtime === "proton";
  const kind = t.source.kind;
  if (kind === "paper" || kind === "modpack") {
    if (t.runtime !== "java-auto" || !t.heapMiB ||
      !req.some(r => r.type === "eula" && r.id === "minecraft" && r.url === "https://www.minecraft.net/eula"))
      fail("Automatische Java-Auswahl, Heap und Minecraft-EULA erforderlich");
    if (kind === "paper" && !Array.isArray(t.start)) fail("Paper-Start fehlt");
    if (t.source.kind === "modpack" && (t.start !== "modpack" || !req.some(r => r.type === "pack") ||
      (t.source.provider === "curseforge" && !secret("curseforge-api-key")))) fail("Modpack-Auswahl oder API-Key fehlt");
  } else if (t.heapMiB || t.runtime === "java-auto") fail("Kein Java-Profil");
  if (kind === "openmp" && (t.start !== kind || t.runtime !== "linux" ||
    !req.some(r => r.type === "upload" && r.validator === "gamemode"))) fail("open.mp-Profil unvollständig");
  if (kind === "terraria" && (t.start !== kind || t.runtime !== "linux" || !t.diskMiB || req.some(r => r.type === "secret")))
    fail("Terraria-Profil benötigt Linux, Speicherprüfung und keine Geheimnisse");
  if (kind === "terraria" && t.configs.some(c => !["properties", "terraria"].includes(c.format)))
    fail("Terraria-Konfiguration muss das Terraria-Format nutzen");
  if (["bedrock", "factorio", "windrose"].includes(kind) &&
    (t.start !== kind || t.runtime !== "linux" || !t.diskMiB || req.some(r => r.type === "secret")))
    fail("Direktes Spielprofil benötigt Linux, Speicherprüfung und keine Geheimnisse");
  if (kind === "bedrock" && t.configs.some(c => c.format !== "properties"))
    fail("Bedrock-Konfiguration muss das Properties-Format nutzen");
  if (kind === "cod") {
    const bo3 = t.source.profile === "cod-bo3";
    if (t.start !== "cod" || !t.diskMiB || req.some(r => r.type === "secret"))
      fail("Call-of-Duty-Profil benötigt Start cod, Speicherprüfung und keine Geheimnisse");
    if (t.id !== t.source.profile) fail("Call-of-Duty-Profil-ID muss zum Profil passen");
    if (bo3) {
      if (t.runtime !== "wine" || !t.experimental || t.configs.some(c => c.format !== "properties"))
        fail("Black-Ops-3-Profil benötigt Wine, experimentellen Status und Properties-Konfiguration");
    } else if (t.runtime !== "linux" || t.configs.some(c => c.format !== "cod"))
      fail("Klassisches Call-of-Duty-Profil benötigt Linux und das Format cod");
  }
  if ((kind === "factorio" || kind === "windrose") && t.configs.some(c => c.format !== "json"))
    fail("Direkte JSON-Konfiguration erwartet das JSON-Format");
  if (kind === "fivem" && (t.start !== kind || t.runtime !== "linux" || !t.experimental ||
    !secret("cfx-registration-key") || t.ports.length !== 2 ||
    !t.ports.some(p => p.container === 30120 && p.protocol === "tcp") ||
    !t.ports.some(p => p.container === 30120 && p.protocol === "udp"))) fail("FiveM benötigt Linux-Courtesy-Profil, Cfx-Key und TCP/UDP 30120");
  if(kind==="hytale"&&(t.start!=="hytale"||!secret("hytale-session")||!secret("hytale-identity")||t.runtime!=="linux"))fail("Hytale benötigt beide Server-Tokens.");
  if (kind === "steamcmd") {
    if(t.start==="tf2"&&(!secret("steam-token")||t.source.kind!=="steamcmd"||t.source.appId!==232250))fail("TF2 benötigt App 232250 und einen Steam-Token.");
    if(t.start==="garrys-mod"&&!secret("steam-token"))fail("Garry's Mod benötigt einen Steam-Token.");
    if(t.start==="dont-starve-together"&&!secret("klei-token"))fail("Klei-Cluster-Token fehlt.");
    if (t.start === "cs2") {
      if (!t.diskMiB || !secret("steam-token") || t.runtime !== "linux") fail("CS2: Speicherprüfung, Linux und Token erforderlich");
    } else if (t.start === "csgo-legacy") {
      if (!t.diskMiB || !secret("steam-token") || !t.experimental || t.runtime !== "linux")
        fail("CS:GO Legacy benötigt Linux, Speicherprüfung, Steam-Token und experimentellen Status");
    } else if (typeof t.start === "string" && ["garrys-mod","dont-starve-together","dayz","arma-3","palworld", "valheim", "satisfactory", "project-zomboid", "seven-days-to-die",
      "tf2","unturned", "core-keeper", "soulmask", "rust", "ark-se", "conan-exiles", "arma-reforger"].includes(t.start)) {
      if (!t.diskMiB || t.runtime !== "linux" || t.configs.some(c => c.format === "palworld" && t.start !== "palworld"))
        fail("Steam-Linux-Profil benötigt Linux, Speicherprüfung und passendes Konfigurationsformat");
    } else if (typeof t.start === "string" && ["ark-survival-ascended","space-engineers","v-rising", "sons-of-the-forest"].includes(t.start)) {
      if (!t.diskMiB || !windows) fail("Steam-Wine-Profil benötigt Wine und Speicherprüfung");
    } else if (t.start !== "enshrouded" || !windows) fail("Steam-Profil ungültig");
  }
  if (kind === "venice-unleashed" && (t.start !== kind || t.runtime !== "wine" || !t.experimental || !t.diskMiB ||
    !req.some(r => r.type === "upload" && r.required && r.validator === "game-files") ||
    !req.some(r => r.type === "upload" && r.required && r.validator === "key-file") ||
    !secret("ea-token")))
    fail("Experimentelles VU-Profil benötigt Host-Spielordner, Server-Key-Datei, EA-Token und Speicherprüfung");
});

export type Template = z.infer<typeof template>;

export function parseTemplate(input: string): Template {
  if (Buffer.byteLength(input) > 65536) throw Error("Vorlage größer als 64 KiB");
  const doc = parseDocument(input, { uniqueKeys: true });
  if (doc.errors.length || doc.warnings.length) throw doc.errors[0] ?? doc.warnings[0];
  return template.parse(doc.toJS({ maxAliasCount: 0 }));
}
