import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {revision,termsUrl} from "../sources/paper.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";
import type {DirectAdapter,DirectVersion,DirectWorld} from "./direct.ts";
import {compareVersions} from "./versions.ts";

const exec=promisify(execFile);
const LABEL="local.gameserverpanel.bedrock";
export const BEDROCK_IMAGE="spielhafen-bedrock:1";
const template=parseTemplate(readFileSync("templates/bedrock.yaml","utf8"));
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","256","--memory","4g","--cpus","2"];
const exec2=(...args:string[])=>exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
import {poolCommand} from "./storage-pool.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{return (await exec2(...args)).stdout.trim();}
  catch(error){
    if(args[0]==="build")throw Error("Bedrock-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    if(args[0]==="create"||args[0]==="start")throw Error("Bedrock-Container konnte nicht erstellt oder gestartet werden. Docker Desktop und freien Speicher prüfen.");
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
const volumeOf=(w:Pick<DirectWorld,"owner">)=>activeVolume(`bedrock-${w.owner}`);
async function createContainer(w:DirectWorld,name=volumeOf(w)){
  return docker("create","--label",`${LABEL}=${w.owner}`,"--name",name,...guard,
    "-v",`${volumeOf(w)}:/data`,"--log-opt","max-size=5m","--log-opt","max-file=2",
    "-p",portMapping(w.port,19132,"udp",w.exposure),
    "-p",portMapping(w.port,19132,"tcp",w.exposure),
    "-e",`BEDROCK_HOST_PORT=${w.port}`,BEDROCK_IMAGE,"start");
}
export async function bedrockVersions():Promise<DirectVersion[]>{
  const response=await fetch("https://net-secondary.web.minecraft-services.net/api/v1.0/download/links?platform=serverBedrockLinux",{redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.23 (Bedrock setup)"}});
  if(!response.ok)throw Error("Offizielle Bedrock-Downloadliste nicht erreichbar.");
  const data=await response.json().catch(()=>null) as {result?:{links?:{downloadType?:string;downloadUrl?:string}[]}}|null;
  const links=data?.result?.links??[];
  const list:DirectVersion[]=[];
  for(const [channel,type,label] of [["release","serverBedrockLinux","Release"],["preview","serverBedrockPreviewLinux","Preview"]] as const){
    const url=links.find(link=>link.downloadType===type)?.downloadUrl??"";
    const match=/^https:\/\/www\.minecraft\.net\/bedrockdedicatedserver\/bin-linux(?:-preview)?\/bedrock-server-([0-9.]+)\.zip$/.exec(url);
    if(!match)throw Error("Minecraft Bedrock hat kein gültiges Linux-Paket gemeldet.");
    const head=await fetch(url,{method:"HEAD",redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.23 (Bedrock setup)"}});
    const size=Number(head.headers.get("content-length"));
    if(!head.ok||!Number.isSafeInteger(size)||size<1048576||size>262144000)throw Error("Minecraft-Bedrock-Paket konnte nicht sicher ermittelt werden.");
    list.push({id:channel,label:`${label} ${match[1]}`,version:match[1]});
  }
  return list;
}
async function bedrockDownloadLink(channel:string){
  const response=await fetch("https://net-secondary.web.minecraft-services.net/api/v1.0/download/links?platform=serverBedrockLinux",{redirect:"error",signal:timeoutSignal(20000),headers:{"User-Agent":"Spielhafen/0.23 (Bedrock setup)"}});
  if(!response.ok)throw Error("Offizielle Bedrock-Downloadliste nicht erreichbar.");
  const data=await response.json().catch(()=>null) as {result?:{links?:{downloadType?:string;downloadUrl?:string}[]}}|null;
  const type=channel==="preview"?"serverBedrockPreviewLinux":"serverBedrockLinux";
  const url=data?.result?.links?.find(link=>link.downloadType===type)?.downloadUrl??"";
  if(!/^https:\/\/www\.minecraft\.net\/bedrockdedicatedserver\/bin-linux(?:-preview)?\/bedrock-server-[0-9.]+\.zip$/.test(url))
    throw Error("Minecraft Bedrock hat kein gültiges Linux-Paket gemeldet.");
  return url;
}
async function runBedrockSetup(owner:string,volume:string,url:string,version:string,progress:(s:string)=>void,setupName:string){
  await docker("build","-q","-t",BEDROCK_IMAGE,"images/bedrock");
  progress("Minecraft Bedrock · Freien Speicher prüfen");
  const free=await docker("run","--rm","--network","none",...guard,"-v",`${volume}:/data`,"--entrypoint","df",BEDROCK_IMAGE,"-B1","--output=avail","/data");
  const bytes=Number(free.split("\n").at(-1)),min=Number(template.diskMiB)*1048576;
  if(!Number.isFinite(bytes)||!Number.isFinite(min)||bytes<min)
    throw Error(`Minecraft Bedrock benötigt mindestens ${Number(template.diskMiB)/1024} GiB freien Speicher im Docker-Volume.`);
  progress(`Minecraft Bedrock ${version} · Offizielles Paket laden und prüfen`);
  const setup=await docker("create","--name",setupName,"--label",`${LABEL}=${owner}`,...guard,
    "-v",`${volume}:/data`,BEDROCK_IMAGE,"install",url);
  try{
    await docker("start",setup);
    const {stdout:codeOut}=await exec2("wait",setup);
    const code=codeOut.trim();
    if(code!=="0"){
      const logs=await cleanup("logs","--tail","40",setup).catch(()=>"");
      const reason=/no space left|disk full/i.test(logs)?"Speicherplatz fehlt"
        :code==="43"?"Download des Bedrock-Pakets fehlgeschlagen. Verbindung zu www.minecraft.net und freien Speicher prüfen"
        :code==="42"?"Serverdatei oder Archiv ungültig"
        :/Could not resolve|timed out|Failed to connect/i.test(logs)?"Verbindung zum Download unterbrochen"
        :"Installation fehlgeschlagen";
      throw Error(`Minecraft Bedrock · ${reason} (Exit ${code}).`);
    }
  }finally{await cleanup("rm","-f",setup);}
}
export const bedrockAdapter:DirectAdapter={
  id:"bedrock",label:"Minecraft Bedrock",brand:"minecraft-bedrock",template,image:BEDROCK_IMAGE,
  versions:bedrockVersions,
  terms:async()=>[{id:"minecraft",label:"Minecraft-Endbenutzerlizenzvertrag",url:termsUrl,revision:await revision()}],
  async create(input,progress,owner=randomUUID(),exposure?:Exposure){
    const channel=input.versionId==="preview"?"preview":"release";
    const versions=await bedrockVersions();
    const selected=versions.find(v=>v.id===channel);
    if(!selected)throw Error("Gewählte Bedrock-Version ist nicht verfügbar.");
    const url=await bedrockDownloadLink(channel),port=input.port,volume=volumeOf({owner});
    const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
    if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
    const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
    if(!isX86_64(arch)||Number(ram)<2147483648)throw Error("Minecraft Bedrock benötigt hier x86-64 und mindestens 2 GiB Docker-RAM.");
    if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
    if(!await portFree(port,"tcp"))throw Error("TCP-Port auf einer Netzwerkschnittstelle belegt.");
    const releaseCleanup=registerInstallCleanup(async()=>{
      await removeOwnedContainer(volume+"-setup",owner);
      await removeOwnedContainer(volume,owner);
      await removeOwnedVolume(volume,owner);
    });
    progress("Minecraft Bedrock · Docker-Laufzeit vorbereiten");
    try{
      await docker("volume","create","--label",`${LABEL}=${owner}`,volume);
      await runBedrockSetup(owner,volume,url,selected.version,progress,volume+"-setup");
      progress("Minecraft Bedrock · Servercontainer einrichten");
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
    const state=await bedrockAdapter.status(w);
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
    const state=await bedrockAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    if((w.exposure??"local")===exposure)return w;
    if(!await portFree(w.port,"udp"))throw Error("UDP-Port wird inzwischen verwendet.");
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
  },
  async changePort(w,port){
    const state=await bedrockAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
    if(port===w.port)return w;
    if(!await portFree(port,"udp"))throw Error(`Minecraft-Bedrock-UDP-Port ${port} ist belegt.`);
    if(!await portFree(port,"tcp"))throw Error(`Minecraft-Bedrock-TCP-Port ${port} ist belegt.`);
    const next={...w,port,container:""};
    const replacement=await createContainer(next,`${volumeOf(w)}-port-${randomUUID().slice(0,8)}`);
    try{await docker("rm",w.container);}
    catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
    return {...next,container:replacement};
  },
  async discard(w){
    await withoutInstallCancellation(async()=>{
      const volume=volumeOf(w);
      await bedrockAdapter.status(w);
      if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)
        throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
      await cleanup("rm","-f",w.container);
      await cleanup("volume","rm",volume);
    });
  },
  async checkUpdate(w){
    const channel=w.versionId==="preview"?"preview":"release";
    const remote=(await bedrockVersions()).find(v=>v.id===channel);
    if(!remote)throw Error("Gewählte Bedrock-Version ist nicht verfügbar.");
    return {available:compareVersions(remote.version,w.version)>0,current:w.version,latest:remote.version,canUpdate:true,
      detail:`Kanal: ${channel==="preview"?"Preview":"Release"}.`};
  },
  async update(w,progress){
    const state=await bedrockAdapter.status(w);
    if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
    const volume=volumeOf(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${LABEL}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
    const channel=w.versionId==="preview"?"preview":"release";
    const selected=(await bedrockVersions()).find(v=>v.id===channel);
    if(!selected)throw Error("Gewählte Bedrock-Version ist nicht verfügbar.");
    const url=await bedrockDownloadLink(channel);
    await runBedrockSetup(w.owner,volume,url,selected.version,progress,`${volume}-update-${randomUUID().slice(0,8)}`);
    return {...w,version:selected.version,versionId:channel};
  }
};
