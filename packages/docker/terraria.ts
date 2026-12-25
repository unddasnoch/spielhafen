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
export const terrariaTemplate=parseTemplate(readFileSync("templates/terraria.yaml","utf8"));
const SOURCE="https://terraria.org/api/download/pc-dedicated-server/";
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","256","--memory","4g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
export type TerrariaWorld={owner:string;container:string;name:string;port:number;version:string;exposure?:Exposure};

export function parseTerrariaPackage(names:unknown){
  const list=Array.isArray(names)?names.filter((v):v is string=>typeof v==="string"):[];
  const file=list.find(v=>/^terraria-server-\d+\.zip$/.test(v));
  if(!file)throw Error("Terraria hat kein gültiges Serverpaket gemeldet.");
  const digits=/^terraria-server-(\d+)\.zip$/.exec(file)![1];
  if(!digits.startsWith("14")||digits.length<3)throw Error("Terraria-Paketversion ist unbekannt.");
  return {file,version:"1.4."+digits.slice(2).split("").join(".")};
}
export async function terrariaRelease(){
  const response=await fetch("https://terraria.org/api/get/dedicated-servers-names/",{redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.21 (Terraria setup)"}});
  if(!response.ok)throw Error("Offizielle Terraria-Paketliste nicht erreichbar.");
  const release=parseTerrariaPackage(await response.json().catch(()=>null));
  const url=SOURCE+release.file;
  const head=await fetch(url,{method:"HEAD",redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.21 (Terraria setup)"}});
  const size=Number(head.headers.get("content-length"));
  if(!head.ok||!Number.isSafeInteger(size)||size<1048576||size>157286400)
    throw Error("Terraria-Serverpaket konnte nicht sicher ermittelt werden.");
  return {...release,url,size};
}
async function docker(...args:string[]){
  try{
    const {stdout}=await exec2(...args);
    return stdout.trim();
  }catch(error){
    const e=error as {message?:string;stderr?:string};
    if(args[0]==="build")throw Error("Terraria-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    if(args[0]==="create"||args[0]==="start")throw Error("Terraria-Container konnte nicht erstellt werden. Docker Desktop und freien Speicher prüfen.");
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
const volumeOf=(w:Pick<TerrariaWorld,"owner">)=>`terraria-${w.owner}`;
async function createContainer(w:TerrariaWorld,name=volumeOf(w)){
  return docker("create","--label",`${TERRARIA_LABEL}=${w.owner}`,"--name",name,...guard,
    "-v",`${volumeOf(w)}:/data`,"--log-opt","max-size=5m","--log-opt","max-file=2",
    "-p",portMapping(w.port,7777,"tcp",w.exposure),TERRARIA_IMAGE,"start");
}
async function runTerrariaSetup(owner:string,volume:string,release:{version:string;file:string},progress:(s:string)=>void,setupName:string){
  await docker("build","-q","-t",TERRARIA_IMAGE,"images/terraria");
  progress("Terraria · Freien Speicher prüfen");
  const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",TERRARIA_IMAGE,"-B1","--output=avail","/data");
  const bytes=Number(free.split("\n").at(-1)),min=Number(terrariaTemplate.diskMiB)*1048576;
  if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
    throw Error(`Terraria benötigt mindestens ${Number(terrariaTemplate.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
  progress(`Terraria ${release.version} · Offizielles Serverpaket laden und prüfen`);
  const setup=await docker("create","--name",setupName,"--label",`${TERRARIA_LABEL}=${owner}`,...guard,
    "-v",`${volume}:/data`,TERRARIA_IMAGE,"install",release.file);
  try{
    await docker("start",setup);
    const {stdout:codeOut}=await exec2("wait",setup);
    const code=codeOut.trim();
    if(code!=="0"){
      const logs=await cleanup("logs","--tail","40",setup).catch(()=>"");
      const reason=/disk full|no space left/i.test(logs)?"Speicherplatz fehlt"
        :/Ungültiger Terraria-Paketname/.test(logs)?"Paketname ungültig"
        :code==="42"?"Serverdatei oder Archiv ungültig"
        :/Could not resolve|timed out|Failed to connect/i.test(logs)?"Verbindung zu terraria.org unterbrochen"
        :"Installation fehlgeschlagen";
      throw Error(`Terraria · ${reason} (Exit ${code}).`);
    }
  }finally{await cleanup("rm","-f",setup);}
}
export async function createTerraria(name:string,port:number,progress:(s:string)=>void,owner:string=randomUUID(),exposure?:Exposure){
  const t=terrariaTemplate,volume=volumeOf({owner});
  const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
  if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
  const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
  if(arch!=="x86_64"||Number(ram)<2147483648)throw Error("Terraria benötigt hier x86-64 und mindestens 2 GiB Docker-RAM.");
  if(!await portFree(port,"tcp"))throw Error("TCP-Port auf einer Netzwerkschnittstelle belegt.");
  const releaseCleanup=registerInstallCleanup(async()=>{
    await removeOwnedContainer(volume+"-setup",owner);
    await removeOwnedContainer(volume,owner);
    await removeOwnedVolume(volume,owner);
  });
  progress("Terraria · Offizielle Serverversion und Docker-Laufzeit vorbereiten");
  const release=await terrariaRelease();
  await docker("build","-q","-t",TERRARIA_IMAGE,"images/terraria");
  try{
    await docker("volume","create","--label",`${TERRARIA_LABEL}=${owner}`,volume);
    await runTerrariaSetup(owner,volume,release,progress,volume+"-setup");
    progress("Terraria · Servercontainer einrichten");
    const created:TerrariaWorld={owner,container:"",name,port,version:release.version,exposure};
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
export async function terrariaUpdate(w:TerrariaWorld,progress:(s:string)=>void){
  const state=await terrariaStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
  const volume=volumeOf(w);
  if(await docker("volume","inspect","--format",`{{index .Labels "${TERRARIA_LABEL}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
  progress("Terraria · Offizielle Serverversion ermitteln");
  const release=await terrariaRelease();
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
