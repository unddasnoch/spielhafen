import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {createSocket} from "node:dgram";
import {parseTemplate} from "../templates/index.ts";
import {sha} from "../sources/paper.ts";
import {followSteam,type Transfer} from "./progress.ts";

const profile=parseTemplate(readFileSync("templates/enshrouded.yaml","utf8"));
const cs2=parseTemplate(readFileSync("templates/cs2.yaml","utf8"));
const label="local.gameserverpanel.enshrouded";
const csLabel="local.gameserverpanel.cs2";
const exec=promisify(execFile);
export type World={owner:string;container:string;port:number;game?:"cs2"};
async function docker(...args:string[]){
  const {stdout}=await exec("docker",args,{timeout:args[0]==="wait"?0:3600000,maxBuffer:16777216,windowsHide:true});
  return stdout.trim();
}
export async function agreements(game?:"cs2"){
  return Promise.all((game?cs2:profile).requirements.filter(r=>r.type==="eula").map(async({id,url,label})=>{
    const r=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:"error"});
    const field=id==="steam"?"ssa_body":"eula_content";
    const content=(await r.text()).split(`id="${field}"`)[1]?.split("</div>")[0];
    const text=content?.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
    if(!r.ok||!text||text.length<10000||!text.includes(id==="steam"?"ABONNEMENTVEREINBARUNG":"Keen Games"))
      throw Error("Lizenz nicht eindeutig abrufbar. Bitte später erneut versuchen.");
    return {id,url,label,revision:sha(text)};
  }));
}
export function checkSpace(bytes:number,game?:"cs2"){
  const t=game?cs2:profile,min=Number(t.diskMiB);
  if(!Number.isFinite(min)||!Number.isFinite(bytes)||bytes<min*1048576)throw Error(`${t.name} benötigt mindestens ${min/1024} GiB freien Speicher im Docker-Volume.`);
}
const guard=["--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","1024","--memory","8g"];
export async function createWorld(port:number,progress:(s:string,t?:Transfer)=>void,game?:"cs2",owner:string=randomUUID()){
  const t=game?cs2:profile,image=`spielhafen-${t.id}:1`,tag=game?csLabel:label;
  const volume=`${game??"ens"}-${owner}`;
  const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
  if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
  const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
  if(arch!=="x86_64"||Number(ram)<8589934592)throw Error(`${t.name} benötigt hier x86-64 und mindestens 8 GiB Docker-RAM.`);
  const socket=createSocket("udp4");
  try{
    await new Promise<void>((ok,fail)=>{socket.once("error",()=>fail(Error("UDP-Port belegt.")));socket.bind(port,"127.0.0.1",ok);});
  }finally{socket.close();}
  progress(`${t.name} · Docker-Laufzeit und SteamCMD vorbereiten`);
  await docker("build","-q","-t",image,"images/"+t.id);
  await docker("volume","create","--label",`${tag}=${owner}`,volume);
  const mount=["-v",`${volume}:/data`];
  try{
    progress(`${t.name} · Freien Speicher und Prozessor prüfen`);
    const free=await docker("run","--rm","--network","none",...guard,...mount,"--entrypoint","df",image,"-B1","--output=avail","/data");
    checkSpace(Number(free.split("\n").at(-1)),game);
    if(game){
      const cpu=await docker("run","--rm","--network","none",...guard,"--entrypoint","grep",image,"-m1","^flags","/proc/cpuinfo");
      if(!cpu.includes("sse4_2")||!cpu.includes("popcnt"))throw Error("CS2 benötigt SSE4.2 und POPCNT.");
    }
    progress(`${t.name} über SteamCMD herunterladen und prüfen`);
    const setup=await docker("create","--name",volume+"-setup","--label",`${tag}=${owner}`,...guard,...mount,image,"install");
    try{
      await docker("start",setup);
      const stop=followSteam(setup,x=>progress(`${t.name} · ${x.phase}`,x));
      const code=await docker("wait",setup).finally(stop);
      if(code!=="0"){
        const logs=await docker("logs","--tail","40",setup).catch(()=>"");
        const reason=/disk full|not enough disk|no space left/i.test(logs)?"Speicherplatz fehlt":
          /no subscription|no license/i.test(logs)?"Steam verweigert den Zugriff":
          /timed out|no connection/i.test(logs)?"Verbindung zu Steam unterbrochen":
          code==="41"?"Startskript fehlt":code==="42"?"Serverdatei fehlt":code==="43"?"Steam-Bibliothek fehlt":"Installation fehlgeschlagen";
        throw Error(`SteamCMD · ${t.name}: ${reason} (Exit ${code}).`);
      }
    }finally{await docker("rm","-f",setup);}
    progress(`${t.name} · Servercontainer einrichten`);
    const logs=game?["--log-driver","none","--tmpfs","/run/spielhafen:rw,noexec,nosuid,nodev,size=1m,uid=1000,gid=1000,mode=0700","--ulimit","core=0"]:
      ["--log-opt","max-size=5m","--log-opt","max-file=2"];
    const container=await docker("create","--init","--label",`${tag}=${owner}`,"--name",volume,...guard,...mount,
      ...logs,"-p",`127.0.0.1:${port}:${t.ports[0].container}/udp`,image,"start");
    return {owner,container,port,game};
  }catch(e){
    await docker("volume","rm",volume).catch(()=>{});
    throw e;
  }
}
export async function worldStatus(w:World){
  const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
  if(c.Id!==w.container||c.Config.Labels[w.game?csLabel:label]!==w.owner||
    !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===`${w.game??"ens"}-${w.owner}`&&m.Destination==="/data"))
    throw Error("Fremde Serverinstanz.");
  return String(c.State.Status);
}
export async function worldDisplay(w:World){
  const state=await worldStatus(w);
  if(state!=="running"||w.game)return state;
  const since=await docker("inspect","--format","{{.State.StartedAt}}",w.container);
  const log=await docker("logs","--since",since,"--tail","3000",w.container).catch(()=>"");
  return /\[Session\].*(?:'HostOnline' \(up\)|to 'Host_Online')/.test(log)?"ready":"running";
}
export async function worldControl(w:World,action:"start"|"stop"|"delete",token?:string|null){
  const state=await worldStatus(w);
  if(action==="start"&&state!=="running"){
    if(w.game&&!/^[a-f0-9]{32}$/i.test(token??""))throw Error("Steam-Token für App 730 fehlt oder ist ungültig.");
    await docker("start",w.container);
    if(w.game)try{
      await new Promise<void>((ok,fail)=>{
        const p=execFile("docker",["exec","-i",w.container,"/home/game/run.sh","token"],{timeout:15000},e=>e?fail(e):ok());
        p.stdin!.on("error",fail).end(token+"\n");
      });
    }catch{
      await docker("stop",w.container).catch(()=>{});
      throw Error("Steam-Token konnte nicht übergeben werden.");
    }
  }
  if(action==="stop"&&state==="running")await docker("stop","--time","90",w.container);
  if(action==="delete"){
    if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
    const volume=`${w.game??"ens"}-${w.owner}`;
    if(await docker("volume","inspect","--format",`{{index .Labels "${w.game?csLabel:label}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
    await docker("rm",w.container);
    await docker("volume","rm",volume);
  }
}
