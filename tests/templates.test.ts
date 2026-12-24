import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseTemplate } from "../packages/templates/index.ts";
import { paperArgs, paperJava, selectPaper } from "../packages/templates/paper.ts";

const yaml = readFileSync("templates/paper.yaml", "utf8");
const paper = parseTemplate(yaml);

test("Paper: Formularfelder und Port", () => {
  assert.equal(paper.ports[0].container, 25565);
  assert.deepEqual(paper.configs[0].options.map(o => o.type), ["integer", "boolean", "choice"]);
});

const base = { ...paper, id: "demo", name: "Demo", runtime: "linux", heapMiB: undefined };
const prompt = { label: "Test", purpose: "Test", url: "https://example.org/help" };
const license = { ...prompt, type: "eula", id: "terms", revision: "content-sha256" };
const steam = { kind: "steamcmd", appId: 123 };
const token = { ...prompt, type: "secret", id: "token", validator: "steam-token" };
const cs2 = { ...base, source: steam, start: "cs2", diskMiB: "auto", requirements: [license, token] };
const parse = (data: unknown) => parseTemplate(JSON.stringify(data));

test("SteamCMD: synthetische Vorlage mit allen Dateiformaten", () => {
  const t = parseTemplate(JSON.stringify({
    ...cs2,
    configs: ["ini", "json", "yaml", "properties", "unknown"].map(format =>
      ({ format, path: `demo.${format}` }))
  }));
  assert.equal(t.configs.length, 5);
});

for (const [name, from, to] of [
  ["Traversal", "server.properties", "../secret"],
  ["absoluter Pfad", "server.properties", "/etc/passwd"],
  ["Windows-Pfad", "server.properties", "C:\\data"],
  ["Welt", "server.properties", "world/level.dat"],
  ["EULA-Datei", "server.properties", "eula.txt"],
  ["Shell", "java,", "sh,"],
  ["alte API", "fill-v3", "fill-v2"],
  ["feste Version", "latest-stable", "1.21.4"],
  ["Beta", "STABLE", "BETA"],
  ["festes Java", "java-auto", "java21"],
  ["automatische Zustimmung", "revision: content-sha256", "accept: true"],
  ["Portbereich", "25565", "65536"],
  ["Min/Max", "max: 100", "max: 0"],
  ["unbekanntes Format mit Formular", "format: properties", "format: unknown"],
  ["Doppelschlüssel", "schema: 2", "schema: 2\nschema: 2"],
  ["Alias", "id: paper\nname: Minecraft (Paper)", "id: &n paper\nname: *n"],
  ["Docker-Parameter", "schema: 2", "schema: 2\nprivileged: true"]
]) test(`Verwirft: ${name}`, () => {
  const input = yaml.replace(from, to);
  assert.notEqual(input, yaml);
  assert.throws(() => parseTemplate(input));
});

test("Fill-Daten: neueste stabile Version und höchste stabile Build-ID", async () => {
  const result = await selectPaper({ old: ["1.21.11"], current: ["26.2", "26.11-beta", "26.10", "26.11"] },
    async v => v === "26.11" ? [{ id: 8, channel: "BETA" }] :
      [{ id: 3, channel: "STABLE" }, { id: 5, channel: "ALPHA" }, { id: 4, channel: "STABLE" }]);
  assert.deepEqual(result, { version: "26.10", build: 4, java: 25 });
  await assert.rejects(selectPaper({ current: ["26.1"] }, async () => [{ id: 1, channel: "BETA" }]));
});

test("Java-Auswahl und Xmx-Grenzen", () => {
  assert.deepEqual(["1.11", "1.16.4", "1.16.5", "1.19", "1.21.11", "26.1"].map(paperJava),
    [8, 11, 17, 17, 21, 25]);
  assert.throws(() => paperJava("27.1"));
  assert.equal(paperArgs(paper)[1], "-Xmx2048M");
  assert.equal(paperArgs(paper, 4096)[1], "-Xmx4096M");
  for (const n of [0, 2048.5, 65537, NaN]) assert.throws(() => paperArgs(paper, n));
});

test("Modpacks: automatische Loaderwahl, CurseForge nur mit Key-Abfrage", () => {
  const pack = { ...prompt, type: "pack", id: "pack", validator: "catalog" };
  const mod = { ...paper, start: "modpack", source: { kind: "modpack", provider: "modrinth", loader: "auto" },
    requirements: [...paper.requirements, pack] };
  parse(mod);
  mod.source.provider = "curseforge";
  assert.throws(() => parse(mod));
  parse({ ...mod, requirements: [...mod.requirements, { ...token, validator: "curseforge-api-key" }] });
});

test("open.mp: optionaler Upload; Enshrouded: Wine oder Proton", () => {
  parse({ ...base, start: "openmp", source: { kind: "openmp" }, requirements: [license,
    { ...prompt, type: "upload", id: "mode", validator: "gamemode", required: false }] });
  for (const runtime of ["wine", "proton"])
    parse({ ...base, runtime, start: "enshrouded", source: steam, requirements: [license] });
});

test("CS2: Speicherprüfung und Token verpflichtend, kein Klartextwert im Schema", () => {
  assert.throws(() => parse({ ...cs2, diskMiB: undefined }));
  assert.throws(() => parse({ ...cs2, requirements: [license] }));
  assert.throws(() => parse({ ...cs2, requirements: [license, { ...token, value: "test" }] }));
});

test("Legacy und VU nur experimentell; VU mit Host-Spielordner, Server-Key-Datei und EA-Token", () => {
  const legacy = { ...base, source: steam, start: "csgo-legacy", diskMiB: "auto", requirements: [license, token] };
  const files = { ...prompt, type: "upload", id: "files", validator: "game-files", required: true };
  const keyFile = { ...prompt, type: "upload", id: "server-key", validator: "key-file", required: true };
  const ea = { ...token, validator: "ea-token" };
  const vu = { ...base, source: { kind: "venice-unleashed" }, start: "venice-unleashed", runtime: "wine", diskMiB: 4096,
    requirements: [license, files, keyFile, ea] };
  for (const game of [legacy, vu]) {
    assert.throws(() => parse(game));
    parse({ ...game, experimental: true });
  }
  assert.throws(() => parse({ ...legacy, experimental: true, requirements: [license] }));
  assert.throws(() => parse({ ...vu, experimental: true, requirements: [license, files] }));
  assert.throws(() => parse({ ...vu, experimental: true, requirements: [license, files, ea] }));
  assert.throws(() => parse({ ...vu, experimental: true, requirements: [license, keyFile, ea] }));
});

test("CS:GO Legacy: App 740, experimentell, GSLT und UDP 27015", () => {
  const legacy = parseTemplate(readFileSync("templates/csgo-legacy.yaml", "utf8"));
  assert.equal(legacy.source.kind === "steamcmd" && legacy.source.appId, 740);
  assert.equal(legacy.experimental, true);
  assert.deepEqual(legacy.ports.map(p => `${p.container}/${p.protocol}`), ["27015/udp"]);
  assert.equal(legacy.requirements.some(r => r.type === "secret" && r.validator === "steam-token"), true);
  assert.equal(legacy.configs[0].path, "panel/server.cfg");
});
