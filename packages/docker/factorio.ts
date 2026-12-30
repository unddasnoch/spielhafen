import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {sha} from "../sources/paper.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";
import {pageAgreement} from "./agreements.ts";
import type {DirectAdapter,DirectVersion,DirectWorld} from "./direct.ts";
import {compareVersions} from "./versions.ts";

const exec=promisify(execFile);
const LABEL="local.gameserverpanel.factorio";
export const FACTORIO_IMAGE="spielhafen-factorio:1";
const template=parseTemplate(readFileSync("templates/factorio.yaml","utf8"));
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","256","--memory","4g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
import {poolCommand} from "./storage-pool.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{return (await exec2(...args)).stdout.trim();}
  catch(error){
    if(args[0]==="build")throw Error("Factorio-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    if(args[0]==="create"||args[0]==="start")throw Error("Factorio-Container konnte nicht erstellt oder gestartet werden. Docker Desktop und freien Speicher prüfen.");
    throw error;
  }
}
const cleanup=(...args:string[])=>withoutInstallCancellation(()=>docker(...args));
function missingResource(error:unknown){
  const e=error as {message?:string;stderr?:string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message??""}\n${e.stderr??""}`);
}
async function removeContainer(name:string){try{await cleanup("rm","-f",name);}catch(e){if(!missingResource(e))throw e;}}
async function removeOwnedContainer(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("inspect","--type","container","--format",`{{index .Config.Labels "${LABEL}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeOwnedVolume(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await cleanup("volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
}
import {activeVolume} from "./volume-names.ts";
const volumeOf=(w:Pick<DirectWorld,"owner">)=>activeVolume(`factorio-${w.owner}`);
async function createContainer(w:DirectWorld,name=volumeOf(w)){
  return docker("create","--label",`${LABEL}=${w.owner}`,"--name",name,...guard,
    "-v",`${volumeOf(w)}:/data`,"--log-opt","max-size=5m","--log-opt","max-file=2",
    "-p",portMapping(w.port,34197,"udp",w.exposure),FACTORIO_IMAGE,"start");
}
export async function factorioVersions():Promise<DirectVersion[]>{
  const response=await fetch("https://factorio.com/api/latest-releases",{redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.23 (Factorio setup)"}});
  if(!response.ok)throw Error("Offizielle Factorio-Versionsliste nicht erreichbar.");
  const data=await response.json().catch(()=>null) as {stable?:{headless?:string};experimental?:{headless?:string}}|null;
  const versions:DirectVersion[]=[];
  for(const [id,label] of [["stable","Stable"],["experimental","Experimental"]] as const){
    const version=data?.[id]?.headless;
    if(typeof version!=="string"||!/^\d+\.\d+\.\d+$/.test(version))throw Error("Factorio hat keine gültige Headless-Version gemeldet.");
    versions.push({id,label:`${label} ${version}`,version});
  }
  return versions;
}
async function runFactorioSetup(owner:string,volume:string,channel:string,version:string,progress:(s:string)=>void,setupName:string){
  await docker("build","-q","-t",FACTORIO_IMAGE,"images/factorio");
  progress("Factorio · Freien Speicher prüfen");
  const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",FACTORIO_IMAGE,"-B1","--output=avail","/data");
  const bytes=Number(free.split("\n").at(-1)),min=Number(template.diskMiB)*1048576;
  if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
    throw Error(`Factorio benötigt mindestens ${Number(template.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
  progress(`Factorio ${version} · Offizielles Headless-Paket laden und prüfen`);
  const setup=await docker("create","--name",setupName,"--label",`${LABEL}=${owner}`,...guard,
    "-v",`${volume}:/data`,FACTORIO_IMAGE,"install",channel);
  try{
    await docker("start",setup);
    const {stdout:codeOut}=await exec2("wait",setup);
    const code=codeOut.trim();
    if(code!=="0"){
      const logs=await cleanup("logs","--tail","40",setup).catch(()=>"");
      const reason=/no space left|disk full/i.test(logs)?"Speicherplatz fehlt"
        :code==="42"?"Serverdatei oder Archiv ungültig"
        :/Could not resolve|timed out|Failed to connect/i.test(logs)?"Verbindung zum Download unterbrochen"
        :"Installation fehlgeschlagen";
      throw Error(`Factorio · ${reason} (Exit ${code}).`);
    }
  }finally{await cleanup("rm","-f",setup);}
}
export const factorioAdapter:DirectAdapter={
  id:"factorio",label:"Factorio",brand:"factorio",template,image:FACTORIO_IMAGE,
  versions:factorioVersions,
  terms:async()=>[await pageAgreement("https://factorio.com/terms-of-service","factorio","Factorio-Nutzungsbedingungen",["Terms of Service","Factorio"])],
  async create(input,progress,owner=randomUUID(),exposure?:Exposure){
    const channel=input.versionId==="experimental"?"experimental":"stable";
    const versions=await factorioVersions();
    const selected=versions.find(v=>v.id===channel);
    if(!selected)throw Error("Gewählte Factorio-Version ist nicht verfügbar.");
    const port=input.port,volume=volumeOf({owner});
    const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
    if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
    const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
    if(!isX86_64(arch)||Number(ram)<2147483648)throw Error("Factorio benötigt hier x86-64 und mindestens 2 GiB Docker-RAM.");
    if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
    const releaseCleanup=registerInstallCleanup(async()=>{
      await removeOwnedContainer(volume+"-setup",owner);
      await removeOwnedContainer(volume,owner);
      await removeOwnedVolume(volume,owner);
    });
    progress("Factorio · Docker-Laufzeit vorbereiten");
    try{
      await docker("volume","create","--label",`${LABEL}=${owner}`,volume);
      await runFactorioSetup(owner,volume,channel,selected.version,progress,volume+"-setup");
      progress("Factorio · Servercontainer einrichten");
      const created:DirectWorld={owner,container:"",name:input.name,port,version:selected.version,versionId:channel,exposure};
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
  },
  async status(w){
    const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
    if(c.Id!==w.container||c.Config.Labels[LABEL]!==w.owner||
      !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===volumeOf(w)&&m.Destination==="/data"))
      throw Error("Fremde Serverinstanz.");
    return String(c.State.Status);
  },
  async control(w,action){
    const state=await factorioAdapter.status(w);
    if(action==="start"&&state!=="running")await docker("start",w.container);
    if(action==="stop"&&state==="running")await docker("stop","--time","90",w.container);
    if(action==="delete"){
      if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
      const volume=volumeOf(w);
      if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
      await docker("rm",w.container);
      await docker("volume","rm",volume);
    }
  },
  async changeExposure(w,exposure){
    const state=await factorioAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    if((w.exposure??"local")===exposure)return w;
    if(!await portFree(w.port,"udp"))throw Error("UDP-Port wird inzwischen verwendet.");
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
  },
  async changePort(w,port){
    const state=await factorioAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
    if(port===w.port)return w;
    if(!await portFree(port,"udp"))throw Error(`Factorio-UDP-Port ${port} ist belegt.`);
    const next={...w,port,container:""};
    const replacement=await createContainer(next,`${volumeOf(w)}-port-${randomUUID().slice(0,8)}`);
    try{await docker("rm",w.container);}
    catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
    return {...next,container:replacement};
  },
  async discard(w){
    await withoutInstallCancellation(async()=>{
      const volume=volumeOf(w);
      await factorioAdapter.status(w);
      if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)
        throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
      await cleanup("rm","-f",w.container);
      await cleanup("volume","rm",volume);
    });
  },
  async checkUpdate(w){
    const channel=w.versionId==="experimental"?"experimental":"stable";
    const remote=(await factorioVersions()).find(v=>v.id===channel);
    if(!remote)throw Error("Gewählte Factorio-Version ist nicht verfügbar.");
    return {available:compareVersions(remote.version,w.version)>0,current:w.version,latest:remote.version,canUpdate:true,
      detail:`Kanal: ${channel==="experimental"?"Experimental":"Stable"}. Konfiguration, Karte und Spielstände bleiben beim Update erhalten.`};
  },
  async update(w,progress){
    const state=await factorioAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    const volume=volumeOf(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
    const channel=w.versionId==="experimental"?"experimental":"stable";
    const selected=(await factorioVersions()).find(v=>v.id===channel);
    if(!selected)throw Error("Gewählte Factorio-Version ist nicht verfügbar.");
    await runFactorioSetup(w.owner,volume,channel,selected.version,progress,`${volume}-update-${randomUUID().slice(0,8)}`);
    return {...w,version:selected.version,versionId:channel};
  }
};
