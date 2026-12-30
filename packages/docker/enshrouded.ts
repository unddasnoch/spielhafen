import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {parseTemplate} from "../templates/index.ts";
import {sha} from "../sources/paper.ts";
import {followSteam,type Transfer} from "./progress.ts";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,nextInstallContainerName,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";

const profile=parseTemplate(readFileSync("templates/enshrouded.yaml","utf8"));
const cs2=parseTemplate(readFileSync("templates/cs2.yaml","utf8"));
const label="local.gameserverpanel.enshrouded";
const csLabel="local.gameserverpanel.cs2";
const exec=promisify(execFile);
export type World={owner:string;container:string;port:number;game?:"cs2";exposure?:Exposure;name?:string};
import {poolCommand} from "./storage-pool.ts";
import {activeVolume} from "./volume-names.ts";
const worldVolume=(w:World)=>activeVolume(`${w.game??"ens"}-${w.owner}`);
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  if(args[0]==="run"){
    const name=nextInstallContainerName();
    if(name){args.splice(1,0,"--name",name);registerInstallCleanup(()=>removeContainer(name));}
  }
  const {stdout}=await exec("docker",args,{timeout:args[0]==="wait"?0:3600000,maxBuffer:16777216,windowsHide:true,signal:installSignal()});
  return stdout.trim();
}
async function dockerCleanup(...args:string[]){return withoutInstallCancellation(()=>docker(...args));}
function missingResource(error:unknown){
  const e=error as {message?:string;stderr?:string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message??""}\n${e.stderr??""}`);
}
async function removeContainer(name:string){try{await dockerCleanup("rm","-f",name);}catch(e){if(!missingResource(e))throw e;}}
async function removeOwnedContainer(name:string,owner:string,tag:string){
  let actual:string;
  try{actual=await dockerCleanup("inspect","--type","container","--format",`{{index .Config.Labels "${tag}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Temporärer Container gehört nicht zu diesem Installationsauftrag; er bleibt erhalten.");
  await removeContainer(name);
}
async function removeVolume(name:string,owner:string,tag:string){
  let actual:string;
  try{actual=await dockerCleanup("volume","inspect","--format",`{{index .Labels "${tag}"}}`,name);}
  catch(e){if(missingResource(e))return;throw e;}
  if(actual!==owner)throw Error("Installationsvolume gehört nicht zu diesem Auftrag; es bleibt erhalten.");
  try{await dockerCleanup("volume","rm",name);}catch(e){if(!missingResource(e))throw e;}
}
export async function agreements(game?:"cs2"){
  return Promise.all((game?cs2:profile).requirements.filter(r=>r.type==="eula").map(async({id,url,label})=>{
    const r=await fetch(url,{signal:timeoutSignal(20000),redirect:"error"});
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
async function createWorldContainer(w:World,name=`${w.game??"ens"}-${w.owner}`){
  const t=w.game?cs2:profile,image=`spielhafen-${t.id}:1`,tag=w.game?csLabel:label;
  const logs=w.game?["--log-driver","none","--tmpfs","/run/spielhafen:rw,noexec,nosuid,nodev,size=1m,uid=1000,gid=1000,mode=0700","--ulimit","core=0"]:
    ["--log-opt","max-size=5m","--log-opt","max-file=2"];
  return docker("create","--init","--label",`${tag}=${w.owner}`,"--name",name,...guard,"-v",`${worldVolume(w)}:/data`,
    ...logs,"-p",portMapping(w.port,t.ports[0].container,"udp",w.exposure),image,"start");
}
export async function createWorld(port:number,progress:(s:string,t?:Transfer)=>void,game?:"cs2",owner:string=randomUUID(),exposure?:Exposure,name?:string){
  const t=game?cs2:profile,image=`spielhafen-${t.id}:1`,tag=game?csLabel:label;
  const volume=`${game??"ens"}-${owner}`;
  const existing=await docker("volume","ls","--filter",`name=^${volume}$`,"-q");
  if(existing)throw Error("Zielvolume existiert bereits. Bitte vorherige Installation prüfen.");
  const [arch,ram]=(await docker("info","--format","{{.Architecture}} {{.MemTotal}}")).split(" ");
  if(!isX86_64(arch)||Number(ram)<8589934592)throw Error(`${t.name} benötigt hier x86-64 und mindestens 8 GiB Docker-RAM.`);
  if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
  const releaseCleanup=registerInstallCleanup(async()=>{
    await removeOwnedContainer(volume+"-setup",owner,tag);
    await removeOwnedContainer(volume,owner,tag);
    await removeVolume(volume,owner,tag);
  });
  progress(`${t.name} · Docker-Laufzeit und SteamCMD vorbereiten`);
  await docker("build","-q","-t",image,"images/"+t.id);
  const mount=["-v",`${volume}:/data`];
  try{
    await docker("volume","create","--label",`${tag}=${owner}`,volume);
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
      const stop=followSteam(setup,x=>progress(`${t.name} · ${x.phase}`,x),installSignal());
      const code=await docker("wait",setup).finally(stop);
      if(code!=="0"){
        const logs=await docker("logs","--tail","40",setup).catch(()=>"");
        const reason=/disk full|not enough disk|no space left/i.test(logs)?"Speicherplatz fehlt":
          /no subscription|no license/i.test(logs)?"Steam verweigert den Zugriff":
          /timed out|no connection/i.test(logs)?"Verbindung zu Steam unterbrochen":
          code==="41"?"Startskript fehlt":code==="42"?"Serverdatei fehlt":code==="43"?"Steam-Bibliothek fehlt":"Installation fehlgeschlagen";
        throw Error(`SteamCMD · ${t.name}: ${reason} (Exit ${code}).`);
      }
    }finally{await dockerCleanup("rm","-f",setup);}
    if(game==="cs2"){
      const defaults=["// Vom Panel verwaltete CS2-Einstellungen","hostname \"Counter-Strike 2 Server\"","sv_lan 0","mp_autoteambalance 1","mp_limitteams 2","mp_maxrounds 24","mp_timelimit 0",""].join("\n");
      await docker("run","--rm","--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user","1000:1000",
        ...mount,"node:24-alpine","node","-e",
        "const fs=require('node:fs');fs.mkdirSync('/data/panel',{recursive:true});fs.writeFileSync('/data/panel/server.cfg',process.argv[1],{flag:'wx'});",defaults);
    }
    progress(`${t.name} · Servercontainer einrichten`);
    const created={owner,container:"",port,game,exposure,name:name?.trim()||t.name};
    const container=await createWorldContainer(created,volume);
    releaseCleanup();
    return {...created,container};
  }catch(e){
    await removeOwnedContainer(volume,owner,tag).catch(()=>{});
    await removeOwnedContainer(volume+"-setup",owner,tag).catch(()=>{});
    await removeVolume(volume,owner,tag).catch(()=>{});
    throw e;
  }
}
export async function updateWorld(w:World,progress:(s:string,t?:Transfer)=>void){
  const state=await worldStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
  const t=w.game?cs2:profile,image=`spielhafen-${t.id}:1`,tag=w.game?csLabel:label,volume=worldVolume(w);
  if(await docker("volume","inspect","--format",`{{index .Labels "${tag}"}}`,volume)!==w.owner)throw Error("Volume-Zuordnung ungültig.");
  try{await docker("image","inspect",image);}catch{await docker("build","-q","-t",image,"images/"+t.id);}
  progress(`${t.name} · SteamCMD-Update laden und prüfen`);
  const setup=await docker("create","--name",`${volume}-update-${randomUUID().slice(0,8)}`,"--label",`${tag}=${w.owner}`,...guard,"-v",`${volume}:/data`,image,"install");
  try{
    await docker("start",setup);
    const stop=followSteam(setup,x=>progress(`${t.name} · ${x.phase}`,x),installSignal());
    const code=await docker("wait",setup).finally(stop);
    if(code!=="0"){
      const logs=await docker("logs","--tail","40",setup).catch(()=>"");
      const reason=/disk full|not enough disk|no space left/i.test(logs)?"Speicherplatz fehlt":
        /no subscription|no license/i.test(logs)?"Steam verweigert den Zugriff":
        /timed out|no connection/i.test(logs)?"Verbindung zu Steam unterbrochen":
        code==="41"?"Startskript fehlt":code==="42"?"Serverdatei fehlt":code==="43"?"Steam-Bibliothek fehlt":"Update fehlgeschlagen";
      throw Error(`SteamCMD · ${t.name}: ${reason} (Exit ${code}).`);
    }
  }finally{await dockerCleanup("rm","-f",setup);}
  return w;
}
export async function discardWorld(w:World){
  await withoutInstallCancellation(async()=>{
    const volume=worldVolume(w);
    await worldStatus(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${w.game?csLabel:label}"}}`,volume)!==w.owner)
      throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await dockerCleanup("rm","-f",w.container);
    await dockerCleanup("volume","rm",volume);
  });
}
export async function changeWorldExposure(w:World,exposure:Exposure){
  const state=await worldStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst stoppen.");
  if((w.exposure??"local")===exposure)return w;
  if(!await portFree(w.port,"udp"))throw Error("UDP-Port wird inzwischen verwendet.");
  const next={...w,exposure};
  const volume=worldVolume(w);
  const stage=await createWorldContainer(next,volume+"-network");
  let oldRenamed=false;
  try{
    await docker("rename",w.container,volume+"-old");oldRenamed=true;
    await docker("rename",stage,volume);
    await docker("rm",w.container);
    return {...next,container:stage};
  }catch(e){
    await docker("rm",stage).catch(()=>{});
    if(oldRenamed)await docker("rename",w.container,volume).catch(()=>{});
    throw e;
  }
}
export async function changeWorldPort(w:World,port:number){
  const state=await worldStatus(w);
  if(state!=="exited"&&state!=="created")throw Error("Server zuerst vollständig stoppen, bevor der Port geändert wird.");
  if(port===w.port)return w;
  if(!await portFree(port,"udp"))throw Error(`UDP-Port ${port} ist belegt.`);
  const next={...w,port};
  const replacement=await createWorldContainer(next,`${w.game??"ens"}-${w.owner}-port-${randomUUID().slice(0,8)}`);
  try{await docker("rm",w.container);}
  catch(error){await docker("rm","-f",replacement).catch(()=>{});throw error;}
  return {...next,container:replacement};
}
export async function worldStatus(w:World){
  const [c]=JSON.parse(await docker("inspect","--type","container",w.container));
  if(c.Id!==w.container||c.Config.Labels[w.game?csLabel:label]!==w.owner||
    !c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===worldVolume(w)&&m.Destination==="/data"))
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
        const p=execFile("docker",["exec","-i",w.container,"/home/game/run.sh","token"],{timeout:15000,signal:installSignal()},e=>e?fail(e):ok());
        p.stdin!.on("error",fail).end(token+"\n");
      });
    }catch{
      await dockerCleanup("stop",w.container).catch(()=>{});
      throw Error("Steam-Token konnte nicht übergeben werden.");
    }
  }
  if(action==="stop"&&state==="running")await docker("stop","--time","90",w.container);
  if(action==="delete"){
    if(!["created","exited"].includes(state))throw Error("Server zuerst stoppen.");
    const volume=worldVolume(w);
    if(await docker("volume","inspect","--format",`{{index .Labels "${w.game?csLabel:label}"}}`,volume)!==w.owner)throw Error("Fremdes Volume.");
    await docker("rm",w.container);
    await docker("volume","rm",volume);
  }
}
