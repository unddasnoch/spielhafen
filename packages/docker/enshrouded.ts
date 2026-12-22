import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {createSocket} from "node:dgram";
import {parseTemplate} from "../templates/index.ts";
import {sha} from "../sources/paper.ts";

const profile=parseTemplate(readFileSync("templates/enshrouded.yaml","utf8"));
const image="spielhafen-enshrouded:1",label="local.gameserverpanel.enshrouded";
const exec=promisify(execFile);
export type World={owner:string;container:string;port:number};
async function docker(...args:string[]){
  const {stdout}=await exec("docker",args,{timeout:3600000,maxBuffer:16777216,windowsHide:true});
  return stdout.trim();
}
export async function agreements(){
  return Promise.all(profile.requirements.map(async({id,url,label})=>{
    const r=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:"error"});
    const field=id==="steam"?"ssa_body":"eula_content";
    const content=(await r.text()).split(`id="${field}"`)[1]?.split("</div>")[0];
    const text=content?.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
    if(!r.ok||!text||text.length<10000||!text.includes(id==="steam"?"ABONNEMENTVEREINBARUNG":"Keen Games"))
      throw Error("Lizenz nicht eindeutig abrufbar. Bitte später erneut versuchen.");
    return {id,url,label,revision:sha(text)};
  }));
}
export function checkSpace(bytes:number){
  if(!Number.isFinite(bytes)||bytes<Number(profile.diskMiB)*1048576)throw Error("Enshrouded benötigt mindestens 30 GiB freien Speicher im Docker-Volume.");
}
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","1024","--memory","8g"];
export async function createWorld(port:number,progress:(s:string)=>void){
  const owner=randomUUID(),volume=`ens-${owner}`;
  const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
  if(arch!=="x86_64"||Number(ram)<8589934592)throw Error("Enshrouded benötigt x86-64 und mindestens 8 GiB Docker-RAM.");
  const socket=createSocket("udp4");
  try{
    await new Promise<void>((ok,fail)=>{socket.once("error",()=>fail(Error("UDP-Port belegt.")));socket.bind(port,"127.0.0.1",ok);});
  }finally{socket.close();}
  progress("Wine und SteamCMD vorbereiten");
  await docker("build","-q","-t",image,"images/enshrouded");
  await docker("volume","create","--label",`${label}=${owner}`,volume);
  const mount=["-v",`${volume}:/data`];
  try{
    const free=await docker("run","--rm","--network","none",...guard,...mount,"--entrypoint","df",image,"-B1","--output=avail","/data");
    checkSpace(Number(free.split("\n").at(-1)));
    progress("Enshrouded über SteamCMD herunterladen und prüfen");
    try{
      await docker("run","--rm","--name",volume+"-setup",...guard,...mount,image,"install");
    }catch{
      throw Error("SteamCMD konnte Enshrouded nicht installieren. Steam-Verbindung und Speicherplatz prüfen.");
    }
    const container=await docker("create","--init","--label",`${label}=${owner}`,"--name",volume,...guard,...mount,
      "--log-opt","max-size=5m","--log-opt","max-file=2","-p",`127.0.0.1:${port}:15637/udp`,image,"start");
    return {owner,container,port};
  }catch(e){
    await docker("volume","rm",volume).catch(()=>{});
    throw e;
  }
}
export async function worldStatus(w:World){
  const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
  if(c.Id!==w.container||c.Config.Labels[label]!==w.owner||
    !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===`ens-${w.owner}`&&m.Destination==="/data"))
    throw Error("Fremde Serverinstanz.");
  return String(c.State.Status);
}
export async function worldDisplay(w:World){
  const state=await worldStatus(w);
  if(state!=="running")return state;
  const since=await docker("inspect","--format","{{.State.StartedAt}}",w.container);
  const log=await docker("logs","--since",since,"--tail","3000",w.container).catch(()=>"");
  return /\[Session\].*(?:'HostOnline' \(up\)|to 'Host_Online')/.test(log)?"ready":"running";
}
export async function worldControl(w:World,action:"start"|"stop"|"delete"){
  const state=await worldStatus(w);
  if(action==="start"&&state!=="running")await docker("start",w.container);
  if(action==="stop"&&state==="running")await docker("stop","--time","90",w.container);
  if(action==="delete"){
    if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
    const volume=`ens-${w.owner}`;
    if(await docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
    await docker("rm",w.container);
    await docker("volume","rm",volume);
  }
}
