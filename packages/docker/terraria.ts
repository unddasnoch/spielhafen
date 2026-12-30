import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";

const exec=promisify(execFile);
export const TERRARIA_LABEL="local.gameserverpanel.terraria";
export const TERRARIA_IMAGE="spielhafen-terraria:1";
export const TMODLOADER_IMAGE="spielhafen-terraria-tmodloader:1";
export const TSHOCK_IMAGE="spielhafen-terraria-tshock:1";
export type TerrariaEdition="vanilla"|"tmodloader"|"tshock";
export const terrariaEditionLabel=(edition?:TerrariaEdition)=>edition==="tmodloader"?"Terraria tModLoader":edition==="tshock"?"Terraria TShock":"Terraria";
export const terrariaImage=(w:Pick<TerrariaWorld,"edition">)=>w.edition==="tmodloader"?TMODLOADER_IMAGE:w.edition==="tshock"?TSHOCK_IMAGE:TERRARIA_IMAGE;
export const terrariaTemplate=parseTemplate(readFileSync("templates/terraria.yaml","utf8"));
const SOURCE="https://terraria.org/api/download/pc-dedicated-server/";
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","256","--memory","4g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
export type TerrariaWorld={owner:string;container:string;name:string;port:number;version:string;exposure?:Exposure;/** Fehlt bei Vanilla-Terraria; "tmodloader" oder "tshock" für die eigenen Profile. */edition?:TerrariaEdition};
export type TerrariaRelease={edition:"vanilla";file:string;version:string;url:string;size:number};
export type TmodloaderRelease={edition:"tmodloader";tag:string;version:string;file:"tModLoader.zip";url:string;size:number;sha256:string};
export type TshockRelease={edition:"tshock";tag:string;version:string;terrariaVersion:string;asset:string;url:string;size:number;sha256:string};
export type TerrariaAnyRelease=TerrariaRelease|TmodloaderRelease|TshockRelease;

