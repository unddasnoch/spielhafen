import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,withoutInstallCancellation} from "./cancellation.ts";
import {pageAgreement} from "./agreements.ts";
import type {DirectAdapter,DirectVersion,DirectWorld} from "./direct.ts";
import {fetchSteamBuilds,formatSteamCheck,readSteamBuilds} from "./updates.ts";

const exec=promisify(execFile);
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","512","--memory","4g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
const ID="cod-bo3",LABEL="Call of Duty: Black Ops III",LABEL_KEY="local.gameserverpanel.cod-bo3",IMAGE="spielhafen-cod-bo3:1",APP_ID=545990;
const STEAM_AGREEMENT={url:"https://store.steampowered.com/subscriber_agreement/?l=german",id:"steam",label:"Steam-Nutzungsvertrag",words:["ABONNEMENTVEREINBARUNG","Steam"]};
export const COD_BO3_VERSION_ID="steam";
export const codBo3Template=parseTemplate(readFileSync(`templates/${ID}.yaml`,"utf8"));

import {poolCommand} from "./storage-pool.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{return (await exec2(...args)).stdout.trim();}
  catch(error){
    if(args[0]==="build")throw Error(`${LABEL}-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.`);
    if(args[0]==="create"||args[0]==="start")throw Error(`${LABEL}-Container konnte nicht erstellt oder gestartet werden. Docker Desktop und freien Speicher prüfen.`);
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
  try{actual=await cleanup("inspect","--type","container","--format",`{{index .Config.Labels "${LABEL_KEY}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeOwnedVolume(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("volume","inspect","--format",`{{index .Labels "${LABEL_KEY}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await cleanup("volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
}
import {activeVolume} from "./volume-names.ts";
const volumeOf=(w:Pick<DirectWorld,"owner">)=>activeVolume(`${ID}-${w.owner}`);
const buildLabel=(build:string|null|undefined)=>build?`Build ${build}`:"Build unbekannt";
async function installedBuild(volume:string){
  try{return (await readSteamBuilds([{key:"bo3",volume,appId:APP_ID}]))["bo3"]??null;}catch{return null;}
}
async function createContainer(w:DirectWorld,name=volumeOf(w)){
  return docker("create","--label",`${LABEL_KEY}=${w.owner}`,"--name",name,...guard,
    "-v",`${volumeOf(w)}:/data`,"--log-opt","max-size=5m","--log-opt","max-file=2",
    "-p",portMapping(w.port,27017,"udp",w.exposure),IMAGE,"start");
}
async function runSetup(owner:string,volume:string,progress:(s:string)=>void,setupName:string){
  await docker("build","-q","-t",IMAGE,"images/cod-bo3");
  progress(`${LABEL} · Freien Speicher prüfen`);
  const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",IMAGE,"-B1","--output=avail","/data");
  const bytes=Number(free.split("\n").at(-1)),min=Number(codBo3Template.diskMiB)*1048576;
  if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
    throw Error(`${LABEL} benötigt mindestens ${Number(codBo3Template.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
  progress(`${LABEL} · Offizielles Serverpaket über SteamCMD laden (ca. 3,9 GB)`);
  const setup=await docker("create","--name",setupName,"--label",`${LABEL_KEY}=${owner}`,...guard,
    "-v",`${volume}:/data`,IMAGE,"install");
  try{
    await docker("start",setup);
    const {stdout:codeOut}=await exec2("wait",setup);
    const code=codeOut.trim();
    if(code!=="0"){
      const logs=await cleanup("logs","--tail","60",setup).catch(()=>"");
      const lastLine=logs.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).at(-1)?.slice(0,160);
      const reason=/no space left|disk full/i.test(logs)?"Speicherplatz fehlt"
        :code==="43"?"SteamCMD-Download fehlgeschlagen"
        :code==="41"?"Serverdatei fehlt nach der Installation"
        :code==="42"?"Serverdaten unvollständig"
        :/Could not resolve|timed out|Failed to connect|Timeout/i.test(logs)?"Verbindung zu Steam unterbrochen"
        :`Installation fehlgeschlagen${lastLine?`: ${lastLine}`:""}`;
      throw Error(`${LABEL} · ${reason} (Exit ${code}).`);
    }
  }finally{await cleanup("rm","-f",setup);}
}

export const codBo3Adapter:DirectAdapter={
  id:ID,label:LABEL,brand:"cod-bo3",template:codBo3Template,image:IMAGE,
  async versions():Promise<DirectVersion[]>{
    return [{id:COD_BO3_VERSION_ID,label:"Aktuellster Steam-Build (wird bei der Installation geladen)",version:"Steam"}];
  },
  terms:async()=>[await pageAgreement(STEAM_AGREEMENT.url,STEAM_AGREEMENT.id,STEAM_AGREEMENT.label,STEAM_AGREEMENT.words)],
  async create(input,progress,owner=randomUUID(),exposure?:Exposure){
    if(input.versionId&&input.versionId!==COD_BO3_VERSION_ID)throw Error("Gewählte Version ist nicht verfügbar.");
    const port=input.port,volume=volumeOf({owner});
    const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
    if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
    const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
    if(!isX86_64(arch)||Number(ram)<4294967296)throw Error(`${LABEL} benötigt hier x86-64 und mindestens 4 GiB Docker-RAM.`);
    if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
    const releaseCleanup=registerInstallCleanup(async()=>{
      await removeOwnedContainer(volume+"-setup",owner);
      await removeOwnedContainer(volume,owner);
      await removeOwnedVolume(volume,owner);
    });
    progress(`${LABEL} · Docker-Laufzeit vorbereiten`);
    try{
      await docker("volume","create","--label",`${LABEL_KEY}=${owner}`,volume);
      await runSetup(owner,volume,progress,volume+"-setup");
      progress(`${LABEL} · Servercontainer einrichten`);
      const version=buildLabel(await installedBuild(volume));
      const created:DirectWorld={owner,container:"",name:input.name,port,version,exposure};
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
    if(c.Id!==w.container||c.Config.Labels[LABEL_KEY]!==w.owner||
      !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===volumeOf(w)&&m.Destination==="/data"))
      throw Error("Fremde Serverinstanz.");
    return String(c.State.Status);
  },
  async control(w,action){
    const state=await codBo3Adapter.status(w);
    if(action==="start"&&state!=="running")await docker("start",w.container);
    if(action==="stop"&&state==="running")await docker("stop","--time","90",w.container);
    if(action==="delete"){
      if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
      const volume=volumeOf(w);
      if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL_KEY}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
      await docker("rm",w.container);
      await docker("volume","rm",volume);
    }
  },
  async changeExposure(w,exposure){
    const state=await codBo3Adapter.status(w);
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
    const state=await codBo3Adapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
    if(port===w.port)return w;
    if(!await portFree(port,"udp"))throw Error(`${LABEL}-UDP-Port ${port} ist belegt.`);
    const next={...w,port,container:""};
    const replacement=await createContainer(next,`${volumeOf(w)}-port-${randomUUID().slice(0,8)}`);
    try{await docker("rm",w.container);}
    catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
    return {...next,container:replacement};
  },
  async discard(w){
    await withoutInstallCancellation(async()=>{
      const volume=volumeOf(w);
      await codBo3Adapter.status(w);
      if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL_KEY}"}}`,volume)!==w.owner)
        throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
      await cleanup("rm","-f",w.container);
      await cleanup("volume","rm",volume);
    });
  },
  async checkUpdate(w){
    const installed=/^Build (\d+)$/.exec(w.version)?.[1]??null;
    try{
      const builds=await fetchSteamBuilds([APP_ID]);
      return formatSteamCheck(LABEL,installed,builds[APP_ID]??null);
    }catch(error){
      return formatSteamCheck(LABEL,installed,null,`SteamCMD-Abfrage fehlgeschlagen: ${error instanceof Error?error.message:String(error)}`);
    }
  },
  async update(w,progress){
    const state=await codBo3Adapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    const volume=volumeOf(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL_KEY}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
    await runSetup(w.owner,volume,progress,`${volume}-update-${randomUUID().slice(0,8)}`);
    return {...w,version:buildLabel(await installedBuild(volume)),versionId:undefined};
  }
};
