import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {basename} from "node:path";
import {buffer} from "node:stream/consumers";
import {crc32} from "node:zlib";
import {fromBufferPromise} from "yauzl";
import type {Instance} from "./paper.ts";
import {managedRunningState,managedVolume,type ManagedServer} from "./management.ts";
import {buildTarGz} from "./tar.ts";

const exec=promisify(execFile);
export type ModEntry={name:string;title:string;version?:string;size?:number;enabled?:boolean|null;kind?:string;description?:string;detail?:string};
export type ModsOverview={mode:"bedrock"|"factorio"|"7dtd"|"pz";label:string;directory:string;entries:ModEntry[];canUpload:boolean;canToggle:boolean;accept:string;uploadLabel:string;note:string;portalUrl?:string};

/** Spiele mit Mod-Verwaltung im Serverdetail (Minecraft wird im Minecraft-Bereich separat verwaltet). */
export function modsSupported(kind:string,server:unknown){
  if(kind==="minecraft"){const k=((server as Instance)?.release?.kind)??"paper";return k!=="vanilla";}
  return kind==="bedrock"||kind==="factorio"||kind==="seven-days-to-die"||kind==="project-zomboid";
}

async function verifiedVolume(target:ManagedServer){
  const s=managedVolume(target.kind,target.server.owner);
  const label=(await exec("docker",["volume","inspect","--format",`{{index .Labels "${s.label}"}}`,s.volume],{timeout:30000,windowsHide:true})).stdout.trim();
  if(label!==s.owner)throw Error("Datenvolume ist dem Server nicht eindeutig zugeordnet. Vorgang zum Schutz der Daten abgebrochen.");
  return s;
}
function helperError(stderr:string){
  const clean=stderr.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"");
  const match=/Error: ([^\n]+)/.exec(clean);
  if(match)return match[1].trim();
  const line=clean.split(/\r?\n/).map(value=>value.trim()).filter(Boolean).at(-1);
  return line?.slice(0,300)??"Änderung im Servervolume fehlgeschlagen.";
}
async function runHelper(target:ManagedServer,script:string,args:string[]=[],options:{write?:boolean;input?:Buffer|string}={}):Promise<string>{
  const s=await verifiedVolume(target);
  const dockerArgs=["run","--rm",...(options.input!==undefined?["-i"]:[]),"--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--pids-limit","128","--memory","512m","--cpus","1","--user","1000:1000","-v",`${s.volume}:/data${options.write?"":":ro"}`,"node:24-alpine","node","-e",script,...args];
  if(options.input===undefined){
    try{
      const {stdout}=await exec("docker",dockerArgs,{timeout:120000,maxBuffer:33554432,windowsHide:true});
      return stdout.trim();
    }catch(error){
      const e=error as {stderr?:string;message?:string};
      throw Error(helperError(`${e.stderr??""}\n${e.message??""}`));
    }
  }
  return await new Promise<string>((resolve,reject)=>{
    const child=spawn("docker",dockerArgs,{windowsHide:true,stdio:["pipe","pipe","pipe"]});
    let stdout="",stderr="";
    child.stdout.on("data",chunk=>{if(stdout.length<33554432)stdout+=chunk.toString();});
    child.stderr.on("data",chunk=>{if(stderr.length<16384)stderr+=chunk.toString();});
    child.once("error",reject);
    child.once("close",code=>code===0?resolve(stdout.trim()):reject(Error(helperError(stderr))));
    child.stdin.on("error",()=>{});
    child.stdin.end(options.input);
  });
}
async function requireStopped(target:ManagedServer){
  const state=await managedRunningState(target);
  if(state==="unknown")throw Error("Serverstatus unbekannt. Änderungen an Mods sind vorsorglich gesperrt.");
  if(state!=="stopped")throw Error("Server zuerst stoppen, bevor Mods geändert werden.");
}
/** Schreibt eine Dateiliste als tar.gz in ein Zielverzeichnis des Servervolumes (ersetzt das Zielverzeichnis). */
export async function writeVolumeTree(target:ManagedServer,dest:string,files:{path:string;data:Buffer}[]){
  if(!/^\/data\/[A-Za-z0-9_./-]+$/.test(dest)||dest.split("/").some(part=>part===".."))throw Error("Ungültiger Zielordner.");
  const archive=buildTarGz(files),s=await verifiedVolume(target);
  const script='set -e; DEST="$1"; PARENT="$(dirname "$DEST")"; mkdir -p "$PARENT"; TMP="$DEST.panel-tmp-$$"; rm -rf "$TMP"; mkdir -p "$TMP"; tar -xzf - -C "$TMP"; rm -rf "$DEST"; mv "$TMP" "$DEST"';
  await new Promise<void>((resolve,reject)=>{
    const child=spawn("docker",["run","--rm","-i","--network","none","--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","128","--memory","512m","--cpus","1",
      "--user","1000:1000","-v",`${s.volume}:/data`,"node:24-alpine","sh","-c",script,"sh",dest],{windowsHide:true,stdio:["pipe","ignore","pipe"]});
    let stderr="";
    child.stderr.on("data",chunk=>{if(stderr.length<8192)stderr+=chunk.toString();});
    child.once("error",reject);
    child.once("close",code=>code===0?resolve():reject(Error(`Dateien konnten nicht ins Servervolume geschrieben werden.${stderr.trim()?` ${stderr.trim().split(/\r?\n/).at(-1)?.slice(0,200)}`:""}`)));
    child.stdin.on("error",()=>{});
    child.stdin.end(archive);
  });
}

