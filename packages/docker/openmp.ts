import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
import {createSocket} from "node:dgram";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {copyFile,mkdtemp,writeFile,rm,readFile} from "node:fs/promises";
import {parseTemplate} from "../templates/index.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {sha} from "../sources/paper.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";

const exec=promisify(execFile);
export const ompVersion="1.6.7.3218";
const image=`spielhafen-openmp:${ompVersion}`;
const checksum="0f7bfe70bb68ea780fe24a910b69412046e53d10feb65a9d4a9de8ff1f7f1329";
const label="local.gameserverpanel.openmp";
const template=parseTemplate(await readFile("templates/openmp.yaml","utf8"));
export const ompTerms=template.requirements[0].url;
export async function ompRevision(){
  const res=await fetch(ompTerms,{redirect:"error",signal:timeoutSignal(15000)});
  const text=await res.text();
  if(!res.ok||!text.startsWith("Mozilla Public License Version 2.0")||text.length<10000)throw Error("Lizenz nicht erreichbar.");
  return sha(text);
}
async function docker(...args:string[]){
  const {stdout}=await exec("docker",args,{timeout:480000,maxBuffer:8388608,windowsHide:true,signal:installSignal()});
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
export async function buildOmp(){
  const dir=await mkdtemp(join(tmpdir(),"omp-"));
  try{
    const r=await fetch(`https://github.com/openmultiplayer/open.mp/releases/download/v${ompVersion}/open.mp-linux-x86.tar.gz`,{signal:timeoutSignal(120000)});
    const data=Buffer.from(await r.arrayBuffer());
    if(!r.ok||sha(data)!==checksum)throw Error("Open.mp-Download nicht verifizierbar.");
    await writeFile(join(dir,"openmp.tar.gz"),data);
    await copyFile("images/openmp/Dockerfile",join(dir,"Dockerfile"));
    await docker("build","--label",`spielhafen.source=${checksum}`,"-t",image,dir);
  }finally{await rm(dir,{recursive:true,force:true});}
}
export type Omp={owner:string;container:string;name:string;port:number;mode:string;exposure?:Exposure};
export function checkAmx(data:Buffer){
  const bad=()=>{throw Error("Keine gültige kompilierte Pawn-AMX-Datei (maximal 16 MiB).");};
  if(data.length<56||data.length>16777216||data.readUInt16LE(4)!==0xf1e0||data.readUInt16LE(10)!==8)bad();
  const [size,code,vars,heap,stack]=[0,12,16,20,24].map(offset=>data.readUInt32LE(offset));
  if(size<code||size>data.length||code<56||code>=vars||vars>heap||heap>stack||stack>134217728)bad();
}
export async function ompRunning(i:Omp){
  const [c]=JSON.parse(await docker("inspect","--type","container",i.container));
  if(c.Id!==i.container||c.Config.Labels[label]!==i.owner||!c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===`omp-${i.owner}`&&m.Destination==="/srv/Server"))throw Error("Fremde Serverinstanz.");
  return Boolean(c.State.Running);
}
export async function ompControl(i:Omp,action:"stop"|"start"|"delete"){
  const running=await ompRunning(i);
  if(action==="stop"&&running)await docker("stop","--time","30",i.container);
  if(action==="start"&&!running)await docker("start",i.container);
  if(action==="delete"){
    if(running)throw Error("Server zuerst stoppen.");
    const volume=`omp-${i.owner}`;
    if(await docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume)!==i.owner)throw Error("Fremdes Volume.");
    await docker("rm",i.container);await docker("volume","rm",volume);
  }
}
export async function configureOmp(i:Omp,mode:string,bytes?:Buffer){
  if(await ompRunning(i))throw Error("Server zuerst stoppen.");
  if(bytes)checkAmx(bytes);
  else if(!["gungame","derby","simpletdm"].includes(mode))throw Error("Gamemode fehlt.");
  const dir=await mkdtemp(join(tmpdir(),"amx-"));
  try{
    const name=bytes?"custom-"+sha(bytes).slice(0,16):mode;
    if(bytes){
      await writeFile(join(dir,"mode.amx"),bytes);
      await docker("cp",join(dir,"mode.amx"),`${i.container}:/srv/Server/gamemodes/${name}.amx`);
    }
    const config={name:i.name,announce:false,enable_query:true,max_players:32,network:{port:7777},
      rcon:{enable:false},pawn:{main_scripts:[`${name} 1`],legacy_plugins:[],side_scripts:[]}};
    await writeFile(join(dir,"config.json"),JSON.stringify(config));
    await docker("cp",join(dir,"config.json"),`${i.container}:/srv/Server/config.json`);
    return {...i,mode:name};
  }finally{await rm(dir,{recursive:true,force:true});}
}
async function createContainer(i:Omp,name=`omp-${i.owner}`){
  return docker("create","--name",name,"--label",`${label}=${i.owner}`,"--user","1000:1000","--cap-drop","ALL",
    "--security-opt","no-new-privileges","--pids-limit","256","--memory","768m","--cpus","2","--log-opt","max-size=5m","--log-opt","max-file=2",
    "-v",`omp-${i.owner}:/srv/Server`,"-p",portMapping(i.port,7777,"udp",i.exposure),image);
}
export async function installOmp(name:string,port:number,exposure?:Exposure){
  if(await docker("info","--format","{{.Architecture}}")!=="x86_64")throw Error("Open.mp benötigt Docker auf x86-64.");
  if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
  if(await docker("image","inspect","--format",'{{index .Config.Labels "spielhafen.source"}}',image).catch(()=>"")!==checksum)await buildOmp();
  const owner=randomUUID(),volume=`omp-${owner}`;
  let container="";
  const releaseCleanup=registerInstallCleanup(async()=>{await removeOwnedContainer(volume,owner);await removeVolume(volume,owner);});
  try{
    await docker("volume","create","--label",`${label}=${owner}`,volume);
    const initial={owner,container:"",name,port,mode:"gungame",exposure};
    container=await createContainer(initial,volume);
    const configured=await configureOmp({...initial,container},"gungame");
    releaseCleanup();
    return configured;
  }catch(e){
    if(container)await removeOwnedContainer(container,owner).catch(()=>{});
    await removeOwnedContainer(volume,owner).catch(()=>{});
    await removeVolume(volume,owner).catch(()=>{});throw e;
  }
}
export async function changeOmpExposure(i:Omp,exposure:Exposure){
  if(await ompRunning(i))throw Error("Server zuerst stoppen.");
  if((i.exposure??"local")===exposure)return i;
  if(!await portFree(i.port,"udp"))throw Error("UDP-Port wird inzwischen verwendet.");
  const next={...i,exposure,container:""};
  const replacement=await createContainer(next,`omp-${i.owner}-network`);
  let oldRenamed=false;
  try{
    await docker("rename",i.container,`omp-${i.owner}-old`);oldRenamed=true;
    await docker("rename",replacement,`omp-${i.owner}`);
    await docker("rm",i.container);
    return {...next,container:replacement};
  }catch(e){
    await docker("rm",replacement).catch(()=>{});
    if(oldRenamed)await docker("rename",i.container,`omp-${i.owner}`).catch(()=>{});
    throw e;
  }
}
export async function changeOmpPort(i:Omp,port:number){
  if(await ompRunning(i))throw Error("open.mp zuerst stoppen, bevor der Port geändert wird.");
  if(port===i.port)return i;
  if(!await portFree(port,"udp"))throw Error(`open.mp-UDP-Port ${port} ist belegt.`);
  const next={...i,port},replacement=await createContainer(next,`omp-${i.owner}-port-${randomUUID().slice(0,8)}`);
  try{await docker("rm",i.container);}
  catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
  return {...next,container:replacement};
}
export async function discardOmp(i:Omp){
  await withoutInstallCancellation(async()=>{
    await ompRunning(i);
    const volume=`omp-${i.owner}`;
    if(await docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume)!==i.owner)
      throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await dockerCleanup("rm","-f",i.container);
    await dockerCleanup("volume","rm",volume);
  });
}
export function ompPing(port:number){
  return new Promise<number>((resolve,reject)=>{
    const s=createSocket("udp4");
    const packet=Buffer.from([83,65,77,80,127,0,0,1,port&255,port>>8,105]);
    const timer=setTimeout(()=>{s.close();reject(Error("Keine open.mp-Antwort."));},1200);
    s.once("error",e=>{clearTimeout(timer);s.close();reject(e);});
    s.on("message",(b,r)=>{
      if(r.port!==port||r.address!=="127.0.0.1"||b.length<16||!b.subarray(0,11).equals(packet))return;
      clearTimeout(timer);s.close();resolve(b.readUInt16LE(12));
    });
    s.send(packet,port,"127.0.0.1");
  });
}
