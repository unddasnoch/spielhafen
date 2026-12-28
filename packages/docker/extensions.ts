import {createHash} from "node:crypto";
import {parse} from "yaml";
import {readZipFiles,type ZipFile} from "./mods.ts";
import {checkAmx,inspectOmpPackage} from "./openmp.ts";

export type ExtensionKind="fivem"|"openmp"|"minecraft";
export type ExtensionReport={
  hash:string;kind:ExtensionKind;count:number;size:number;items:string[];dependencies:string[];optional:string[];
  sql:{path:string;tables:string[];destructive:boolean}[];warnings:string[];blocked:string[];
  resource?:string;plugin?:string;mode?:string;database:boolean;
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
function luaDependencies(source:string){
  // Only literal declarations. Never evaluate Lua or resolve external paths.
  const lua=source.replace(/--\[\[[\s\S]*?\]\]/g,"").replace(/--[^\n]*/g,"");
  const result:string[]=[];
  for(const match of lua.matchAll(/\bdependency\s*\(?\s*['"]([\w.-]+)['"]/g))result.push(match[1]);
  for(const group of lua.matchAll(/\bdependencies\s*\(?\s*\{([^}]*)\}/g))
    for(const word of group[1].matchAll(/['"]([\w.-]+)['"]/g))result.push(word[1]);
  for(const ref of lua.matchAll(/['"]@([\w.-]+)\//g))result.push(ref[1]);
  return unique(result);
}
export async function inspectExtension(kind:ExtensionKind,name:string,bytes:Buffer){
  if(!/^[^/\\:\x00-\x1f]{1,180}\.(zip|jar|amx)$/i.test(name)||name.startsWith("."))throw Error("Ungültiger Paketname.");
  const amx=kind==="openmp"&&/\.amx$/i.test(name);
  if(!amx&&!name.toLowerCase().endsWith(kind==="minecraft"?".jar":".zip"))throw Error("Falscher Dateityp für diesen Server.");
  const files=amx?[{path:name,data:bytes}]:await readZipFiles(bytes,{maxEntries:10000,maxFile:64*1024*1024,maxTotal:192*1024*1024});
  const report:ExtensionReport={kind,hash:createHash("sha256").update(bytes).digest("hex"),count:files.length,size:0,items:[],
    dependencies:[],optional:[],sql:[],warnings:[],blocked:[],database:false};
  const seen=new Set<string>();
  const payload:ZipFile[]=[];
  for(const f of files){
    const path=f.path.normalize("NFC").toLowerCase();
    if(path.length>240||/[:\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(path)||seen.has(path)||
      path.split("/").some(part=>/[ .]$/.test(part)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part)))throw Error("Doppelter oder ungültiger Archivpfad.");
    seen.add(path);report.size+=f.data.length;
    if(path.endsWith(".sql")&&kind!=="minecraft"){
      if(report.sql.length>=32)throw Error("Mehr als 32 SQL-Dateien.");
      const source=f.data.subarray(0,1048576).toString("utf8");
      const tables=unique([...source.matchAll(/\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([\w-]+)/gi)].map(m=>m[1]));
      report.sql.push({path:f.path,tables,destructive:/\b(DROP|DELETE|TRUNCATE|REPLACE|ALTER)\b/i.test(source)||f.data.length>1048576});
    }
    if(/\.(bat|cmd|ps1|exe|sh|msi)$/i.test(path))report.warnings.push("scripts");
    if(/(^|\/)(\.env[^/]*|server\.cfg|[^/]*\.(pem|key))$/.test(path))report.warnings.push("sensitive");
  }
  if(kind==="fivem"){
    const manifests=files.filter(f=>/(^|\/)(fxmanifest\.lua|__resource\.lua)$/.test(f.path));
    if(manifests.length!==1)report.blocked.push("manifest");
    else{
      const manifest=manifests[0],prefix=manifest.path.slice(0,manifest.path.lastIndexOf("/")+1);
      const resource=prefix?prefix.split("/").at(-2)!:name.slice(0,-4);
      if(!namePattern.test(resource))report.blocked.push("name");
      report.resource=resource;
      report.items.push(manifest.path);
      const lua=text(manifest.data);
      report.dependencies=luaDependencies(lua);
      if(/\bgame\s*['"](?:rdr3|gta4)['"]/.test(lua)&&!lua.includes("gta5"))report.blocked.push("game");
      for(const f of files){
        if(!f.path.startsWith(prefix)||/\.(sql|bat|cmd|exe|ps1|msi|sh|pem|key)$/i.test(f.path)||/(^|\/)server\.cfg$/i.test(f.path))continue;
        const path=f.path.slice(prefix.length);
        if(path.split("/").some(part=>part.startsWith(".")))continue;
        payload.push({path,data:f.data});
      }
      if(payload.length!==files.length)report.warnings.push("excluded");
      report.database=resource==="oxmysql"||report.dependencies.some(d=>/^(oxmysql|mysql-async|ghmattimysql)$/i.test(d));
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
  return {report,payload,files};
}