function isJunkPath(path:string){
  const parts=path.split("/"),name=parts.at(-1)?.toLowerCase()??"";
  return parts.includes("__MACOSX")||name===".ds_store"||name==="thumbs.db"||parts.some(part=>part===".git");
}
export type ZipFile={path:string;data:Buffer};
/** Liest ein ZIP-Archiv vollständig in den Speicher und lehnt unsichere Einträge, Symlinks und Übergrößen ab. */
export async function readZipFiles(bytes:Buffer,limits:{maxEntries:number;maxTotal:number;maxFile:number}):Promise<ZipFile[]>{
  if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes.readUInt32LE(0)!==0x04034b50)throw Error("Datei ist kein gültiges ZIP-Archiv.");
  let zip;
  try{zip=await fromBufferPromise(bytes,{strictFileNames:true});}catch{throw Error("Datei ist kein gültiges ZIP-Archiv.");}
  const files:ZipFile[]=[];let total=0;
  try{
    if(zip.entryCount>limits.maxEntries)throw Error(`Archiv enthält zu viele Dateien (maximal ${limits.maxEntries}).`);
    for await(const entry of zip.eachEntry()){
      const path=entry.fileName;
      if(path.endsWith("/"))continue;
      if(entry.isEncrypted()||((entry.externalFileAttributes>>>16)&0xf000)===0xa000)throw Error("Archiv enthält unsichere Einträge (verschlüsselt oder Symlink).");
      if(path.startsWith("/")||path.includes("\\")||path.includes("\0")||path.split("/").some(part=>!part||part==="."||part===".."))
        throw Error("Archiv enthält ungültige Pfade.");
      if(isJunkPath(path))continue;
      if(entry.uncompressedSize>limits.maxFile)throw Error("Eine Datei im Archiv ist zu groß.");
      const data=await buffer(await zip.openReadStreamPromise(entry));
      total+=data.length;
      if(data.length>limits.maxFile||total>limits.maxTotal)throw Error("Archiv ist entpackt zu groß.");
      if(crc32(data)!==entry.crc32)throw Error("Archiv ist beschädigt (CRC-Prüfung fehlgeschlagen).");
      files.push({path,data});
    }
  }finally{zip.close();}
  return files;
}
async function readZipText(bytes:Buffer,entryName:string,maxBytes:number,limits:{maxEntries:number}){
  if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes.readUInt32LE(0)!==0x04034b50)throw Error("Datei ist kein gültiges ZIP-Archiv.");
  let zip;
  try{zip=await fromBufferPromise(bytes,{strictFileNames:true});}catch{throw Error("Datei ist kein gültiges ZIP-Archiv.");}
  let text:string|undefined,paths:string[]=[];
  try{
    if(zip.entryCount>limits.maxEntries)throw Error("Archiv enthält zu viele Dateien.");
    for await(const entry of zip.eachEntry()){
      const path=entry.fileName;
      if(path.endsWith("/"))continue;
      if(entry.isEncrypted()||((entry.externalFileAttributes>>>16)&0xf000)===0xa000)throw Error("Archiv enthält unsichere Einträge (verschlüsselt oder Symlink).");
      if(path.startsWith("/")||path.includes("\\")||path.includes("\0")||path.split("/").some(part=>!part||part==="."||part===".."))
        throw Error("Archiv enthält ungültige Pfade.");
      paths.push(path);
      if(path===entryName){
        if(entry.uncompressedSize>maxBytes)throw Error(`${entryName} ist zu groß.`);
        const data=await buffer(await zip.openReadStreamPromise(entry));
        if(crc32(data)!==entry.crc32)throw Error("Archiv ist beschädigt (CRC-Prüfung fehlgeschlagen).");
        text=data.toString("utf8");
      }
    }
  }finally{zip.close();}
  if(text===undefined)throw Error(`${entryName} fehlt im Archiv.`);
  return {text,paths};
}
export function slugifyModName(value:string,max=36){
  const slug=value.normalize("NFKD").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-+|-+$/g,"").toLowerCase().slice(0,max).replace(/-+$/,"");
  return slug||"pack";
}
function safeFolderName(value:string){
  return typeof value==="string"&&value.length>0&&value.length<=80&&!value.startsWith(".")&&!value.includes("..")&&
    [...value].every(ch=>(ch>="a"&&ch<="z")||(ch>="0"&&ch<="9")||ch==="-"||ch==="_"||ch===".");
}

