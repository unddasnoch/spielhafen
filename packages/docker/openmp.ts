import {isX86_64} from "./architecture.ts";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
import {createSocket} from "node:dgram";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {copyFile,mkdtemp,writeFile,readFile,rm,mkdir} from "node:fs/promises";
import {buffer} from "node:stream/consumers";
import {crc32} from "node:zlib";
import {fromBufferPromise} from "yauzl";
import {portFree,portMapping,type Exposure} from "./network.ts";
import {sha} from "../sources/paper.ts";
import {installSignal,registerInstallCleanup,timeoutSignal,withoutInstallCancellation} from "./cancellation.ts";
import {ensureOpenMpConsole} from "./console-provision.ts";

const exec=promisify(execFile);
export const ompVersion="1.6.7.3218";
const image=`spielhafen-openmp:${ompVersion}`;
const checksum="0f7bfe70bb68ea780fe24a910b69412046e53d10feb65a9d4a9de8ff1f7f1329";
const label="local.gameserverpanel.openmp";
import {poolCommand} from "./storage-pool.ts";
import {activeVolume} from "./volume-names.ts";
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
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
type RconConfig={enable?:boolean;password?:string;[key:string]:unknown};

/** Prüft das vom Nutzer gesetzte open.mp-RCON-Passwort (Buchstaben/Zahlen, 8–32 Zeichen, kein Platzhalter). */
export function validateOmpRconPassword(value:unknown):string{
  if(typeof value!=="string"||value.length===0)throw Error("Bitte ein RCON-Passwort festlegen (8–32 Zeichen, nur Buchstaben und Zahlen).");
  if(value.length<8||value.length>32||!/^[A-Za-z0-9]+$/.test(value))
    throw Error("Das RCON-Passwort muss 8 bis 32 Zeichen lang sein und darf nur Buchstaben und Zahlen enthalten.");
  if(/^change-?me\d*$/i.test(value))throw Error("Das RCON-Passwort darf kein Standardplatzhalter wie changeme sein.");
  return value;
}
async function modeConfig(i:Omp,dir:string,password?:string):Promise<Record<string,unknown>>{
  if(password!==undefined)return {name:i.name,announce:false,enable_query:true,max_players:32,network:{port:7777},
    rcon:rconConfig(undefined,validateOmpRconPassword(password))};
  try{
    const file=join(dir,"existing-config.json");
    await docker("cp",`${i.container}:/srv/Server/config.json`,file);
    const parsed=JSON.parse(await readFile(file,"utf8"));
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error();
    return parsed;
  }catch{throw Error("open.mp-Konfiguration nicht lesbar. Gamemode-Wechsel abgebrochen.");}
}
function rconConfig(existing:RconConfig|undefined,password?:string):RconConfig{
  return password?{...(existing??{}),enable:true,password}:existing??{enable:false};
}
export function checkAmx(data:Buffer){
  const bad=()=>{throw Error("Keine gültige kompilierte Pawn-AMX-Datei (maximal 16 MiB).");};
  if(data.length<56||data.length>16777216||data.readUInt16LE(4)!==0xf1e0||data.readUInt16LE(10)!==8)bad();
  const [size,code,vars,heap,stack]=[0,12,16,20,24].map(offset=>data.readUInt32LE(offset));
  if(size<code||size>data.length||code<56||code>=vars||vars>heap||heap>stack||stack>134217728)bad();
}
export async function ompRunning(i:Omp){
  const [c]=JSON.parse(await docker("inspect","--type","container",i.container));
  if(c.Id!==i.container||c.Config.Labels[label]!==i.owner||!c.Mounts.some((m:{Name:string;Destination:string})=>m.Name===activeVolume(`omp-${i.owner}`)&&m.Destination==="/srv/Server"))throw Error("Fremde Serverinstanz.");
  return Boolean(c.State.Running);
}
export async function ompControl(i:Omp,action:"stop"|"start"|"delete"){
  const running=await ompRunning(i);
  if(action==="stop"&&running)await docker("stop","--time","30",i.container);
  if(action==="start"&&!running){await ensureOpenMpConsole(i.owner);await docker("start",i.container);}
  if(action==="delete"){
    if(running)throw Error("Server zuerst stoppen.");
    const volume=activeVolume(`omp-${i.owner}`);
    if(await docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume)!==i.owner)throw Error("Fremdes Volume.");
    await docker("rm",i.container);await docker("volume","rm",volume);
  }
}
export async function changeOmpRconPassword(i:Omp,password:string){
  const next=validateOmpRconPassword(password);
  if(await ompRunning(i))throw Error("Server zuerst stoppen.");
  const dir=await mkdtemp(join(tmpdir(),"omp-rcon-"));
  try{
    await docker("cp",`${i.container}:/srv/Server/config.json`,join(dir,"config.json"));
    let config:Record<string,unknown>;
    try{
      const parsed=JSON.parse(await readFile(join(dir,"config.json"),"utf8"));
      if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error();
      config=parsed as Record<string,unknown>;
    }catch{throw Error("open.mp-Konfiguration ist nicht lesbar.");}
    config.rcon=rconConfig(config.rcon&&typeof config.rcon==="object"?config.rcon as RconConfig:undefined,next);
    await writeFile(join(dir,"config.json"),JSON.stringify(config));
    await docker("cp",join(dir,"config.json"),`${i.container}:/srv/Server/config.json`);
  }finally{await rm(dir,{recursive:true,force:true});}
}
async function writeOmpConfig(i:Omp,dir:string,config:object){
  const expected=JSON.stringify(config);
  const file=join(dir,"config.json"),saved=join(dir,"config-verified.json");
  // docker cp creates a root-owned file; the server runs as UID 1000.
  await writeFile(file,expected,{mode:0o644});
  await docker("cp",file,`${i.container}:/srv/Server/config.json`);
  await docker("cp",`${i.container}:/srv/Server/config.json`,saved);
  if(await readFile(saved,"utf8")!==expected)throw Error("open.mp-Konfiguration konnte nicht bestätigt werden.");
}
export async function configureOmp(i:Omp,mode:string,bytes?:Buffer,rconPassword?:string){
  if(await ompRunning(i))throw Error("Server zuerst stoppen.");
  if(bytes)checkAmx(bytes);
  else if(!["gungame","derby","simpletdm"].includes(mode))throw Error("Gamemode fehlt.");
  const dir=await mkdtemp(join(tmpdir(),"amx-"));
  try{
    const config=await modeConfig(i,dir,rconPassword);
    const name=bytes?"custom-"+sha(bytes).slice(0,16):mode;
    if(bytes){
      await writeFile(join(dir,"mode.amx"),bytes);
      await docker("cp",join(dir,"mode.amx"),`${i.container}:/srv/Server/gamemodes/${name}.amx`);
    }
    config.pawn={main_scripts:[`${name} 1`],legacy_plugins:[],side_scripts:[]};
    await writeOmpConfig(i,dir,config);
    return {...i,mode:name};
  }finally{await rm(dir,{recursive:true,force:true});}
}
const ompSkipExt=/\.(pwn|inc|p|pawn|cpp|cc|cxx|h|hpp|sma|cs|exe|dll|bat|cmd|ps1|sh)$/i;
const ompRuntimeTop=/^(gamemodes|filterscripts|npcmodes|scriptfiles|plugins|components|config\.json|omp-server)$/i;
const ompAllowed=(path:string)=>{
  if(/^gamemodes\/[^/]+\.amx$/i.test(path))return "gamemode";
  if(/^filterscripts\/[^/]+\.amx$/i.test(path))return "filterscript";
  if(/^npcmodes\/[^/]+\.amx$/i.test(path))return "npc";
  if(/^(plugins|components)\/[^/]+\.so$/i.test(path))return "plugin";
  if(/^scriptfiles\/.+/.test(path)&&!ompSkipExt.test(path))return "data";
  if(path==="config.json")return "config";
  return null;
};
export type OmpPackage={files:Map<string,Buffer>;skipped:string[];mainScripts:string[];sideScripts:string[];legacyPlugins:string[];mode:string};
export async function inspectOmpPackage(bytes:Buffer):Promise<OmpPackage>{
  if(bytes.length<4||bytes.length>134217728)throw Error("open.mp-Paket muss ein ZIP-Archiv bis 128 MiB sein.");
  const bad=(message="Unsicherer oder beschädigter ZIP-Eintrag im open.mp-Paket."):never=>{throw Error(message);};
  let zip;
  try{zip=await fromBufferPromise(bytes,{strictFileNames:true});}catch{return bad("open.mp-Paket ist kein gültiges ZIP-Archiv.");}
  const raw:{entry:any;path:string}[]=[];
  const skipped:string[]=[],seen=new Set<string>(),files=new Map<string,Buffer>();
  let total=0;
  try{
    if(zip.entryCount>6000)bad("open.mp-Paket enthält zu viele Dateien (maximal 6000).");
    for await(const entry of zip.eachEntry()){
      if(entry.fileName.endsWith("/"))continue;
      total+=entry.uncompressedSize;
      if(total>268435456||entry.uncompressedSize>67108864)bad("open.mp-Paket ist zu groß (maximal 256 MiB entpackt, 64 MiB je Datei).");
      if(entry.isEncrypted()||((entry.externalFileAttributes>>>16)&0xf000)===0xa000||entry.fileName.startsWith("/")||/^[a-zA-Z]:/.test(entry.fileName)||entry.fileName.includes("\\"))
        bad();
      raw.push({entry,path:entry.fileName});
    }
    let paths=raw.map(item=>item.path),prefix="";
    while(paths.length&&paths.every(path=>path.includes("/"))){
      const top=paths[0].split("/")[0];
      if(!paths.every(path=>path.split("/")[0]===top)||ompRuntimeTop.test(top))break;
      prefix+=top+"/";paths=paths.map(path=>path.slice(top.length+1));
    }
    for(const {entry,path:rawPath} of raw){
      if(!rawPath.startsWith(prefix))bad();
      const path=rawPath.slice(prefix.length),parts=path.split("/");
      if(!path||parts.some(part=>!part||part==="."||part===".."))bad();
      if(parts.some(part=>part.startsWith("."))){if(skipped.length<200)skipped.push(path);continue;}
      const kind=ompAllowed(path);
      if(!kind||path.length>240){if(skipped.length<200)skipped.push(path);continue;}
      const key=path.toLowerCase();
      if(seen.has(key))bad("Doppelte Datei im open.mp-Paket: "+path);
      seen.add(key);
      const data=await buffer(await zip.openReadStreamPromise(entry));
      if(crc32(data)!==entry.crc32)bad("Prüfsumme im open.mp-Paket stimmt nicht: "+path);
      if(kind==="gamemode"||kind==="filterscript"||kind==="npc"){
        try{checkAmx(data);}catch{throw Error(`${path}: Keine gültige kompilierte 32-Bit-Pawn-AMX-Datei.`);}
      }
      if(kind==="plugin"&&(data.length<52||data[0]!==0x7f||data[1]!==0x45||data[2]!==0x4c||data[3]!==0x46||data[4]!==1))
        throw Error(`${path}: Keine gültige 32-Bit-Linux-Bibliothek (.so). Windows-DLLs werden nicht übernommen.`);
      if(kind==="config"&&data.length>1048576)bad("config.json im Paket ist zu groß.");
      files.set(path,data);
    }
  }finally{zip.close();}
  const configBytes=files.get("config.json");
  files.delete("config.json");
  let pawn:any={};
  if(configBytes){
    try{const parsed=JSON.parse(configBytes.toString("utf8"));if(parsed&&typeof parsed==="object"&&parsed.pawn&&typeof parsed.pawn==="object")pawn=parsed.pawn;}catch{bad("config.json im open.mp-Paket ist kein gültiges JSON.");}
  }
  const scriptEntry=(value:unknown)=>{
    if(typeof value!=="string")return null;
    const trimmed=value.trim();
    const match=/^([A-Za-z0-9_.-]+)(?:\s+(\d+))?$/.exec(trimmed);
    if(!match)return null;
    const name=match[1].replace(/\.amx$/i,"");
    if(!/^[A-Za-z0-9_.-]+$/.test(name))return null;
    return {name,value:match[2]?`${name} ${match[2]}`:name};
  };
  const rawMain=Array.isArray(pawn.main_scripts)?pawn.main_scripts:[];
  let mainScripts=rawMain.map(scriptEntry).filter((item:any)=>item&&files.has(`gamemodes/${item.name}.amx`)).map((item:any)=>item.value).slice(0,16);
  const modes=[...files.keys()].filter(path=>/^gamemodes\/[^/]+\.amx$/i.test(path)).map(path=>path.slice("gamemodes/".length,-4));
  if(!mainScripts.length){
    if(modes.includes("gungame"))mainScripts=["gungame 1"];
    else if(modes.length===1)mainScripts=[`${modes[0]} 1`];
    else if(!modes.length)throw Error("Im open.mp-Paket wurde kein Gamemode unter gamemodes/*.amx gefunden.");
    else throw Error(`Mehrere Gamemodes im Paket (${modes.slice(0,8).join(", ")}). Bitte config.json mit pawn.main_scripts mitliefern.`);
  }
  const rawSide=Array.isArray(pawn.side_scripts)?pawn.side_scripts:[];
  const sideScripts=rawSide.map((value:unknown)=>scriptEntry(typeof value==="string"?value.trim().replace(/^filterscripts\//,""):value))
    .filter((item:any)=>item&&files.has(`filterscripts/${item.name}.amx`))
    .map((item:any)=>`filterscripts/${item.value}`).slice(0,32);
  const rawPlugins=Array.isArray(pawn.legacy_plugins)?pawn.legacy_plugins:[];
  const legacyPlugins=rawPlugins.map((value:unknown)=>{
    if(typeof value!=="string")return null;
    const name=value.trim().replace(/\.so$/i,"");
    return /^[A-Za-z0-9_.-]+$/.test(name)&&files.has(`plugins/${name}.so`)?name:null;
  }).filter(Boolean).slice(0,32);
  const mode=mainScripts[0].split(/\s+/)[0];
  return {files,skipped,mainScripts,sideScripts,legacyPlugins,mode};
}
async function applyOmpPackage(i:Omp,pkg:OmpPackage,rconPassword?:string){
  const dir=await mkdtemp(join(tmpdir(),"omp-package-"));
  try{
    const config=await modeConfig(i,dir,rconPassword);
    const payload=join(dir,"payload");
    for(const [rel,data] of pkg.files){
      const target=join(payload,...rel.split("/"));
      await mkdir(dirname(target),{recursive:true});
      await writeFile(target,data);
    }
    if(pkg.files.size)await docker("cp",join(payload).replaceAll("\\","/")+"/.",`${i.container}:/srv/Server/`);
    config.pawn={main_scripts:pkg.mainScripts,legacy_plugins:pkg.legacyPlugins,side_scripts:pkg.sideScripts};
    await writeOmpConfig(i,dir,config);
    await docker("run","--rm","--network","none","--read-only","--pids-limit","64","--memory","256m","--user","0:0","-v",`omp-${i.owner}:/target`,"node:24-alpine","chown","-R","1000:1000","/target");
    return {...i,mode:pkg.mode};
  }finally{await rm(dir,{recursive:true,force:true});}
}
export async function configureOmpPackage(i:Omp,bytes:Buffer,rconPassword?:string){
  if(await ompRunning(i))throw Error("Server zuerst stoppen.");
  const pkg=await inspectOmpPackage(bytes);
  return applyOmpPackage(i,pkg,rconPassword);
}
async function createContainer(i:Omp,name=`omp-${i.owner}`){
  return docker("create","--name",name,"--label",`${label}=${i.owner}`,"--user","1000:1000","--cap-drop","ALL",
    "--security-opt","no-new-privileges","--pids-limit","256","--memory","768m","--cpus","2","--log-opt","max-size=5m","--log-opt","max-file=2",
    "-v",`${activeVolume(`omp-${i.owner}`)}:/srv/Server`,"-p",portMapping(i.port,7777,"udp",i.exposure),image);
}
export type OmpStart={mode:"gungame"|"custom"|"package";bytes?:Buffer};
export async function installOmp(name:string,port:number,exposure?:Exposure,start:OmpStart={mode:"gungame"},rconPassword?:string){
  const password=validateOmpRconPassword(rconPassword);
  if(!isX86_64(await docker("info","--format","{{.Architecture}}")))throw Error("open.mp benötigt Docker auf x86-64.");
  if(!await portFree(port,"udp"))throw Error("UDP-Port auf einer Netzwerkschnittstelle belegt.");
  if(start.mode!=="gungame"&&!start.bytes)throw Error("Für diese Startoption fehlt die hochgeladene Datei.");
  if(start.mode==="custom")checkAmx(start.bytes!);
  const pkg=start.mode==="package"?await inspectOmpPackage(start.bytes!):undefined;
  if(await docker("image","inspect","--format",'{{index .Config.Labels "spielhafen.source"}}',image).catch(()=>"")!==checksum)await buildOmp();
  const owner=randomUUID(),volume=`omp-${owner}`;
  let container="";
  const releaseCleanup=registerInstallCleanup(async()=>{await removeOwnedContainer(volume,owner);await removeVolume(volume,owner);});
  try{
    await docker("volume","create","--label",`${label}=${owner}`,volume);
    const initial={owner,container:"",name,port,mode:"gungame",exposure};
    container=await createContainer(initial,volume);
    const created={...initial,container};
    const configured=pkg?await applyOmpPackage(created,pkg,password):start.mode==="custom"?await configureOmp(created,"custom",start.bytes,password):await configureOmp(created,"gungame",undefined,password);
    releaseCleanup();
    return {server:configured,...(pkg?{packageInfo:{imported:pkg.files.size,skipped:pkg.skipped.length,mode:pkg.mode}}:{})};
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
    const volume=activeVolume(`omp-${i.owner}`);
    if(await docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume)!==i.owner)
      throw Error("Volume-Zuordnung ungültig; Installationsdaten bleiben erhalten.");
    await dockerCleanup("rm","-f",i.container);
    await dockerCleanup("volume","rm",volume);
  });
}
export async function ompPing(port:number){return (await ompInfo(port)).online;}
export function ompInfo(port:number){
  return new Promise<{online:number;max:number;locked:boolean}>((resolve,reject)=>{
    const s=createSocket("udp4");
    const packet=Buffer.from([83,65,77,80,127,0,0,1,port&255,port>>8,105]);
    const timer=setTimeout(()=>{s.close();reject(Error("Keine open.mp-Antwort."));},1200);
    s.once("error",e=>{clearTimeout(timer);s.close();reject(e);});
    s.on("message",(b,r)=>{
      if(r.port!==port||r.address!=="127.0.0.1"||b.length<16||!b.subarray(0,11).equals(packet))return;
      clearTimeout(timer);s.close();resolve({online:b.readUInt16LE(12),max:b.readUInt16LE(14),locked:b[11]!==0});
    });
    s.send(packet,port,"127.0.0.1");
  });
}
