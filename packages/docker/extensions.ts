import {createHash} from "node:crypto";
import {parse} from "yaml";
import {readZipFiles,type ZipFile} from "./mods.ts";
import {checkAmx,inspectOmpPackage} from "./openmp.ts";

export type ExtensionKind="fivem"|"openmp"|"minecraft"|"rust"|"cs2"|"tshock";
export type ExtensionResource={name:string;dependencies:string[];provides?:string[];files:number;size:number};
export type ExtensionBundle={name:string;files:ZipFile[]};
export type ExtensionReport={
  hash:string;kind:ExtensionKind;count:number;size:number;items:string[];dependencies:string[];optional:string[];
  sql:{path:string;tables:string[];destructive:boolean}[];warnings:string[];blocked:string[];
  resource?:string;resources?:ExtensionResource[];order?:string[];plugin?:string;mode?:string;database:boolean;
};
const namePattern=/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,79}$/;
const unique=(values:string[])=>[...new Set(values.filter(s=>namePattern.test(s)))].slice(0,100);
function text(data:Buffer){
  if(data.length>262144)throw Error("Manifest zu groß.");
  return data.toString("utf8").replace(/^\uFEFF/,"");
}
function names(value:unknown){
  return unique(Array.isArray(value)?value.filter((s):s is string=>typeof s==="string"):[]);
}
function stripLuaComments(source:string){
  return source.replace(/--\[\[[\s\S]*?\]\]/g,"").replace(/--[^\n]*/g,"");
}
function luaDependencies(source:string){
  // Only literal declarations. Never evaluate Lua or resolve external paths.
  const lua=stripLuaComments(source);
  const result:string[]=[];
  for(const match of lua.matchAll(/\bdependency\s*\(?\s*['"]([\w.-]+)['"]/g))result.push(match[1]);
  for(const group of lua.matchAll(/\bdependencies\s*\(?\s*\{([^}]*)\}/g))
    for(const word of group[1].matchAll(/['"]([\w.-]+)['"]/g))result.push(word[1]);
  for(const ref of lua.matchAll(/['"]@([\w.-]+)\//g))result.push(ref[1]);
  return unique(result);
}
function luaAtReferences(source:string){
  return unique([...stripLuaComments(source).matchAll(/['"]@([\w.-]+)\//g)].map(match=>match[1]));
}
function luaProvides(source:string){
  const lua=stripLuaComments(source),result:string[]=[];
  for(const match of lua.matchAll(/\bprovide\s*\(?\s*['"]([\w.-]+)['"]/g))result.push(match[1]);
  for(const group of lua.matchAll(/\bprovides\s*\(?\s*\{([^}]*)\}/g))
    for(const word of group[1].matchAll(/['"]([\w.-]+)['"]/g))result.push(word[1]);
  return unique(result);
}
function sortFivemResources(entries:{name:string;dependencies:string[];provides?:string[]}[]){
  const byName=new Map(entries.map(entry=>[entry.name.toLowerCase(),entry])),byProvide=new Map<string,{name:string;dependencies:string[];provides?:string[]}>();
  for(const entry of entries)for(const provided of entry.provides??[])byProvide.set(provided.toLowerCase(),entry);
  const states=new Map<string,number>(),order:string[]=[];
  let cycle=false;
  const visit=(key:string)=>{
    const state=states.get(key);
    if(state===1){cycle=true;return;}
    if(state===2)return;
    states.set(key,1);
    for(const dep of byName.get(key)!.dependencies){
      const next=dep.toLowerCase(),provider=byName.get(next)??byProvide.get(next);
      if(provider&&provider.name.toLowerCase()!==key)visit(provider.name.toLowerCase());
    }
    states.set(key,2);
    order.push(byName.get(key)!.name);
  };
  for(const entry of entries)visit(entry.name.toLowerCase());
  return {order,cycle};
}
export async function inspectExtension(kind:ExtensionKind,name:string,bytes:Buffer){
  if(!/^[^/\\:\x00-\x1f]{1,180}\.(zip|jar|amx|cs|dll)$/i.test(name)||name.startsWith("."))throw Error("Ungültiger Paketname.");
  const amx=kind==="openmp"&&/\.amx$/i.test(name);
  const rawSource=kind==="rust"&&/\.cs$/i.test(name)||kind==="tshock"&&/\.dll$/i.test(name);
  if(!amx&&!rawSource&&!name.toLowerCase().endsWith(kind==="minecraft"?".jar":".zip"))throw Error("Falscher Dateityp für diesen Server.");
  const files=amx||rawSource?[{path:name,data:bytes}]:await readZipFiles(bytes,{maxEntries:10000,maxFile:64*1024*1024,maxTotal:192*1024*1024});
  const report:ExtensionReport={kind,hash:createHash("sha256").update(bytes).digest("hex"),count:files.length,size:0,items:[],
    dependencies:[],optional:[],sql:[],warnings:[],blocked:[],database:false};
  const seen=new Set<string>();
  const bundles:ExtensionBundle[]=[];
  for(const f of files){
    const path=f.path.normalize("NFC").toLowerCase();
    if(path.length>240||/[:\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(path)||seen.has(path)||
      path.split("/").some(part=>/[ .]$/.test(part)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part)))throw Error("Doppelter oder ungültiger Archivpfad.");
    seen.add(path);report.size+=f.data.length;
    if(path.endsWith(".sql")&&(kind==="fivem"||kind==="openmp")){
      if(report.sql.length>=32)throw Error("Mehr als 32 SQL-Dateien.");
      const source=f.data.subarray(0,1048576).toString("utf8");
      const tables=unique([...source.matchAll(/\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([\w-]+)/gi)].map(m=>m[1]));
      report.sql.push({path:f.path,tables,destructive:/\b(DROP|DELETE|TRUNCATE|REPLACE|ALTER)\b/i.test(source)||f.data.length>1048576});
    }
    if(/\.(bat|cmd|ps1|exe|sh|msi)$/i.test(path))report.warnings.push("scripts");
    if(/(^|\/)(\.env[^/]*|server\.cfg|[^/]*\.(pem|key))$/.test(path))report.warnings.push("sensitive");
  }
  if(kind==="fivem"){
    const manifests=files.filter(f=>/(^|\/)(fxmanifest\.lua|__resource\.lua)$/i.test(f.path));
    if(!manifests.length)report.blocked.push("manifest");
    else{
      const byPrefix=new Map<string,ZipFile[]>();
      for(const manifest of manifests){
        const prefix=manifest.path.slice(0,manifest.path.lastIndexOf("/")+1);
        byPrefix.set(prefix,[...(byPrefix.get(prefix)??[]),manifest]);
      }
      if([...byPrefix.values()].some(list=>list.length>1))report.blocked.push("manifest");
      const entries=[...byPrefix.entries()].map(([prefix,list])=>{
        const resourceName=prefix?prefix.split("/").at(-2)!:name.slice(0,-4);
        return {prefix,name:resourceName,manifest:list[0]};
      });
      if(byPrefix.has("")&&byPrefix.size>1)report.blocked.push("layout");
      for(const entry of entries)if(!namePattern.test(entry.name))report.blocked.push("name");
      if(new Set(entries.map(e=>e.name.toLowerCase())).size!==entries.length)report.blocked.push("duplicate");
      if(entries.some(a=>a.prefix&&entries.some(b=>b.prefix!==a.prefix&&b.prefix.startsWith(a.prefix))))report.blocked.push("nested");
      const pending: {name:string;prefix:string;files:ZipFile[];dependencies:string[];provides:string[];manifest:ZipFile}[]=[];
        for(const entry of entries){
          const lua=text(entry.manifest.data);
          if(/\bgame\s*['"](?:rdr3|gta4)['"]/.test(lua)&&!lua.includes("gta5"))report.blocked.push("game");
          const dependencies=new Set(luaDependencies(lua)),provides=luaProvides(lua),resourceFiles:ZipFile[]=[];
          let scannedBytes=0;
          for(const f of files){
            if(!f.path.startsWith(entry.prefix))continue;
            const rel=entry.prefix?f.path.slice(entry.prefix.length):f.path;
            if(!rel||/\.(sql|bat|cmd|exe|ps1|msi|sh|pem|key)$/i.test(rel)||/(^|\/)server\.cfg$/i.test(rel))continue;
            if(rel.split("/").some(part=>part.startsWith(".")))continue;
            resourceFiles.push({path:rel,data:f.data});
            if(/\.lua$/i.test(rel)&&f.data.length<=524288&&scannedBytes+f.data.length<=4*1024*1024){
              scannedBytes+=f.data.length;
              for(const dep of luaAtReferences(f.data.toString("utf8")))dependencies.add(dep);
            }
          }
          pending.push({...entry,files:resourceFiles,dependencies:[...dependencies],provides});
        }
        const allInside=entries.length>1&&files.every(f=>entries.some(entry=>entry.prefix&&f.path.startsWith(entry.prefix)));
        if(!allInside)report.warnings.push("excluded");
        const {order,cycle}=sortFivemResources(pending);
        if(cycle)report.blocked.push("cycle");
        report.resources=pending.map(({name:resourceName,files:resourceFiles,dependencies,provides})=>({
          name:resourceName,dependencies,provides,files:resourceFiles.length,size:resourceFiles.reduce((sum,f)=>sum+f.data.length,0)
        }));
        report.order=order;
        if(pending.length===1)report.resource=pending[0].name;
        for(const resourceName of order)bundles.push({name:resourceName,files:pending.find(resource=>resource.name===resourceName)!.files});
        report.items=manifests.map(f=>f.path);
        report.dependencies=unique(pending.flatMap(resource=>resource.dependencies));
        report.database=pending.some(resource=>resource.name==="oxmysql"||resource.dependencies.some(dep=>/^(oxmysql|mysql-async|ghmattimysql)$/i.test(dep)));
    }
  }else if(kind==="openmp"){
    if(amx){checkAmx(bytes);report.items.push(name);report.mode="custom";report.warnings.push("omp-config");}
    else{
      report.items=files.filter(f=>/\.(amx|so|dll)$/i.test(f.path)).map(f=>f.path);
      if(files.some(f=>/\.dll$/i.test(f.path)))report.warnings.push("windows");
      if(files.some(f=>/mysql.*\.(so|dll)$/i.test(f.path)))report.database=true;
      try{
        const pkg=await inspectOmpPackage(bytes);
        report.mode=pkg.mode;
        if(pkg.skipped.length)report.warnings.push("excluded");
        report.warnings.push("omp-config");
      }catch{report.blocked.push("omp-package");}
    }
  }else if(kind==="rust"){
    const candidates=(rawSource?files:files.filter(file=>/\.cs$/i.test(file.path))).filter(file=>!file.path.split("/").some(part=>part.startsWith(".")));
    if(!candidates.length)report.blocked.push("rust-plugin");
    else if(candidates.length>32)throw Error("Mehr als 32 Rust-Plugins pro Paket.");
    else{
      const pending:{name:string;fileName:string;data:Buffer}[]=[],lower=new Set<string>();
      if(!rawSource&&files.length!==candidates.length)report.warnings.push("excluded");
      for(const file of candidates){
        const fileName=file.path.split("/").at(-1)!;
        if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,79}\.cs$/.test(fileName)||file.data.length>2*1024*1024||file.data.includes(0)){report.blocked.push("rust-plugin");continue;}
        if(lower.has(fileName.toLowerCase())){report.blocked.push("duplicate");continue;}
        lower.add(fileName.toLowerCase());
        const source=file.data.toString("utf8");
        if(!/(:\s*[A-Za-z0-9_.]*(RustPlugin|CovalencePlugin|ChainmodePlugin)\b)|(\[Info\s*\()/i.test(source)){report.blocked.push("rust-plugin");continue;}
        pending.push({name:fileName.slice(0,-3),fileName,data:file.data});
      }
      if(pending.length){
        report.resources=pending.map(plugin=>({name:plugin.name,dependencies:[],provides:[],files:1,size:plugin.data.length}));
        if(pending.length===1)report.resource=pending[0].name;
        for(const plugin of pending)bundles.push({name:plugin.name,files:[{path:plugin.fileName,data:plugin.data}]});
        report.items=pending.map(plugin=>`oxide/plugins/${plugin.fileName}`);
      }
    }
  }else if(kind==="cs2"){
    const pluginPaths=new Map<string,Map<string,Buffer>>(),used=new Set<string>();
    let extras=false,layout="addons";
    const collect=(name:string,rel:string,data:Buffer,path:string)=>{
      if(!pluginPaths.has(name))pluginPaths.set(name,new Map());
      const folder=pluginPaths.get(name)!;
      if(folder.has(rel))throw Error("Doppelter Dateipfad im CS2-Paket.");
      folder.set(rel,data);used.add(path);
    };
    for(const file of files){
      const marker="addons/counterstrikesharp/plugins/",index=file.path.indexOf(marker);
      if(index<0)continue;
      if(index>0&&file.path[index-1]!=="/")continue;
      const parts=file.path.slice(index+marker.length).split("/");
      if(parts.length<2)continue;
      const name=parts[0],rel=parts.slice(1).join("/");
      if(rel.startsWith("disabled/")||name==="disabled")continue;
      collect(name,rel,file.data,file.path);
    }
    if(!pluginPaths.size){
      layout="plugins";
      for(const file of files){
        const parts=file.path.split("/"),index=parts.lastIndexOf("plugins");
        if(index<0||index+2>=parts.length)continue;
        const name=parts[index+1],rel=parts.slice(index+2).join("/");
        if(name==="disabled"||rel.startsWith("disabled/"))continue;
        collect(name,rel,file.data,file.path);
      }
    }
    if(!pluginPaths.size){
      layout="root";
      for(const file of files){
        const parts=file.path.split("/");
        if(parts.length<2||parts[0].startsWith("."))continue;
        collect(parts[0],parts.slice(1).join("/"),file.data,file.path);
      }
      for(const [name,folder] of [...pluginPaths])if(!folder.has(`${name}.dll`))pluginPaths.delete(name);
    }
    for(const file of files){
      if(!used.has(file.path)&&/counterstrikesharp\/(configs|shared|gamedata)\//i.test(file.path))extras=true;
    }
    const lower=new Set<string>();
    for(const [name,folder] of pluginPaths){
      if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(name)||lower.has(name.toLowerCase())){report.blocked.push(lower.has(name.toLowerCase())?"duplicate":"css-layout");continue;}
      if(!folder.has(`${name}.dll`)){report.blocked.push("css-layout");continue;}
      lower.add(name.toLowerCase());
      const resourceFiles:ZipFile[]=[];
      for(const [rel,data] of folder){
        if(rel.split("/").some(part=>part.startsWith(".")))continue;
        if(data.length>16*1024*1024)throw Error("CS2-Plugin-Datei zu groß.");
        resourceFiles.push({path:rel,data});
      }
      report.resources??=[];report.resources.push({name,dependencies:[],provides:[],files:resourceFiles.length,size:resourceFiles.reduce((sum,f)=>sum+f.data.length,0)});
      bundles.push({name,files:resourceFiles});report.items.push(`${name}/${name}.dll`);
    }
    if(!bundles.length&&!report.blocked.includes("css-layout"))report.blocked.push("css-layout");
    if(extras)report.warnings.push("css-extras");
    if(bundles.length&&used.size<files.length)report.warnings.push("excluded");
    if(bundles.length===1)report.resource=bundles[0].name;
    report.resources??=[];
  }else if(kind==="tshock"){
    const candidates=(rawSource?files:files.filter(file=>/\.dll$/i.test(file.path))).filter(file=>!file.path.split("/").some(part=>part.startsWith(".")));
    if(!candidates.length)report.blocked.push("tshock-plugin");
    else if(candidates.length>32)throw Error("Mehr als 32 TShock-Plugins pro Paket.");
    else{
      const pending:{name:string;fileName:string;data:Buffer}[]=[],lower=new Set<string>();
      if(!rawSource&&files.length!==candidates.length)report.warnings.push("excluded");
      for(const file of candidates){
        const fileName=file.path.split("/").at(-1)!;
        if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}\.dll$/i.test(fileName)||file.data.length<64||file.data.length>16*1024*1024||file.data[0]!==0x4d||file.data[1]!==0x5a){report.blocked.push("tshock-plugin");continue;}
        if(fileName.toLowerCase()==="tshockapi.dll"){report.blocked.push("tshock-core");continue;}
        if(lower.has(fileName.toLowerCase())){report.blocked.push("duplicate");continue;}
        lower.add(fileName.toLowerCase());
        pending.push({name:fileName.slice(0,-4),fileName,data:file.data});
      }
      if(pending.length){
        report.resources=pending.map(plugin=>({name:plugin.name,dependencies:[],provides:[],files:1,size:plugin.data.length}));
        if(pending.length===1)report.resource=pending[0].name;
        for(const plugin of pending)bundles.push({name:plugin.name,files:[{path:plugin.fileName,data:plugin.data}]});
        report.items=pending.map(plugin=>`ServerPlugins/${plugin.fileName}`);
      }
    }
  }else{
    const descriptor=files.find(f=>f.path==="paper-plugin.yml")??files.find(f=>f.path==="plugin.yml");
    if(!descriptor)report.blocked.push("plugin");
    else{
      let meta;
      try{meta=parse(text(descriptor.data),{schema:"failsafe",maxAliasCount:0,logLevel:"silent"});}
      catch{throw Error("Plugin-Metadaten ungültig.");}
      if(typeof meta?.name!=="string"||!namePattern.test(meta.name)||typeof meta.main!=="string"||
        !seen.has(meta.main.replaceAll(".","/").toLowerCase()+".class"))report.blocked.push("plugin");
      else{
        report.plugin=meta.name;report.items.push(descriptor.path,meta.name);
        report.dependencies=names(meta.depend);report.optional=names(meta.softdepend);
        for(const section of ["bootstrap","server"]){
          for(const [dep,rule] of Object.entries(meta.dependencies?.[section]??{})){
            const optional=typeof rule==="object"&&rule&&"required" in rule&&String(rule.required)==="false";
            (optional?report.optional:report.dependencies).push(dep);
          }
        }
        report.dependencies=unique(report.dependencies);report.optional=unique(report.optional);
        report.database=/^(LuckPerms|CoreProtect|AuthMe|LiteBans)$/i.test(meta.name);
      }
    }
  }
  report.database ||= report.sql.length>0;
  report.items=report.items.slice(0,100);
  report.warnings=[...new Set(report.warnings)];
  report.blocked=[...new Set(report.blocked)];
  return {report,bundles,files};
}