/* ---------- Factorio ---------- */
const FACTORIO_SCRIPT=`
const fs=require("node:fs"),path=require("node:path");
const dir="/data/mods",listFile="/data/mod-list.json",cmd=process.argv[1];
function readJson(file,fallback){try{return JSON.parse(fs.readFileSync(file,"utf8"));}catch{return fallback;}}
function writeJson(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+"\\n");}
function parseVersion(text){if(!text)return null;const parts=text.split(".");if(parts.length<2||parts.length>4)return null;return parts.every(p=>p.length>0&&[...p].every(c=>c>="0"&&c<="9"))?text:null;}
function parseZip(file){if(!file.toLowerCase().endsWith(".zip"))return null;const base=file.slice(0,-4),i=base.lastIndexOf("_");if(i>0){const version=parseVersion(base.slice(i+1));if(version)return {name:base.slice(0,i),version,file};}return {name:base,version:"",file};}
function readMods(){
  let items=[];try{items=fs.readdirSync(dir,{withFileTypes:true});}catch{return [];}
  const mods=[];
  for(const item of items){
    if(item.isSymbolicLink())continue;
    const full=path.join(dir,item.name);
    if(item.isFile()){const parsed=parseZip(item.name);if(parsed){const stat=fs.statSync(full);mods.push({...parsed,title:"",size:stat.size});}}
    else if(item.isDirectory()){const info=readJson(path.join(full,"info.json"),null);if(info&&typeof info.name==="string"&&typeof info.version==="string")mods.push({name:info.name,version:info.version,file:item.name,title:String(info.title||""),size:0});}
  }
  return mods;
}
function readList(){const data=readJson(listFile,null);if(!data||!Array.isArray(data.mods))return {exists:false,data:{mods:[]}};return {exists:true,data};}
function enabledMap(list){const map={};for(const mod of list.mods)if(mod&&typeof mod.name==="string")map[mod.name]=mod.enabled===true;return map;}
function setEntry(data,name,enabled){if(!data.mods.some(m=>m&&m.name==="base"))data.mods.unshift({name:"base",enabled:true});const existing=data.mods.find(m=>m&&m.name===name);if(existing)existing.enabled=enabled;else data.mods.push({name,enabled});}
if(cmd==="list"){
  const mods=readMods(),list=readList(),map=enabledMap(list.data);
  for(const mod of mods)mod.enabled=list.exists?map[mod.name]===true:true;
  mods.sort((a,b)=>a.name.localeCompare(b.name));
  console.log(JSON.stringify({mods,hasList:list.exists}));
}else if(cmd==="add"){
  const name=process.argv[2],filename=process.argv[3],data=fs.readFileSync(0);
  fs.mkdirSync(dir,{recursive:true});
  for(const mod of readMods())if(mod.name===name&&mod.file!==filename&&mod.file.toLowerCase().endsWith(".zip")){try{fs.unlinkSync(path.join(dir,mod.file));}catch{}}
  fs.writeFileSync(path.join(dir,filename),data,{flag:"w"});
  const list=readList();setEntry(list.data,name,true);writeJson(listFile,list.data);
  console.log(JSON.stringify({ok:true}));
}else if(cmd==="toggle"){
  const name=process.argv[2],enabled=process.argv[3]==="true",list=readList();
  if(!list.exists)throw Error("Factorio hat noch keine mod-list.json angelegt. Bitte den Server einmal starten oder die Mod zuerst hinzufügen.");
  if(!list.data.mods.some(m=>m&&m.name===name))throw Error("Mod ist nicht in mod-list.json eingetragen.");
  setEntry(list.data,name,enabled);writeJson(listFile,list.data);console.log(JSON.stringify({ok:true}));
}else if(cmd==="remove"){
  const name=process.argv[2];let removed=false;
  for(const mod of readMods())if(mod.name===name){try{fs.rmSync(path.join(dir,mod.file),{recursive:true,force:true});removed=true;}catch{}}
  const list=readList();if(list.exists){const next=list.data.mods.filter(m=>!(m&&m.name===name));if(next.length!==list.data.mods.length){list.data.mods=next;writeJson(listFile,list.data);removed=true;}}
  if(!removed)throw Error("Mod nicht gefunden. Bitte Liste neu laden.");
  console.log(JSON.stringify({ok:true}));
}else throw Error("Unbekannte Aktion.");
`;
type FactorioListed={mods:{name:string;version:string;file:string;title:string;size:number;enabled:boolean}[];hasList:boolean};
async function factorioListed(target:ManagedServer){
  return JSON.parse(await runHelper(target,FACTORIO_SCRIPT,["list"])) as FactorioListed;
}
async function factorioOverview(target:ManagedServer):Promise<ModsOverview>{
  const listed=await factorioListed(target);
  return {mode:"factorio",label:"Factorio-Mods",directory:"mods",canUpload:true,canToggle:true,accept:".zip",
    uploadLabel:"Factorio-Mod-ZIP hinzufügen (mods.factorio.com)",portalUrl:"https://mods.factorio.com/",
    note:"Mods werden als ZIP (<name>_<version>.zip) im Ordner mods abgelegt und in mod-list.json aktiviert. Fehlende Abhängigkeiten werden beim Hinzufügen gemeldet. Das Factorio-Mod-Portal verlangt für automatische Downloads ein Factorio-Konto; deshalb kein Ein-Klick-Katalog.",
    entries:listed.mods.map(mod=>({name:mod.name,title:mod.title||mod.name,version:mod.version,size:mod.size,enabled:mod.enabled}))};
}
export type FactorioModInfo={name:string;version:string;title:string;dependencies:string[];required:string[];factorioVersion?:string};
export async function parseFactorioModZip(bytes:Buffer):Promise<FactorioModInfo>{
  const {text}=await readZipText(bytes,"info.json",65536,{maxEntries:5000});
  let data:any;
  try{data=JSON.parse(text);}catch{throw Error("info.json im Mod-Archiv ist kein gültiges JSON.");}
  if(typeof data?.name!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(data.name))throw Error("Mod-Name in info.json ist ungültig.");
  if(typeof data?.version!=="string"||!/^\d+\.\d+(?:\.\d+){0,2}$/.test(data.version))throw Error("Mod-Version in info.json ist ungültig.");
  const dependencies:string[]=Array.isArray(data.dependencies)?data.dependencies.filter((dep:unknown):dep is string=>typeof dep==="string").slice(0,100):[];
  const required=[...new Set<string>(dependencies.map(dep=>/^[a-zA-Z0-9_-]+/.exec(dep.trim())?.[0]).filter((name):name is string=>!!name&&name!=="base"))];
  return {name:data.name,version:data.version,title:typeof data.title==="string"?data.title.slice(0,120):data.name,dependencies,required,
    factorioVersion:typeof data.factorio_version==="string"?data.factorio_version:undefined};
}
async function addFactorioMod(target:ManagedServer,filename:string,data:Buffer){
  await requireStopped(target);
  if(!filename.toLowerCase().endsWith(".zip"))throw Error("Factorio-Mods müssen als ZIP-Archiv hochgeladen werden.");
  const info=await parseFactorioModZip(data),listed=await factorioListed(target);
  const installed=new Set(listed.mods.map(mod=>mod.name));
  const warnings:string[]=[];
  for(const dep of info.required)if(dep!==info.name&&!installed.has(dep))warnings.push(`Benötigte Abhängigkeit fehlt: ${dep}`);
  const serverVersion=(target.server as {version?:string}).version;
  if(serverVersion&&info.factorioVersion){
    const expected=info.factorioVersion.split(".").slice(0,2).join("."),actual=serverVersion.split(".").slice(0,2).join(".");
    if(expected!==actual)warnings.push(`Mod ist für Factorio ${info.factorioVersion} gedacht (installiert ${serverVersion}).`);
  }
  const outFilename=`${info.name}_${info.version}.zip`;
  await runHelper(target,FACTORIO_SCRIPT,["add",info.name,outFilename],{write:true,input:data});
  return {name:info.name,title:info.title,version:info.version,filename:outFilename,warnings};
}

