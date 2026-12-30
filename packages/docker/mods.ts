import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
import {basename} from "node:path";
import {buffer} from "node:stream/consumers";
import {crc32} from "node:zlib";
import {fromBufferPromise} from "yauzl";
import type {Instance} from "./paper.ts";
import type {TerrariaWorld} from "./terraria.ts";
import {managedRunningState,managedVolume,type ManagedServer} from "./management.ts";
import {buildTarGz} from "./tar.ts";

const exec=promisify(execFile);
export type ModEntry={name:string;title:string;version?:string;size?:number;enabled?:boolean|null;kind?:string;description?:string;detail?:string;url?:string};
export type ModsOverview={mode:"bedrock"|"factorio"|"7dtd"|"pz"|"ark-asa"|"ark-se"|"tmodloader";label:string;directory:string;entries:ModEntry[];canUpload:boolean;canToggle:boolean;accept:string;uploadLabel:string;note:string;portalUrl?:string;
  /** ARK-Spiele verwalten Mod-IDs statt Dateien: Eingabefeld statt Upload. */
  canAddId?:boolean;idLabel?:string;idPlaceholder?:string};

/** Spiele mit Mod-Verwaltung im Serverdetail (Minecraft wird im Minecraft-Bereich separat verwaltet). */
export function modsSupported(kind:string,server:unknown){
  if(kind==="minecraft"){const k=((server as Instance)?.release?.kind)??"paper";return k!=="vanilla";}
  if(kind==="terraria")return (server as TerrariaWorld|undefined)?.edition==="tmodloader";
  return kind==="bedrock"||kind==="factorio"||kind==="seven-days-to-die"||kind==="project-zomboid"||kind==="ark-survival-ascended"||kind==="ark-se";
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
import {storageTask} from "./storage-task.ts";
async function runHelper(target:ManagedServer,script:string,args:string[]=[],options:{write?:boolean;input?:Buffer|string}={}):Promise<string>{
  const s=await verifiedVolume(target);
  if(process.env.PANEL_STORAGE_ROOT&&await managedRunningState(target)==="stopped"){
    const result=await storageTask(s.volume,script,args,options.write?options.input??"":undefined);
    if(result!==undefined)return result;
  }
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
/** Only resource names are returned. The helper never loads manifest code. */
export async function fivemResources(target:ManagedServer){
  if(target.kind!=="fivem")throw Error("FiveM erforderlich.");
  return JSON.parse(await runHelper(target,`
    const fs=require("node:fs"),root="/data/resources",list="/data/.spielhafen-resources.json",items=[],provides={};
    function scan(dir,depth){
      if(depth>4||!fs.lstatSync(dir).isDirectory())throw Error("Ungültiges Ressourcenverzeichnis.");
      for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
        if(entry.isSymbolicLink())throw Error("Symlink im Ressourcenverzeichnis.");
        if(!entry.isDirectory())continue;
        if(/^\\[.+\\]$/.test(entry.name))scan(dir+"/"+entry.name,depth+1);
        else{
          items.push(entry.name);
          const names=[];
          for(const manifest of ["fxmanifest.lua","__resource.lua"]){
            const file=dir+"/"+entry.name+"/"+manifest,stat=fs.lstatSync(file,{throwIfNoEntry:false});
            if(stat&&stat.isFile()&&!fs.lstatSync(file).isSymbolicLink()&&stat.size<=262144){
              const source=fs.readFileSync(file,"utf8").replace(/--\\[\\[[\\s\\S]*?\\]\\]/g,"").replace(/--[^\\n]*/g,"");
              for(const match of source.matchAll(/\\bprovides?\\s*\\(?\\s*(?:\\{([^}]*)\\}|['"]([\\w.-]+)['"])/g)){
                if(match[1])for(const word of match[1].matchAll(/['"]([\\w.-]+)['"]/g))names.push(word[1]);
                else if(match[2])names.push(match[2]);
              }
            }
          }
          provides[entry.name]=[...new Set(names)];
        }
      }
    }
    scan(root,0);
    const present=fs.lstatSync(list,{throwIfNoEntry:false});
    if(present&&(!present.isFile()||present.size>16384))throw Error("Ungültige Startliste.");
    const enabled=present?JSON.parse(fs.readFileSync(list,"utf8")):[];
    if(!Array.isArray(enabled)||enabled.length>128||enabled.some(n=>typeof n!=="string"||!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/.test(n)))throw Error("Ungültige Startliste.");
    console.log(JSON.stringify({items,enabled,provides}));
  `)) as {items:string[];enabled:string[];provides:Record<string,string[]>};
}
export async function addFivemResources(target:ManagedServer,resources:{name:string;files:ZipFile[]}[],replace=false){
  if(target.kind!=="fivem"||!resources.length||resources.length>32)throw Error("Ungültige Ressourcenliste.");
  const names=new Set<string>();
  for(const resource of resources){
    if(!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/.test(resource.name)||names.has(resource.name.toLowerCase())||!resource.files.length)
      throw Error("Ungültige oder doppelte Ressource.");
    names.add(resource.name.toLowerCase());
  }
  await requireStopped(target);
  const {items,enabled}=await fivemResources(target);
  const existing=new Set(items.map(name=>name.toLowerCase()));
  if(!replace&&resources.some(resource=>existing.has(resource.name.toLowerCase())))throw Error("Ressource vorhanden.");
  const nextEnabled=[...enabled,...resources.filter(resource=>!existing.has(resource.name.toLowerCase())).map(resource=>resource.name)];
  if(nextEnabled.length>128)throw Error("Startliste voll.");
  const input=JSON.stringify(resources.map(resource=>({name:resource.name,files:resource.files.map(f=>[f.path,f.data.toString("base64")])})));
  await runHelper(target,`
    const fs=require("node:fs"),path=require("node:path"),random=require("node:crypto").randomUUID();
    const destRoot="/data/resources",tmp="/data/.stage-"+random,list="/data/.spielhafen-resources.json";
    const replace=process.argv[2]==="replace",resources=JSON.parse(fs.readFileSync(0,"utf8")),names=new Set();
    if(!Array.isArray(resources)||!resources.length||resources.length>32)throw Error("Ungültige Ressourcenliste.");
    for(const resource of resources){
      if(!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/.test(resource.name)||names.has(resource.name.toLowerCase())||!Array.isArray(resource.files)||!resource.files.length)throw Error("Ungültige Ressource.");
      names.add(resource.name.toLowerCase());
    }
    if(!fs.lstatSync(destRoot).isDirectory())throw Error("Ressourcenverzeichnis fehlt.");
    fs.mkdirSync(tmp);
    const moved=[],old=[];
    try{
      for(const resource of resources){
        const dest=destRoot+"/"+resource.name,previous=fs.lstatSync(dest,{throwIfNoEntry:false});
        if(previous&&(!replace||!previous.isDirectory()||previous.isSymbolicLink()))throw Error("Ziel belegt.");
        fs.mkdirSync(tmp+"/"+resource.name);
        for(const [rel,data] of resource.files){
          if(typeof rel!=="string"||rel.split("/").some(part=>!part||part.startsWith("."))||rel.includes("\\\\")||rel.includes("\\0"))throw Error("Ungültiger Ressourcenpfad.");
          const file=path.join(tmp,resource.name,rel);
          fs.mkdirSync(path.dirname(file),{recursive:true});
          fs.writeFileSync(file,Buffer.from(data,"base64"),{flag:"wx"});
        }
      }
      const listTmp=list+"."+random;fs.writeFileSync(listTmp,process.argv[1],{flag:"wx"});
      for(const resource of resources){
        const dest=destRoot+"/"+resource.name;
        if(replace&&fs.lstatSync(dest,{throwIfNoEntry:false})){
          const previous=tmp+"/.rollback/"+resource.name;fs.mkdirSync(tmp+"/.rollback",{recursive:true});fs.renameSync(dest,previous);old.push({name:resource.name,path:previous});
        }
        fs.renameSync(tmp+"/"+resource.name,dest);moved.push(resource.name);
      }
      fs.renameSync(listTmp,list);
    }catch(error){
      for(const name of moved)fs.rmSync(destRoot+"/"+name,{force:true,recursive:true});
      for(const previous of old)if(fs.lstatSync(previous.path,{throwIfNoEntry:false}))fs.renameSync(previous.path,destRoot+"/"+previous.name);
      fs.rmSync(list+"."+random,{force:true});throw error;
    }finally{fs.rmSync(tmp,{force:true,recursive:true});}
  `,[JSON.stringify(nextEnabled),replace?"replace":"add"],{write:true,input});
}
export async function addFivemResource(target:ManagedServer,resource:string,files:ZipFile[]){
  await addFivemResources(target,[{name:resource,files}]);
}
export type FivemLibraryMeta={items:Record<string,{version:string;repository:string;digest:string;resources:string[];installedAt:number}>};
export async function fivemExtensionMeta(target:ManagedServer):Promise<FivemLibraryMeta>{
  if(target.kind!=="fivem")throw Error("FiveM erforderlich.");
  return JSON.parse(await runHelper(target,`
    const fs=require("node:fs"),file="/data/.spielhafen-extensions.json",stat=fs.lstatSync(file,{throwIfNoEntry:false});
    if(!stat){console.log(JSON.stringify({items:{}}));}
    else{
      if(!stat.isFile()||stat.size>65536)throw Error("Ungültige Erweiterungsmetadaten.");
      const data=JSON.parse(fs.readFileSync(file,"utf8"));
      if(!data||typeof data!=="object"||!data.items||typeof data.items!=="object"||Array.isArray(data.items))throw Error("Ungültige Erweiterungsmetadaten.");
      console.log(JSON.stringify(data));
    }
  `)) as FivemLibraryMeta;
}
export async function rustPluginInventory(target:ManagedServer){
  if(target.kind!=="rust")throw Error("Rust erforderlich.");
  return JSON.parse(await runHelper(target,`
    const fs=require("node:fs"),dir="/data/oxide/plugins",stat=fs.lstatSync(dir,{throwIfNoEntry:false});
    if(!stat||!stat.isDirectory()||fs.lstatSync(dir).isSymbolicLink())console.log(JSON.stringify({installed:false,plugins:[]}));
    else{
      const plugins=[];
      for(const entry of fs.readdirSync(dir,{withFileTypes:true}))if(entry.isFile()&&/\\.cs$/i.test(entry.name)&&!entry.name.startsWith("."))plugins.push(entry.name);
      console.log(JSON.stringify({installed:true,plugins:plugins.slice(0,500)}));
    }
  `)) as {installed:boolean;plugins:string[]};
}
export async function addRustPlugins(target:ManagedServer,plugins:{name:string;files:ZipFile[]}[]){
  if(target.kind!=="rust"||!plugins.length||plugins.length>32)throw Error("Ungültige Rust-Pluginliste.");
  const files:ZipFile[]=[];
  for(const plugin of plugins){
    if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,79}$/.test(plugin.name)||plugin.files.length!==1)throw Error("Ungültiges Rust-Plugin.");
    const file=plugin.files[0];
    if(file.path!==`${plugin.name}.cs`)throw Error("Ungültiger Plugin-Dateiname.");
    files.push(file);
  }
  await requireStopped(target);
  const inventory=await rustPluginInventory(target);
  if(!inventory.installed)throw Error("Oxide/uMod 2.0 nicht im Servervolume gefunden. Zuerst das Framework installieren.");
  const existing=new Set(inventory.plugins.map(name=>name.toLowerCase()));
  if(files.some(file=>existing.has(file.path.toLowerCase())))throw Error("Rust-Plugin bereits vorhanden.");
  const input=JSON.stringify(files.map(file=>[file.path,file.data.toString("base64")]));
  await runHelper(target,`
    const fs=require("node:fs"),path=require("node:path"),random=require("node:crypto").randomUUID();
    const dir="/data/oxide/plugins",stage="/data/.plugin-stage-"+random,items=JSON.parse(fs.readFileSync(0,"utf8"));
    if(!Array.isArray(items)||!items.length||items.length>32)throw Error("Ungültige Pluginliste.");
    if(!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error("Oxide-Pluginverzeichnis fehlt.");
    fs.mkdirSync(stage);
    const moved=[];
    try{
      for(const [name,data] of items){
        if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,79}\\.cs$/.test(name)||fs.lstatSync(dir+"/"+name,{throwIfNoEntry:false}))throw Error("Pluginname ungültig oder belegt.");
        fs.writeFileSync(stage+"/"+name,Buffer.from(data,"base64"),{flag:"wx",mode:420});
      }
      for(const [name] of items){fs.renameSync(stage+"/"+name,dir+"/"+name);moved.push(name);}
    }catch(error){for(const name of moved)fs.rmSync(dir+"/"+name,{force:true});throw error;}
    finally{fs.rmSync(stage,{force:true,recursive:true});}
  `,[],{write:true,input});
}
export async function cs2PluginInventory(target:ManagedServer){
  if(target.kind!=="cs2")throw Error("CS2 erforderlich.");
  return JSON.parse(await runHelper(target,`
    const fs=require("node:fs"),dir="/data/game/csgo/addons/counterstrikesharp/plugins",stat=fs.lstatSync(dir,{throwIfNoEntry:false});
    if(!stat||!stat.isDirectory()||fs.lstatSync(dir).isSymbolicLink())console.log(JSON.stringify({installed:false,plugins:[]}));
    else{
      const plugins=[];
      for(const entry of fs.readdirSync(dir,{withFileTypes:true}))if(entry.isDirectory()&&!entry.name.startsWith(".")&&entry.name!=="disabled")plugins.push(entry.name);
      console.log(JSON.stringify({installed:true,plugins:plugins.slice(0,500)}));
    }
  `)) as {installed:boolean;plugins:string[]};
}
export async function addCs2Plugins(target:ManagedServer,bundles:{name:string;files:ZipFile[]}[]){
  if(target.kind!=="cs2"||!bundles.length||bundles.length>32)throw Error("Ungültige CS2-Pluginliste.");
  const names=new Set<string>();
  for(const bundle of bundles){
    if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(bundle.name)||names.has(bundle.name.toLowerCase())||!bundle.files.length)throw Error("Ungültiges CS2-Plugin.");
    names.add(bundle.name.toLowerCase());
    if(!bundle.files.some(file=>file.path===`${bundle.name}.dll`))throw Error("CS2-Hauptbibliothek fehlt.");
    for(const file of bundle.files)if(!file.path||file.path.length>200||file.path.includes("\\")||file.path.includes("\0")||file.path.split("/").some(part=>!part||part==="."||part===".."||part.startsWith(".")))throw Error("Ungültiger CS2-Dateipfad.");
  }
  await requireStopped(target);
  const inventory=await cs2PluginInventory(target);
  if(!inventory.installed)throw Error("CounterStrikeSharp nicht im Servervolume gefunden. Zuerst Metamod und CounterStrikeSharp installieren.");
  const existing=new Set(inventory.plugins.map(name=>name.toLowerCase()));
  if(bundles.some(bundle=>existing.has(bundle.name.toLowerCase())))throw Error("CS2-Plugin bereits vorhanden.");
  const input=JSON.stringify(bundles.map(bundle=>({name:bundle.name,files:bundle.files.map(file=>[file.path,file.data.toString("base64")])})));
  await runHelper(target,`
    const fs=require("node:fs"),path=require("node:path"),random=require("node:crypto").randomUUID();
    const root="/data/game/csgo/addons/counterstrikesharp",dir=root+"/plugins",stage="/data/.plugin-stage-"+random,items=JSON.parse(fs.readFileSync(0,"utf8"));
    if(!Array.isArray(items)||!items.length||items.length>32)throw Error("Ungültige Pluginliste.");
    if(!fs.lstatSync(root).isDirectory()||!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error("CounterStrikeSharp-Pluginverzeichnis fehlt.");
    const names=new Set();for(const item of items){if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(item.name)||names.has(item.name.toLowerCase()))throw Error("Pluginname ungültig.");names.add(item.name.toLowerCase());}
    fs.mkdirSync(stage);
    const moved=[];
    try{
      for(const item of items){
        if(fs.lstatSync(dir+"/"+item.name,{throwIfNoEntry:false}))throw Error("Plugin bereits vorhanden.");
        const target=stage+"/"+item.name;fs.mkdirSync(target);
        for(const [rel,data] of item.files){
          if(typeof rel!=="string"||!rel||rel.length>200||rel.includes("\\\\")||rel.includes("\\0")||rel.split("/").some(part=>!part||part==="."||part===".."||part.startsWith(".")))throw Error("Ungültiger Pluginpfad.");
          const file=path.join(target,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(data,"base64"),{flag:"wx"});
        }
      }
      for(const item of items){fs.renameSync(stage+"/"+item.name,dir+"/"+item.name);moved.push(item.name);}
    }catch(error){for(const name of moved)fs.rmSync(dir+"/"+name,{force:true,recursive:true});throw error;}
    finally{fs.rmSync(stage,{force:true,recursive:true});}
  `,[],{write:true,input});
}
export async function tshockPluginInventory(target:ManagedServer){
  if(target.kind!=="terraria"||(target.server as TerrariaWorld).edition!=="tshock")throw Error("TShock erforderlich.");
  return JSON.parse(await runHelper(target,`
    const fs=require("node:fs"),dir="/data/server/ServerPlugins",core=dir+"/TShockAPI.dll";
    const stat=fs.lstatSync(dir,{throwIfNoEntry:false}),coreStat=fs.lstatSync(core,{throwIfNoEntry:false});
    if(!stat||!stat.isDirectory()||fs.lstatSync(dir).isSymbolicLink()||!coreStat||!coreStat.isFile())
      console.log(JSON.stringify({installed:false,plugins:[]}));
    else{
      const plugins=[];
      for(const entry of fs.readdirSync(dir,{withFileTypes:true}))
        if(entry.isFile()&&/\\.dll$/i.test(entry.name)&&entry.name.toLowerCase()!=="tshockapi.dll"&&!entry.name.startsWith("."))plugins.push(entry.name);
      console.log(JSON.stringify({installed:true,plugins:plugins.slice(0,500)}));
    }
  `)) as {installed:boolean;plugins:string[]};
}
export async function addTShockPlugins(target:ManagedServer,bundles:{name:string;files:ZipFile[]}[]){
  if(target.kind!=="terraria"||(target.server as TerrariaWorld).edition!=="tshock"||!bundles.length||bundles.length>32)throw Error("Ungültige TShock-Pluginliste.");
  const files:ZipFile[]=[];
  for(const bundle of bundles){
    if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(bundle.name)||bundle.name.toLowerCase()==="tshockapi"||bundle.files.length!==1)throw Error("Ungültiges TShock-Plugin.");
    const file=bundle.files[0];
    if(file.path!==`${bundle.name}.dll`||file.data.length<64||file.data.length>16*1024*1024||file.data[0]!==0x4d||file.data[1]!==0x5a)throw Error("Ungültige TShock-Plugin-Datei.");
    files.push(file);
  }
  await requireStopped(target);
  const inventory=await tshockPluginInventory(target);
  if(!inventory.installed)throw Error("TShock nicht im Servervolume gefunden. Zuerst das TShock-Profil installieren und starten.");
  const existing=new Set(inventory.plugins.map(name=>name.toLowerCase()));
  if(files.some(file=>existing.has(file.path.toLowerCase())))throw Error("TShock-Plugin bereits vorhanden.");
  const input=JSON.stringify(files.map(file=>[file.path,file.data.toString("base64")]));
  await runHelper(target,`
    const fs=require("node:fs"),random=require("node:crypto").randomUUID();
    const dir="/data/server/ServerPlugins",stage="/data/.plugin-stage-"+random,items=JSON.parse(fs.readFileSync(0,"utf8"));
    if(!Array.isArray(items)||!items.length||items.length>32)throw Error("Ungültige Pluginliste.");
    const core=fs.lstatSync(dir+"/TShockAPI.dll",{throwIfNoEntry:false});
    if(!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink()||!core||!core.isFile())throw Error("TShock-Pluginverzeichnis fehlt.");
    fs.mkdirSync(stage);
    const moved=[];
    try{
      for(const [name,data] of items){
        if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}\\.dll$/i.test(name)||name.toLowerCase()==="tshockapi.dll"||fs.lstatSync(dir+"/"+name,{throwIfNoEntry:false}))throw Error("Pluginname ungültig oder belegt.");
        fs.writeFileSync(stage+"/"+name,Buffer.from(data,"base64"),{flag:"wx",mode:420});
      }
      for(const [name] of items){fs.renameSync(stage+"/"+name,dir+"/"+name);moved.push(name);}
    }catch(error){for(const name of moved)fs.rmSync(dir+"/"+name,{force:true});throw error;}
    finally{fs.rmSync(stage,{force:true,recursive:true});}
  `,[],{write:true,input});
}
export async function saveFivemExtensionMeta(target:ManagedServer,meta:FivemLibraryMeta){
  if(target.kind!=="fivem")throw Error("FiveM erforderlich.");
  const input=JSON.stringify(meta);
  if(input.length>65536)throw Error("Erweiterungsmetadaten zu groß.");
  await runHelper(target,`
    const fs=require("node:fs"),file="/data/.spielhafen-extensions.json",tmp=file+"."+process.argv[1];
    const data=fs.readFileSync(0,"utf8");JSON.parse(data);
    fs.writeFileSync(tmp,data,{flag:"wx",mode:384});fs.renameSync(tmp,file);
  `,[randomUUID().slice(0,8)],{write:true,input});
}
/** Schreibt eine Dateiliste als tar.gz in ein Zielverzeichnis des Servervolumes (ersetzt das Zielverzeichnis). */
export async function writeVolumeTree(target:ManagedServer,dest:string,files:{path:string;data:Buffer}[]){
  if(!/^\/data\/[A-Za-z0-9_./-]+$/.test(dest)||dest.split("/").some(part=>part===".."))throw Error("Ungültiger Zielordner.");
  const archive=buildTarGz(files),s=await verifiedVolume(target);
  if(process.env.PANEL_STORAGE_ROOT&&await managedRunningState(target)==="stopped"){
    const result=await storageTask(s.volume,`
      const fs=require("node:fs"),path=require("node:path"),dest=process.argv[1];
      const tmp=dest+".panel-"+require("node:crypto").randomUUID();
      fs.mkdirSync(tmp,{recursive:true});
      try{
        for(const [rel,base64] of JSON.parse(fs.readFileSync(0,"utf8"))){
          if(!rel||rel.split("/").some(part=>!part||part==="."||part===".."))throw Error();
          const file=tmp+"/"+rel;
          fs.mkdirSync(path.dirname(file),{recursive:true});
          fs.writeFileSync(file,Buffer.from(base64,"base64"),{flag:"wx"});
        }
        if(fs.existsSync(dest))throw Error();
        fs.renameSync(tmp,dest);
      }finally{fs.rmSync(tmp,{recursive:true,force:true});}
    `,[dest],JSON.stringify(files.map(file=>[file.path,file.data.toString("base64")])));
    if(result!==undefined)return;
  }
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
const dir="/data/mods",listFile=fs.existsSync("/data/.panel-mod-directory")?"/data/mods/mod-list.json":"/data/mod-list.json",cmd=process.argv[1];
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

/* ---------- ARK: Survival Ascended & Survival Evolved (Mod-IDs) ---------- */
// Beide ARK-Spiele laden Mods selbst anhand ihrer IDs: ASA über CurseForge-Projekt-IDs
// (-mods=...), ASE über Steam-Workshop-IDs (ActiveMods + -automanagedmods). Das Panel
// verwaltet daher keine Dateien, sondern die geordnete ID-Liste in der Serverkonfiguration.
export const ARK_MAX_MODS=100;
export function isValidModId(value:string){
  return /^[1-9]\d{0,11}$/.test(value);
}
export function parseModIds(value:string|undefined|null){
  const raw=String(value??"").trim();
  if(!raw)return [];
  const tokens=raw.split(",").map(token=>token.trim());
  const ids:string[]=[];
  for(const token of tokens){
    if(!isValidModId(token))throw Error("Die Mod-Liste enthält einen ungültigen Eintrag. Erlaubt sind nur Zahlen-IDs, getrennt durch Kommas.");
    if(!ids.includes(token))ids.push(token);
  }
  return ids;
}
export function addModId(value:string|undefined|null,id:string){
  const clean=String(id??"").trim();
  if(!isValidModId(clean))throw Error("Ungültige Mod-ID. Bitte nur die Zahl aus der Mod-Adresse eingeben.");
  const ids=parseModIds(value);
  if(ids.includes(clean))throw Error("Diese Mod-ID ist bereits eingetragen.");
  if(ids.length>=ARK_MAX_MODS)throw Error(`Maximal ${ARK_MAX_MODS} Mods pro Server.`);
  return [...ids,clean].join(",");
}
export function removeModId(value:string|undefined|null,id:string){
  const ids=parseModIds(value);
  if(!ids.includes(id))throw Error("Mod-ID ist nicht eingetragen. Bitte Liste neu laden.");
  return ids.filter(entry=>entry!==id).join(",");
}
/** Liest einen Schlüssel aus einem Abschnitt einer INI-Datei (ohne Kommentare, Groß/klein egal). */
export function readIniValue(raw:string,section:string,key:string){
  let current="";
  for(const line of raw.split(/\r?\n/)){
    const trimmed=line.trim();
    if(!trimmed||/^[;#]/.test(trimmed))continue;
    const header=/^\[([^\]]+)\]/.exec(trimmed);
    if(header){current=header[1].trim();continue;}
    if(current.toLowerCase()!==section.toLowerCase())continue;
    const match=/^([\w.-]+)\s*=\s*(.*?)\s*$/.exec(trimmed);
    if(match&&match[1].toLowerCase()===key.toLowerCase())return match[2];
  }
  return undefined;
}
/** Setzt einen Schlüssel im Abschnitt einer INI-Datei; andere Abschnitte, Kommentare und Zeilen bleiben erhalten. */
export function setIniValue(raw:string,section:string,key:string,value:string){
  const lines=raw?raw.split(/\r?\n/):[];
  if(lines.length&&lines.at(-1)==="")lines.pop();
  const lowerSection=section.toLowerCase(),lowerKey=key.toLowerCase();
  let current="",sectionIndex=-1,updated=false;
  const out:string[]=[];
  for(const line of lines){
    const trimmed=line.trim();
    const header=/^\[([^\]]+)\]/.exec(trimmed);
    if(header){
      current=header[1].trim().toLowerCase();
      if(current===lowerSection&&sectionIndex<0)sectionIndex=out.length;
      out.push(line);continue;
    }
    if(current===lowerSection){
      const name=/^([\w.-]+)\s*=/.exec(trimmed);
      if(name&&name[1].toLowerCase()===lowerKey){
        if(!updated){out.push(`${key}=${value}`);updated=true;}
        continue;
      }
    }
    out.push(line);
  }
  if(!updated){
    if(sectionIndex>=0)out.splice(sectionIndex+1,0,`${key}=${value}`);
    else out.push(`[${section}]`,`${key}=${value}`);
  }
  return out.join("\n")+"\n";
}
/** Liest einen Schlüssel aus einer Java-Properties-Datei (z. B. panel/server.properties). */
export function readPropertiesValue(raw:string,key:string){
  for(const line of raw.split(/\r?\n/)){
    const match=/^\s*([^#!\s=:]+)\s*[=:]\s*(.*?)\s*$/.exec(line);
    if(match&&match[1]===key)return match[2];
  }
  return undefined;
}
/** Setzt einen Schlüssel in einer Properties-Datei; Kommentare und fremde Schlüssel bleiben erhalten. */
export function setPropertiesValue(raw:string,key:string,value:string){
  const lines=raw?raw.split(/\r?\n/):[];
  if(lines.length&&lines.at(-1)==="")lines.pop();
  let updated=false;
  const out:string[]=[];
  for(const line of lines){
    const match=/^\s*([^#!\s=:]+)\s*[=:]\s*(.*?)\s*$/.exec(line);
    if(match&&match[1]===key){
      if(!updated){out.push(`${key}=${value}`);updated=true;}
      continue;
    }
    out.push(line);
  }
  if(!updated)out.push(`${key}=${value}`);
  return out.join("\n")+"\n";
}
const VOLUME_TEXT_SCRIPT=`
const fs=require("node:fs"),path=require("node:path");
const cmd=process.argv[1],rel=process.argv[2];
if(!/^[A-Za-z0-9_.\\/-]{1,200}$/.test(rel)||rel.split("/").some(p=>!p||p==="."||p===".."||p.startsWith(".")))throw Error("Ungültiger Dateipfad.");
const file=path.join("/data",rel);
if(cmd==="read"){
  console.log(fs.existsSync(file)?fs.readFileSync(file,"utf8"):"");
}else if(cmd==="write"){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=path.join(path.dirname(file),".panel-"+process.pid+"-"+Date.now());
  fs.writeFileSync(tmp,fs.readFileSync(0,"utf8"),{flag:"wx",mode:0o644});
  fs.renameSync(tmp,file);
  console.log("ok");
}else throw Error("Unbekannte Dateiaktion.");
`;
async function readVolumeText(target:ManagedServer,rel:string){
  return await runHelper(target,VOLUME_TEXT_SCRIPT,["read",rel]);
}
async function writeVolumeText(target:ManagedServer,rel:string,text:string){
  await runHelper(target,VOLUME_TEXT_SCRIPT,["write",rel],{write:true,input:text});
}
function arkModEntry(kind:"ark-asa"|"ark-se",id:string):ModEntry{
  return kind==="ark-asa"
    ?{name:id,title:`Mod ${id}`,detail:`CurseForge-Projekt-ID: ${id}`}
    :{name:id,title:`Mod ${id}`,detail:`Steam-Workshop-ID: ${id}`,url:`https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`};
}
async function arkAsaOverview(target:ManagedServer):Promise<ModsOverview>{
  const raw=await readVolumeText(target,"panel/server.properties");
  const ids=parseModIds(readPropertiesValue(raw,"Mods")??"");
  return {mode:"ark-asa",label:"ARK: Survival Ascended · Mods",directory:"panel/server.properties",canUpload:false,canToggle:false,canAddId:true,
    accept:"",uploadLabel:"",idLabel:"CurseForge-Projekt-ID",idPlaceholder:"z. B. 929420",portalUrl:"https://www.curseforge.com/ark-survival-ascended",
    note:"Mods werden über ihre CurseForge-Projekt-ID eingetragen und beim Serverstart automatisch von ARK geladen und aktualisiert. Die Reihenfolge bestimmt die Priorität (die erste ID hat Vorrang). Der Server muss zum Ändern gestoppt sein; der erste Start mit Mods dauert länger. Keine Steam-Workshop-IDs verwenden.",
    entries:ids.map(id=>arkModEntry("ark-asa",id))};
}
async function arkSeOverview(target:ManagedServer):Promise<ModsOverview>{
  const raw=await readVolumeText(target,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini");
  const ids=parseModIds(readIniValue(raw,"ServerSettings","ActiveMods")??"");
  return {mode:"ark-se",label:"ARK: Survival Evolved · Mods",directory:"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini",canUpload:false,canToggle:false,canAddId:true,
    accept:"",uploadLabel:"",idLabel:"Steam-Workshop-ID",idPlaceholder:"z. B. 731604991",portalUrl:"https://steamcommunity.com/app/346110/workshop/",
    note:"Mods werden über ihre Steam-Workshop-ID eingetragen; beim Start lädt der Server sie über SteamCMD herunter und aktiviert sie. Die Reihenfolge bestimmt die Priorität (die erste ID hat Vorrang). Der Server muss zum Ändern gestoppt sein; der erste Start mit Mods dauert länger und benötigt eine Internetverbindung. Keine CurseForge-IDs verwenden.",
    entries:ids.map(id=>arkModEntry("ark-se",id))};
}
/** Fügt eine Mod-ID zur Konfiguration des ARK-Servers hinzu (nur bei gestopptem Server). */
export async function modsAddId(target:ManagedServer,id:string){
  const clean=String(id??"").trim();
  if(!isValidModId(clean))throw Error("Ungültige Mod-ID. Bitte nur die Zahl aus der Mod-Adresse eingeben.");
  await requireStopped(target);
  if(target.kind==="ark-survival-ascended"){
    const raw=await readVolumeText(target,"panel/server.properties");
    const next=addModId(readPropertiesValue(raw,"Mods")??"",clean);
    await writeVolumeText(target,"panel/server.properties",setPropertiesValue(raw,"Mods",next));
    return {name:clean,title:`Mod ${clean}`};
  }
  if(target.kind==="ark-se"){
    const raw=await readVolumeText(target,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini");
    const next=addModId(readIniValue(raw,"ServerSettings","ActiveMods")??"",clean);
    await writeVolumeText(target,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini",setIniValue(raw,"ServerSettings","ActiveMods",next));
    return {name:clean,title:`Mod ${clean}`};
  }
  throw Error("Für dieses Spiel werden Mods als Datei verwaltet.");
}

/* ---------- Terraria · tModLoader (.tmod + enabled.json) ---------- */
export const TMOD_NAME=/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/;
export type TmodHeader={name:string;version:string;tmlVersion:string;fileCount:number};
function readDotNetString(bytes:Buffer,offset:number,maxBytes:number){
  if(offset>=bytes.length)throw Error("tModLoader-Moddatei ist unvollständig (.tmod-Header abgeschnitten).");
  let length=0,shift=0,cursor=offset;
  for(let i=0;i<5;i++){
    if(cursor>=bytes.length)throw Error("tModLoader-Moddatei ist unvollständig (.tmod-Header abgeschnitten).");
    const byte=bytes[cursor++];
    length|=(byte&0x7f)<<shift;
    if((byte&0x80)===0)break;
    shift+=7;
    if(i===4)throw Error("tModLoader-Moddatei enthält eine ungültige Längenangabe.");
  }
  if(length<0||length>maxBytes||cursor+length>bytes.length)
    throw Error("tModLoader-Moddatei enthält eine ungültige Längenangabe.");
  const text=bytes.subarray(cursor,cursor+length).toString("utf8");
  if(/[\x00-\x1f\x7f]/.test(text))throw Error("tModLoader-Moddatei enthält ungültige Zeichen im Header.");
  return {text,offset:cursor+length};
}
/** Liest den TMOD-Header (BinaryWriter-Strings, SHA-1-Feld, Signatur, Dateiliste); siehe tModLoader TmodFile.cs. */
export function parseTmodHeader(bytes:Buffer,options:{partial?:boolean}={}):TmodHeader{
  if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes.subarray(0,4).toString("latin1")!=="TMOD")
    throw Error("Datei ist keine gültige tModLoader-Mod (.tmod, TMOD-Signatur fehlt).");
  let cursor=4;
  const tml=readDotNetString(bytes,cursor,64);cursor=tml.offset;
  if(!/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,39}$/.test(tml.text))throw Error("tModLoader-Version im .tmod-Header ist ungültig.");
  if(cursor+20+256+4>bytes.length)throw Error("tModLoader-Moddatei ist unvollständig (.tmod-Header abgeschnitten).");
  cursor+=20+256;
  const dataLength=bytes.readInt32LE(cursor);cursor+=4;
  if(dataLength<0)throw Error("tModLoader-Moddatei ist beschädigt (falsche Datenlänge).");
  if(!options.partial&&cursor+dataLength!==bytes.length)throw Error("tModLoader-Moddatei ist beschädigt (Länge passt nicht zum Header).");
  const nameField=readDotNetString(bytes,cursor,128);cursor=nameField.offset;
  if(!TMOD_NAME.test(nameField.text))throw Error("Mod-Name im .tmod-Header ist ungültig.");
  const versionField=readDotNetString(bytes,cursor,64);cursor=versionField.offset;
  if(!/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,39}$/.test(versionField.text))throw Error("Mod-Version im .tmod-Header ist ungültig.");
  if(cursor+4>bytes.length)throw Error("tModLoader-Moddatei ist unvollständig (Dateitabelle fehlt).");
  const fileCount=bytes.readInt32LE(cursor);cursor+=4;
  if(fileCount<1||fileCount>200000)throw Error("tModLoader-Moddatei enthält keine gültige Dateiliste.");
  if(options.partial)return {name:nameField.text,version:versionField.text,tmlVersion:tml.text,fileCount};
  let stored=0;
  for(let i=0;i<fileCount;i++){
    const entry=readDotNetString(bytes,cursor,512);cursor=entry.offset;
    if(!entry.text||entry.text.includes(".."))throw Error("tModLoader-Moddatei enthält ungültige Dateinamen.");
    if(cursor+8>bytes.length)throw Error("tModLoader-Moddatei ist unvollständig (Dateiliste abgeschnitten).");
    const length=bytes.readInt32LE(cursor),storedLength=bytes.readInt32LE(cursor+4);cursor+=8;
    if(length<0||storedLength<0||storedLength>length||length>1073741824||stored+storedLength>bytes.length)
      throw Error("tModLoader-Moddatei enthält ungültige Dateigrößen.");
    stored+=storedLength;
  }
  if(cursor+stored!==bytes.length)throw Error("tModLoader-Moddatei ist beschädigt (Dateidaten passen nicht zur Dateiliste).");
  return {name:nameField.text,version:versionField.text,tmlVersion:tml.text,fileCount};
}
const TMOD_SCRIPT=`
const fs=require("node:fs"),path=require("node:path");
const cmd=process.argv[1],dir="/data",modsDir=path.join(dir,"Mods"),enabledFile=path.join(modsDir,"enabled.json");
function safeName(name){return typeof name==="string"&&/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(name);}
function readEnabled(){
  if(!fs.existsSync(enabledFile))return [];
  const raw=fs.readFileSync(enabledFile,"utf8").trim();
  if(!raw)return [];
  let value;try{value=JSON.parse(raw);}catch{throw Error("Mods/enabled.json ist kein gültiges JSON.");}
  if(!Array.isArray(value)||value.some(item=>typeof item!=="string"))throw Error("Mods/enabled.json muss eine Liste von Mod-Namen enthalten.");
  return value;
}
function writeEnabled(list){
  fs.mkdirSync(modsDir,{recursive:true});
  const tmp=enabledFile+".panel-"+process.pid+"-"+Date.now();
  fs.writeFileSync(tmp,JSON.stringify([...new Set(list)],null,2)+"\\n",{flag:"wx",mode:0o644});
  fs.renameSync(tmp,enabledFile);
}
if(cmd==="list"){
  let names=[];try{names=fs.readdirSync(modsDir,{withFileTypes:true}).filter(e=>e.isFile()&&!e.isSymbolicLink()&&e.name.endsWith(".tmod")&&!e.name.startsWith(".")).map(e=>e.name);}catch{}
  const enabled=readEnabled(),mods=[];
  for(const file of names.sort()){
    const full=path.join(modsDir,file),stat=fs.lstatSync(full);
    const handle=fs.openSync(full,"r");
    const size=Math.min(stat.size,2048),buf=Buffer.alloc(size);
    try{fs.readSync(handle,buf,0,size,0);}finally{fs.closeSync(handle);}
    mods.push({name:file.slice(0,-5),file,size:stat.size,prefix:buf.toString("base64")});
  }
  console.log(JSON.stringify({mods,enabled}));
}else if(cmd==="put"){
  const name=process.argv[2],file=process.argv[3],data=fs.readFileSync(0);
  if(!safeName(name)||!file.endsWith(".tmod")||!safeName(file.slice(0,-5)))throw Error("Ungültiger Mod-Name.");
  fs.mkdirSync(modsDir,{recursive:true});
  const target=path.join(modsDir,file),tmp=path.join(modsDir,".panel-"+process.pid+"-"+Date.now());
  fs.writeFileSync(tmp,data,{flag:"wx",mode:0o644});
  fs.renameSync(tmp,target);
  const enabled=readEnabled();if(!enabled.includes(name)){enabled.push(name);writeEnabled(enabled);}
  console.log(JSON.stringify({ok:true}));
}else if(cmd==="toggle"){
  const name=process.argv[2],on=process.argv[3]==="true";
  if(!safeName(name))throw Error("Ungültiger Mod-Name.");
  const file=path.join(modsDir,name+".tmod");
  if(!fs.existsSync(file)||fs.lstatSync(file).isSymbolicLink()||!fs.lstatSync(file).isFile())throw Error("Mod nicht gefunden. Bitte Liste neu laden.");
  const enabled=readEnabled();
  if(on&&!enabled.includes(name))enabled.push(name);
  writeEnabled(on?enabled:enabled.filter(item=>item!==name));
  console.log(JSON.stringify({ok:true}));
}else if(cmd==="remove"){
  const name=process.argv[2];
  if(!safeName(name))throw Error("Ungültiger Mod-Name.");
  const file=path.join(modsDir,name+".tmod");
  let removed=false;
  if(fs.existsSync(file)){
    const stat=fs.lstatSync(file);
    if(stat.isSymbolicLink()||!stat.isFile())throw Error("Mod-Datei ist keine reguläre Datei.");
    fs.unlinkSync(file);removed=true;
  }
  const enabled=readEnabled(),next=enabled.filter(item=>item!==name);
  if(next.length!==enabled.length){writeEnabled(next);removed=true;}
  if(!removed)throw Error("Mod nicht gefunden. Bitte Liste neu laden.");
  console.log(JSON.stringify({ok:true}));
}else throw Error("Unbekannte Aktion.");
`;
type TmodListed={mods:{name:string;file:string;size:number;prefix:string}[];enabled:string[]};
async function tmodListed(target:ManagedServer){
  return JSON.parse(await runHelper(target,TMOD_SCRIPT,["list"])) as TmodListed;
}
function tmodEnabledName(value:string){
  const clean=String(value??"").trim();
  if(!TMOD_NAME.test(clean))throw Error("Ungültiger Mod-Name.");
  return clean;
}
async function tmodOverview(target:ManagedServer):Promise<ModsOverview>{
  const listed=await tmodListed(target),enabled=new Set(listed.enabled);
  const entries:ModEntry[]=listed.mods.map(mod=>{
    let header:TmodHeader|null=null;
    try{header=parseTmodHeader(Buffer.from(mod.prefix,"base64"),{partial:true});}catch{}
    return {name:mod.name,title:header?.name??mod.name,version:header?.version,size:mod.size,enabled:enabled.has(mod.name),
      detail:header?.tmlVersion?`tModLoader ${header.tmlVersion}`:undefined,
      description:header&&header.name!==mod.name?`Header-Name: ${header.name}`:undefined};
  });
  return {mode:"tmodloader",label:"Terraria tModLoader · Mods",directory:"Mods",canUpload:true,canToggle:true,accept:".tmod",
    uploadLabel:"tModLoader-Mod (.tmod) hinzufügen",portalUrl:"https://steamcommunity.com/app/1281930/workshop/",
    note:"Mods werden als .tmod-Dateien in Mods/ abgelegt und über Mods/enabled.json aktiviert oder deaktiviert. Der Server muss gestoppt sein; tModLoader lädt Mods nur beim Start. Spieler brauchen dieselbe tModLoader-Version und dieselben Mods.",
    entries};
}
async function addTmod(target:ManagedServer,filename:string,data:Buffer){
  await requireStopped(target);
  if(!/\.tmod$/i.test(filename))throw Error("tModLoader-Mods müssen als .tmod-Datei hochgeladen werden.");
  const header=parseTmodHeader(data);
  const storage=`${header.name}.tmod`;
  await runHelper(target,TMOD_SCRIPT,["put",header.name,storage],{write:true,input:data});
  const warnings:string[]=[];
  if(filename.slice(0,-5)!==header.name)warnings.push(`Dateiname (${filename}) und interner Mod-Name (${header.name}) unterscheiden sich; abgelegt als ${storage}.`);
  return {name:header.name,title:header.name,version:header.version,filename:storage,warnings};
}
async function tmodToggle(target:ManagedServer,name:string,enabled:boolean){
  await requireStopped(target);
  await runHelper(target,TMOD_SCRIPT,["toggle",tmodEnabledName(name),enabled?"true":"false"],{write:true});
}
async function tmodRemove(target:ManagedServer,name:string){
  await requireStopped(target);
  await runHelper(target,TMOD_SCRIPT,["remove",tmodEnabledName(name)],{write:true});
}

/* ---------- Öffentliche, vereinheitlichte Schnittstelle ---------- */
export async function modsOverview(target:ManagedServer):Promise<ModsOverview>{
  switch(target.kind){
    case "bedrock":return bedrockOverview(target);
    case "factorio":return factorioOverview(target);
    case "seven-days-to-die":return modletOverview(target);
    case "project-zomboid":return pzOverview(target);
    case "ark-survival-ascended":return arkAsaOverview(target);
    case "ark-se":return arkSeOverview(target);
    case "terraria":if((target.server as TerrariaWorld).edition==="tmodloader")return tmodOverview(target);throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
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
    case "terraria":if((target.server as TerrariaWorld).edition==="tmodloader")return await addTmod(target,name,data);
      throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
    default:throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
  }
}
export async function modsRemove(target:ManagedServer,name:string){
  switch(target.kind){
    case "ark-survival-ascended":{
      await requireStopped(target);
      const raw=await readVolumeText(target,"panel/server.properties");
      const next=removeModId(readPropertiesValue(raw,"Mods")??"",name);
      await writeVolumeText(target,"panel/server.properties",setPropertiesValue(raw,"Mods",next));
      return;
    }
    case "ark-se":{
      await requireStopped(target);
      const raw=await readVolumeText(target,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini");
      const next=removeModId(readIniValue(raw,"ServerSettings","ActiveMods")??"",name);
      await writeVolumeText(target,"ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini",setIniValue(raw,"ServerSettings","ActiveMods",next));
      return;
    }
    case "bedrock":return await bedrockRemove(target,name);
    case "factorio":{
      await requireStopped(target);
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(name))throw Error("Ungültiger Mod-Name.");
      return await runHelper(target,FACTORIO_SCRIPT,["remove",name],{write:true});
    }
    case "seven-days-to-die":return await removeModlet(target,name);
    case "project-zomboid":return await removePzMod(target,name);
    case "terraria":if((target.server as TerrariaWorld).edition==="tmodloader")return await tmodRemove(target,name);
      throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
    default:throw Error("Für dieses Spiel ist keine Mod-Verwaltung verfügbar.");
  }
}
export async function modsToggle(target:ManagedServer,name:string,enabled:boolean){
  if(target.kind==="bedrock")return await bedrockToggle(target,name,enabled);
  if(target.kind==="terraria"&&(target.server as TerrariaWorld).edition==="tmodloader")return await tmodToggle(target,name,enabled);
  if(target.kind==="factorio"){
    await requireStopped(target);
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(name))throw Error("Ungültiger Mod-Name.");
    return await runHelper(target,FACTORIO_SCRIPT,["toggle",name,enabled?"true":"false"],{write:true});
  }
  throw Error("Für dieses Spiel können Mods nicht direkt umgeschaltet werden.");
}
export type ManagedModsKind="bedrock"|"factorio"|"seven-days-to-die"|"project-zomboid"|"ark-survival-ascended"|"ark-se";
export const MANAGED_MODS_KINDS=["bedrock","factorio","seven-days-to-die","project-zomboid","ark-survival-ascended","ark-se"] as const satisfies readonly ManagedModsKind[];
