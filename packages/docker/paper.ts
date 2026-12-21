import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createConnection } from "node:net";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { download, type Release } from "../sources/paper.ts";
import { paperArgs } from "../templates/paper.ts";
import type { Template } from "../templates/index.ts";

const exec = promisify(execFile);
async function docker(...args: string[]) {
  const { stdout } = await exec("docker", args, { timeout: 300000, windowsHide: true });
  return stdout.trim();
}
export async function capacity() {
  try {
    const info = await docker("info","--format","{{.OSType}} {{.MemTotal}}");
    const [os, bytes] = info.split(" ");
    if (os === "linux" && Number(bytes) > 0) return Math.floor(Number(bytes)/1048576);
  } catch { /* reported to UI below */ }
  throw Error("Docker ist nicht erreichbar. Docker Desktop mit Linux-Containern starten und erneut prüfen.");
}

// Java Edition Server List Ping: handshake, status request and JSON status response.
export function ping(port = 25565): Promise<string> {
  return new Promise((resolve,reject) => {
    const s = createConnection(port,"127.0.0.1");
    const fail = () => { s.destroy(); reject(Error("Keine Minecraft-Statusantwort")); };
    s.setTimeout(2500,fail).on("error",fail).on("end",fail);
    s.on("connect",() => s.write(Buffer.from([15,0,0,9,...Buffer.from("localhost"),port>>8,port&255,1,1,0])));
    let data = Buffer.alloc(0);
    s.on("data",chunk => {
      data = Buffer.concat([data,chunk]);
      if (data.length > 1048576) return fail();
      let n=0, shift=0;
      for (let i=0;i<Math.min(4,data.length);i++) {
        n |= (data[i]&127)<<shift;
        shift += 7;
        if (data[i]&128) continue;
        if (data.length < i+1+n) return;
        let pos = i+1;
        if (data[pos++] !== 0) return fail();
        while (data[pos++] & 128) { if (pos > i+6) return fail(); }
        try {
          const response = JSON.parse(data.subarray(pos,i+1+n).toString());
          if (typeof response.version.name !== "string") return fail();
          resolve(response.version.name);
          s.destroy();
        } catch { fail(); }
        return;
      }
    });
  });
}

const label = "local.gameserverpanel.owner";
export type Instance = { owner: string; container: string; release: Release; heap: number };
async function inspect(i: Instance) {
  const result = JSON.parse(await docker("inspect","--type","container","--format","{{json .}}",i.container));
  if (result.Id !== i.container || result.Config.Labels[label] !== i.owner)
    throw Error("Containerzuordnung ungültig. Docker-Konfiguration prüfen.");
  return Boolean(result.State.Running);
}
export async function state(i: Instance) {
  if (!await inspect(i)) return "Gestoppt";
  return await ping().then(v => `Online · ${v}`, () => "Startet oder antwortet noch nicht");
}
export async function control(i: Instance, action: "start"|"stop"|"restart") {
  const running = await inspect(i);
  if (running && action !== "start") await docker("stop","--time","120",i.container);
  if (action !== "stop" && (!running || action === "restart")) await docker("start",i.container);
}
export async function install(t: Template,r: Release,heap: number, step: (s:string)=>void): Promise<Instance> {
  const args = paperArgs(t,heap);
  if (heap+1024 > await capacity()) throw Error("Docker hat zu wenig RAM. Heap verkleinern oder Docker mehr Speicher geben.");
  const owner = randomUUID();
  const volume = `panel-${owner}`;
  const image = `eclipse-temurin:${r.java}-jre`;
  const dir = await mkdtemp(join(tmpdir(),"panel-"));
  let container = "";
  let created = false;
  try {
    step("Paper herunterladen und prüfen");
    await writeFile(join(dir,"server.jar"),await download(r));
    await writeFile(join(dir,"eula.txt"),"eula=true\n");
    step("Java-Laufzeit vorbereiten");
    await docker("pull",image);
    await docker("volume","create","--label",`${label}=${owner}`,volume);
    created = true;
    step("Server einrichten");
    container = await docker("create","--name",volume,"--label",`${label}=${owner}`,
      "--user","1000:1000","--cap-drop","ALL","--security-opt","no-new-privileges",
      "--memory",`${heap+1024}m`,"--cpus","2","-p","127.0.0.1:25565:25565/tcp",
      "-v",`${volume}:/game`,"-w","/game","-e","HOME=/game",image,...args);
    if (!/^[a-f0-9]{64}$/.test(container)) throw Error("Docker lieferte keine Container-ID");
    for (const file of ["server.jar","eula.txt"]) await docker("cp",join(dir,file),`${container}:/game/${file}`);
    await docker("run","--rm","--network","none","-v",`${volume}:/game`,
      "--entrypoint","chown",image,"1000:1000","/game");
    return {owner,container,release:r,heap};
  } catch (e) {
    if (/^[a-f0-9]{64}$/.test(container)) await docker("rm",container).catch(()=>{});
    if (created) await docker("volume","rm",volume).catch(()=>{});
    throw e;
  } finally { await rm(dir,{recursive:true,force:true}); }
}