/* ---------- Minecraft Bedrock Add-ons ---------- */
const BEDROCK_MOD_SCRIPT=`
const fs=require("node:fs"),path=require("node:path");
const cmd=process.argv[1],packs={behavior:"behavior_packs",resource:"resource_packs"};
function readJson(file,fallback){try{return JSON.parse(fs.readFileSync(file,"utf8"));}catch{return fallback;}}
function writeJson(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+"\\n");}
function safeFolder(name){return typeof name==="string"&&name.length>0&&name.length<=80&&[...name].every(c=>(c>="a"&&c<="z")||(c>="0"&&c<="9")||c==="-");}
function levelName(){let name="Bedrock level";try{const text=fs.readFileSync("/data/server.properties","utf8");for(const line of text.split(/\\r?\\n/)){if(line.startsWith("level-name=")){const value=line.slice(11).trim();if(value)name=value;}}}catch{}return name;}
function packFile(kind,level){return "/data/worlds/"+level+"/world_"+(kind==="behavior"?"behavior":"resource")+"_packs.json";}
function readPackList(kind,level){const list=readJson(packFile(kind,level),[]);return Array.isArray(list)?list:[];}
function versionOf(manifest){const value=manifest&&manifest.header&&manifest.header.version;if(Array.isArray(value))return value.map(Number);if(typeof value==="string")return value.split(".").map(Number);return [1,0,0];}
function describe(dir,kind){const manifest=readJson("/data/"+packs[kind]+"/"+dir+"/manifest.json",null);if(!manifest||!manifest.header||typeof manifest.header.uuid!=="string")return null;return {folder:dir,kind,title:String(manifest.header.name||dir),description:String(manifest.header.description||""),uuid:manifest.header.uuid,version:versionOf(manifest)};}
if(cmd==="list"){
  const level=levelName(),enabled={behavior:readPackList("behavior",level),resource:readPackList("resource",level)},out=[];
  for(const kind of ["behavior","resource"]){
    let dirs=[];try{dirs=fs.readdirSync("/data/"+packs[kind],{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&!e.name.startsWith(".")).map(e=>e.name);}catch{}
    for(const dir of dirs){const entry=describe(dir,kind);if(!entry)continue;entry.enabled=enabled[kind].some(p=>p&&String(p.pack_id).toLowerCase()===entry.uuid.toLowerCase());out.push(entry);}
  }
  console.log(JSON.stringify(out));
}else if(cmd==="toggle"){
  const [folder,kind,uuid,versionText,enableText]=process.argv.slice(2);
  if(!packs[kind]||!safeFolder(folder))throw Error("Ungueltige Pack-Art.");
  const level=levelName(),file=packFile(kind,level),list=readPackList(kind,level).filter(p=>p&&String(p.pack_id).toLowerCase()!==uuid.toLowerCase());
  if(enableText==="true")list.push({pack_id:uuid,version:JSON.parse(versionText)});
  writeJson(file,list);console.log(JSON.stringify({ok:true}));
}else if(cmd==="remove"){
  const [folder,kind,uuid]=process.argv.slice(2);
  if(!packs[kind]||!safeFolder(folder))throw Error("Ungueltige Pack-Art.");
  fs.rmSync("/data/"+packs[kind]+"/"+folder,{recursive:true,force:true});
  if(uuid){const level=levelName();for(const k of ["behavior","resource"]){const list=readPackList(k,level),next=list.filter(p=>p&&String(p.pack_id).toLowerCase()!==uuid.toLowerCase());if(next.length!==list.length)writeJson(packFile(k,level),next);}}
  console.log(JSON.stringify({ok:true}));
}else throw Error("Unbekannte Aktion.");
`;
type BedrockListed={folder:string;kind:"behavior"|"resource";title:string;description:string;uuid:string;version:number[];enabled:boolean};
export type BedrockPack={kind:"behavior"|"resource";folder:string;title:string;description:string;uuid:string;version:number[];files:ZipFile[]};
function manifestVersion(value:unknown):number[]{
  if(Array.isArray(value)&&value.length&&value.every(part=>Number.isInteger(part)&&part>=0&&part<=9999))return value.slice(0,4) as number[];
  if(typeof value==="string"&&/^\d+(\.\d+){0,3}$/.test(value))return value.split(".").map(Number);
  return [1,0,0];
}
/** Zerlegt ein .mcpack/.mcaddon/ZIP in Behavior- und Resource-Packs anhand der manifest.json-Dateien. */
export function extractBedrockPacks(files:ZipFile[]):{packs:BedrockPack[];warnings:string[]}{
  const cleaned=files.filter(file=>!isJunkPath(file.path));
  const manifests:Record<string,any>[]=[];
  for(const file of cleaned){
    const lower=file.path.toLowerCase();
    if(lower!=="manifest.json"&&!lower.endsWith("/manifest.json"))continue;
    if(file.path.split("/").length>4||file.data.length>262144)continue;
    let data:any,root:string;try{data=JSON.parse(file.data.toString("utf8"));}catch{continue;}
    root=file.path.slice(0,-"manifest.json".length).replace(/\/$/,"");
    const modules=Array.isArray(data?.modules)?data.modules:[];
    const hasData=modules.some((mod:any)=>mod?.type==="data"),hasResources=modules.some((mod:any)=>mod?.type==="resources");
    if(!hasData&&!hasResources)continue;
    const header=data?.header;
    if(!header||typeof header.uuid!=="string"||!/^[A-Za-z0-9-]{8,64}$/.test(header.uuid))continue;
    manifests.push({root,kind:hasData?"behavior":"resource",uuid:header.uuid,title:String(header.name||"Pack").slice(0,120),description:String(header.description||"").slice(0,300),version:manifestVersion(header.version)});
  }
  const warnings:string[]=[],roots=[...new Set(manifests.map(manifest=>manifest.root))].sort((a,b)=>a.length-b.length);
  const packs:BedrockPack[]=[],usedRoots=new Set<string>(),usedFolders=new Set<string>();
  for(const manifest of manifests){
    if(usedRoots.has(manifest.root))continue;
    usedRoots.add(manifest.root);
    if(packs.length>=20){warnings.push("Maximal 20 Packs pro Add-on; weitere Packs wurden übersprungen.");break;}
    const nestedRoots=roots.filter(root=>root!==manifest.root&&(manifest.root===""||root.startsWith(manifest.root+"/"))&&root.length>manifest.root.length);
    const prefix=manifest.root?manifest.root+"/":"";
    const packFiles=cleaned.filter(file=>file.path.startsWith(prefix)&&!nestedRoots.some(root=>file.path.startsWith(root+"/")))
      .map(file=>({path:file.path.slice(prefix.length),data:file.data})).filter(file=>file.path.length>0);
    if(!packFiles.some(file=>file.path.toLowerCase()==="manifest.json"))continue;
    const base=slugifyModName(manifest.title,30),suffix=manifest.uuid.replace(/[^A-Za-z0-9]/g,"").toLowerCase().slice(0,8)||"pack";
    let folder=`${base}-${suffix}`,counter=2;
    while(usedFolders.has(folder))folder=`${base}-${suffix}-${counter++}`;
    usedFolders.add(folder);
    packs.push({kind:manifest.kind,folder,title:manifest.title,description:manifest.description,uuid:manifest.uuid,version:manifest.version,files:packFiles});
  }
  return {packs,warnings};
}
async function bedrockListed(target:ManagedServer){
  return JSON.parse(await runHelper(target,BEDROCK_MOD_SCRIPT,["list"])) as BedrockListed[];
}
async function bedrockOverview(target:ManagedServer):Promise<ModsOverview>{
  const list=await bedrockListed(target);
  return {mode:"bedrock",label:"Bedrock-Add-ons (Behavior- & Resource-Packs)",directory:"behavior_packs / resource_packs",canUpload:true,canToggle:true,
    accept:".mcpack,.mcaddon,.zip",uploadLabel:"Add-on hinzufügen (.mcpack, .mcaddon oder ZIP)",
    note:"Add-ons werden anhand ihrer manifest.json als Behavior- oder Resource-Pack installiert und für die Welt (level-name aus server.properties) aktiviert oder deaktiviert. Server muss gestoppt sein. Nur vertrauenswürdige Add-ons verwenden.",
    entries:list.map(pack=>({name:pack.folder,title:pack.title,version:pack.version.join("."),enabled:pack.enabled,kind:pack.kind==="behavior"?"Behavior-Pack":"Resource-Pack",description:pack.description,detail:pack.uuid}))};
}
async function addBedrockAddon(target:ManagedServer,data:Buffer){
  await requireStopped(target);
  const files=await readZipFiles(data,{maxEntries:4000,maxTotal:128*1024*1024,maxFile:64*1024*1024});
  const {packs,warnings}=extractBedrockPacks(files);
  if(!packs.length)throw Error("Kein gültiges Bedrock-Add-on gefunden. Erwartet wird eine manifest.json mit Behavior-Modulen (data) oder Resource-Modulen (resources).");
  const written:BedrockPack[]=[];
  try{
    for(const pack of packs){
      await writeVolumeTree(target,`/data/${pack.kind==="behavior"?"behavior_packs":"resource_packs"}/${pack.folder}`,pack.files);
      written.push(pack);
    }
  }catch(error){
    for(const pack of written)await runHelper(target,BEDROCK_MOD_SCRIPT,["remove",pack.folder,pack.kind,pack.uuid],{write:true}).catch(()=>{});
    throw error;
  }
  return {packs:packs.map(pack=>({folder:pack.folder,kind:pack.kind,title:pack.title,version:pack.version})),warnings};
}
async function bedrockToggle(target:ManagedServer,folder:string,enabled:boolean){
  await requireStopped(target);
  const pack=(await bedrockListed(target)).find(entry=>entry.folder===folder);
  if(!pack)throw Error("Add-on nicht gefunden. Bitte Liste neu laden.");
  await runHelper(target,BEDROCK_MOD_SCRIPT,["toggle",pack.folder,pack.kind,pack.uuid,JSON.stringify(pack.version),enabled?"true":"false"],{write:true});
}
async function bedrockRemove(target:ManagedServer,folder:string){
  await requireStopped(target);
  const pack=(await bedrockListed(target)).find(entry=>entry.folder===folder);
  if(!pack)throw Error("Add-on nicht gefunden. Bitte Liste neu laden.");
  await runHelper(target,BEDROCK_MOD_SCRIPT,["remove",pack.folder,pack.kind,pack.uuid],{write:true});
}

