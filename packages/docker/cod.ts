import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate,type Template} from "../templates/index.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,withoutInstallCancellation} from "./cancellation.ts";
import {pageAgreement} from "./agreements.ts";
import type {DirectAdapter,DirectVersion,DirectWorld} from "./direct.ts";
import {compareVersions} from "./versions.ts";

const exec=promisify(execFile);
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","256","--memory","4g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
const ACTIVISION_TERMS={url:"https://www.activision.com/legal/terms-of-use",id:"activision",label:"Activision-Nutzungsbedingungen",words:["Activision","Terms of Use"]};

export const COD_PROFILE_IDS=["cod","cod-uo","cod2","cod4x","cod-waw"] as const;
export type CodProfileId=typeof COD_PROFILE_IDS[number];
type CodProfileDef={id:CodProfileId;label:string;brand:string;release:string;packageDate:string};
/** Panelweit gepinnte LinuxGSM-Serverpakete (server-only Vollpakete, MD5 im Image-Skript geprüft). */
export const COD_PROFILES:Record<CodProfileId,CodProfileDef>={
  cod:{id:"cod",label:"Call of Duty",brand:"cod",release:"1.5b",packageDate:"2026-11-02"},
  "cod-uo":{id:"cod-uo",label:"Call of Duty: United Offensive",brand:"cod-uo",release:"1.51b",packageDate:"2026-11-02"},
  cod2:{id:"cod2",label:"Call of Duty 2",brand:"cod2",release:"1.3",packageDate:"2026-11-01"},
  cod4x:{id:"cod4x",label:"Call of Duty 4: Modern Warfare",brand:"cod4x",release:"21.2",packageDate:"2026-11-02"},
  "cod-waw":{id:"cod-waw",label:"Call of Duty: World at War",brand:"cod-waw",release:"1.7",packageDate:"2026-11-01"}
};
export function codVersion(id:CodProfileId){
  return COD_PROFILES[id].release;
}
export const COD_VERSION_ID="linuxgsm";
export const codImages:Record<CodProfileId,string>={
  cod:"spielhafen-cod:1","cod-uo":"spielhafen-cod-uo:1",cod2:"spielhafen-cod2:1",cod4x:"spielhafen-cod4x:1","cod-waw":"spielhafen-cod-waw:1"
};
export const COD_CONSOLE_FIFO="/tmp/cod-console";

