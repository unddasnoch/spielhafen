import {isX86_64} from "./architecture.ts";
import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync,readdirSync,statSync} from "node:fs";
import {mkdtemp,copyFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {dirname,join,parse,resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {sha} from "../sources/paper.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";

const exec=promisify(execFile);
export const VENICE_LABEL="local.gameserverpanel.venice";
export const VENICE_IMAGE="spielhafen-venice:1";
export const veniceTemplate=parseTemplate(readFileSync("templates/venice-unleashed.yaml","utf8"));
const VU_ZIP_URL="https://veniceunleashed.net/files/vu.zip";
const EA_AGREEMENT="https://www.ea.com/legal/user-agreement";
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","1024","--memory","4g","--cpus","2"];
export type VeniceWorld={owner:string;container:string;name:string;port:number;bf3Path:string;vuSource?:string;exposure?:Exposure};
export type VeniceSecrets={key:Buffer;token:string};
export type VeniceHostFolder={path:string;parent:string|null;bf3:boolean;entries:{name:string;path:string;bf3:boolean}[]};

import {poolCommand} from "./storage-pool.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{
    const {stdout}=await exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
    return stdout.trim();
  }catch(error){
    const e=error as {message?:string;stderr?:string};
    if(args[0]==="build")throw Error("Venice-Unleashed-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    if(args[0]==="create"||args[0]==="start")throw Error("VU-Container konnte nicht erstellt oder gestartet werden. Docker Desktop, freien Speicher und BF3-Spielordner prüfen.");
    throw error;
  }
}
async function cleanup(...args:string[]){return withoutInstallCancellation(()=>docker(...args));}
function missingResource(error:unknown){
  const e=error as {message?:string;stderr?:string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message??""}\n${e.stderr??""}`);
}
async function removeContainer(name:string){try{await cleanup("rm","-f",name);}catch(e){if(!missingResource(e))throw e;}}
async function removeOwnedContainer(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("inspect","--type","container","--format",`{{index .Config.Labels "${VENICE_LABEL}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeOwnedVolume(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("volume","inspect","--format",`{{index .Labels "${VENICE_LABEL}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await cleanup("volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
}
function dockerInput(args:string[],input:Buffer|string,timeout=20000){
  return new Promise<void>((ok,fail)=>{
    const child=spawn("docker",args,{windowsHide:true,stdio:["pipe","ignore","pipe"],timeout,signal:installSignal()});
    let stderr="";
    child.stderr?.on("data",chunk=>{if(stderr.length<2048)stderr+=chunk.toString();});
    child.once("error",fail);
    child.once("close",code=>code===0?ok():fail(Error(`VU-Zugangsdatenübergabe fehlgeschlagen${stderr.trim()?`: ${stderr.trim().slice(0,300)}`:"."}`)));
    child.stdin?.on("error",()=>{});
    child.stdin?.end(input);
  });
}
import {activeVolume} from "./volume-names.ts";
const volumeOf=(w:Pick<VeniceWorld,"owner">)=>activeVolume(`venice-${w.owner}`);

export async function veniceAgreements(){
  const response=await fetch(EA_AGREEMENT,{redirect:"error",signal:timeoutSignal(25000),headers:{"User-Agent":"Spielhafen/0.21 (Venice Unleashed setup)"}});
  if(!response.ok)throw Error("EA-Nutzungsvereinbarung nicht erreichbar. Bitte später erneut versuchen.");
  const html=await response.text();
  const text=html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
    .replace(/<[^>]+>/g," ").replace(/&(?:nbsp|amp|quot|#39|lt|gt);/g," ").replace(/\s+/g," ").trim();
  if(text.length<20000||!/User Agreement/i.test(text))
    throw Error("EA-Nutzungsvereinbarung nicht eindeutig abrufbar. Bitte später erneut versuchen.");
  return [{id:"ea-user-agreement",url:EA_AGREEMENT,label:"EA-Nutzungsvereinbarung",revision:sha(text)}];
}

export function hasBf3Files(folder:string){
  try{
    return readdirSync(folder,{withFileTypes:true}).some(e=>e.name.toLowerCase()==="bf3.exe"&&e.isFile());
  }catch{return false;}
}
export function validateBf3Folder(folder:string){
  if(typeof folder!=="string"||!folder.trim()||folder.length>1000||/[\x00-\x1f]/.test(folder))throw Error("Ungültiger BF3-Spielordner.");
  let resolved:string;
  try{resolved=resolve(folder);}catch{throw Error("Ungültiger BF3-Spielordner.");}
  let stat;
  try{stat=statSync(resolved);}catch{throw Error("Der gewählte BF3-Spielordner ist nicht erreichbar.");}
  if(!stat.isDirectory())throw Error("Der gewählte BF3-Pfad ist kein Ordner.");
  if(!hasBf3Files(resolved))throw Error("Der gewählte Ordner enthält keine bf3.exe. Bitte den Battlefield-3-Installationsordner auswählen.");
  return resolved;
}
export function listHostFolders(input?:string):VeniceHostFolder{
  if(!input){
    if(process.platform==="win32"){
      const system=(process.env.SystemDrive||"C:").slice(0,1).toUpperCase();
      const letters=[system,..."CDEFGHIJKLMNOPQRSTUVWXYZ".split("").filter(l=>l!==system)];
      const entries:{name:string;path:string;bf3:boolean}[]=[];
      for(const letter of letters){
        const p=`${letter}:\\`;
        try{if(statSync(p).isDirectory())entries.push({name:`${letter}:\\`,path:p,bf3:false});}catch{}
      }
      return {path:"",parent:null,bf3:false,entries};
    }
    return listHostDir("/");
  }
  return listHostDir(input);
}
function listHostDir(input:string):VeniceHostFolder{
  let resolved:string;
  try{resolved=resolve(input);}catch{throw Error("Ordnerpfad ist ungültig.");}
  let stat;
  try{stat=statSync(resolved);}catch{throw Error("Ordner ist nicht erreichbar.");}
  if(!stat.isDirectory())throw Error("Der gewählte Pfad ist kein Ordner.");
  const entries=readdirSync(resolved,{withFileTypes:true})
    .filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&!e.name.startsWith("."))
    .slice(0,400)
    .map(e=>{const p=join(resolved,e.name);return {name:e.name,path:p,bf3:hasBf3Files(p)};})
    .sort((a,b)=>a.name.localeCompare(b.name,"de"));
  const root=parse(resolved).root;
  return {path:resolved,parent:resolved===root?null:dirname(resolved),bf3:hasBf3Files(resolved),entries};
}

async function vuRemoteSource(){
  const response=await fetch(VU_ZIP_URL,{method:"HEAD",redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.21 (Venice Unleashed setup)"}});
  const size=Number(response.headers.get("content-length"));
  if(!response.ok||!Number.isSafeInteger(size)||size<1048576||size>157286400)
    throw Error("Offizielles Venice-Unleashed-Paket konnte nicht sicher ermittelt werden.");
  const marker=(response.headers.get("etag")||response.headers.get("last-modified")||"size").replace(/[^A-Za-z0-9._-]/g,"").slice(0,64)||"size";
  return {size,source:`vu-${marker}-${size}`};
}
export async function ensureVeniceImage(progress:(s:string)=>void){
  let remote:{size:number;source:string}|undefined;
  try{remote=await vuRemoteSource();}catch(error){
    const existing=await docker("image","inspect","--format",'{{index .Config.Labels "spielhafen.source"}}',VENICE_IMAGE).catch(()=> "");
    if(existing)return existing;
    throw error;
  }
  const existing=await docker("image","inspect","--format",'{{index .Config.Labels "spielhafen.source"}}',VENICE_IMAGE).catch(()=> "");
  if(existing===remote.source)return remote.source;
  const dir=await mkdtemp(join(tmpdir(),"spielhafen-venice-"));
  try{
    progress("Venice Unleashed · Offizielles Client-Paket laden");
    const response=await fetch(VU_ZIP_URL,{redirect:"error",signal:timeoutSignal(240000),headers:{"User-Agent":"Spielhafen/0.21 (Venice Unleashed setup)"}});
    if(!response.ok)throw Error("Offizielles Venice-Unleashed-Paket nicht erreichbar.");
    const bytes=Buffer.from(await response.arrayBuffer());
    if(bytes.length!==remote.size||bytes.length>157286400)throw Error("Venice-Unleashed-Paket hat eine unerwartete Größe.");
    await writeFile(join(dir,"vu.zip"),bytes);
    await copyFile("images/venice/Dockerfile",join(dir,"Dockerfile"));
    await copyFile("images/venice/run.sh",join(dir,"run.sh"));
    progress("Venice Unleashed · Isoliertes Wine-Image bauen");
    await docker("build","--label",`spielhafen.source=${remote.source}`,"-t",VENICE_IMAGE,dir);
    return remote.source;
  }finally{await rm(dir,{recursive:true,force:true});}
}

async function createContainer(w:VeniceWorld,name=volumeOf(w)){
  const args=["create","--init","--label",`${VENICE_LABEL}=${w.owner}`,"--name",name,...guard,
    "--log-opt","max-size=5m","--log-opt","max-file=2",
    "--tmpfs","/run/spielhafen:rw,noexec,nosuid,nodev,size=1m,uid=1000,gid=1000,mode=0700",
    "-v",`${volumeOf(w)}:/data`,"-v",`${w.bf3Path}:/bf3:ro`];
  for(const p of veniceTemplate.ports)args.push("-p",portMapping(w.port+p.hostOffset,p.container,p.protocol,w.exposure,p.id));
  args.push(VENICE_IMAGE,"start");
  return docker(...args);
}
async function checkPorts(port:number){
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error("Ungültiger VU-Spielport.");
  for(const p of veniceTemplate.ports){
    const host=port+p.hostOffset;
    if(host>65535)throw Error("Der gewählte Grundport überschreitet mit den Folgenden Ports den gültigen Bereich.");
    if(!await portFree(host,p.protocol))throw Error(`${p.protocol.toUpperCase()}-Port ${host} auf einer Netzwerkschnittstelle belegt.`);
  }
}
export async function createVenice(name:string,port:number,bf3Folder:string,progress:(s:string)=>void,owner:string=randomUUID(),exposure?:Exposure){
  const t=veniceTemplate,volume=volumeOf({owner}),bf3Path=validateBf3Folder(bf3Folder);
  const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
  if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
  const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
  if(!isX86_64(arch)||Number(ram)<4294967296)throw Error("Venice Unleashed benötigt hier x86-64 und mindestens 4 GiB Docker-RAM.");
  await checkPorts(port);
  const releaseCleanup=registerInstallCleanup(async()=>{
    await removeOwnedContainer(volume+"-init",owner);
    await removeOwnedContainer(volume,owner);
    await removeOwnedVolume(volume,owner);
  });
  try{
    progress("Venice Unleashed · Docker-Image und Wine-Laufzeit vorbereiten");
    const vuSource=await ensureVeniceImage(progress);
    await docker("volume","create","--label",`${VENICE_LABEL}=${owner}`,volume);
    progress("Venice Unleashed · Freien Speicher prüfen");
    const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",VENICE_IMAGE,"-B1","--output=avail","/data");
    const bytes=Number(free.split("\n").at(-1)),min=Number(t.diskMiB)*1048576;
    if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
      throw Error(`${t.name} benötigt mindestens ${Number(t.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
    progress("Venice Unleashed · Serverinstanz und Standardkonfiguration anlegen");
    const init=await docker("create","--name",volume+"-init","--label",`${VENICE_LABEL}=${owner}`,...guard,"-v",`${volume}:/data`,VENICE_IMAGE,"init");
    try{
      await docker("start",init);
      const {stdout:codeOut}=await exec("docker",["wait",init],{timeout:3600000,windowsHide:true,signal:installSignal()});
      if(codeOut.trim()!=="0"){
        const logs=await cleanup("logs","--tail","30",init).catch(()=>"");
        throw Error(`Venice Unleashed · Standardkonfiguration konnte nicht angelegt werden (Exit ${codeOut.trim()}). ${logs.slice(-200)}`);
      }
    }finally{await cleanup("rm","-f",init);}
    const created:VeniceWorld={owner,container:"",name,port,bf3Path,vuSource,exposure};
    const container=await createContainer(created,volume);
    const result={...created,container};
    releaseCleanup();
    return result;
  }catch(error){
    await removeOwnedContainer(volume,owner).catch(()=>{});
    await removeOwnedContainer(volume+"-init",owner).catch(()=>{});
    await removeOwnedVolume(volume,owner).catch(()=>{});
    throw error;
  }
}
function verifyContainer(c:any,w:VeniceWorld){
  if(c.Id!==w.container||c.Config.Labels[VENICE_LABEL]!==w.owner||
    !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===volumeOf(w)&&m.Destination==="/data")||
    !c.Mounts.some((m:{Destination:string;RW?:boolean})=>m.Destination==="/bf3"&&m.RW===false))
    throw Error("Fremde Serverinstanz oder ungültige BF3-Einbindung.");
}
export async function veniceStatus(w:VeniceWorld){
  const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
  verifyContainer(c,w);
  return String(c.State.Status);
}
export const veniceDisplay=veniceStatus;
export async function veniceState(w:VeniceWorld){
  try{
    const status=await veniceStatus(w),running=status==="running";
    let ready=false,authenticated=false;
    if(running){
      const log=await docker("logs","--tail","160",w.container).catch(()=> "");
      authenticated=/Successfully authenticated server with Zeus/i.test(log);
      ready=/now accepting connections/i.test(log)||/Game successfully registered/i.test(log);
    }
    return {state:status,running,ready,authenticated};
  }catch{return {state:"unknown",running:false,ready:false,authenticated:false};}
}
export async function veniceControl(w:VeniceWorld,action:"start"|"stop"|"delete",secrets?:VeniceSecrets|null){
  const state=await veniceStatus(w);
  if(action==="start"&&state!=="running"){
    if(!secrets?.key?.length)throw Error("VU-Server-Key fehlt. Bitte server.key hochladen.");
    if(!secrets.token||secrets.token.length<16)throw Error("EA-Token fehlt oder ist ungültig. Bitte im VU-Setup oder Tresor speichern.");
    try{validateBf3Folder(w.bf3Path);}catch(error){throw Error(error instanceof Error?error.message:"BF3-Spielordner ist nicht erreichbar.");}
    await docker("start",w.container);
    try{
      await dockerInput(["exec","-i",w.container,"/home/game/run.sh","secret-key"],secrets.key);
      await dockerInput(["exec","-i",w.container,"/home/game/run.sh","secret-token"],secrets.token+"\n");
    }catch(error){
      await cleanup("stop",w.container).catch(()=>{});
      throw Error("VU-Zugangsdaten konnten nicht an den Container übergeben werden. Server gestoppt; Docker-Logs prüfen.");
    }
  }
  if(action==="stop"&&state==="running")await docker("stop","--time","60",w.container);
  if(action==="delete"){
    if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
    const volume=volumeOf(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${VENICE_LABEL}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
    await docker("rm",w.container);
    await docker("volume","rm",volume);
  }
}
export async function changeVeniceExposure(w:VeniceWorld,exposure:Exposure){
  const state=await veniceStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
  if((w.exposure??"local")===exposure)return w;
  for(const p of veniceTemplate.ports)
    if(!await portFree(w.port+p.hostOffset,p.protocol))throw Error(`${p.protocol.toUpperCase()}-Port wird inzwischen verwendet.`);
  const next={...w,exposure,container:""};
  const replacement=await createContainer(next,`${volumeOf(w)}-network`);
  let oldRenamed=false;
  try{
    await docker("rename",w.container,`${volumeOf(w)}-old`);oldRenamed=true;
    await docker("rename",replacement,volumeOf(w));
    await docker("rm",w.container);
    return {...next,container:replacement};
  }catch(e){
    await docker("rm",replacement).catch(()=>{});
    if(oldRenamed)await docker("rename",w.container,volumeOf(w)).catch(()=>{});
    throw e;
  }
}
export async function changeVenicePort(w:VeniceWorld,port:number){
  const state=await veniceStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
  if(port===w.port)return w;
  await checkPorts(port);
  const next={...w,port,container:""};
  const replacement=await createContainer(next,`${volumeOf(w)}-port-${randomUUID().slice(0,8)}`);
  try{await docker("rm",w.container);}
  catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
  return {...next,container:replacement};
}
export async function discardVenice(w:VeniceWorld){
  await withoutInstallCancellation(async()=>{
    const volume=volumeOf(w);
    await veniceStatus(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${VENICE_LABEL}"}}`,volume)!==w.owner)
      throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await cleanup("rm","-f",w.container);
    await cleanup("volume","rm",volume);
  });
}
