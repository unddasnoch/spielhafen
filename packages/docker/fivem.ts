import {isX86_64} from "./architecture.ts";
import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {createHash,randomUUID} from "node:crypto";
import {mkdtemp,readFile,rm,writeFile,copyFile} from "node:fs/promises";
import {statfs} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";

const exec=promisify(execFile);
const label="local.gameserverpanel.fivem";
const dataCommit="bb4991a608977650e59c647961dcf39d7ea98599";
const releases={
  legacy:{build:"38435",artifact:"https://cfx-downloads.akamaized.net/prod/01a23105-a67f-78e3-9b08-b9484342f464/fx.tar.xz"},
  enhanced:{build:"182",artifact:"https://cfx-downloads.akamaized.net/prod/01a241fc-f60a-7d1e-bf9c-09b478267a2c/cfx-server_linux_x64.tar.xz"}
} as const;
export type Edition=keyof typeof releases;
export type FiveM={owner:string;container:string;name:string;port:number;edition:Edition;build:string;exposure?:Exposure;maxClients?:number};
const image=(edition:Edition)=>`spielhafen-fivem:${edition}-${releases[edition].build}`;
import {poolCommand} from "./storage-pool.ts";
import {activeVolume} from "./volume-names.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  try{
    const {stdout}=await exec("docker",args,{timeout:900000,maxBuffer:8388608,windowsHide:true,signal:installSignal()});
    return stdout.trim();
  }catch(error){
    const e=error as {message?:string;stderr?:string};
    const detail=`${e.message??""}\n${e.stderr??""}`;
    if(/dockerDesktopLinuxEngine|failed to connect to the docker api|cannot connect to (?:the )?docker daemon|is the docker daemon running/i.test(detail))
      throw Error("Docker Desktop Linux-Engine nicht erreichbar. Docker Desktop starten und Linux-Container aktivieren. FiveM benötigt TCP und UDP 30120; Port 25565 gehört zu Minecraft.");
    if(args[0]==="build")throw Error("FiveM-Docker-Image konnte nicht gebaut werden. Docker-Speicherplatz und Netzwerkverbindung prüfen.");
    throw Error(`Docker konnte den FiveM-Schritt „${args[0]}“ nicht ausführen. Docker Desktop und verfügbaren Speicher prüfen.`);
  }
}
async function dockerInput(args:string[],input:string){
  await new Promise<void>((resolve,reject)=>{
    const child=spawn("docker",args,{windowsHide:true,stdio:["pipe","ignore","pipe"],signal:installSignal()});
    let stderr="";
    child.stderr?.on("data",chunk=>{if(stderr.length<2048)stderr+=chunk.toString();});
    child.once("error",reject);
    child.once("close",code=>code===0?resolve():reject(Error(`Docker-Konfigurationsübergabe fehlgeschlagen${stderr.trim()?`: ${stderr.trim().slice(0,500)}`:"."}`)));
    child.stdin?.on("error",()=>{});
    child.stdin?.end(input);
  });
}
async function cleanup(...args:string[]){return withoutInstallCancellation(()=>docker(...args));}
function missing(error:unknown){
  const e=error as {message?:string;stderr?:string};
  return /no such (?:container|volume|object)(?::|\b)/i.test(`${e.message??""}\n${e.stderr??""}`);
}
async function removeOwnedContainer(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("inspect","--type","container","--format",`{{index .Config.Labels "${label}"}}`,name);}
  catch(error){if(missing(error))return;throw error;}
  if(actual!==owner)throw Error("Der FiveM-Container gehört nicht zu diesem Server; er bleibt erhalten.");
  await cleanup("rm","-f",name);
}
async function removeOwnedVolume(name:string,owner:string){
  let actual:string;
  try{actual=await cleanup("volume","inspect","--format",`{{index .Labels "${label}"}}`,name);}
  catch(error){if(missing(error))return;throw error;}
  if(actual!==owner)throw Error("Das FiveM-Volume gehört nicht zu diesem Server; es bleibt erhalten.");
  await cleanup("volume","rm",name);
}
async function fetchFile(url:string,path:string,maxBytes:number){
  const response=await fetch(url,{redirect:"error",signal:timeoutSignal(180000),headers:{"User-Agent":"Spielhafen/0.5 (FXServer setup)"}});
  if(!response.ok)throw Error("Offizieller FiveM-Download nicht erreichbar.");
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length<1024||bytes.length>maxBytes)throw Error("FiveM-Download hat eine unerwartete Größe.");
  await writeFile(path,bytes,{flag:"wx"});
}
async function advertisedSize(url:string,maxBytes:number){
  const response=await fetch(url,{method:"HEAD",redirect:"error",signal:timeoutSignal(15000),headers:{"User-Agent":"Spielhafen/0.5 (FXServer setup)"}});
  const header=response.headers.get("content-length"),length=header===null?maxBytes:Number(header);
  if(!response.ok||!Number.isSafeInteger(length)||length<=0||length>maxBytes)throw Error("FiveM-Downloadgröße konnte vorab nicht sicher ermittelt werden.");
  return length;
}
export async function fivemPreflight(port:number,edition:Edition){
  const engine=await docker("info","--format","{{.OSType}}|{{.Architecture}}|{{.DockerRootDir}}");
  const [os,arch,root]=engine.split("|");
  if(os!=="linux")throw Error("FiveM erfordert Docker Desktop im Linux-Container-Modus.");
  if(!isX86_64(arch))throw Error("FXServer benötigt Docker auf x86-64.");
  if(!await portFree(port,"tcp"))throw Error(`FiveM-TCP-Port ${port} ist bereits belegt. Bitte freigeben oder einen anderen Port wählen.`);
  if(!await portFree(port,"udp"))throw Error(`FiveM-UDP-Port ${port} ist bereits belegt. Bitte freigeben oder einen anderen Port wählen.`);
  const release=releases[edition];
  const [artifactBytes,dataBytes]=await Promise.all([
    advertisedSize(release.artifact,700*1024*1024),
    advertisedSize(`https://codeload.github.com/citizenfx/cfx-server-data/tar.gz/${dataCommit}`,100*1024*1024)
  ]);
  const fs=await statfs(tmpdir());
  const availableBytes=fs.bavail*fs.bsize;
  const requiredBytes=(artifactBytes+dataBytes)*4+1024*1024*1024;
  if(availableBytes<requiredBytes)throw Error(`Zu wenig freier Speicher auf dem Arbeitslaufwerk (${(availableBytes/1073741824).toFixed(1)} GiB frei; vorläufig mindestens ${(requiredBytes/1073741824).toFixed(1)} GiB nötig).`);
  return {os,arch,port,protocols:["tcp","udp"],artifactBytes,dataBytes,availableBytes,requiredBytes};
}
export async function buildFivem(edition:Edition,progress:(step:string)=>void){
  const release=releases[edition],dir=await mkdtemp(join(tmpdir(),"spielhafen-fivem-"));
  try{
    progress(`FiveM ${edition}: offizielles FXServer-Artefakt und Cfx-Serverdaten laden`);
    await Promise.all([
      fetchFile(release.artifact,join(dir,"fx.tar.xz"),700*1024*1024),
      fetchFile(`https://codeload.github.com/citizenfx/cfx-server-data/tar.gz/${dataCommit}`,join(dir,"server-data.tar.gz"),100*1024*1024)
    ]);
    await copyFile("images/fivem/Dockerfile",join(dir,"Dockerfile"));
    await copyFile("images/fivem/entrypoint.sh",join(dir,"entrypoint.sh"));
    progress(`FiveM ${edition}: isoliertes Linux-Image bauen`);
    await docker("build","--label",`spielhafen.source=cfx-${edition}-${release.build}-${dataCommit}`,"-t",image(edition),dir);
  }finally{await rm(dir,{recursive:true,force:true});}
}
export function validFivemContainer(container:{Name:string;Config:{Labels?:Record<string,string>};Mounts:Array<{Name:string;Destination:string}>},w:FiveM){
  return container.Name===`/${w.container}`&&container.Config.Labels?.[label]===w.owner&&
    container.Mounts.some(m=>m.Name===activeVolume(`fivem-${w.owner}`)&&m.Destination==="/data");
}
function cfgString(value:string){return `"${value.replaceAll("\\","\\\\").replaceAll('"','\\"')}"`;}
export function fivemConfig(w:FiveM,key:string,resources:string[]=[],sqlPassword?:string){
  if(resources.length>128||resources.some(n=>!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,79}$/.test(n)))throw Error("Ungültige Startliste.");
  if(sqlPassword&&!/^[a-f0-9]{64}$/.test(sqlPassword))throw Error("Ungültiger Datenbankschlüssel.");
  return [
    "endpoint_add_tcp \"0.0.0.0:30120\"",
    "endpoint_add_udp \"0.0.0.0:30120\"",
    `sv_hostname ${cfgString(w.name)}`,
    `sv_maxclients ${w.maxClients??8}`,
    "sv_scriptHookAllowed 0",
    ...(sqlPassword&&resources.includes("oxmysql")?[`set mysql_connection_string "mysql://game:${sqlPassword}@database:3306/game"`]:[]),
    "ensure mapmanager","ensure chat","ensure spawnmanager","ensure basic-gamemode",
    ...resources.map(n=>`ensure ${n}`),
    `sv_licenseKey ${cfgString(key)}`,
    ""
  ].join("\n");
}
async function createContainer(w:FiveM,name=w.container){
  return docker("create","--interactive","--init","--name",name,"--label",`${label}=${w.owner}`,"--user","1000:1000",
    "--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","1024","--memory","4g","--cpus","4",
    "--log-opt","max-size=5m","--log-opt","max-file=2",
    "--tmpfs","/run/fivem:rw,noexec,nosuid,nodev,size=64k,uid=1000,gid=1000,mode=0700",
    "-v",`${activeVolume(`fivem-${w.owner}`)}:/data`,"-p",portMapping(w.port,30120,"tcp",w.exposure),"-p",portMapping(w.port,30120,"udp",w.exposure),image(w.edition));
}
async function provideConfig(w:FiveM,key:string,sqlPassword?:string){
  const {fivemResources}=await import("./mods.ts");
  const {enabled,items}=await fivemResources({kind:"fivem",server:w});
  const config=fivemConfig(w,key,enabled.filter(n=>items.includes(n)),sqlPassword);
  const digest=createHash("sha256").update(config).digest("hex");
  await dockerInput(["exec","-i",w.container,"sh","-ec",
    'umask 077; cd /run/fivem; cat > server.cfg.tmp; actual=$(sha256sum server.cfg.tmp); test "${actual%% *}" = "$1"; mv server.cfg.tmp server.cfg',
    "verify",digest],config);
}
async function startWithKey(w:FiveM,key:string,sqlPassword?:string){
  await docker("start",w.container);
  try{
    await provideConfig(w,key,sqlPassword);
  }catch(error){
    await docker("stop","--time","1",w.container).catch(()=>{});
    throw error;
  }
}
export async function installFivem(name:string,port:number,edition:Edition,key:string,exposure:Exposure|undefined,progress:(step:string)=>void,maxClients=8){
  if(!/^[\x21-\x7e]{8,4096}$/.test(key))throw Error("Cfx-Schlüssel fehlt oder enthält ungültige Zeichen.");
  const info=await docker("info","--format","{{.Architecture}} {{.MemTotal}}");
  if(!isX86_64(info.split(/\s+/,1)[0]))throw Error("FXServer benötigt Docker auf x86-64.");
  if(!await portFree(port,"tcp")||!await portFree(port,"udp"))throw Error("TCP- oder UDP-Port ist bereits belegt.");
  const release=releases[edition],source=`spielhafen.source=cfx-${edition}-${release.build}-${dataCommit}`;
  if(await docker("image","inspect","--format",'{{index .Config.Labels "spielhafen.source"}}',image(edition)).catch(()=>"")!==source)
    await buildFivem(edition,progress);
  const owner=randomUUID(),volume=`fivem-${owner}`;
  const w:FiveM={owner,container:`fivem-${owner}`,name,port,edition,build:release.build,exposure,maxClients};
  const remove=registerInstallCleanup(async()=>{await removeOwnedContainer(w.container,owner);await removeOwnedVolume(volume,owner);});
  let created=false;
  try{
    progress("FiveM: persistentes Server-Volume vorbereiten");
    await docker("volume","create","--label",`${label}=${owner}`,volume);
    await createContainer(w);created=true;
    remove();
    return w;
  }catch(error){
    if(created)await removeOwnedContainer(w.container,owner).catch(()=>{});
    await removeOwnedVolume(volume,owner).catch(()=>{});
    throw error;
  }
}
export async function fivemInspect(w:FiveM){
  const [container]=JSON.parse(await docker("inspect","--type","container",w.container));
  if(!validFivemContainer(container,w))
    throw Error("Fremde FiveM-Instanz oder ungültiges Volume.");
  return {state:String(container.State.Status),running:Boolean(container.State.Running),stdinOpen:Boolean(container.Config.OpenStdin)};
}
async function fivemConfigReady(w:FiveM){
  try{await docker("exec",w.container,"test","-s","/run/fivem/server.cfg");return true;}
  catch{return false;}
}
export async function fivemState(w:FiveM){
  const status=await fivemInspect(w);
  let ready=false,authenticated=false,configReady=false,players:{online:number;max:number}|null=null;
  if(status.running){
    configReady=await fivemConfigReady(w);
    try{
      const response=await fetch(`http://127.0.0.1:${w.port}/info.json`,{signal:AbortSignal.timeout(1000)});
      const info=response.ok?await response.json() as Record<string,unknown>:null;
      ready=!!info&&typeof info==="object"&&!Array.isArray(info);
      const max=Number((info?.vars as Record<string,unknown>|undefined)?.sv_maxClients);
      if(ready&&Number.isInteger(max)&&max>0){
        const roster=await fetch(`http://127.0.0.1:${w.port}/players.json`,{signal:AbortSignal.timeout(1000)}).then(r=>r.ok?r.json():null).catch(()=>null);
        if(Array.isArray(roster))players={online:roster.length,max};
      }
    }catch{}
    const logs=await docker("logs","--tail","200",w.container).catch(()=>"");
    authenticated=/Server license key authentication succeeded|Authenticated with cfx\.re Nucleus/i.test(logs);
  }
  return {...status,ready,authenticated,configReady,players};
}
export async function fivemControl(w:FiveM,action:"start"|"stop"|"delete",key?:string|null,sqlPassword?:string){
  const status=await fivemInspect(w);
  if(action==="start"){
    if(!key)throw Error("Cfx-Registrierungsschlüssel fehlt; im Tresor speichern.");
    if(status.running){if(!await fivemConfigReady(w))await provideConfig(w,key,sqlPassword);}
    else{
      if(!status.stdinOpen){
        await removeOwnedContainer(w.container,w.owner);
        await createContainer(w);
      }
      await startWithKey(w,key,sqlPassword);
    }
  }
  if(action==="stop"&&status.running)await docker("stop","--time","30",w.container);
  if(action==="delete"){
    if(status.running)throw Error("FiveM zuerst stoppen.");
    await removeOwnedContainer(w.container,w.owner);
    await removeOwnedVolume(activeVolume(`fivem-${w.owner}`),w.owner);
  }
}
export async function changeFivemPort(w:FiveM,port:number){
  const status=await fivemInspect(w);
  if(status.running)throw Error("FiveM zuerst vollständig stoppen, bevor der Port geändert wird.");
  if(port===w.port)return w;
  if(!await portFree(port,"tcp")||!await portFree(port,"udp"))throw Error(`FiveM-Port ${port} ist nicht gleichzeitig für TCP und UDP frei.`);
  const next={...w,port},replacement=`fivem-${w.owner}-port-${randomUUID().slice(0,8)}`;
  await createContainer(next,replacement);
  try{await removeOwnedContainer(w.container,w.owner);}
  catch(error){await cleanup("rm","-f",replacement).catch(()=>{});throw error;}
  return {...next,container:replacement};
}
export async function fivemAgreements(request:typeof fetch=fetch){
  const url="https://runtime.fivem.net/platform-license-agreement-12-sept-2023.pdf";
  const response=await request(url,{redirect:"error",signal:timeoutSignal(20000)});
  const content=Buffer.from(await response.arrayBuffer());
  if(!response.ok||content.length<10000||content.subarray(0,5).toString("ascii")!=="%PDF-")throw Error("Cfx-Plattformlizenz derzeit nicht eindeutig abrufbar.");
  const {sha}=await import("../sources/paper.ts");
  return {url,revision:sha(content)};
}