export function parseTmodloaderRelease(release:unknown):TmodloaderRelease{
  const r=(release&&typeof release==="object"?release:{}) as {tag_name?:unknown;assets?:unknown};
  const tag=typeof r.tag_name==="string"?r.tag_name:"";
  if(!/^v\d{4}\.\d+(?:\.\d+)*$/.test(tag))throw Error("tModLoader hat keine gültige Release-Version gemeldet.");
  const assets=Array.isArray(r.assets)?r.assets:[];
  const asset=assets.find(item=>item&&typeof item==="object"&&(item as {name?:unknown}).name==="tModLoader.zip") as
    {browser_download_url?:unknown;size?:unknown;digest?:unknown}|undefined;
  if(!asset)throw Error("Das tModLoader-Release enthält kein Serverpaket (tModLoader.zip).");
  const url=typeof asset.browser_download_url==="string"?asset.browser_download_url:"";
  if(url!==`https://github.com/tModLoader/tModLoader/releases/download/${tag}/tModLoader.zip`)
    throw Error("Download-Adresse des tModLoader-Pakets ist ungültig.");
  const size=Number(asset.size);
  if(!Number.isSafeInteger(size)||size<1048576||size>262144000)throw Error("tModLoader-Paketgröße ist ungültig.");
  const sha256=/^sha256:([0-9a-f]{64})$/.exec(typeof asset.digest==="string"?asset.digest:"")?.[1];
  if(!sha256)throw Error("Das tModLoader-Paket hat keine Prüfsumme (SHA-256) gemeldet.");
  return {edition:"tmodloader",tag,version:tag.replace(/^v/,""),file:"tModLoader.zip",url,size,sha256};
}
let tmodloaderCache:{at:number;value:TmodloaderRelease}|null=null;
let tshockCache:{at:number;value:TshockRelease}|null=null;
export function parseTshockRelease(release:unknown):TshockRelease{
  const r=(release&&typeof release==="object"?release:{}) as {tag_name?:unknown;assets?:unknown;draft?:unknown;prerelease?:unknown};
  const tag=typeof r.tag_name==="string"?r.tag_name:"";
  if(r.draft||r.prerelease||!/^v\d+\.\d+(?:\.\d+)*$/.test(tag))throw Error("TShock hat keine gültige Release-Version gemeldet.");
  const assets=Array.isArray(r.assets)?r.assets:[];
  const pattern=/^TShock-(\d+(?:\.\d+)*)-for-Terraria-(\d+(?:\.\d+)+)-linux-x64-Release\.zip$/;
  const asset=assets.find(item=>item&&typeof item==="object"&&pattern.test((item as {name?:unknown}).name as string)) as
    {name?:unknown;browser_download_url?:unknown;size?:unknown;digest?:unknown}|undefined;
  if(!asset)throw Error("Das TShock-Release enthält kein Linux-x64-Serverpaket.");
  const name=String(asset.name),match=pattern.exec(name)!;
  if(tag!==`v${match[1]}`||match[1]===""||match[2]==="")throw Error("TShock-Version oder Terraria-Zuordnung ist ungültig.");
  const url=`https://github.com/Pryaxis/TShock/releases/download/${tag}/${name}`;
  if(asset.browser_download_url!==url)throw Error("Download-Adresse des TShock-Pakets ist ungültig.");
  const size=Number(asset.size);
  if(!Number.isSafeInteger(size)||size<1048576||size>268435456)throw Error("TShock-Paketgröße ist ungültig.");
  const sha256=/^sha256:([0-9a-f]{64})$/.exec(typeof asset.digest==="string"?asset.digest:"")?.[1];
  if(!sha256)throw Error("Das TShock-Paket hat keine Prüfsumme (SHA-256) gemeldet.");
  return {edition:"tshock",tag,version:match[1],terrariaVersion:match[2],asset:name,url,size,sha256};
}
export async function tshockRelease(fresh=false):Promise<TshockRelease>{
  if(!fresh&&tshockCache&&Date.now()-tshockCache.at<5*60_000)return tshockCache.value;
  const response=await fetch("https://api.github.com/repos/Pryaxis/TShock/releases/latest",{
    redirect:"error",signal:timeoutSignal(20000),
    headers:{"User-Agent":"Spielhafen/0.59 (TShock setup)",Accept:"application/vnd.github+json"},
  });
  if(!response.ok)throw Error("TShock-Release-Liste auf GitHub nicht erreichbar.");
  const release=parseTshockRelease(await response.json().catch(()=>null));
  tshockCache={at:Date.now(),value:release};
  return release;
}
export async function tmodloaderRelease(fresh=false):Promise<TmodloaderRelease>{
  if(!fresh&&tmodloaderCache&&Date.now()-tmodloaderCache.at<5*60_000)return tmodloaderCache.value;
  const response=await fetch("https://api.github.com/repos/tModLoader/tModLoader/releases/latest",{
    redirect:"error",signal:timeoutSignal(20000),
    headers:{"User-Agent":"Spielhafen/0.49 (tModLoader setup)",Accept:"application/vnd.github+json"},
  });
  if(!response.ok)throw Error("tModLoader-Release-Liste auf GitHub nicht erreichbar.");
  const release=parseTmodloaderRelease(await response.json().catch(()=>null));
  tmodloaderCache={at:Date.now(),value:release};
  return release;
}
async function terrariaReleaseFor(edition:TerrariaEdition,fresh=false){
  return edition==="tmodloader"?await tmodloaderRelease(fresh):edition==="tshock"?await tshockRelease(fresh):await terrariaRelease();
}

