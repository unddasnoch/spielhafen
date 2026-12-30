import { execFile,spawn } from "node:child_process";
import { promisify } from "node:util";
import { createConnection,createServer } from "node:net";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type {ResourceSettings} from "./resources.ts";
import { download,sha, type Release } from "../sources/paper.ts";
import {artifact} from "../sources/minecraft.ts";
import {clientJar,downloadItem,verify,type Pack,type Item} from "../sources/packs.ts";
import {inspectArchive} from "../sources/local-pack.ts";
import {mergeConfig} from "../config/merge.ts";
import {mkdir,statfs,readFile,chmod} from "node:fs/promises";
import {dirname} from "node:path";
import { initialProperties,properties } from "../config/properties.ts";
import { paperArgs } from "../templates/paper.ts";
import type { Template } from "../templates/index.ts";
import {portMapping,type Exposure} from "./network.ts";
import {installSignal,nextInstallContainerName,registerInstallCleanup,withoutInstallCancellation} from "./cancellation.ts";

const exec = promisify(execFile);
import {poolCommand,copyPool} from "./storage-pool.ts";
import {storageTask} from "./storage-task.ts";
import {activeVolume} from "./volume-names.ts";
const javaVolume=(i:Instance)=>activeVolume(`panel-${i.owner}`);
async function docker(...args: string[]) {
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  if(args[0]==="run"){
    const name=nextInstallContainerName();
    if(name){args.splice(1,0,"--name",name);registerInstallCleanup(()=>removeContainer(name));}
  }
  const { stdout } = await exec("docker", args, { timeout: 300000, windowsHide: true,maxBuffer:8388608,signal:installSignal() });
  return stdout.trim();
}
async function dockerCleanup(...args:string[]){return withoutInstallCancellation(()=>docker(...args));}
function missingResource(error:unknown){
  const e=error as {message?:string;stderr?:string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message??""}\n${e.stderr??""}`);
}
async function removeContainer(name:string){try{await dockerCleanup("rm","-f",name);}catch(e){if(!missingResource(e))throw e;}}
async function removeOwnedContainer(name:string,owner:string){
  let actual:string;
  try{actual=await dockerCleanup("inspect","--type","container","--format",`{{index .Config.Labels "${label}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeVolume(name:string,owner:string){
  let actual:string;
  try{actual=await dockerCleanup("volume","inspect","--format",`{{index .Labels "${label}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await dockerCleanup("volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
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
export async function ping(port=25565){return (await statusPing(port)).version;}
export function statusPing(port:number): Promise<{version:string;online:number;max:number;names:string[]}> {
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
          resolve({version:response.version.name,online:response.players?.online,max:response.players?.max,
            names:(response.players?.sample??[]).map((p:{name:string})=>p.name).filter((n:string)=>/^\w{1,16}$/.test(n))});
          s.destroy();
        } catch { fail(); }
        return;
      }
    });
  });
}

const label = "local.gameserverpanel.owner";
export type Instance = { owner: string; container: string; release: Release; heap: number;port:number;name:string;exposure?:Exposure;console?:boolean;backup?:string;worldVersion?:string };
export async function inspect(i: Instance) {
  const result = JSON.parse(await docker("inspect","--type","container","--format","{{json .}}",i.container));
  if (result.Id !== i.container || result.Config.Labels[label] !== i.owner ||
      !result.Mounts.some((m:{Name:string;Destination:string})=>m.Name===javaVolume(i)&&m.Destination==="/game"))
    throw Error("Containerzuordnung ungültig. Docker-Konfiguration prüfen.");
  return Boolean(result.State.Running);
}
export async function state(i: Instance) {
  if (!await inspect(i)) return "Gestoppt";
  return await ping(i.port).then(v => `Online · ${v}`, () => "Startet oder antwortet noch nicht");
}
export async function control(i: Instance, action: "start"|"stop"|"restart") {
  if(action!=="stop"&&i.worldVersion&&compare(i.worldVersion,i.release.version)>0)
    throw Error("Die Welt stammt aus einer neueren Version. Passende Version wählen oder Sicherung als eigenen Server öffnen.");
  const running = await inspect(i);
  if (running && action !== "start") await docker("stop","--time","120",i.container);
  if (action !== "stop" && (!running || action === "restart")) await docker("start",i.container);
}
function sourceFile(r:Release){
  return r.loader?"panel-source.jar":"server.jar";
}
export function minecraftArgs(t:Template,i:Instance){
  const args=paperArgs(t,i.heap);
  const r=i.release;
  if(!r.loader)return args;
  if(r.kind==="forge"&&r.java===8)return [...args.slice(0,3),"forge-launch.jar","nogui"];
  const neoLegacy=r.kind==="neoforge"&&r.loader.includes("-");
  if((!neoLegacy&&!/^[\d.]+$/.test(r.loader))||!/^[\d.]+$/.test(r.version))throw Error("Ungültige Loader-Version.");
  if(r.kind==="fabric"||r.kind==="quilt")return [...args.slice(0,3),r.kind==="fabric"?"panel-source.jar":"quilt-server-launch.jar","nogui"];
  const path=r.kind==="forge"?`net/minecraftforge/forge/${r.version}-${r.loader}`:
    neoLegacy?`net/neoforged/forge/${r.loader}`:`net/neoforged/neoforge/${r.loader}`;
  return [...args.slice(0,2),`@libraries/${path}/unix_args.txt`,"nogui"];
}
async function create(t:Template,i:Instance,defaults=false,name=`panel-${i.owner}-${randomUUID().slice(0,8)}`,settings?:ResourceSettings){
  const image=`eclipse-temurin:${i.release.java}-jre`;
  const volume=javaVolume(i);
  const memory=settings===undefined?i.heap+1024:settings.memoryMiB;
  const cpu=settings===undefined?2:settings.cpuCores;
  const args=["create","--name",name,"--label",`${label}=${i.owner}`,
    "--user","1000:1000","--cap-drop","ALL","--security-opt","no-new-privileges"];
  if(memory!==null)args.push("--memory",`${Math.round(memory)}m`);
  if(cpu!==null)args.push("--cpus",String(cpu));
  if(settings?.autoRestart)args.push("--restart","on-failure");
  if(!defaults)args.push("-p",portMapping(i.port,25565,"tcp",i.exposure));
  args.push("-v",`${volume}:/game`,"-w","/game","-e","HOME=/game","--entrypoint","/bin/sh",image,
    "-ec",'rm -f /tmp/panel-input; mkfifo -m 600 /tmp/panel-input; exec "$@" <>/tmp/panel-input',
    "minecraft",...minecraftArgs(t,i),...(defaults&&!fullInit(i.release)?["--initSettings"]:[]));
  return docker(...args);
}
const fullInit=(r:Release)=>r.kind==="neoforge"||r.java===8;
export async function install(t: Template,r: Release,heap: number, step: (s:string)=>void,port=25565,name="Paper",defaults=false,archive?:(raw:string)=>void,exposure?:Exposure): Promise<Instance> {
  paperArgs(t,heap);
  if (heap+1024 > await capacity()) throw Error("Docker hat zu wenig RAM. Heap verkleinern oder Docker mehr Speicher geben.");
  const owner = randomUUID();
  const volume = `panel-${owner}`;
  const image = `eclipse-temurin:${r.java}-jre`;
  const dir = await mkdtemp(join(tmpdir(),"panel-"));
  let container = "";
  const releaseCleanup=registerInstallCleanup(async()=>{await removeOwnedContainer(volume,owner);await removeVolume(volume,owner);});
  try {
    step("Serverdatei herunterladen und prüfen");
    const source=sourceFile(r);
    await writeFile(join(dir,source),await artifact(r));
    await writeFile(join(dir,"eula.txt"),"eula=true\n");
    step("Java-Laufzeit vorbereiten");
    await docker("pull",image);
    await docker("volume","create","--label",`${label}=${owner}`,volume);
    step("Server einrichten");
    container = await create(t,{owner,container,release:r,heap,port,name,exposure},defaults,volume);
    if (!/^[a-f0-9]{64}$/.test(container)) throw Error("Docker lieferte keine Container-ID");
    for (const file of [source,"eula.txt"]) await docker("cp",join(dir,file),`${container}:/game/${file}`);
    await docker("run","--rm","--network","none","-v",`${volume}:/game`,
      "--entrypoint","chown",image,"1000:1000","/game");
    if(r.kind==="quilt"||r.kind==="forge"||r.kind==="neoforge"){
      step("Loader und Bibliotheken installieren");
      const installer=r.kind==="quilt"?["install","server",r.version,r.loader!,"--install-dir=/game","--download-server"]:["--installServer"];
      await docker("run","--rm","--user","1000:1000","--cap-drop","ALL","--security-opt","no-new-privileges",
        "--memory","3g","--cpus","2","-v",`${volume}:/game`,"-w","/game","-e","HOME=/game",
        "--entrypoint","java",image,"-Duser.home=/game","-jar",source,...installer);
      if(r.kind==="forge"&&r.java===8){
        const id=`${r.version}-${r.loader}`;
        await docker("run","--rm","--network","none","--user","1000:1000","-v",`${volume}:/game`,"node:24-alpine","node","-e",`
          const fs=require("fs"),id=process.argv[1];
          const jar=["forge-"+id+".jar","forge-"+id+"-universal.jar"].find(f=>fs.existsSync("/game/"+f));
          if(!jar)throw Error();
          fs.copyFileSync("/game/"+jar,"/game/forge-launch.jar");`,id);
      }
    }
    const instance={owner,container,release:r,heap,port,name,exposure,console:true};
    if(!defaults&&fullInit(r)){
      // These loaders cannot generate defaults without also generating terrain.
      const source=`const fs=require("fs");if(!fs.existsSync("/game/server.properties"))fs.writeFileSync("/game/server.properties","",{flag:"wx",mode:0o600});`;
      if(await storageTask(volume,source,[],"")===undefined)await docker(...helper(instance,true),source);
    }else if(archive){
      step("Standarddateien ohne öffentliche Ports erzeugen");
      const init=await create(t,instance,true,`${volume}-defaults`);
      try{
        const raw=await initialize({...instance,container:init});
        archive(raw);
      }finally{await dockerCleanup("rm","-f",init).catch(()=>{});await dockerCleanup("rm","-f",`${volume}-defaults`);}
    }
    releaseCleanup();
    return instance;
  } catch (e) {
    if (/^[a-f0-9]{64}$/.test(container)) await dockerCleanup("rm","-f",container).catch(()=>{});
    await removeOwnedContainer(volume,owner).catch(()=>{});
    await removeVolume(volume,owner).catch(()=>{});
    throw e;
  } finally { await rm(dir,{recursive:true,force:true}); }
}
async function initialize(tmp:Instance){
  await docker("start",tmp.container);
  if(fullInit(tmp.release)){
    const deadline=Date.now()+180000;
    while(true){
      const log=await docker("logs","--tail","100",tmp.container);
      if(log.includes("Done ("))break;
      if(Date.now()>deadline||!await inspect(tmp))throw Error("Die Standardwelt konnte nicht initialisiert werden.");
      await new Promise(resolve=>setTimeout(resolve,1500));
    }
    await control(tmp,"stop");
  }
  const {stdout}=await exec("docker",["wait",tmp.container],{timeout:150000,windowsHide:true});
  if(stdout.trim()!=="0"&&!(fullInit(tmp.release)&&stdout.trim()==="143"))throw Error("Server konnte keine Standarddateien erzeugen.");
  const {raw,values}=await files(tmp);
  if(!values["max-players"]||!values.difficulty)throw Error("Unvollständige Standarddatei.");
  return raw;
}
export async function generateDefaults(t:Template,r:Release){
  const tmp=await install(t,r,2048,()=>{},0,"Standard",true);
  try{
    return await initialize(tmp);
  }finally{
    await dockerCleanup("rm","-f",tmp.container);
    await dockerCleanup("volume","rm",`panel-${tmp.owner}`);
  }
}

export async function portFor(all:readonly {port:number}[],requested?:number){
  for(let port=requested??25565;port<=(requested??65535);port++){
    if(all.some(i=>i.port===port))continue;
    const free=await new Promise<boolean>(resolve=>{
      const server=createServer();
      server.once("error",()=>resolve(false));
      server.listen(port,"0.0.0.0",()=>server.close(()=>resolve(true)));
    });
    if(free)return port;
  }
  throw Error("Port bereits belegt. Einen anderen Port auswählen.");
}
function input(args:string[],data:string|Buffer){
  return new Promise<void>((resolve,reject)=>{
    const p=spawn("docker",args,{stdio:["pipe","ignore","ignore"],timeout:120000,windowsHide:true,signal:installSignal()});
    p.on("error",reject);
    p.stdin.on("error",reject);
    p.on("close",code=>code===0?resolve():reject(Error("Docker konnte den Vorgang nicht ausführen. Speicher und Serverstatus prüfen.")));
    p.stdin.end(data);
  });
}
function helper(i:Instance,write=false){
  return ["run","--rm","-i","--network","none","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--user","1000:1000","-v",`${javaVolume(i)}:/game${write?"":":ro"}`,"node:24-alpine","node","-e"];
}
type Plan={pack:Pack;files:Item[]};
export async function packSpace(bytes:number){
  const info=await statfs(tmpdir());
  const free=Number(await docker("run","--rm","--network","none","node:24-alpine","node","-e",
    `const f=require("fs").statfsSync("/");console.log(f.bavail*f.bsize)`));
  if(!(Math.min(info.bavail*info.bsize,free)>=bytes))throw Error("Zu wenig Speicher für Pack, Entpacken und Laufzeit.");
}
const modScript=`
const fs=require("fs"),crypto=require("crypto");
const folder=process.argv[1],cmd=process.argv[2]||"list",dir="/game/"+folder;
if(folder!=="mods"&&folder!=="plugins")throw Error("Ungueltiger Mod-Ordner.");
if(fs.existsSync(dir)&&(!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink()))throw Error("Mod-Ordner ist ungueltig.");
const validName=name=>typeof name==="string"&&name.length>=5&&name.length<=224&&name.toLowerCase().endsWith(".jar")&&!name.startsWith(".")&&![...name].some(ch=>ch==="/"||ch==="\\\\"||ch===":"||ch<" ");
const baseName=name=>name.toLowerCase().endsWith(".disabled")?name.slice(0,-9):name;
if(cmd==="list"){
  const entries=fs.existsSync(dir)?fs.readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()&&!f.isSymbolicLink()).map(f=>{
    const logical=baseName(f.name);if(!validName(logical))return null;
    const stat=fs.lstatSync(dir+"/"+f.name);
    return {name:logical,size:stat.size,enabled:!f.name.toLowerCase().endsWith(".disabled")};
  }).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name)):[];
  console.log(JSON.stringify(entries));
}else if(cmd==="add"){
  const name=process.argv[3],expected=process.argv[4];
  if(!validName(name))throw Error("Ungueltiger Dateiname.");
  fs.mkdirSync(dir,{recursive:true});
  if(fs.existsSync(dir+"/"+name)||fs.existsSync(dir+"/"+name+".disabled"))throw Error("Eine Datei mit diesem Namen ist bereits vorhanden.");
  const data=fs.readFileSync(0);
  if(crypto.createHash("sha256").update(data).digest("hex")!==expected)throw Error("Dateiuebertragung beschaedigt.");
  fs.writeFileSync(dir+"/"+name,data,{flag:"wx"});
}else if(cmd==="remove"){
  const name=process.argv[3];if(!validName(name))throw Error("Ungueltiger Dateiname.");
  let removed=false;
  for(const candidate of [name,name+".disabled"]){const file=dir+"/"+candidate;if(fs.existsSync(file)&&fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink()){fs.unlinkSync(file);removed=true;}}
  if(!removed)throw Error("Datei nicht gefunden. Bitte Liste neu laden.");
}else if(cmd==="toggle"){
  const name=process.argv[3],enable=process.argv[4]==="true";if(!validName(name))throw Error("Ungueltiger Dateiname.");
  const from=dir+"/"+name+(enable?".disabled":""),to=dir+"/"+name+(enable?"":".disabled");
  if(!fs.existsSync(from))throw Error(enable?"Datei ist bereits aktiv oder nicht vorhanden.":"Datei ist bereits deaktiviert oder nicht vorhanden.");
  if(fs.existsSync(to))throw Error("Eine Datei mit dem Zielnamen existiert bereits.");
  fs.renameSync(from,to);
}else throw Error("Unbekannte Aktion.");
`;
export type ModEntry={name:string;size:number;enabled:boolean};
export type MinecraftModContext={folder:"mods"|"plugins";projectType:"mod"|"plugin";loaders:string[];gameVersion:string};
export function minecraftModContext(i:Instance):MinecraftModContext{
  const kind=i.release.kind??"paper";
  if(kind==="vanilla")throw Error("Vanilla unterstützt weder Mods noch Plugins.");
  if(kind==="paper"||kind==="purpur")return {folder:"plugins",projectType:"plugin",loaders:["paper","purpur","spigot","bukkit"],gameVersion:i.release.version};
  return {folder:"mods",projectType:"mod",loaders:kind==="quilt"?["quilt","fabric"]:[kind],gameVersion:i.release.version};
}
function dockerInputDetailed(args:string[],data:string|Buffer){
  return new Promise<string>((resolve,reject)=>{
    const p=spawn("docker",args,{stdio:["pipe","pipe","pipe"],timeout:120000,windowsHide:true,signal:installSignal()});
    let stdout="",stderr="";
    p.stdout.on("data",chunk=>{if(stdout.length<65536)stdout+=chunk.toString();});
    p.stderr.on("data",chunk=>{if(stderr.length<8192)stderr+=chunk.toString();});
    p.on("error",reject);
    p.stdin.on("error",()=>{});
    p.on("close",code=>{
      if(code===0)return resolve(stdout);
      const match=/Error: ([^\n]+)/.exec(stderr.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,""));
      reject(Error(match?match[1].trim():"Docker konnte den Vorgang nicht ausführen. Speicher und Serverstatus prüfen."));
    });
    p.stdin.end(data);
  });
}
function validModName(name:string){
  return /^[^/\\:\x00-\x1f]{1,220}\.jar$/i.test(name)&&!name.startsWith(".");
}
export async function mods(i:Instance,name?:string,data?:Buffer):Promise<ModEntry[]>{
  const {folder}=minecraftModContext(i);
  const running=await inspect(i);
  const list=async()=>JSON.parse((running?undefined:await storageTask(javaVolume(i),modScript,[folder,"list"]))??
    await docker(...helper(i),modScript,folder,"list")) as ModEntry[];
  if(!name)return list();
  if(running)throw Error("Server zuerst stoppen.");
  if(data&&folder==="mods"&&await clientJar(data))throw Error("Diese Mod ist nur für Clients vorgesehen.");
  if(!validModName(name)||data&&(data.length<4||data.readUInt32LE(0)!==0x04034b50))throw Error("Ungültige Mod-Datei.");
  const args=[folder,"add",name,data?sha(data):""];
  if(await storageTask(javaVolume(i),modScript,args,data??"")===undefined)
    await dockerInputDetailed([...helper(i,true),modScript,...args],data??"");
  return list();
}
export async function removeMod(i:Instance,name:string){
  const {folder}=minecraftModContext(i);
  if(await inspect(i))throw Error("Server zuerst stoppen.");
  if(!validModName(name))throw Error("Ungültiger Mod-Dateiname.");
  if(await storageTask(javaVolume(i),modScript,[folder,"remove",name],"")===undefined)
    await dockerInputDetailed([...helper(i,true),modScript,folder,"remove",name],"");
}
export async function toggleMod(i:Instance,name:string,enabled:boolean){
  const {folder}=minecraftModContext(i);
  if(await inspect(i))throw Error("Server zuerst stoppen.");
  if(!validModName(name))throw Error("Ungültiger Mod-Dateiname.");
  if(await storageTask(javaVolume(i),modScript,[folder,"toggle",name,enabled?"true":"false"],"")===undefined)
    await dockerInputDetailed([...helper(i,true),modScript,folder,"toggle",name,enabled?"true":"false"],"");
}
export function mergePackText(path:string,old:string,mine:string,next:string){
  if(mine===old)return next;
  const format=path.split(".").at(-1)!.replace(/^yml$/,"yaml");
  try{
    const result=mergeConfig(format,old,mine,next);
    if(!result.conflicts.length)return result.text;
    return mergeConfig(format,old,mine,next,Object.fromEntries(result.conflicts.map(c=>[c.id,"mine" as const]))).text;
  }catch{return mine;}
}
export async function applyPack(i:Instance,p:Plan,uploads:Map<string,Buffer>,progress:(s:string)=>void,runtime?:Instance){
  if(await inspect(i)||runtime&&await inspect(runtime))throw Error("Server zuerst stoppen.");
  const dir=await mkdtemp(join(tmpdir(),"pack-"));
  try{
    if(process.platform!=="win32")await chmod(dir,0o711);
    let done=0;
    const managed:string[]=[];
    for(const f of p.files){
      progress(`Pack-Dateien prüfen und laden: ${++done} / ${p.files.length}`);
      const bytes=f.manual?verify(uploads.get(f.hash)??Buffer.alloc(0),f):await downloadItem(f);
      if(/^mods\/.*\.jar$/i.test(f.path)&&await clientJar(bytes)){
        p.pack.skipped.push(f.path);
        p.pack.count--;
        continue;
      }
      managed.push(f.path);
      const dest=join(dir,f.path);
      await mkdir(dirname(dest),{recursive:true});
      await writeFile(dest,bytes,{flag:"wx"});
    }
    progress("Mods und Konfiguration zusammenführen");
    const args=helper(i,true);
    args.splice(2,0,"-v",`${dir}:/incoming:ro`,...(runtime?["-v",`${activeVolume(`panel-${runtime.owner}`)}:/runtime:ro`]:[]));
    const current=runtime?JSON.parse(await docker(...helper(i),`
      const fs=require("fs"),root="/game/",base=root+".panel-pack/";
      const out=[];
      if(fs.existsSync(base)){
        if(!fs.lstatSync(base).isDirectory())throw Error();
        for(const file of fs.readdirSync(base)){
          if(!/^[a-f0-9]{64}$/.test(file)||!fs.lstatSync(base+file).isFile())continue;
          const [path,old]=JSON.parse(fs.readFileSync(base+file,"utf8"));
          if(!/^(config|defaultconfigs)\\//.test(path)||path.includes(".."))throw Error();
          const dest=root+path;
          if(fs.existsSync(dest)&&fs.realpathSync(dest)===dest&&fs.statSync(dest).isFile()&&fs.statSync(dest).size<=262144)
            out.push([path,old,fs.readFileSync(dest,"utf8")]);
        }
      }console.log(JSON.stringify(out));`)) as string[][]:[];
    const merged:Record<string,string>={};
    for(const [path,old,mine] of current){
      const f=p.files.find(f=>f.path===path);
      if(!f||f.size>262144)continue;
      merged[path]=mergePackText(path,old,mine,await readFile(join(dir,path),"utf8"));
    }
    await input([...args,`
      const fs=require("fs"),crypto=require("crypto"),root="/game/",base=root+".panel-pack";
      const {managed,merged}=JSON.parse(fs.readFileSync(0,"utf8"));
      const journal=[];
      function swap(file,tmp){
        const old=root+".previous-"+crypto.randomUUID();
        let saved=false;
        if(fs.existsSync(file)){
          if(fs.lstatSync(file).isSymbolicLink())throw Error();
          fs.renameSync(file,old);saved=true;
        }
        journal.push({file,old:saved?old:null});
        if(tmp)fs.renameSync(tmp,file);
      }
      function ensure(dir){
        if(dir===root.slice(0,-1))return;
        ensure(require("path").dirname(dir));
        if(!fs.existsSync(dir))fs.mkdirSync(dir);
        if(!fs.lstatSync(dir).isDirectory())throw Error();
      }
      const firstPack=!fs.existsSync(base);
      ensure(base);
      function put(file,bytes){
        const tmp=root+".tmp-"+crypto.randomUUID();
        fs.writeFileSync(tmp,bytes,{flag:"wx"});swap(file,tmp);
      }
      try{
      if(fs.existsSync("/runtime")){
        for(const name of ["libraries","panel-source.jar","quilt-server-launch.jar","server.jar","versions","forge-launch.jar",...fs.readdirSync("/runtime").filter(n=>/^minecraft_server\\.[\\d.]+\\.jar$/.test(n))]){
          const src="/runtime/"+name;
          if(!fs.existsSync(src))continue;
          const tmp=root+".tmp-"+crypto.randomUUID();
          fs.cpSync(src,tmp,{recursive:true,errorOnExist:true,force:false});
          swap(root+name,tmp);
        }
        if(fs.existsSync(base+"/mods.json")){
          if(!fs.lstatSync(base+"/mods.json").isFile())throw Error();
          ensure(root+"mods");
          for(const path of JSON.parse(fs.readFileSync(base+"/mods.json","utf8")))
            if(/^mods\\/[^/]+\\.jar$/i.test(path)&&!managed.includes(path))swap(root+path);
        }
      }
      for(const path of managed){
        const dest=root+path;
        ensure(require("path").dirname(dest));
        const bytes=fs.readFileSync("/incoming/"+path);
        if(/^(config|defaultconfigs)\\//.test(path)&&bytes.length<=262144&&!bytes.includes(0))
          put(base+"/"+crypto.createHash("sha256").update(path).digest("hex"),JSON.stringify([path,bytes.toString()]));
        if(fs.existsSync(dest)&&!path.startsWith("mods/")&&!Object.hasOwn(merged,path)&&!firstPack)continue;
        put(dest,merged[path]??bytes);
      }
      put(base+"/mods.json",JSON.stringify(managed.filter(x=>x.startsWith("mods/"))));
      }catch(error){
        for(const {file,old} of journal.reverse()){
          fs.rmSync(file,{recursive:true,force:true});
          if(old)fs.renameSync(old,file);
        }
        throw error;
      }
      for(const {old} of journal)if(old)fs.rmSync(old,{recursive:true,force:true});`],JSON.stringify({managed,merged}));
  }finally{await rm(dir,{recursive:true,force:true});}
}
export async function applyOverlayZip(i:Instance,bytes:Buffer,progress:(s:string)=>void){
  if(i.release.kind!=="forge"&&i.release.kind!=="neoforge"||!i.release.loader)throw Error("Modpack-Overlay ist nur für Forge- und NeoForge-Server verfügbar.");
  if(await inspect(i))throw Error("Server zuerst stoppen, bevor ein Modpack-Overlay angewendet wird.");
  const {pack,files}=await inspectArchive(bytes,{kind:i.release.kind,mc:i.release.version,pin:i.release.loader});
  await applyPack(i,{pack,files},new Map(),progress);
  return pack;
}
export async function removeOverlay(i:Instance){
  if(i.release.kind!=="forge"&&i.release.kind!=="neoforge")throw Error("Dieser Server ist kein Forge-/NeoForge-Server.");
  if(await inspect(i))throw Error("Server zuerst stoppen, bevor das Modpack-Overlay entfernt wird.");
  await docker(...helper(i,true),`
    const fs=require("fs"),root="/game/",base=root+".panel-pack";
    if(!fs.existsSync(base))process.exit(0);
    const modsFile=base+"/mods.json";
    if(fs.existsSync(modsFile)&&fs.lstatSync(modsFile).isFile()){
      for(const path of JSON.parse(fs.readFileSync(modsFile,"utf8"))){
        if(!/^mods\\/[^/]+\\.jar$/i.test(path)||path.includes(".."))continue;
        const file=root+path;
        if(fs.existsSync(file)&&fs.lstatSync(file).isFile())fs.rmSync(file);
      }
    }
    for(const entry of fs.readdirSync(base)){
      if(!/^[a-f0-9]{64}$/.test(entry))continue;
      const file=base+"/"+entry;
      if(!fs.lstatSync(file).isFile())continue;
      try{
        const [path,old]=JSON.parse(fs.readFileSync(file,"utf8"));
        if(!/^(config|defaultconfigs)\\//.test(path)||path.includes(".."))continue;
        const dest=root+path;
        if(fs.existsSync(dest)&&fs.lstatSync(dest).isFile()&&fs.lstatSync(dest).size<=262144&&fs.readFileSync(dest,"utf8")===old)fs.rmSync(dest);
      }catch{}
    }
    fs.rmSync(base,{recursive:true,force:true});`);
}
export async function packContainer(t:Template,i:Instance,r:Release,settings?:ResourceSettings){
  const next={...i,release:r};
  next.container=await create(t,next,false,undefined,settings);
  return next;
}
const readSource=`
const fs=require("fs"),c=fs.constants;
function read(name){
 const fd=fs.openSync("/game/"+name,c.O_RDONLY|c.O_NOFOLLOW|c.O_NONBLOCK);
 const info=fs.fstatSync(fd);
 if(!info.isFile()||info.nlink!==1||info.size>262144)throw Error();
 return new TextDecoder("utf-8",{fatal:true}).decode(fs.readFileSync(fd));
}`;
export async function files(i:Instance){
  const running=await inspect(i);
  const source=readSource+`
    function names(file){return fs.existsSync("/game/"+file)?JSON.parse(read(file)).map(p=>p.name):[]}
    console.log(JSON.stringify({raw:read("server.properties"),ops:names("ops.json"),whitelist:names("whitelist.json"),bans:names("banned-players.json")}));`;
  const result=(running?undefined:await storageTask(javaVolume(i),source,[]))??await docker(...helper(i),source);
  const data=JSON.parse(result) as {raw:string;ops:string[];whitelist:string[];bans:string[]};
  return {...data,hash:sha(data.raw),values:properties(data.raw).values};
}
async function replace(i:Instance,file:"server.properties"|"server.jar",bytes:Buffer){
  const source=`
    const fs=require("fs"),tmp="/game/.panel-"+require("crypto").randomUUID();
    const data=fs.readFileSync(0);
    if(require("crypto").createHash("sha256").update(data).digest("hex")!==process.argv[2])throw Error();
    fs.writeFileSync(tmp,data,{flag:"wx"});fs.renameSync(tmp,"/game/"+process.argv[1]);`;
  if(process.env.PANEL_STORAGE_ROOT&&await inspect(i))throw Error("Server zuerst stoppen.");
  if(await storageTask(javaVolume(i),source,[file,sha(bytes)],bytes)===undefined)
    await input([...helper(i,true),source,file,sha(bytes)],bytes);
}
export type Backup={name:string;at:number;reason:"manual"|"scheduled"|"upgrade";release:Release;hash:string;worldVersion?:string;sql?:import("./database.ts").SqlBackup};
async function checkBackup(i:Instance,b:Backup){
  if(!b.name.startsWith(`backup-${i.owner}-`)||!/^backup-[a-f0-9-]+$/.test(b.name))throw Error("Fremde Sicherung.");
  const [v]=JSON.parse(await docker("volume","inspect",b.name));
  if(v.Labels[label]!==i.owner)throw Error("Sicherung gehört zu einem anderen Server.");
}
export async function dropBackup(i:Instance,b:Backup){
  await checkBackup(i,b);
  await docker("volume","rm",b.name);
}
async function copyVolume(from:string,to:string){
  if(await copyPool(from,to))return;
  await docker("run","--rm","--network","none","-v",`${from}:/src:ro`,"-v",`${to}:/dst`,
    "node:24-alpine","sh","-ec","cp -a /src/. /dst/ && diff -qr /src /dst");
}
export async function snapshot(i:Instance,reason:Backup["reason"]){
  if(await inspect(i))throw Error("Zum Sichern muss der Server gestoppt sein.");
  const {hash}=await files(i);
  const name=`backup-${i.owner}-${Date.now()}`;
  await docker("volume","create","--label",`${label}=${i.owner}`,name);
  try{
    await copyVolume(javaVolume(i),name);
    return {name,at:Date.now(),reason,release:i.release,hash,worldVersion:i.worldVersion};
  }catch(e){await docker("volume","rm",name).catch(()=>{});throw e;}
}
export async function cloneBackup(t:Template,i:Instance,b:Backup,port:number,settings?:ResourceSettings){
  await checkBackup(i,b);
  const owner=randomUUID(),volume=`panel-${owner}`;
  const next:Instance={owner,container:"",name:i.name.slice(0,34)+" · Kopie",release:b.release,heap:i.heap,port,console:true,worldVersion:b.worldVersion};
  await docker("volume","create","--label",`${label}=${owner}`,volume);
  try{
    await copyVolume(b.name,volume);
    next.container=await create(t,next,false,undefined,settings);
    return next;
  }catch(e){await docker("volume","rm",volume).catch(()=>{});throw e;}
}
export async function rollback(t:Template,i:Instance,b:Backup,settings?:ResourceSettings){
  if(i.release.pack||b.release.pack)throw Error("Modpack-Sicherung als vollständige Kopie wiederherstellen.");
  if((i.release.kind??"paper")!==(b.release.kind??"paper"))throw Error("Sicherung gehört zu einer anderen Serverart.");
  if(await inspect(i))throw Error("Server zuerst stoppen.");
  await checkBackup(i,b);
  const next={...i,release:b.release,worldVersion:i.worldVersion??i.release.version,console:true};
  next.container=await create(t,next,false,undefined,settings);
  try{
    // Both files are staged and verified before either is switched. Never mount a world as a restore target.
    await docker("run","--rm","--network","none","--user","1000:1000","--cap-drop","ALL",
      "-v",`${b.name}:/src:ro`,"-v",`${javaVolume(i)}:/game`,"node:24-alpine","node","-e",`
      const fs=require("fs"),crypto=require("crypto"),id=crypto.randomUUID();
      const stage=[process.argv[3],"server.properties"].map((file,n)=>{
        const path="/src/"+file, dest="/game/"+file, tmp="/game/."+id+n;
        if(!fs.lstatSync(path).isFile()||!fs.lstatSync(dest).isFile())throw Error();
        const data=fs.readFileSync(path);
        if(crypto.createHash("sha256").update(data).digest("hex")!==process.argv[n+1])throw Error();
        fs.writeFileSync(tmp,data,{flag:"wx"});
        fs.copyFileSync(dest,tmp+".old",fs.constants.COPYFILE_EXCL);
        return {tmp,dest};
      });
      try{for(const f of stage)fs.renameSync(f.tmp,f.dest)}
      catch(err){for(const f of stage)fs.renameSync(f.tmp+".old",f.dest);throw err}
      for(const f of stage)fs.unlinkSync(f.tmp+".old");`,b.release.checksums.sha256,b.hash,sourceFile(b.release));
    return next;
  }catch(e){await docker("rm",next.container);throw e;}
}
export async function initializeProperties(i:Instance,changes:Record<string,string>){
  if(await inspect(i))throw Error("Minecraft muss vor der Weltgenerierung gestoppt sein.");
  const before=await files(i);
  const text=fullInit(i.release)?initialProperties(before.raw,changes):properties(before.raw,changes).text;
  if(text!==before.raw)await replace(i,"server.properties",Buffer.from(text));
  const after=await files(i);
  if(after.raw!==text||Object.entries(changes).some(([key,value])=>after.values[key]!==value))
    throw Error("Minecraft-Einstellungen konnten nicht bestätigt werden. Weltstart abgebrochen.");
}
export async function reconfigure(t:Template,i:Instance,next:Instance,changes:Record<string,string>,hash?:string,merge?:{text:string;backup:Backup},settings?:ResourceSettings){
  if(await inspect(i))throw Error("Server zuerst stoppen.");
  paperArgs(t,next.heap);
  if(next.heap+1024>await capacity())throw Error("Docker hat zu wenig RAM.");
  const before=await files(i);
  if(hash && hash!==before.hash)throw Error("Einstellungen geändert. Bitte neu laden.");
  const text=merge?.text??properties(before.raw,changes).text;
  const upgrade=next.release.checksums.sha256!==i.release.checksums.sha256;
  if(upgrade){
    if(compare(next.release.version,i.release.version)<0||next.release.version===i.release.version&&next.release.build<i.release.build)throw Error("Downgrade gesperrt.");
    if(!merge||merge.backup.hash!==before.hash)throw Error("Aktuelle Sicherung und Merge erforderlich.");
    await checkBackup(i,merge.backup);
    next.backup=merge.backup.name;
    next.worldVersion=i.worldVersion??i.release.version;
    await docker("pull",`eclipse-temurin:${next.release.java}-jre`);
  }
  const bytes=upgrade?await download(next.release):null;
  const rebuild=upgrade||i.port!==next.port||i.heap!==next.heap||i.exposure!==next.exposure||!i.console;
  if(rebuild)next.container=await create(t,next,false,undefined,settings);
  try{
    if(text!==before.raw)await replace(i,"server.properties",Buffer.from(text));
    if(bytes)await replace(i,"server.jar",bytes);
  }catch(err){
    if(rebuild)await docker("rm",next.container);
    if(text!==before.raw)await replace(i,"server.properties",Buffer.from(before.raw));
    throw err;
  }
  next.console=true;
  return next;
}
export async function createInstanceContainer(t:Template,i:Instance,settings?:ResourceSettings){
  return create(t,{...i,container:""},false,undefined,settings);
}
/** Aktualisiert eine gestoppte Minecraft-Instanz im vorhandenen Volume (JAR/Loader) und ersetzt den Container. */
export async function updateInstance(t:Template,i:Instance,release:Release,step:(s:string)=>void,settings?:ResourceSettings):Promise<Instance>{
  if(await inspect(i))throw Error("Server zuerst stoppen.");
  const unchanged=release.version===i.release.version&&(release.build??0)===(i.release.build??0)&&
    release.checksums.sha256===i.release.checksums.sha256&&(release.loader??"")===(i.release.loader??"");
  if(unchanged)throw Error("Diese Version ist bereits installiert.");
  const volume=javaVolume(i),image=`eclipse-temurin:${release.java}-jre`,dir=await mkdtemp(join(tmpdir(),"panel-update-"));
  try{
    step("Neue Serverdatei herunterladen und prüfen");
    const source=sourceFile(release);
    await writeFile(join(dir,source),await artifact(release));
    step("Java-Laufzeit vorbereiten");
    await docker("pull",image);
    await docker("cp",join(dir,source),`${i.container}:/game/${source}`);
    if(release.kind==="quilt"||release.kind==="forge"||release.kind==="neoforge"){
      step("Loader und Bibliotheken installieren");
      const installer=release.kind==="quilt"?["install","server",release.version,release.loader!,"--install-dir=/game","--download-server"]:["--installServer"];
      await docker("run","--rm","--user","1000:1000","--cap-drop","ALL","--security-opt","no-new-privileges",
        "--memory","3g","--cpus","2","-v",`${volume}:/game`,"-w","/game","-e","HOME=/game",
        "--entrypoint","java",image,"-Duser.home=/game","-jar",source,...installer);
      if(release.kind==="forge"&&release.java===8){
        const id=`${release.version}-${release.loader}`;
        await docker("run","--rm","--network","none","--user","1000:1000","-v",`${volume}:/game`,"node:24-alpine","node","-e",`
          const fs=require("fs"),id=process.argv[1];
          const jar=["forge-"+id+".jar","forge-"+id+"-universal.jar"].find(f=>fs.existsSync("/game/"+f));
          if(!jar)throw Error();
          fs.copyFileSync("/game/"+jar,"/game/forge-launch.jar");`,id);
      }
    }
    step("Servercontainer aktualisieren");
    const next:Instance={...i,release,console:true};
    const replacement=await create(t,next,false,undefined,settings);
    try{await docker("rm",i.container);}
    catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
    next.container=replacement;
    return next;
  }finally{await rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
export const compare=(a:string,b:string)=>a.localeCompare(b,"en",{numeric:true});
export async function retire(i:Instance,erase=false){
  if(await inspect(i))throw Error("Server zuerst stoppen.");
  const volume=javaVolume(i);
  const v=JSON.parse(await docker("volume","inspect",volume))[0];
  if(v.Labels[label]!==i.owner)throw Error("Volume-Zuordnung ungültig.");
  await docker("rm",i.container);
  if(erase)await docker("volume","rm",volume);
}
export async function discardInstance(i:Instance){
  await withoutInstallCancellation(async()=>{
    await inspect(i);
    const volume=javaVolume(i);
    const [v]=JSON.parse(await docker("volume","inspect",volume));
    if(v.Labels[label]!==i.owner)throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await dockerCleanup("rm","-f",i.container);
    await dockerCleanup("volume","rm",volume);
  });
}
async function tail(i:Instance){
  return (await docker("logs","--tail","100",i.container)).slice(-24000)
    .replace(/^.*(?:password|secret|token|key=).*$/gim,"[vertrauliche Zeile]");
}
export async function consoleOutput(i:Instance){
  const running=await inspect(i);
  return {running,log:await tail(i)};
}
export async function telemetry(i:Instance){
  const {running,log}=await consoleOutput(i);
  if(!running)return {running,log};
  const [stats,ping]=await Promise.all([
    docker("stats","--no-stream","--format","{{json .}}",i.container).then(JSON.parse),
    statusPing(i.port).catch(()=>null)]);
  return {running,log,cpu:stats.CPUPerc,memory:stats.MemUsage,ping};
}
const commands={add:"whitelist add",remove:"whitelist remove",on:"whitelist on",off:"whitelist off",
  op:"op",deop:"deop",ban:"ban",pardon:"pardon",kick:"kick",list:"list"};
export function consoleLine(text:string){
  if(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text))throw Error("Nur ein einzeiliger Befehl ist erlaubt.");
  const line=text.trim().replace(/^\//,"").trim();
  if(!line||Buffer.byteLength(line)>2048)throw Error("Bitte einen Befehl mit höchstens 2048 Bytes eingeben.");
  return line+"\n";
}
export async function sendConsole(i:Instance,text:string){
  const data=consoleLine(text);
  if(!i.console||!await inspect(i))throw Error("Die Konsole ist nicht aktiv. Server starten oder neu starten.");
  await docker("exec",i.container,"test","-p","/tmp/panel-input");
  // Only stdin carries game commands. Never interpolate them into argv or a shell.
  await input(["exec","-i",i.container,"timeout","3","tee","/tmp/panel-input"],data);
}
export async function command(i:Instance,action:string,name:string){
  if(!Object.hasOwn(commands,action)||(!["on","off","list"].includes(action)&&!/^[A-Za-z0-9_]{1,16}$/.test(name)))
    throw Error("Ungültiger Spielername. Bitte 1 bis 16 Zeichen aus A–Z, a–z, Zahlen oder Unterstrichen eingeben.");
  const suffix=["on","off","list"].includes(action)?"":" "+name;
  const line=commands[action as keyof typeof commands]+suffix;
  await sendConsole(i,line);
}

// Paper normalisiert die Datei beim Start. Eigene Kommentarzeilen separat erhalten.
export async function restoreComments(i:Instance,comments:string[]){
  if(!comments.length||await inspect(i))return;
  const {raw}=await files(i);
  const lines=raw.split(/\r?\n/);
  const lost=comments.filter(c=>/^\s*[#!]/.test(c)&&!lines.includes(c));
  if(lost.length)await replace(i,"server.properties",Buffer.from(lost.join("\n")+"\n"+raw));
}
export async function playerList(i:Instance){
  await command(i,"list","");
  await new Promise(resolve=>setTimeout(resolve,450));
  const lines=(await docker("logs","--since","3s","--tail","30",i.container)).split("\n");
  const found=lines.reverse().map(l=>/There are (\d+) of a max of \d+ players online:\s*(.*)$/.exec(l)).find(Boolean);
  if(!found)return null;
  const names=found[2].split(",").map(n=>n.trim()).filter(n=>/^\w{1,16}$/.test(n));
  return names.length===Number(found[1])?names:null;
}