/* ---------- 7 Days to Die Modlets ---------- */
const MODLET_SCRIPT=`
const fs=require("node:fs"),path=require("node:path"),dir="/data/Mods",cmd=process.argv[1];
function safeFolder(name){return typeof name==="string"&&name.length>0&&name.length<=90&&!name.startsWith(".")&&!name.includes("..")&&[...name].every(c=>(c>="a"&&c<="z")||(c>="A"&&c<="Z")||(c>="0"&&c<="9")||c==="-"||c==="_"||c===".");}
function tagValue(text,tag){
  const lower=text.toLowerCase(),start=lower.indexOf("<"+tag.toLowerCase());if(start<0)return "";
  const end=text.indexOf(">",start);if(end<0)return "";
  const openTag=text.slice(start,end+1),attr=/\\bvalue\\s*=\\s*"([^"]*)"/i.exec(openTag);
  if(attr)return attr[1];
  if(openTag.endsWith("/>"))return "";
  const close=lower.indexOf("</"+tag.toLowerCase()+">",end);if(close<0)return "";
  return text.slice(end+1,close).trim();
}
if(cmd==="list"){
  let dirs=[];try{dirs=fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&!e.name.startsWith(".")).map(e=>e.name);}catch{}
  const mods=[];
  for(const folder of dirs){
    let xml="";try{xml=fs.readFileSync(path.join(dir,folder,"ModInfo.xml"),"utf8");}catch{continue;}
    const rawName=tagValue(xml,"Name"),display=tagValue(xml,"DisplayName"),version=tagValue(xml,"Version"),author=tagValue(xml,"Author");
    mods.push({name:folder,title:display||rawName||folder,modName:rawName,version,author});
  }
  mods.sort((a,b)=>a.title.localeCompare(b.title));console.log(JSON.stringify(mods));
}else if(cmd==="remove"){
  const folder=process.argv[2];if(!safeFolder(folder))throw Error("Ungueltiger Mod-Ordner.");
  const target=path.join(dir,folder);if(!fs.existsSync(target))throw Error("Mod nicht gefunden. Bitte Liste neu laden.");
  fs.rmSync(target,{recursive:true,force:true});console.log(JSON.stringify({ok:true}));
}else throw Error("Unbekannte Aktion.");
`;
export type ModletInfo={name:string;displayName:string;version:string;author:string};
export function parseModletXml(text:string):ModletInfo{
  const value=(tag:string)=>{
    const open=new RegExp(`<${tag}(?:\\s+value\\s*=\\s*"([^"]*)")?[^>]*>`,"i").exec(text);
    if(!open)return "";
    if(open[1]!==undefined)return open[1].trim();
    const rest=text.slice(open.index+open[0].length);
    const close=new RegExp(`</${tag}>`,"i").exec(rest);
    return close?rest.slice(0,close.index).trim():"";
  };
  return {name:value("Name"),displayName:value("DisplayName"),version:value("Version"),author:value("Author")};
}
/** Normalisiert ein Ein-Mod-Archiv: ModInfo/marker muss im Wurzelverzeichnis oder in genau einem obersten Ordner liegen. */
export function normalizeSingleModArchive(files:ZipFile[],marker:string){
  const cleaned=files.filter(file=>!isJunkPath(file.path)).map(file=>({path:file.path.replace(/^\.\//,""),data:file.data})).filter(file=>file.path.length>0);
  if(!cleaned.length)throw Error("Archiv ist leer.");
  const lower=marker.toLowerCase();
  const atRoot=cleaned.some(file=>file.path.toLowerCase()===lower);
  let prefix="";
  if(!atRoot){
    const tops=new Set(cleaned.map(file=>file.path.split("/")[0]));
    const first=cleaned[0].path.split("/")[0];
    const singleFolder=cleaned.every(file=>file.path.includes("/"))&&tops.size===1;
    const markerInTop=cleaned.some(file=>{const parts=file.path.split("/");return parts.length===2&&parts[1].toLowerCase()===lower;});
    if(!singleFolder||!markerInTop)throw Error(`Archiv muss genau eine Mod enthalten (${marker} im Hauptordner oder in einem einzelnen Unterordner). Mehrere Mods bitte einzeln hochladen.`);
    prefix=first+"/";
  }
  const normalized=cleaned.map(file=>({path:prefix?file.path.slice(prefix.length):file.path,data:file.data}));
  if(normalized.some(file=>file.path.split("/").some(part=>!part||part==="..")))throw Error("Archiv enthält ungültige Pfade.");
  return normalized;
}
async function modletListed(target:ManagedServer){
  return JSON.parse(await runHelper(target,MODLET_SCRIPT,["list"])) as {name:string;title:string;modName:string;version:string;author:string}[];
}
async function modletOverview(target:ManagedServer):Promise<ModsOverview>{
  const list=await modletListed(target);
  return {mode:"7dtd",label:"7 Days to Die · Modlets",directory:"Mods",canUpload:true,canToggle:false,accept:".zip",
    uploadLabel:"Modlet-ZIP hinzufügen (mit ModInfo.xml)",portalUrl:"https://7daystodiemods.com/",
    note:"Modlets werden als Ordner unter Mods/ abgelegt (ModInfo.xml im Wurzelverzeichnis oder in einem einzelnen Unterordner). Server muss gestoppt sein; 7 Days to Die lädt Modlets nur beim Start. Deaktivieren ist nicht sicher möglich – zum Abschalten entfernen.",
    entries:list.map(mod=>({name:mod.name,title:mod.title||mod.name,version:mod.version||undefined,enabled:null,detail:mod.author?`von ${mod.author}`:undefined}))};
}
async function addModlet(target:ManagedServer,filename:string,data:Buffer){
  await requireStopped(target);
  if(!filename.toLowerCase().endsWith(".zip"))throw Error("7-Days-to-Die-Modlets müssen als ZIP-Archiv hochgeladen werden.");
  const base=filename.slice(0,-4),requested=slugifyModName(base,50);
  const files=await readZipFiles(data,{maxEntries:6000,maxTotal:160*1024*1024,maxFile:96*1024*1024});
  const normalized=normalizeSingleModArchive(files,"ModInfo.xml");
  const listed=await modletListed(target);
  let folder=requested,counter=2;
  while(listed.some(mod=>mod.name===folder))folder=`${requested}-${counter++}`;
  if(!safeFolderName(folder))throw Error("Ungültiger Mod-Ordner.");
  const info=parseModletXml(normalized.find(file=>file.path.toLowerCase()==="modinfo.xml")!.data.toString("utf8"));
  await writeVolumeTree(target,`/data/Mods/${folder}`,normalized);
  return {name:folder,title:info.displayName||info.name||base,version:info.version||undefined,warnings:[] as string[]};
}
async function removeModlet(target:ManagedServer,folder:string){
  await requireStopped(target);
  await runHelper(target,MODLET_SCRIPT,["remove",folder],{write:true});
}

/* ---------- Project Zomboid ---------- */
const PZ_SCRIPT=`
const fs=require("node:fs"),path=require("node:path"),dir="/data/Zomboid/mods",cmd=process.argv[1];
function safeFolder(name){return typeof name==="string"&&name.length>0&&name.length<=90&&!name.startsWith(".")&&!name.includes("..")&&[...name].every(c=>(c>="a"&&c<="z")||(c>="A"&&c<="Z")||(c>="0"&&c<="9")||c==="-"||c==="_"||c===".");}
function iniValue(text,key){for(const line of text.split(/\\r?\\n/)){if(line.startsWith(key+"=")){let value=line.slice(key.length+1).trim();if(value.startsWith('"')&&value.endsWith('"'))value=value.slice(1,-1);return value;}}return "";}
if(cmd==="list"){
  let dirs=[];try{dirs=fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&!e.name.startsWith(".")).map(e=>e.name);}catch{}
  const mods=[];
  for(const folder of dirs){
    let text="";try{text=fs.readFileSync(path.join(dir,folder,"mod.info"),"utf8");}catch{continue;}
    const id=iniValue(text,"id"),name=iniValue(text,"name"),version=iniValue(text,"version"),description=iniValue(text,"description");
    mods.push({name:folder,id,title:name||id||folder,version,description:description.slice(0,240)});
  }
  mods.sort((a,b)=>a.title.localeCompare(b.title));console.log(JSON.stringify(mods));
}else if(cmd==="remove"){
  const folder=process.argv[2];if(!safeFolder(folder))throw Error("Ungueltiger Mod-Ordner.");
  const target=path.join(dir,folder);if(!fs.existsSync(target))throw Error("Mod nicht gefunden. Bitte Liste neu laden.");
  fs.rmSync(target,{recursive:true,force:true});console.log(JSON.stringify({ok:true}));
}else throw Error("Unbekannte Aktion.");
`;
export type PzModInfo={id:string;name:string;version:string;description:string};
export function parsePzModInfo(text:string):PzModInfo{
  const value=(key:string)=>{
    for(const line of text.split(/\r?\n/)){
      if(line.trim().startsWith(key+"=")){let raw=line.trim().slice(key.length+1).trim();if(raw.startsWith('"')&&raw.endsWith('"'))raw=raw.slice(1,-1);return raw;}
    }
    return "";
  };
  return {id:value("id"),name:value("name"),version:value("version"),description:value("description")};
}
async function pzListed(target:ManagedServer){
  return JSON.parse(await runHelper(target,PZ_SCRIPT,["list"])) as {name:string;id:string;title:string;version:string;description:string}[];
}
async function pzOverview(target:ManagedServer):Promise<ModsOverview>{
  const list=await pzListed(target);
  return {mode:"pz",label:"Project Zomboid · Mods",directory:"Zomboid/mods",canUpload:true,canToggle:false,accept:".zip",
    uploadLabel:"Mod-ZIP hinzufügen (mit mod.info)",portalUrl:"https://steamcommunity.com/app/108600/workshop/",
    note:"Mods werden nach Zomboid/mods/<Name>/ entpackt (mod.info im Wurzelverzeichnis oder in einem einzelnen Unterordner). Aktiviert werden Mods in der Serverkonfiguration (panel.ini) über die Felder Mods (Mod-IDs, mit Semikolon getrennt) und WorkshopItems (Steam-Workshop-IDs); Karten zusätzlich über Map. Die Mod-IDs stehen unten in der Liste.",
    entries:list.map(mod=>({name:mod.name,title:mod.title||mod.name,version:mod.version||undefined,enabled:null,detail:mod.id?`Mod-ID: ${mod.id}`:undefined,description:mod.description||undefined}))};
}
async function addPzMod(target:ManagedServer,filename:string,data:Buffer){
  await requireStopped(target);
  if(!filename.toLowerCase().endsWith(".zip"))throw Error("Project-Zomboid-Mods müssen als ZIP-Archiv hochgeladen werden.");
  const base=filename.slice(0,-4),requested=slugifyModName(base,50);
  const files=await readZipFiles(data,{maxEntries:6000,maxTotal:160*1024*1024,maxFile:96*1024*1024});
  const normalized=normalizeSingleModArchive(files,"mod.info");
  const listed=await pzListed(target);
  let folder=requested,counter=2;
  while(listed.some(mod=>mod.name===folder))folder=`${requested}-${counter++}`;
  if(!safeFolderName(folder))throw Error("Ungültiger Mod-Ordner.");
  const info=parsePzModInfo(normalized.find(file=>file.path.toLowerCase()==="mod.info")!.data.toString("utf8"));
  await writeVolumeTree(target,`/data/Zomboid/mods/${folder}`,normalized);
  const warnings:string[]=[];
  if(!info.id)warnings.push("mod.info enthält keine id; aktivieren über Mods= ist ohne ID nicht möglich.");
  return {name:folder,title:info.name||info.id||base,id:info.id,version:info.version||undefined,warnings};
}
async function removePzMod(target:ManagedServer,folder:string){
  await requireStopped(target);
  await runHelper(target,PZ_SCRIPT,["remove",folder],{write:true});
}

/* ---------- Öffentliche, vereinheitlichte Schnittstelle ---------- */
export async function modsOverview(target:ManagedServer):Promise<ModsOverview>{
  switch(target.kind){
    case "bedrock":return bedrockOverview(target);
    case "factorio":return factorioOverview(target);
    case "seven-days-to-die":return modletOverview(target);
    case "project-zomboid":return pzOverview(target);
    default:throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
  }
}
export async function modsAdd(target:ManagedServer,filename:string,data:Buffer){
  const name=basename(filename);
  if(name!==filename||!name||name.length>220||name.startsWith(".")||name.includes(".."))throw Error("Ungültiger Dateiname.");
  if(data.length<4||data.length>134217728)throw Error("Mod-Datei ist leer oder zu groß (maximal 128 MiB).");
  switch(target.kind){
    case "bedrock":return await addBedrockAddon(target,data);
    case "factorio":return await addFactorioMod(target,filename,data);
    case "seven-days-to-die":return await addModlet(target,filename,data);
    case "project-zomboid":return await addPzMod(target,filename,data);
    default:throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
  }
}
export async function modsRemove(target:ManagedServer,name:string){
  switch(target.kind){
    case "bedrock":return await bedrockRemove(target,name);
    case "factorio":{
      await requireStopped(target);
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(name))throw Error("Ungültiger Mod-Name.");
      return await runHelper(target,FACTORIO_SCRIPT,["remove",name],{write:true});
    }
    case "seven-days-to-die":return await removeModlet(target,name);
    case "project-zomboid":return await removePzMod(target,name);
    default:throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
  }
}
export async function modsToggle(target:ManagedServer,name:string,enabled:boolean){
  if(target.kind==="bedrock")return await bedrockToggle(target,name,enabled);
  if(target.kind==="factorio"){
    await requireStopped(target);
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(name))throw Error("Ungültiger Mod-Name.");
    return await runHelper(target,FACTORIO_SCRIPT,["toggle",name,enabled?"true":"false"],{write:true});
  }
  throw Error("Für dieses Spiel können Mods nicht direkt umgeschaltet werden.");
}
export type ManagedModsKind="bedrock"|"factorio"|"seven-days-to-die"|"project-zomboid";
export const MANAGED_MODS_KINDS=["bedrock","factorio","seven-days-to-die","project-zomboid"] as const satisfies readonly ManagedModsKind[];