export function parseTerrariaPackage(names:unknown){
  const list=Array.isArray(names)?names.filter((v):v is string=>typeof v==="string"):[];
  const file=list.find(v=>/^terraria-server-\d+\.zip$/.test(v));
  if(!file)throw Error("Terraria hat kein gültiges Serverpaket gemeldet.");
  const digits=/^terraria-server-(\d+)\.zip$/.exec(file)![1];
  if(!digits.startsWith("14")||digits.length<3)throw Error("Terraria-Paketversion ist unbekannt.");
  return {file,version:"1.4."+digits.slice(2).split("").join(".")};
}
export async function terrariaRelease():Promise<TerrariaRelease>{
  const response=await fetch("https://terraria.org/api/get/dedicated-servers-names/",{redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.21 (Terraria setup)"}});
  if(!response.ok)throw Error("Offizielle Terraria-Paketliste nicht erreichbar.");
  const release=parseTerrariaPackage(await response.json().catch(()=>null));
  const url=SOURCE+release.file;
  const head=await fetch(url,{method:"HEAD",redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.21 (Terraria setup)"}});
  const size=Number(head.headers.get("content-length"));
  if(!head.ok||!Number.isSafeInteger(size)||size<1048576||size>157286400)
    throw Error("Terraria-Serverpaket konnte nicht sicher ermittelt werden.");
  return {edition:"vanilla",...release,url,size};
}
import {poolCommand} from "./storage-pool.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{
    const {stdout}=await exec2(...args);
    return stdout.trim();
  }catch(error){
    const e=error as {message?:string;stderr?:string};
    if(args[0]==="build")throw Error("Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    if(args[0]==="create"||args[0]==="start")throw Error("Servercontainer konnte nicht erstellt werden. Docker Desktop und freien Speicher prüfen.");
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
  try{actual=await cleanup("inspect","--type","container","--format",`{{index .Config.Labels "${TERRARIA_LABEL}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeOwnedVolume(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("volume","inspect","--format",`{{index .Labels "${TERRARIA_LABEL}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await cleanup("volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
}
import {activeVolume} from "./volume-names.ts";
const volumeOf=(w:Pick<TerrariaWorld,"owner">)=>activeVolume(`terraria-${w.owner}`);
async function createContainer(w:TerrariaWorld,name=volumeOf(w)){
  return docker("create","--label",`${TERRARIA_LABEL}=${w.owner}`,"--name",name,...guard,
    "-v",`${volumeOf(w)}:/data`,"--log-opt","max-size=5m","--log-opt","max-file=2",
    "-p",portMapping(w.port,7777,"tcp",w.exposure),terrariaImage(w),"start");
}
async function runTerrariaSetup(owner:string,volume:string,release:TerrariaAnyRelease,progress:(s:string)=>void,setupName:string){
  const image=terrariaImage({edition:release.edition});
  const label=terrariaEditionLabel(release.edition);
  await docker("build","-q","-t",image,release.edition==="tmodloader"?"images/terraria-tmodloader":release.edition==="tshock"?"images/terraria-tshock":"images/terraria");
  progress(`${label} · Freien Speicher prüfen`);
  const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",image,"-B1","--output=avail","/data");
  const bytes=Number(free.split("\n").at(-1)),min=Number(terrariaTemplate.diskMiB)*1048576;
  if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
    throw Error(`${label} benötigt mindestens ${Number(terrariaTemplate.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
  progress(`${label} ${release.version} · ${release.edition==="tmodloader"?"tModLoader-Paket von GitHub laden und prüfen":release.edition==="tshock"?`TShock-Paket ${release.version} für Terraria ${release.terrariaVersion} von GitHub laden und prüfen`:"Offizielles Serverpaket laden und prüfen"}`);
  const setupArgs=release.edition==="tmodloader"?["install",release.tag,release.sha256]:release.edition==="tshock"?["install",release.tag,release.sha256,release.asset]:["install",release.file];
  const setup=await docker("create","--name",setupName,"--label",`${TERRARIA_LABEL}=${owner}`,...guard,
    "-v",`${volume}:/data`,image,...setupArgs);
  try{
    await docker("start",setup);
    const {stdout:codeOut}=await exec2("wait",setup);
    const code=codeOut.trim();
    if(code!=="0"){
      const logs=await withoutInstallCancellation(async()=>{
        const {stdout,stderr}=await exec2("logs","--tail","40",setup);
        return stdout+"\n"+stderr;
      }).catch(()=>"");
      const reason=/disk full|no space left/i.test(logs)?"Speicherplatz fehlt"
        :/Ungültiger Terraria-Paketname/.test(logs)?"Paketname ungültig"
        :/Prüfsumme des tModLoader-Pakets/.test(logs)?"Prüfsumme des tModLoader-Pakets stimmt nicht"
        :/Prüfsumme des TShock-Pakets/.test(logs)?"Prüfsumme des TShock-Pakets stimmt nicht"
        :/Ungültige TShock-Version/.test(logs)?"TShock-Version oder Paket ungültig"
        :/Ungültige tModLoader-Version/.test(logs)?"tModLoader-Version ungültig"
        :/Plugin-Konflikt/.test(logs)?"Plugin-Konflikt mit dem neuen Paket. ServerPlugins prüfen"
        :/Unvollständiges Update/.test(logs)?"Vorhandene Update-Ordner prüfen"
        :code==="42"?"Serverdatei oder Archiv ungültig"
        :/Could not resolve|timed out|Failed to connect|curl: \(/.test(logs)?`Verbindung zu ${release.edition==="vanilla"?"terraria.org":"GitHub"} unterbrochen`
        :"Installation fehlgeschlagen";
      throw Error(`${label} · ${reason} (Exit ${code}).`);
    }
  }finally{await cleanup("rm","-f",setup);}
}
export async function createTerraria(name:string,port:number,progress:(s:string)=>void,owner:string=randomUUID(),exposure?:Exposure,edition:TerrariaEdition="vanilla"){
  const t=terrariaTemplate,volume=volumeOf({owner});
  const label=terrariaEditionLabel(edition),image=terrariaImage({edition});
  const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
  if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
  const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
  if(arch!=="x86_64"||Number(ram)<2147483648)throw Error(`${label} benötigt hier x86-64 und mindestens 2 GiB Docker-RAM.`);
  if(!await portFree(port,"tcp"))throw Error("TCP-Port auf einer Netzwerkschnittstelle belegt.");
  const releaseCleanup=registerInstallCleanup(async()=>{
    await removeOwnedContainer(volume+"-setup",owner);
    await removeOwnedContainer(volume,owner);
    await removeOwnedVolume(volume,owner);
  });
  progress(`${label} · ${edition==="tmodloader"?"tModLoader-Version":edition==="tshock"?"TShock-Version und Terraria-Kompatibilität":"Offizielle Serverversion"} und Docker-Laufzeit vorbereiten`);
  const release=await terrariaReleaseFor(edition);
  try{
    await docker("volume","create","--label",`${TERRARIA_LABEL}=${owner}`,volume);
    await runTerrariaSetup(owner,volume,release,progress,volume+"-setup");
    progress(`${label} · Servercontainer einrichten`);
    const created:TerrariaWorld={owner,container:"",name,port,version:release.version,exposure,...(edition!=="vanilla"?{edition}:{})};
    const container=await createContainer(created,volume);
    const result={...created,container};
    releaseCleanup();
    return result;
  }catch(error){
    await removeOwnedContainer(volume,owner).catch(()=>{});
    await removeOwnedContainer(volume+"-setup",owner).catch(()=>{});
    await removeOwnedVolume(volume,owner).catch(()=>{});
    throw error;
  }
}
export function verifyUpdateVersion(expected:string|undefined,available:string){
  if(expected!==undefined&&expected!==available)
    throw Error("Die angebotene Terraria-Version hat sich geändert. Updates erneut prüfen.");
}
export async function terrariaUpdate(w:TerrariaWorld,progress:(s:string)=>void,expected?:string){
  const state=await terrariaStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
  const volume=volumeOf(w);
  if(await docker("volume","inspect","--format",`{{index .Labels "${TERRARIA_LABEL}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
  const edition:TerrariaEdition=w.edition==="tmodloader"?"tmodloader":w.edition==="tshock"?"tshock":"vanilla";
  progress(`${terrariaEditionLabel(edition)} · ${edition==="tmodloader"?"tModLoader-Version":edition==="tshock"?"TShock-Version":"Offizielle Serverversion"} ermitteln`);
  const release=await terrariaReleaseFor(edition,true);
  verifyUpdateVersion(expected,release.version);
  await runTerrariaSetup(w.owner,volume,release,progress,`${volume}-update-${randomUUID().slice(0,8)}`);
  return {...w,version:release.version};
}
export async function terrariaStatus(w:TerrariaWorld){
  const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
  if(c.Id!==w.container||c.Config.Labels[TERRARIA_LABEL]!==w.owner||
    !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===volumeOf(w)&&m.Destination==="/data"))
    throw Error("Fremde Serverinstanz.");
  return String(c.State.Status);
}
export const terrariaDisplay=terrariaStatus;
export function terrariaListening(table:string){
  return table.split(/\r?\n/).some(line=>/^\s*\d+:\s+(?:0{8}|0{32}):1E61\s+\S+\s+0A\b/i.test(line));
}
export function worldProgress(raw:string){
  // The first percentage describes the world, the second the current task.
  const lines=raw.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").split(/[\r\n]/).filter(s=>s.trim());
  const match=/^\s*(\d{1,3}(?:[.,]\d+)?)%\s*-\s*.+\s*-\s*\d{1,3}(?:[.,]\d+)?%\s*$/.exec(lines.at(-1)??"");
  if(!match)return;
  const value=Number(match[1].replace(",","."));
  return value<=100?value:undefined;
}
export async function terrariaOverview(w:TerrariaWorld){
  const state=await terrariaStatus(w);
  if(state!=="running")return {state,listening:undefined,generation:undefined};
  // Only inspect the verified game container. An open socket does not prove a client can join.
  const listening=await exec("docker",["exec",w.container,"cat","/proc/net/tcp","/proc/net/tcp6"],
    {timeout:3000,windowsHide:true,maxBuffer:524288}).then(({stdout})=>terrariaListening(stdout)).catch(()=>undefined);
  const generation=listening===false?await exec("docker",["logs","--since","10s","--tail","4",w.container],
    {timeout:2000,windowsHide:true,maxBuffer:65536}).then(({stdout})=>worldProgress(stdout)).catch(()=>undefined):undefined;
  return {state,listening,generation};
}
export async function terrariaControl(w:TerrariaWorld,action:"start"|"stop"|"delete"){
  const state=await terrariaStatus(w);
  if(action==="start"&&state!=="running")await docker("start",w.container);
  if(action==="stop"&&state==="running")await docker("stop","--time","90",w.container);
  if(action==="delete"){
    if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
    const volume=volumeOf(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${TERRARIA_LABEL}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
    await docker("rm",w.container);
    await docker("volume","rm",volume);
  }
}
export async function changeTerrariaExposure(w:TerrariaWorld,exposure:Exposure){
  const state=await terrariaStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
  if((w.exposure??"local")===exposure)return w;
  if(!await portFree(w.port,"tcp"))throw Error("TCP-Port wird inzwischen verwendet.");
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
export async function changeTerrariaPort(w:TerrariaWorld,port:number){
  const state=await terrariaStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
  if(port===w.port)return w;
  if(!await portFree(port,"tcp"))throw Error(`Terraria-TCP-Port ${port} ist belegt.`);
  const next={...w,port,container:""};
  const replacement=await createContainer(next,`${volumeOf(w)}-port-${randomUUID().slice(0,8)}`);
  try{await docker("rm",w.container);}
  catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
  return {...next,container:replacement};
}
export async function discardTerraria(w:TerrariaWorld){
  await withoutInstallCancellation(async()=>{
    const volume=volumeOf(w);
    await terrariaStatus(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${TERRARIA_LABEL}"}}`,volume)!==w.owner)
      throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await cleanup("rm","-f",w.container);
    await cleanup("volume","rm",volume);
  });
}
