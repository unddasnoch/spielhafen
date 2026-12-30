import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";
import {pageAgreement} from "./agreements.ts";
import type {DirectAdapter,DirectVersion,DirectWorld} from "./direct.ts";

const exec=promisify(execFile);
const LABEL="local.gameserverpanel.windrose";
export const WINDROSE_IMAGE="spielhafen-windrose:1";
const template=parseTemplate(readFileSync("templates/windrose.yaml","utf8"));
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","1024","--memory","8g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
import {poolCommand} from "./storage-pool.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{return (await exec2(...args)).stdout.trim();}
  catch(error){
    if(args[0]==="build")throw Error("Windrose-Docker-Image konnte nicht gebaut oder geladen werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    if(args[0]==="create"||args[0]==="start")throw Error("Windrose-Container konnte nicht erstellt oder gestartet werden. Docker Desktop und freien Speicher prüfen.");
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
const volumeOf=(w:Pick<DirectWorld,"owner">)=>activeVolume(`windrose-${w.owner}`);
async function createContainer(w:DirectWorld,name=volumeOf(w)){
  return docker("create","--label",`${LABEL}=${w.owner}`,"--name",name,...guard,
    "-v",`${volumeOf(w)}:/home/ue_user/app/R5/Saved`,"--log-opt","max-size=5m","--log-opt","max-file=2",
    "-p",portMapping(w.port,7777,"tcp",w.exposure),"-p",portMapping(w.port,7777,"udp",w.exposure),
    WINDROSE_IMAGE,"start");
}
async function windroseRemoteDigest(){
  const response=await fetch("https://hub.docker.com/v2/repositories/windroseserver/windroseserver/tags/latest",{redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.25 (Windrose update check)"}});
  if(!response.ok)throw Error("Docker-Hub-Versionsliste für Windrose nicht erreichbar.");
  const data=await response.json().catch(()=>null) as {digest?:string;images?:{digest?:string}[]}|null;
  const digest=data?.digest??data?.images?.[0]?.digest??"";
  if(!/^sha256:[0-9a-f]{64}$/.test(digest))throw Error("Windrose-Image-Digest konnte nicht ermittelt werden.");
  return digest;
}
async function checkPort(port:number){
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error("Ungültiger Windrose-Port.");
  if(!await portFree(port,"tcp"))throw Error(`Windrose-TCP-Port ${port} ist belegt.`);
  if(!await portFree(port,"udp"))throw Error(`Windrose-UDP-Port ${port} ist belegt.`);
}
export const windroseAdapter:DirectAdapter={
  id:"windrose",label:"Windrose",brand:"windrose",template,image:WINDROSE_IMAGE,extraImages:["windroseserver/windroseserver:latest"],
  versions:async():Promise<DirectVersion[]>=>[{id:"official",label:"Offizielles Linux-Image",version:"latest"}],
  terms:async()=>[await pageAgreement("https://playwindrose.com/eula","windrose","Windrose End User License Agreement",["End User License Agreement","Windrose"])],
  async create(input,progress,owner=randomUUID(),exposure?:Exposure){
    const port=input.port,volume=volumeOf({owner});
    const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
    if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
    const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
    if(!isX86_64(arch)||Number(ram)<8589934592)throw Error("Windrose benötigt hier x86-64 und mindestens 8 GiB Docker-RAM.");
    await checkPort(port);
    const releaseCleanup=registerInstallCleanup(async()=>{
      await removeOwnedContainer(volume+"-init",owner);
      await removeOwnedContainer(volume,owner);
      await removeOwnedVolume(volume,owner);
    });
    progress("Windrose · Offizielles Linux-Image vorbereiten");
    await docker("build","-q","-t",WINDROSE_IMAGE,"images/windrose");
    const digest=await docker("image","inspect","--format","{{index .RepoDigests 0}}", "windroseserver/windroseserver:latest").catch(()=>"");
    const version=digest.includes("@sha256:")?`Image ${digest.split("@sha256:")[1].slice(0,12)}`:"offiziell";
    try{
      await docker("volume","create","--label",`${LABEL}=${owner}`,volume);
      progress("Windrose · Freien Speicher prüfen");
      const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/home/ue_user/app/R5/Saved`,"--entrypoint","df",WINDROSE_IMAGE,"-B1","--output=avail","/home/ue_user/app/R5/Saved");
      const bytes=Number(free.split("\n").at(-1)),min=Number(template.diskMiB)*1048576;
      if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
        throw Error(`Windrose benötigt mindestens ${Number(template.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
      progress("Windrose · Serverinstanz und Standardkonfiguration anlegen");
      const init=await docker("create","--name",volume+"-init","--label",`${LABEL}=${owner}`,...guard,"-v",`${volume}:/home/ue_user/app/R5/Saved`,WINDROSE_IMAGE,"init");
      try{
        await docker("start",init);
        const {stdout:codeOut}=await exec2("wait",init);
        if(codeOut.trim()!=="0"){
          const logs=await cleanup("logs","--tail","30",init).catch(()=>"");
          throw Error(`Windrose · Standardkonfiguration konnte nicht angelegt werden (Exit ${codeOut.trim()}). ${logs.slice(-200)}`);
        }
      }finally{await cleanup("rm","-f",init);}
      const created:DirectWorld={owner,container:"",name:input.name,port,version,versionId:"official",exposure};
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
  },
  async status(w){
    const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
    if(c.Id!==w.container||c.Config.Labels[LABEL]!==w.owner||
      !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===volumeOf(w)&&m.Destination==="/home/ue_user/app/R5/Saved"))
      throw Error("Fremde Serverinstanz.");
    return String(c.State.Status);
  },
  async control(w,action){
    const state=await windroseAdapter.status(w);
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
    const state=await windroseAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    if((w.exposure??"local")===exposure)return w;
    await checkPort(w.port);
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
    const state=await windroseAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
    if(port===w.port)return w;
    await checkPort(port);
    const next={...w,port,container:""};
    const replacement=await createContainer(next,`${volumeOf(w)}-port-${randomUUID().slice(0,8)}`);
    try{await docker("rm",w.container);}
    catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
    return {...next,container:replacement};
  },
  async discard(w){
    await withoutInstallCancellation(async()=>{
      const volume=volumeOf(w);
      await windroseAdapter.status(w);
      if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)
        throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
      await cleanup("rm","-f",w.container);
      await cleanup("volume","rm",volume);
    });
  },
  async checkUpdate(w){
    const digest=await windroseRemoteDigest();
    const latest=`Image ${digest.slice(7,19)}`;
    const local=/^Image ([0-9a-f]{12})$/.exec(w.version)?.[1];
    if(!local)return {available:null,current:w.version,latest,canUpdate:false,error:"Installierte Image-Version unbekannt. Server neu anlegen, um die Digest-Prüfung zu aktivieren."};
    return {available:local!==digest.slice(7,19),current:w.version,latest,canUpdate:true,
      detail:"Vergleich mit dem offiziellen Image-Tag latest auf Docker Hub. Konfiguration und Spielstände bleiben erhalten."};
  },
  async update(w,progress){
    const state=await windroseAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    const volume=volumeOf(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
    progress("Windrose · Offizielles Image von Docker Hub laden");
    await docker("pull","windroseserver/windroseserver:latest");
    progress("Windrose · Server-Image mit neuem Basisabbild bauen");
    await docker("build","-q","-t",WINDROSE_IMAGE,"images/windrose");
    const digest=await docker("image","inspect","--format","{{index .RepoDigests 0}}","windroseserver/windroseserver:latest").catch(()=>"");
    const version=digest.includes("@sha256:")?`Image ${digest.split("@sha256:")[1].slice(0,12)}`:"offiziell";
    progress("Windrose · Servercontainer mit neuem Image ersetzen");
    const next={...w,version};
    const replacement=await createContainer(next,`${volume}-update-${randomUUID().slice(0,8)}`);
    let oldRenamed=false;
    try{
      await docker("rename",w.container,`${volume}-old`);oldRenamed=true;
      await docker("rename",replacement,volume);
      await docker("rm",w.container);
      return {...next,container:replacement};
    }catch(e){
      await docker("rm","-f",replacement).catch(()=>{});
      if(oldRenamed)await docker("rename",w.container,volume).catch(()=>{});
      throw e;
    }
  }
};
