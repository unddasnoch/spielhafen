import {execFile,spawn} from "node:child_process";
import {privileged} from "../config/access.ts";
import {directMount,directFile} from "./direct-storage.ts";
import {poolCommand,copyPool,poolPath} from "./storage-pool.ts";
import {activeVolume} from "./volume-names.ts";
import {promisify} from "node:util";
import {randomUUID,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {inspect,type Instance} from "./paper.ts";
import {fivemInspect,type FiveM} from "./fivem.ts";
import {ompRunning,type Omp} from "./openmp.ts";
import {worldStatus,type World} from "./enshrouded.ts";
import {GAME_IDS,gameStatus,gameLabel,type GameId,type GameWorld} from "./steam-games.ts";
import {TERRARIA_LABEL,terrariaStatus,type TerrariaWorld} from "./terraria.ts";
import {VENICE_LABEL,veniceStatus,type VeniceWorld} from "./venice.ts";
import {DIRECT_IDS,directAdapter,directLabel,isDirectGameId,type DirectGameId} from "./direct-games.ts";
import type {DirectWorld} from "./direct.ts";
import {parseTemplate,type Template} from "../templates/index.ts";
import {applyConfigChanges,configValues,verifyConfig,type ConfigSpec} from "../config/managed.ts";

const exec=promisify(execFile);
export const MANAGED_KINDS=["minecraft","fivem","openmp","enshrouded","cs2","terraria","venice-unleashed",...DIRECT_IDS,...GAME_IDS] as const;
export type ManagedKind=typeof MANAGED_KINDS[number];
export type ManagedServer=
  |{kind:"minecraft";server:Instance}
  |{kind:"fivem";server:FiveM}
  |{kind:"openmp";server:Omp}
  |{kind:"enshrouded";server:World}
  |{kind:"cs2";server:World}
  |{kind:"terraria";server:TerrariaWorld}
  |{kind:"venice-unleashed";server:VeniceWorld}
  |{kind:DirectGameId;server:DirectWorld}
  |{kind:GameId;server:GameWorld};
export type ManagedBackup={id:string;at:number;volume:string;terrariaVersion?:string;sql?:import("./database.ts").SqlBackup};
export type ManagedResourceUsage={cpuPercent:number;memoryUsage:string;memoryLimit:string;memoryPercent:number};

export function managedVolume(kind:ManagedKind,owner:string){
  const spec=originalVolume(kind,owner);
  return {...spec,volume:activeVolume(spec.volume)};
}
export function originalVolume(kind:ManagedKind,owner:string){
  switch(kind){
    case "minecraft":return {owner,volume:`panel-${owner}`,root:"/game",label:"local.gameserverpanel.owner"};
    case "fivem":return {owner,volume:`fivem-${owner}`,root:"/data",label:"local.gameserverpanel.fivem"};
    case "openmp":return {owner,volume:`omp-${owner}`,root:"/srv/Server",label:"local.gameserverpanel.openmp"};
    case "enshrouded":return {owner,volume:`ens-${owner}`,root:"/data",label:"local.gameserverpanel.enshrouded"};
    case "cs2":return {owner,volume:`cs2-${owner}`,root:"/data",label:"local.gameserverpanel.cs2"};
    case "terraria":return {owner,volume:`terraria-${owner}`,root:"/data",label:TERRARIA_LABEL};
    case "venice-unleashed":return {owner,volume:`venice-${owner}`,root:"/data",label:VENICE_LABEL};
    default:
      if(isDirectGameId(kind))return {owner,volume:`${kind}-${owner}`,root:kind==="windrose"?"/home/ue_user/app/R5/Saved":"/data",label:directLabel(kind)};
      return {owner,volume:`${kind}-${owner}`,root:"/data",label:gameLabel(kind)};
  }
}
const storage=(target:ManagedServer)=>managedVolume(target.kind,target.server.owner);
async function docker(...args:string[]){
  const handled=await poolCommand(args);
  if(handled!==undefined)return handled;
  const {stdout}=await exec("docker",args,{timeout:1800000,maxBuffer:2097152,windowsHide:true});
  return stdout.trim();
}
export function parseManagedResourceUsage(output:string):ManagedResourceUsage{
  const row=JSON.parse(output) as Record<string,unknown>;
  const percent=(value:unknown)=>{
    const match=/^(\d+(?:\.\d+)?)%$/.exec(String(value??"").trim());
    return match?Number(match[1]):NaN;
  };
  const [memoryUsage,memoryLimit,...extra]=String(row.MemUsage??"").split("/").map(value=>value.trim());
  const cpuPercent=percent(row.CPUPerc),memoryPercent=percent(row.MemPerc);
  if(!Number.isFinite(cpuPercent)||!Number.isFinite(memoryPercent)||!memoryUsage||!memoryLimit||extra.length)
    throw Error("Docker-Auslastungswerte sind ungültig.");
  return {cpuPercent,memoryUsage,memoryLimit,memoryPercent};
}
export async function managedResourceUsage(target:ManagedServer):Promise<ManagedResourceUsage>{
  const container=target.server.container;
  if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(container))throw Error("Ungültiger Servercontainer.");
  return parseManagedResourceUsage(await docker("stats","--no-stream","--format","{{json .}}",container));
}
async function stopped(target:ManagedServer){
  switch(target.kind){
    case "minecraft":return !await inspect(target.server);
    case "fivem":return !(await fivemInspect(target.server)).running;
    case "openmp":return !await ompRunning(target.server);
    case "enshrouded":case "cs2":return ["exited","created"].includes(await worldStatus(target.server));
    case "terraria":return ["exited","created"].includes(await terrariaStatus(target.server));
    case "venice-unleashed":return ["exited","created"].includes(await veniceStatus(target.server));
    default:
      if(isDirectGameId(target.kind))return ["exited","created"].includes(await directAdapter(target.kind)!.status(target.server as DirectWorld));
      return ["exited","created"].includes(await gameStatus(target.server as GameWorld));
  }
}
export async function managedRunningState(target:ManagedServer):Promise<"running"|"stopped"|"unknown">{
  const normalize=(state:string)=>(state==="running"||state==="ready")?"running":(state==="exited"||state==="created")?"stopped":"unknown";
  try{
    switch(target.kind){
      case "minecraft":return await inspect(target.server)?"running":"stopped";
      case "fivem":return (await fivemInspect(target.server)).running?"running":"stopped";
      case "openmp":return await ompRunning(target.server)?"running":"stopped";
      case "enshrouded":case "cs2":return normalize(await worldStatus(target.server));
      case "terraria":return normalize(await terrariaStatus(target.server));
      case "venice-unleashed":return normalize(await veniceStatus(target.server));
      default:
        if(isDirectGameId(target.kind))return normalize(await directAdapter(target.kind)!.status(target.server as DirectWorld));
        return normalize(await gameStatus(target.server as GameWorld));
    }
  }catch{return "unknown";}
}
async function verifyVolume(target:ManagedServer){
  const s=storage(target);
  const actual=await docker("volume","inspect","--format",`{{index .Labels "${s.label}"}}`,s.volume);
  if(actual!==s.owner)throw Error("Datenvolume ist dem Server nicht eindeutig zugeordnet. Vorgang zum Schutz der Daten abgebrochen.");
  return s;
}
export function safeRelativePath(value:string){
  if(typeof value!=="string"||value.length>240||value.includes("\\")||value.includes("\0")||value.startsWith("/"))
    throw Error("Ungültiger Dateipfad.");
  if(!value)return "";
  const parts=value.split("/");
  if(parts.length>12||parts.some(part=>!part||part==="."||part===".."||part.startsWith(".")))throw Error("Ungültiger Dateipfad.");
  return parts.join("/");
}
const script=`
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root='/data';
const textExtensions=/\\.(json|cfg|ini|txt|properties|ya?ml|log|conf|toml|xml|md|csv)$/i;
const editableExtensions=/\\.(json|cfg|ini|txt|properties|ya?ml|conf|toml|xml|md|csv)$/i;
const secretPattern=/(?:invite[ _-]?code|setup\\s+\\d{6,7}\\b|(?:password|passcode|token|secret|license[_ -]?key|sv_licensekey|rcon[_ -]?password)\\s*['"]?\\s*[:=]\\s*['"]?[^'"\\s,}]+)/i;
const hashOf=value=>crypto.createHash('sha256').update(value).digest('hex');
function safeName(name){return !name.startsWith('.')&&!/(?:^|[._-])(secret|token|password|passcode|setup[-_]?code|authcode|license|credential|key)(?:[._-]|$)/i.test(name)&&name.toLowerCase()!=='server.cfg'}
function locate(rel){
  if(rel){for(const part of rel.split('/'))if(!safeName(part))throw Error('Der Pfad ist geschützt.');}
  let current=root;
  for(const part of rel?rel.split('/'):[]){
    current=path.join(current,part);
    const stat=fs.lstatSync(current);
    if(stat.isSymbolicLink())throw Error('Symlinks werden im Dateibrowser nicht geöffnet.');
  }
  const actual=fs.realpathSync(current);
  if(actual!==root&&!actual.startsWith(root+'/'))throw Error('Dateipfad verlässt das Servervolume.');
  return current;
}
function configFile(rel,allowMissing){
  if(!rel||rel.startsWith('/')||rel.includes('\\\\')||rel.includes('\\0'))throw Error('Ungültiger Dateipfad.');
  const parts=rel.split('/');
  if(parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.')))throw Error('Ungültiger Dateipfad.');
  let current=root;
  for(let i=0;i<parts.length;i++){
    current=path.join(current,parts[i]);
    if(allowMissing&&i===parts.length-1&&!fs.existsSync(current))return current;
    const stat=fs.lstatSync(current);
    if(stat.isSymbolicLink())throw Error('Symlinks werden nicht geöffnet.');
  }
  const actual=fs.realpathSync(current);
  if(actual!==root&&!actual.startsWith(root+'/'))throw Error('Dateipfad verlässt das Servervolume.');
  return current;
}
function regularText(file){
  const stat=fs.lstatSync(file);
  if(stat.isSymbolicLink()||!stat.isFile()||stat.nlink!==1||stat.size>262144)throw Error('Datei ist keine reguläre Textdatei bis 256 KiB.');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
  return new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(fd));
}
if(process.argv[1]==='list'){
  const dir=locate(process.argv[2]||'');
  if(!fs.statSync(dir).isDirectory())throw Error('Kein Ordner.');
  const items=fs.readdirSync(dir,{withFileTypes:true}).slice(0,200).flatMap(entry=>{
    if(!safeName(entry.name)||entry.isSymbolicLink())return [];
    const full=path.join(dir,entry.name),stat=fs.lstatSync(full);
    if(stat.isSymbolicLink()||(!stat.isDirectory()&&!stat.isFile()))return [];
    return [{name:entry.name,path:(process.argv[2]?process.argv[2]+'/':'')+entry.name,type:stat.isDirectory()?'directory':'file',size:stat.isFile()?stat.size:0}];
  });
  console.log(JSON.stringify(items));
}else if(process.argv[1]==='read'){
  const rel=process.argv[2]||'',file=locate(rel);
  if(!textExtensions.test(file))throw Error('Dateityp wird im Browser nicht als Text geöffnet.');
  const text=regularText(file);
  if(secretPattern.test(text))throw Error('Datei enthält wahrscheinlich Zugangsdaten und wird nicht angezeigt.');
  const editable=editableExtensions.test(file)&&!/\\.log$/i.test(file);
  console.log(JSON.stringify({path:rel,text,size:Buffer.byteLength(text),hash:hashOf(text),editable}));
}else if(process.argv[1]==='write'){
  const rel=process.argv[2]||'',expected=process.argv[3]||'',file=locate(rel);
  if(!rel||!editableExtensions.test(file)||/\\.log$/i.test(file))throw Error('Dieser Dateityp kann im Browser nicht bearbeitet werden.');
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.nlink!==1||stat.size>262144)throw Error('Datei ist keine reguläre Textdatei bis 256 KiB.');
  const existing=regularText(file);
  if(secretPattern.test(existing))throw Error('Datei enthält wahrscheinlich Zugangsdaten und bleibt gesperrt.');
  if(hashOf(existing)!==expected)throw Error('Datei wurde inzwischen geändert. Bitte neu laden.');
  const text=fs.readFileSync(0,'utf8');
  if(Buffer.byteLength(text)>262144)throw Error('Datei wäre zu groß (maximal 256 KiB).');
  if(text.includes('\\0'))throw Error('Binärinhalt kann nicht gespeichert werden.');
  if(secretPattern.test(text))throw Error('Datei würde Zugangsdaten enthalten und bleibt gesperrt.');
  const dir=path.dirname(file),tmp=path.join(dir,'.panel-'+crypto.randomUUID());
  fs.writeFileSync(tmp,text,{flag:'wx',mode:0o600});
  try{fs.renameSync(tmp,file);}catch(e){fs.rmSync(tmp,{force:true});throw e;}
  console.log(JSON.stringify({ok:true,hash:hashOf(text),size:Buffer.byteLength(text)}));
}else if(process.argv[1]==='zomboid-admin'){
  console.log(JSON.stringify({text:regularText(path.join(root,'.panel-admin'))}));
}else if(process.argv[1]==='config-read'){
  const file=configFile(process.argv[2],true);
  if(!fs.existsSync(file))console.log(JSON.stringify({exists:false}));
  else console.log(JSON.stringify({exists:true,text:regularText(file)}));
}else if(process.argv[1]==='config-write'){
  const file=configFile(process.argv[2],true),dir=path.dirname(file);
  const text=new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(0));
  if(fs.existsSync(file)?hashOf(regularText(file))!==process.argv[3]:!!process.argv[3])throw Error('Datei wurde inzwischen geändert.');
  fs.mkdirSync(dir,{recursive:true});
  const tmp=path.join(dir,'.panel-'+require('node:crypto').randomUUID());
  fs.writeFileSync(tmp,text,{flag:'wx',mode:0o600});
  try{fs.renameSync(tmp,file);}catch(e){fs.rmSync(tmp,{force:true});throw e;}
  if(regularText(file)!==text)throw Error('Konfiguration konnte nicht bestätigt werden.');
  console.log(JSON.stringify({ok:true}));
}else throw Error('Unbekannte Dateiansicht.');
`;
async function helper(target:ManagedServer,args:string[],readOnly=true){
  const s=await verifyVolume(target);
  const root=await directMount(s,target.server.container,docker,false);
  if(root)return directFile(root,args);
  const access=readOnly?":ro":"";
  return docker("run","--rm","--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--pids-limit","64","--memory","256m","--cpus","1","--user","1000:1000",
    "-v",`${s.volume}:/data${access}`,"node:24-alpine","node","-e",script,...args);
}
async function helperInput(target:ManagedServer,args:string[],input:string){
  const s=await verifyVolume(target);
  const root=await directMount(s,target.server.container,docker,true);
  if(root){await directFile(root,args,input);return;}
  await new Promise<void>((resolve,reject)=>{
    const child=spawn("docker",["run","-i","--rm","--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges",
      "--pids-limit","64","--memory","256m","--cpus","1","--user","1000:1000",
      "-v",`${s.volume}:/data`,"node:24-alpine","node","-e",script,...args],{windowsHide:true,stdio:["pipe","ignore","pipe"]});
    let stderr="";
    child.stderr?.on("data",chunk=>{if(stderr.length<2048)stderr+=chunk.toString();});
    child.once("error",reject);
    child.once("close",code=>code===0?resolve():reject(Error(`${args[0]==="config-write"?"Konfiguration":"Datei"} konnte nicht gespeichert werden${stderr.trim()?`: ${stderr.trim().slice(0,300)}`:"."}`)));
    child.stdin?.on("error",()=>{});
    child.stdin?.end(input);
  });
}
export async function managedFiles(target:ManagedServer,path=""){
  const relative=safeRelativePath(path);
  if(!await stopped(target))throw Error("Server zuerst stoppen, damit Dateien konsistent angezeigt werden.");
  const result=await helper(target,["list",relative]);
  return {path:relative,entries:JSON.parse(result) as {name:string;path:string;type:"directory"|"file";size:number}[]};
}
export async function managedFile(target:ManagedServer,path:string){
  const relative=safeRelativePath(path);
  if(!relative)throw Error("Bitte zuerst eine Textdatei auswählen.");
  if(!await stopped(target))throw Error("Server zuerst stoppen, damit Dateien konsistent angezeigt werden.");
  return JSON.parse(await helper(target,["read",relative])) as {path:string;text:string;size:number;hash:string;editable:boolean};
}
export async function writeManagedFile(target:ManagedServer,path:string,text:string,hash:string){
  const relative=safeRelativePath(path);
  if(!relative||typeof text!=="string"||text.length>262144||!/^[a-f0-9]{64}$/i.test(hash))
    throw Error("Ungültige Dateiänderung.");
  if(Buffer.byteLength(text)>262144)throw Error("Datei wäre zu groß (maximal 256 KiB).");
  if(!await stopped(target))throw Error("Server zuerst stoppen, damit Dateien konsistent bearbeitet werden können.");
  await helperInput(target,["write",relative,hash],text);
  return managedFile(target,relative);
}
export async function managedLogs(target:ManagedServer){
  switch(target.kind){
    case "minecraft":await inspect(target.server);break;
    case "fivem":await fivemInspect(target.server);break;
    case "openmp":await ompRunning(target.server);break;
    case "enshrouded":case "cs2":await worldStatus(target.server);break;
    case "terraria":await terrariaStatus(target.server);break;
    case "venice-unleashed":await veniceStatus(target.server);break;
    default:
      if(isDirectGameId(target.kind))await directAdapter(target.kind)!.status(target.server as DirectWorld);
      else await gameStatus(target.server as GameWorld);
      break;
  }
  const output=await docker("logs","--tail","200",target.server.container);
  const log=cleanGameLog(output).slice(-24000);
  return {running:!(await stopped(target)),log};
}
export function cleanGameLog(output:string){
  return output.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,"").split(/\r?\n/).map(line=>
    /invite[ _-]?code|setup\s+\d{6,7}\b|password|passcode|secret|token|license.?key|rcon.?password|steam.?token|mysql_connection_string|mysql:\/\/|[a-f0-9]{64}/i.test(line)?"[vertrauliche Logzeile ausgeblendet]":line).join("\n");
}
const managedLogRoots: Partial<Record<ManagedKind,string[]>> = {
  minecraft:["logs","crash-reports"], enshrouded:["logs"], cs2:["logs"], fivem:["logs"],
  "project-zomboid":["Zomboid/Logs"], palworld:["Pal/Saved/Logs"],
  satisfactory:["FactoryGame/Saved/Logs"], "seven-days-to-die":["logs"],
  "ark-se":["ShooterGame/Saved/Logs"], "ark-survival-ascended":["ShooterGame/Saved/Logs"],
  valheim:["logs"], terraria:["Logs"],
};
export async function managedLogFiles(target:ManagedServer){
  const roots=managedLogRoots[target.kind]??["logs"],files:{path:string;size:number}[]=[];
  for(const root of roots){
    const result=await helper(target,["list",root]).catch(()=>"[]");
    let entries:{path:string;type:"file"|"directory";size:number}[]=[];
    try{entries=JSON.parse(result);}catch{}
    for(const entry of entries)
      if(entry.type==="file"&&/\.(?:log|txt|out|dmp)$/i.test(entry.path))files.push({path:entry.path,size:entry.size});
  }
  return {files};
}
export async function managedLogFile(target:ManagedServer,path:string){
  const roots=managedLogRoots[target.kind]??["logs"],relative=safeRelativePath(path);
  if(!roots.some(root=>relative.startsWith(root+"/"))||!/\.(?:log|txt|out|dmp)$/i.test(relative))
    throw Error("Diese Logdatei ist nicht freigegeben.");
  const result=JSON.parse(await helper(target,["read",relative])) as {path:string;text:string;size:number};
  return {path:result.path,text:cleanGameLog(result.text).slice(-65536),size:result.size};
}
async function copyVolume(source:string,destination:string){
  if(await copyPool(source,destination))return;
  await docker("run","--rm","--network","none","--read-only","--security-opt","no-new-privileges","--pids-limit","128","--memory","512m","--cpus","2",
    "-v",`${source}:/source:ro`,"-v",`${destination}:/destination`,"node:24-alpine","sh","-ec",
    "need=$(du -sk /source | cut -f1); free=$(df -Pk /destination | awk 'NR==2{print $4}'); [ \"$free\" -gt \"$need\" ] || { echo 'not enough free space'; exit 41; }; cp -a /source/. /destination/ && diff -qr /source /destination");
}
export async function createManagedBackup(target:ManagedServer):Promise<ManagedBackup>{
  if(!await stopped(target))throw Error("Server zuerst stoppen, damit das Backup konsistent ist.");
  const s=await verifyVolume(target),id=randomUUID(),at=Date.now(),volume=`spielhafen-backup-${target.kind}-${s.owner}-${id}`;
  await docker("volume","create","--label",`${s.label}=${s.owner}`,volume);
  try{await copyVolume(s.volume,volume);}
  catch(error){
    const actual=await docker("volume","inspect","--format",`{{index .Labels "${s.label}"}}`,volume).catch(()=>"");
    if(actual===s.owner)await docker("volume","rm",volume).catch(()=>{});
    throw Error(`Backup konnte nicht vollständig kopiert und geprüft werden. ${error instanceof Error?error.message:"Docker-Fehler"}`);
  }
  return {id,at,volume,...target.kind==="terraria"?{terrariaVersion:target.server.version}:{}};
}
export function validManagedBackup(kind:ManagedKind,owner:string,backup:ManagedBackup){
  return /^[0-9a-f-]{36}$/.test(backup.id)&&backup.volume===`spielhafen-backup-${kind}-${owner}-${backup.id}`;
}
async function checkedBackup(target:ManagedServer,backup:ManagedBackup){
  const s=storage(target);
  if(!validManagedBackup(target.kind,s.owner,backup))
    throw Error("Backup-Zuordnung ungültig; Volume bleibt erhalten.");
  const actual=await docker("volume","inspect","--format",`{{index .Labels "${s.label}"}}`,backup.volume);
  if(actual!==s.owner)throw Error("Backup gehört nicht zu diesem Server; Volume bleibt erhalten.");
  return s;
}
export async function deleteManagedBackup(target:ManagedServer,backup:ManagedBackup){
  const s=await checkedBackup(target,backup);
  await docker("volume","rm",backup.volume);
}
export async function replaceVolume(source:string,destination:string){
  if(await copyPool(source,destination,true))return;
  await docker("run","--rm","--network","none","--read-only","--security-opt","no-new-privileges","--pids-limit","128","--memory","512m","--cpus","2",
    "-v",`${source}:/source:ro`,"-v",`${destination}:/destination`,"node:24-alpine","sh","-ec",
    "need=$(du -sk /source | cut -f1); used=$(du -sk /destination | cut -f1); free=$(df -Pk /destination | awk 'NR==2{print $4}'); [ $((free+used)) -gt \"$need\" ] || { echo 'not enough free space'; exit 41; }; rm -rf /destination/* /destination/.[!.]* /destination/..?*; cp -a /source/. /destination/ && diff -qr /source /destination");
}
export async function restoreManagedBackup(target:ManagedServer,backup:ManagedBackup){
  if(!await stopped(target))throw Error("Server zuerst stoppen, damit das Backup wiederhergestellt werden kann.");
  const s=await checkedBackup(target,backup);
  const safety=await createManagedBackup(target);
  try{
    await replaceVolume(backup.volume,s.volume);
  }catch(error){
    try{await replaceVolume(safety.volume,s.volume);}
    catch{throw Error("Wiederherstellung fehlgeschlagen; auch der vorherige Stand konnte nicht zurückgespielt werden. Die Sicherung bleibt erhalten.");}
    await deleteManagedBackup(target,safety).catch(()=>{});
    throw Error("Wiederherstellung fehlgeschlagen; der vorherige Stand wurde wiederhergestellt.");
  }
  await deleteManagedBackup(target,safety).catch(()=>{});
}
export async function exportManagedBackup(target:ManagedServer,backup:ManagedBackup){
  await checkedBackup(target,backup);
  const root=await poolPath(backup.volume);
  if(root)return spawn("tar",["-czf","-","-C",root,"."],{windowsHide:true,stdio:["ignore","pipe","pipe"]});
  return spawn("docker",["run","--rm","--network","none","--read-only","--security-opt","no-new-privileges","--pids-limit","64","--memory","256m","--cpus","1",
    "-v",`${backup.volume}:/source:ro`,"node:24-alpine","tar","-czf","-","-C","/source","."],{windowsHide:true,stdio:["ignore","pipe","pipe"]});
}
const configTemplates:Partial<Record<ManagedKind,Template>>={
  openmp:parseTemplate(readFileSync("templates/openmp.yaml","utf8")),
  enshrouded:parseTemplate(readFileSync("templates/enshrouded.yaml","utf8")),
  cs2:parseTemplate(readFileSync("templates/cs2.yaml","utf8")),
  terraria:parseTemplate(readFileSync("templates/terraria.yaml","utf8")),
  "venice-unleashed":parseTemplate(readFileSync("templates/venice-unleashed.yaml","utf8")),
  ...Object.fromEntries(DIRECT_IDS.map(id=>[id,parseTemplate(readFileSync(`templates/${id}.yaml`,"utf8"))])),
  ...Object.fromEntries(GAME_IDS.map(id=>[id,parseTemplate(readFileSync(`templates/${id}.yaml`,"utf8"))]))
};
const sha256=(text:string)=>createHash("sha256").update(text).digest("hex");
function configSpec(kind:ManagedKind,path:string){
  const spec=configTemplates[kind]?.configs.find(c=>c.path===path);
  if(!spec)throw Error("Diese Konfigurationsdatei ist für diesen Server nicht freigegeben.");
  return spec;
}
export function managedConfigSpecs(kind:ManagedKind){
  return (configTemplates[kind]?.configs??[]).map(c=>({path:c.path,format:c.format,options:c.options}));
}
export async function readGameCredential(target:ManagedServer,path:string,key:string){
  if(target.kind==="project-zomboid"&&path==="Zomboid/Server/panel.ini"&&key==="initial-admin"){
    const result=JSON.parse(await helper(target,["zomboid-admin"]));
    if(typeof result.text!=="string"||!/^[a-f0-9]{32}$/.test(result.text))throw Error("Kein Startpasswort verfügbar.");
    return result.text as string;
  }
  if(target.kind==="terraria"&&target.server.edition==="tshock"&&key==="setup-code"&&path==="server/tshock/setup-code.txt"){
    const result=JSON.parse(await helper(target,["config-read",path]));
    const code=result.text?.trim();
    if(!result.exists||!code||!/^[1-9]\d{5,6}$/.test(code))throw Error("Kein Einrichtungscode verfügbar.");
    return code as string;
  }
  const spec=configSpec(target.kind,path);
  const option=spec.options.find(o=>o.key.join(".")===key&&o.type==="password");
  if(!option||!privileged(key))throw Error("Zugang nicht verfügbar.");
  const result=JSON.parse(await helper(target,["config-read",spec.path])) as {exists:boolean;text?:string};
  if(!result.exists||!result.text)throw Error("Konfiguration fehlt.");
  const value=configValues(spec.format,result.text,spec.options)[key];
  if(!value||/^change-me/i.test(value))throw Error("Kein Passwort verfügbar.");
  return value;
}
export async function readManagedConfig(target:ManagedServer,path:string){
  const spec:ConfigSpec=configSpec(target.kind,path);
  if(await managedRunningState(target)==="unknown")throw Error("Serverstatus unbekannt. Konfiguration bleibt gesperrt.");
  const result=JSON.parse(await helper(target,["config-read",spec.path])) as {exists:boolean;text?:string};
  if(!result.exists)return {path:spec.path,format:spec.format,options:spec.options,values:{},hash:"",exists:false};
  const raw=result.text!;
  const values=configValues(spec.format,raw,spec.options);
  const protectedKeys:string[]=[];
  for(const option of spec.options)if(option.type==="password"){
    const key=option.key.join(".");
    if(values[key])protectedKeys.push(key);
    delete values[key];
  }
  return {path:spec.path,format:spec.format,options:spec.options,values,protectedKeys,hash:sha256(raw),exists:true};
}
export async function writeManagedConfig(target:ManagedServer,path:string,changes:Record<string,string>,hash:string){
  const spec=configSpec(target.kind,path);
  if(!await stopped(target))throw Error("Server zuerst stoppen, damit die Konfiguration geändert werden kann.");
  if(!changes||typeof changes!=="object"||Array.isArray(changes))throw Error("Ungültige Änderungen.");
  const result=JSON.parse(await helper(target,["config-read",spec.path])) as {exists:boolean;text?:string};
  const raw=result.exists?result.text!:"";
  if(result.exists&&sha256(raw)!==hash)throw Error("Datei wurde inzwischen geändert. Bitte neu laden.");
  if(!result.exists&&hash)throw Error("Datei wurde inzwischen geändert. Bitte neu laden.");
  if(!result.exists&&spec.format==="json")throw Error("Konfigurationsdatei fehlt noch. Server einmal starten, damit das Spiel sie anlegt.");
  const text=applyConfigChanges(spec.format,raw,spec.options,changes);
  verifyConfig(spec,text,changes);
  if(Buffer.byteLength(text)>262144)throw Error("Konfigurationsdatei wäre zu groß.");
  await helperInput(target,["config-write",spec.path,hash],text);
  return {ok:true,hash:sha256(text)};
}