function label(id:CodProfileId){return `local.gameserverpanel.${id}`;}
import {poolCommand} from "./storage-pool.ts";
async function docker(id:CodProfileId,...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  const name=COD_PROFILES[id].label;
  try{return (await exec2(...args)).stdout.trim();}
  catch(error){
    if(args[0]==="build")throw Error(`${name}-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.`);
    if(args[0]==="create"||args[0]==="start")throw Error(`${name}-Container konnte nicht erstellt oder gestartet werden. Docker Desktop und freien Speicher prüfen.`);
    throw error;
  }
}
const cleanup=(id:CodProfileId,...args:string[])=>withoutInstallCancellation(()=>docker(id,...args));
function missingResource(error:unknown){
  const e=error as {message?:string;stderr?:string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message??""}\n${e.stderr??""}`);
}
async function removeContainer(id:CodProfileId,name:string){try{await cleanup(id,"rm","-f",name);}catch(e){if(!missingResource(e))throw e;}}
async function removeOwnedContainer(id:CodProfileId,name:string,owner:string){
  let actual:string;
  try{actual=await cleanup(id,"inspect","--type","container","--format",`{{index .Config.Labels "${label(id)}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(id,name);
}
async function removeOwnedVolume(id:CodProfileId,name:string,owner:string){
  let actual:string;
  try{actual=await cleanup(id,"volume","inspect","--format",`{{index .Labels "${label(id)}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await cleanup(id,"volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
}
import {activeVolume} from "./volume-names.ts";
const volumeOf=(id:CodProfileId,w:Pick<DirectWorld,"owner">)=>activeVolume(`${id}-${w.owner}`);

/** Erzeugt einen DirectAdapter für ein klassisches Call-of-Duty-Profil (LinuxGSM-Serverpaket, FIFO-Konsole). */
export function makeCodAdapter(id:CodProfileId):DirectAdapter{
  const profile=COD_PROFILES[id],image=codImages[id],tag=label(id);
  const template:Template=parseTemplate(readFileSync(`templates/${id}.yaml`,"utf8"));
  const insidePort=template.ports[0].container;
  async function createContainer(w:DirectWorld,name=volumeOf(id,w)){
    return docker(id,"create","--label",`${tag}=${w.owner}`,"--name",name,...guard,
      "-v",`${volumeOf(id,w)}:/data`,"--log-opt","max-size=5m","--log-opt","max-file=2",
      "-p",portMapping(w.port,insidePort,"udp",w.exposure),image,"start");
  }
  async function runSetup(owner:string,volume:string,progress:(s:string)=>void,setupName:string){
    await docker(id,"build","-q","-t",image,`images/${id}`);
    progress(`${profile.label} · Freien Speicher prüfen`);
    const free=await docker(id,"run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",image,"-B1","--output=avail","/data");
    const bytes=Number(free.split("\n").at(-1)),min=Number(template.diskMiB)*1048576;
    if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
      throw Error(`${profile.label} benötigt mindestens ${Number(template.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
    progress(`${profile.label} ${profile.release} · Serverpaket laden und prüfen`);
    const setup=await docker(id,"create","--name",setupName,"--label",`${tag}=${owner}`,...guard,
      "-v",`${volume}:/data`,image,"install");
    try{
      await docker(id,"start",setup);
      const {stdout:codeOut}=await exec2("wait",setup);
      const code=codeOut.trim();
      if(code!=="0"){
        const logs=await cleanup(id,"logs","--tail","40",setup).catch(()=>"");
        const lastLine=logs.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).at(-1)?.slice(0,160);
        const reason=/no space left|disk full/i.test(logs)?"Speicherplatz fehlt"
          :code==="43"?"Download vom LinuxGSM-Server fehlgeschlagen"
          :code==="42"||code==="41"?"Paketprüfsumme, Archiv oder Serverdatei ungültig"
          :/Could not resolve|timed out|Failed to connect/i.test(logs)?"Verbindung zum Download unterbrochen"
          :`Installation fehlgeschlagen${lastLine?`: ${lastLine}`:""}`;
        throw Error(`${profile.label} · ${reason} (Exit ${code}).`);
      }
    }finally{await cleanup(id,"rm","-f",setup);}
  }
  const adapter:DirectAdapter={
    id,label:profile.label,brand:profile.brand,template,image,
    async versions():Promise<DirectVersion[]>{
      const version=codVersion(id);
      return [{id:COD_VERSION_ID,label:`Version ${version}`,version}];
    },
    terms:async()=>[await pageAgreement(ACTIVISION_TERMS.url,ACTIVISION_TERMS.id,ACTIVISION_TERMS.label,ACTIVISION_TERMS.words)],
    async create(input,progress,owner=randomUUID(),exposure?:Exposure){
      if(input.versionId&&input.versionId!==COD_VERSION_ID)throw Error("Gewählte Version ist nicht verfügbar.");
      const port=input.port,volume=volumeOf(id,{owner});
      const existing=await docker(id,"volume","ls","--filter",`name=^${volume}$`,"-q");
      if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
      const [arch,ram]=(await docker(id,"info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
      if(!isX86_64(arch)||Number(ram)<2147483648)throw Error(`${profile.label} benötigt hier x86-64 und mindestens 2 GiB Docker-RAM.`);
      if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
      const releaseCleanup=registerInstallCleanup(async()=>{
        await removeOwnedContainer(id,volume+"-setup",owner);
        await removeOwnedContainer(id,volume,owner);
        await removeOwnedVolume(id,volume,owner);
      });
      progress(`${profile.label} · Docker-Laufzeit vorbereiten`);
      try{
        await docker(id,"volume","create","--label",`${tag}=${owner}`,volume);
        await runSetup(owner,volume,progress,volume+"-setup");
        progress(`${profile.label} · Servercontainer einrichten`);
        const created:DirectWorld={owner,container:"",name:input.name,port,version:codVersion(id),exposure};
        const container=await createContainer(created,volume);
        const result={...created,container};
        releaseCleanup();
        return result;
      }catch(error){
        await removeOwnedContainer(id,volume,owner).catch(()=>{});
        await removeOwnedContainer(id,volume+"-setup",owner).catch(()=>{});
        await removeOwnedVolume(id,volume,owner).catch(()=>{});
        throw error;
      }
    },
    async status(w){
      const [c]=JSON.parse(await docker(id,"inspect","--type","container",w.container));
      if(c.Id!==w.container||c.Config.Labels[tag]!==w.owner||
        !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===volumeOf(id,w)&&m.Destination==="/data"))
        throw Error("Fremde Serverinstanz.");
      return String(c.State.Status);
    },
    async control(w,action){
      const state=await adapter.status(w);
      if(action==="start"&&state!=="running")await docker(id,"start",w.container);
      if(action==="stop"&&state==="running")await docker(id,"stop","--time","90",w.container);
      if(action==="delete"){
        if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
        const volume=volumeOf(id,w);
        if(await docker(id,"volume","inspect","--format",`{{index .Labels "${tag}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
        await docker(id,"rm",w.container);
        await docker(id,"volume","rm",volume);
      }
    },
    async changeExposure(w,exposure){
      const state=await adapter.status(w);
      if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
      if((w.exposure??"local")===exposure)return w;
      if(!await portFree(w.port,"udp"))throw Error("UDP-Port wird inzwischen verwendet.");
      const next={...w,exposure,container:""};
      const replacement=await createContainer(next,`${volumeOf(id,w)}-network`);
      let oldRenamed=false;
      try{
        await docker(id,"rename",w.container,`${volumeOf(id,w)}-old`);oldRenamed=true;
        await docker(id,"rename",replacement,volumeOf(id,w));
        await docker(id,"rm",w.container);
        return {...next,container:replacement};
      }catch(e){
        await docker(id,"rm",replacement).catch(()=>{});
        if(oldRenamed)await docker(id,"rename",w.container,volumeOf(id,w)).catch(()=>{});
        throw e;
      }
    },
    async changePort(w,port){
      const state=await adapter.status(w);
      if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
      if(port===w.port)return w;
      if(!await portFree(port,"udp"))throw Error(`${profile.label}-UDP-Port ${port} ist belegt.`);
      const next={...w,port,container:""};
      const replacement=await createContainer(next,`${volumeOf(id,w)}-port-${randomUUID().slice(0,8)}`);
      try{await docker(id,"rm",w.container);}
      catch(error){await docker(id,"rm","-f",replacement).catch(()=>{});throw error;}
      return {...next,container:replacement};
    },
    async discard(w){
      await withoutInstallCancellation(async()=>{
        const volume=volumeOf(id,w);
        await adapter.status(w);
        if(await docker(id,"volume","inspect","--format",`{{index .Labels "${tag}"}}`,volume)!==w.owner)
          throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
        await cleanup(id,"rm","-f",w.container);
        await cleanup(id,"volume","rm",volume);
      });
    },
    async checkUpdate(w){
      const remote=codVersion(id);
      const newer=compareVersions(remote,w.version)>0;
      return {available:newer,current:w.version,latest:remote,canUpdate:true,
        detail:newer?`Das Panel führt ${profile.label} jetzt mit Version ${remote} (Serverpaket ${profile.packageDate}). Beim Update werden die Serverdateien ersetzt; Konfiguration und eigene Dateien im Volume bleiben erhalten.`
          :`Version ${w.version} ist aktuell (Serverpaket ${profile.packageDate}). Die Serverversion wird panelweit festgelegt.`};
    },
    async update(w,progress){
      const state=await adapter.status(w);
      if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
      const volume=volumeOf(id,w);
      if(await docker(id,"volume","inspect","--format",`{{index .Labels "${tag}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
      await runSetup(w.owner,volume,progress,`${volume}-update-${randomUUID().slice(0,8)}`);
      return {...w,version:codVersion(id),versionId:undefined};
    }
  };
  return adapter;
}
export const isCodProfileId=(value:string):value is CodProfileId=>(COD_PROFILE_IDS as readonly string[]).includes(value);
