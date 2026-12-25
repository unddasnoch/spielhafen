import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate, type Template} from "../templates/index.ts";
import {sha} from "../sources/paper.ts";
import {followSteam, type Transfer} from "./progress.ts";
import {portFree, portMapping, type Exposure} from "./network.ts";
import {installSignal, nextInstallContainerName, registerInstallCleanup, timeoutSignal, withoutInstallCancellation} from "./cancellation.ts";

export const GAME_IDS = ["palworld","valheim","satisfactory","project-zomboid","seven-days-to-die",
  "unturned","core-keeper","soulmask","rust","ark-se","conan-exiles","arma-reforger","csgo-legacy",
  "v-rising","sons-of-the-forest"] as const;
export type GameId = typeof GAME_IDS[number];
const profiles = Object.fromEntries(GAME_IDS.map(id =>
  [id, parseTemplate(readFileSync(`templates/${id}.yaml`, "utf8"))])) as Record<GameId, Template>;
export const gameLabel = (game: GameId) => `local.gameserverpanel.${game}`;
export const gameTemplate = (game: GameId) => profiles[game];
export const templateForGame = gameTemplate;
export function isGameId(value: string): value is GameId {
  return (GAME_IDS as readonly string[]).includes(value);
}
const exec = promisify(execFile);
export type GameWorld = {owner: string; container: string; port: number; game: GameId; exposure?: Exposure};
async function docker(...args: string[]) {
  if (args[0] === "run") {
    const name = nextInstallContainerName();
    if (name) { args.splice(1, 0, "--name", name); registerInstallCleanup(() => removeContainer(name)); }
  }
  const {stdout} = await exec("docker", args, {timeout: args[0] === "wait" ? 0 : 3600000, maxBuffer: 16777216, windowsHide: true, signal: installSignal()});
  return stdout.trim();
}
async function cleanup(...args: string[]) { return withoutInstallCancellation(() => docker(...args)); }
function missingResource(error: unknown) {
  const e = error as {message?: string; stderr?: string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message ?? ""}\n${e.stderr ?? ""}`);
}
async function removeContainer(name: string) { try { await cleanup("rm", "-f", name); } catch (e) { if (!missingResource(e)) throw e; } }
async function removeOwnedContainer(name: string, owner: string, game: GameId) {
  const tag = gameLabel(game);
  let actual: string;
  try { actual = await cleanup("inspect", "--type", "container", "--format", `{{index .Config.Labels "${tag}"}}`, name); }
  catch (e) { if (missingResource(e)) return; throw e; }
  if (actual !== owner) throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeVolume(name: string, owner: string, game: GameId) {
  let actual: string;
  try { actual = await cleanup("volume", "inspect", "--format", `{{index .Labels "${gameLabel(game)}"}}`, name); }
  catch (e) { if (missingResource(e)) return; throw e; }
  if (actual !== owner) throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try { await cleanup("volume", "rm", name); } catch (e) { if (!missingResource(e)) throw e; }
}
export async function gameAgreements(game: GameId) {
  return Promise.all(gameTemplate(game).requirements.filter(r => r.type === "eula").map(async ({id, url, label}) => {
    const r = await fetch(url, {signal: timeoutSignal(20000), redirect: "error"});
    const field = id === "steam" ? "ssa_body" : "eula_content";
    const content = (await r.text()).split(`id="${field}"`)[1]?.split("</div>")[0];
    const text = content?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    if (!r.ok || !text || text.length < 10000 || !text.includes(id === "steam" ? "ABONNEMENTVEREINBARUNG" : gameTemplate(game).name))
      throw Error("Lizenz nicht eindeutig abrufbar. Bitte später erneut versuchen.");
    return {id, url, label, revision: sha(text)};
  }));
}
export function checkGameSpace(bytes: number, game: GameId) {
  const t = gameTemplate(game), min = Number(t.diskMiB);
  if (!Number.isFinite(min) || !Number.isFinite(bytes) || bytes < min * 1048576)
    throw Error(`${t.name} benötigt mindestens ${min / 1024} GiB freien Speicher im Docker-Volume.`);
}
const guard = ["--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--pids-limit", "1024", "--memory", "8g"];
const volumeOf = (w: Pick<GameWorld, "game" | "owner">) => `${w.game}-${w.owner}`;
async function createContainer(w: GameWorld, name = volumeOf(w)) {
  const t = gameTemplate(w.game);
  const args = ["create", "--init", "--label", `${gameLabel(w.game)}=${w.owner}`, "--name", name, ...guard,
    "-v", `${volumeOf(w)}:/data`, "--log-opt", "max-size=5m", "--log-opt", "max-file=2"];
  if (w.game === "csgo-legacy") args.push("--tmpfs", "/run/spielhafen:rw,noexec,nosuid,nodev,size=1m,uid=1000,gid=1000,mode=0700", "--ulimit", "core=0");
  for (const p of t.ports) args.push("-p", portMapping(w.port + p.hostOffset, p.container, p.protocol, w.exposure));
  args.push(`spielhafen-${w.game}:1`, "start");
  return docker(...args);
}
export async function createGame(game: GameId, port: number, progress: (s: string, t?: Transfer) => void,
  owner: string = randomUUID(), exposure?: Exposure) {
  const t = gameTemplate(game), image = `spielhafen-${game}:1`, tag = gameLabel(game), volume = `${game}-${owner}`;
  const existing = await docker("volume", "ls", "--filter", `name=^${volume}$`, "-q");
  if (existing) throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
  const [arch, ram] = (await docker("info", "--format", "{{.Architecture}} {{.MemTotal}}")).split(" ");
  if (arch !== "x86_64" || Number(ram) < 8589934592) throw Error(`${t.name} benötigt hier x86-64 und mindestens 8 GiB Docker-RAM.`);
  for (const p of t.ports) if (!await portFree(port + p.hostOffset, p.protocol)) throw Error(`${p.protocol.toUpperCase()}-Port auf einer Netzwerkschnittstelle belegt.`);
  const releaseCleanup = registerInstallCleanup(async () => {
    await removeOwnedContainer(volume + "-setup", owner, game);
    await removeOwnedContainer(volume, owner, game);
    await removeVolume(volume, owner, game);
  });
  progress(`${t.name} · Docker-Laufzeit und SteamCMD vorbereiten`);
  await docker("build", "-q", "-t", image, "images/" + game);
  const mount = ["-v", `${volume}:/data`];
  try {
    await docker("volume", "create", "--label", `${tag}=${owner}`, volume);
    progress(`${t.name} · Freien Speicher prüfen`);
    const free = await docker("run", "--rm", "--network", "none", ...guard, ...mount, "--entrypoint", "df", image, "-B1", "--output=avail", "/data");
    checkGameSpace(Number(free.split("\n").at(-1)), game);
    progress(`${t.name} über SteamCMD herunterladen und prüfen`);
    const setup = await docker("create", "--name", volume + "-setup", "--label", `${tag}=${owner}`, ...guard, ...mount, image, "install");
    try {
      await docker("start", setup);
      const stop = followSteam(setup, x => progress(`${t.name} · ${x.phase}`, x), installSignal());
      const code = await docker("wait", setup).finally(stop);
      if (code !== "0") {
        const logs = await docker("logs", "--tail", "40", setup).catch(() => "");
        const reason = /disk full|not enough disk|no space left/i.test(logs) ? "Speicherplatz fehlt"
          : /no subscription|no license/i.test(logs) ? "Steam verweigert den Zugriff"
          : /timed out|no connection/i.test(logs) ? "Verbindung zu Steam unterbrochen"
          : code === "41" ? "Startskript fehlt" : code === "42" ? "Serverdatei fehlt" : "Installation fehlgeschlagen";
        throw Error(`SteamCMD · ${t.name}: ${reason} (Exit ${code}).`);
      }
    } finally { await cleanup("rm", "-f", setup); }
    progress(`${t.name} · Servercontainer einrichten`);
    const created: GameWorld = {owner, container: "", port, game, exposure};
    const container = await createContainer(created, volume);
    releaseCleanup();
    return {...created, container};
  } catch (e) {
    await removeOwnedContainer(volume, owner, game).catch(() => {});
    await removeOwnedContainer(volume + "-setup", owner, game).catch(() => {});
    await removeVolume(volume, owner, game).catch(() => {});
    throw e;
  }
}
export async function discardGame(w: GameWorld) {
  await withoutInstallCancellation(async () => {
    const volume = volumeOf(w);
    await gameStatus(w);
    if (await docker("volume", "inspect", "--format", `{{index .Labels "${gameLabel(w.game)}"}}`, volume) !== w.owner)
      throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await cleanup("rm", "-f", w.container);
    await cleanup("volume", "rm", volume);
  });
}
export async function changeGameExposure(w: GameWorld, exposure: Exposure) {
  const state = await gameStatus(w);
  if (state !== "exited" && state !== "created") throw Error("Server zuerst stoppen.");
  if ((w.exposure ?? "local") === exposure) return w;
  const t = gameTemplate(w.game);
  for (const p of t.ports) if (!await portFree(w.port + p.hostOffset, p.protocol)) throw Error(`${p.protocol.toUpperCase()}-Port wird inzwischen verwendet.`);
  const next = {...w, exposure}, volume = volumeOf(w), stage = await createContainer(next, volume + "-network");
  let oldRenamed = false;
  try {
    await docker("rename", w.container, volume + "-old"); oldRenamed = true;
    await docker("rename", stage, volume);
    await docker("rm", w.container);
    return {...next, container: stage};
  } catch (e) {
    await docker("rm", stage).catch(() => {});
    if (oldRenamed) await docker("rename", w.container, volume).catch(() => {});
    throw e;
  }
}
export async function changeGamePort(w: GameWorld, port: number) {
  const state = await gameStatus(w);
  if (state !== "exited" && state !== "created") throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
  if (port === w.port) return w;
  const next = {...w, port};
  for (const p of gameTemplate(w.game).ports)
    if (!await portFree(port + p.hostOffset, p.protocol)) throw Error(`${p.protocol.toUpperCase()}-Port ${port + p.hostOffset} ist belegt.`);
  const replacement = await createContainer(next, `${volumeOf(w)}-port-${randomUUID().slice(0, 8)}`);
  try { await docker("rm", w.container); }
  catch (error) { await docker("rm", "-f", replacement).catch(() => {}); throw error; }
  return {...next, container: replacement};
}
export async function updateGame(w: GameWorld, progress: (s: string, t?: Transfer) => void) {
  const state = await gameStatus(w);
  if (state !== "exited" && state !== "created") throw Error("Server zuerst stoppen.");
  const t = gameTemplate(w.game), volume = volumeOf(w), tag = gameLabel(w.game), image = `spielhafen-${w.game}:1`;
  if (await docker("volume", "inspect", "--format", `{{index .Labels "${tag}"}}`, volume) !== w.owner) throw Error("Volume-Zuordnung ungültig.");
  try { await docker("image", "inspect", image); }
  catch { await docker("build", "-q", "-t", image, "images/" + w.game); }
  progress(`${t.name} · SteamCMD-Update laden und prüfen`);
  const setup = await docker("create", "--name", `${volume}-update-${randomUUID().slice(0, 8)}`, "--label", `${tag}=${w.owner}`, ...guard, "-v", `${volume}:/data`, image, "install");
  try {
    await docker("start", setup);
    const stop = followSteam(setup, x => progress(`${t.name} · ${x.phase}`, x), installSignal());
    const code = await docker("wait", setup).finally(stop);
    if (code !== "0") {
      const logs = await docker("logs", "--tail", "40", setup).catch(() => "");
      const reason = /disk full|not enough disk|no space left/i.test(logs) ? "Speicherplatz fehlt"
        : /no subscription|no license/i.test(logs) ? "Steam verweigert den Zugriff"
        : /timed out|no connection/i.test(logs) ? "Verbindung zu Steam unterbrochen"
        : code === "41" ? "Startskript fehlt" : code === "42" ? "Serverdatei fehlt" : "Update fehlgeschlagen";
      throw Error(`SteamCMD · ${t.name}: ${reason} (Exit ${code}).`);
    }
  } finally { await cleanup("rm", "-f", setup); }
  return w;
}
export async function gameStatus(w: GameWorld) {
  const [c] = JSON.parse(await docker("inspect", "--type", "container", w.container));
  if (c.Id !== w.container || c.Config.Labels[gameLabel(w.game)] !== w.owner ||
    !c.Mounts.some((m: {Name: string; Destination: string}) => m.Name === volumeOf(w) && m.Destination === "/data"))
    throw Error("Fremde Serverinstanz.");
  return String(c.State.Status);
}
export async function gameDisplay(w: GameWorld) {
  return gameStatus(w);
}
export async function gameControl(w: GameWorld, action: "start" | "stop" | "delete", token?: string | null) {
  const state = await gameStatus(w);
  if (action === "start" && state !== "running") {
    if (w.game === "csgo-legacy" && !/^[a-f0-9]{32}$/i.test(token ?? ""))
      throw Error("Steam-Token für den CS:GO-Legacy-Server fehlt oder ist ungültig.");
    await docker("start", w.container);
    if (w.game === "csgo-legacy") try {
      await new Promise<void>((ok, fail) => {
        const p = execFile("docker", ["exec", "-i", w.container, "/home/game/run.sh", "token"], {timeout: 15000, signal: installSignal()}, e => e ? fail(e) : ok());
        p.stdin!.on("error", fail).end(token + "\n");
      });
    } catch {
      await cleanup("stop", w.container).catch(() => {});
      throw Error("Steam-Token konnte nicht an den CS:GO-Server übergeben werden.");
    }
  }
  if (action === "stop" && state === "running") await docker("stop", "--time", "90", w.container);
  if (action === "delete") {
    if (!["created", "exited"].includes(state)) throw Error("Server zuerst stoppen.");
    const volume = volumeOf(w);
    if (await docker("volume", "inspect", "--format", `{{index .Labels "${gameLabel(w.game)}"}}`, volume) !== w.owner)
      throw Error("Fremdes Volume.");
    await docker("rm", w.container);
    await docker("volume", "rm", volume);
  }
}
