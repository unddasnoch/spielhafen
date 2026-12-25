import {createHash} from "node:crypto";
import {timeoutSignal} from "../docker/cancellation.ts";

const api="https://api.modrinth.com/v2";
const headers={"User-Agent":"Spielhafen/0.26 (self-hosted Minecraft panel; mod manager)","Accept":"application/json"};
const idPattern=/^[A-Za-z0-9_-]{1,64}$/;
const MAX_FILES=12,MAX_BYTES=134217728;

export type ModrinthHit={projectId:string;slug:string;title:string;description:string;iconUrl:string|null;downloads:number;categories:string[]};
export type ModInstallFile={projectId:string;title:string;versionNumber:string;filename:string;url:string;sha512:string;sha1?:string;size:number};

async function getJson(url:string){
  const response=await fetch(url,{headers,redirect:"error",signal:timeoutSignal(30000)});
  if(!response.ok)throw Error(`Modrinth ist nicht erreichbar (HTTP ${response.status}). Bitte später erneut versuchen.`);
  return response.json();
}

export async function searchModrinthMods(input:{query:string;projectType:"mod"|"plugin";loaders:string[];gameVersion:string}):Promise<ModrinthHit[]>{
  const facets=[["project_type:"+input.projectType],input.loaders.map(loader=>"categories:"+loader)];
  if(input.projectType==="mod")facets.push(["server_side:required","server_side:optional"]);
  facets.push(["versions:"+input.gameVersion]);
  const params=new URLSearchParams({query:input.query.slice(0,80),facets:JSON.stringify(facets),limit:"12",index:"relevance"});
  const data=await getJson(`${api}/search?${params}`);
  const hits=Array.isArray(data?.hits)?data.hits:[];
  return hits.map((hit:any)=>({
    projectId:String(hit.project_id??""),slug:String(hit.slug??""),title:String(hit.title??""),description:String(hit.description??""),
    iconUrl:typeof hit.icon_url==="string"&&/^https:\/\/cdn\.modrinth\.com\//.test(hit.icon_url)?hit.icon_url:null,
    downloads:Number(hit.downloads??0),categories:Array.isArray(hit.categories)?hit.categories.map(String):[]
  })).filter((hit:ModrinthHit)=>idPattern.test(hit.projectId));
}

function typePriority(version:any){return version?.version_type==="release"?0:version?.version_type==="beta"?1:2;}

async function versionsFor(projectId:string,loaders:string[],gameVersion:string){
  const params=new URLSearchParams({loaders:JSON.stringify(loaders),game_versions:JSON.stringify([gameVersion])});
  const list=await getJson(`${api}/project/${encodeURIComponent(projectId)}/version?${params}`);
  if(!Array.isArray(list))return [];
  return list.filter((version:any)=>Array.isArray(version?.files)&&version.files.length)
    .sort((a:any,b:any)=>typePriority(a)-typePriority(b)||String(b.date_published??"").localeCompare(String(a.date_published??"")));
}

function toInstallFile(version:any,title:string):ModInstallFile{
  const file=version.files.find((candidate:any)=>candidate.primary)??version.files[0];
  const filename=String(file?.filename??"");
  const url=String(file?.url??"");
  const sha512=String(file?.hashes?.sha512??"");
  if(!/^[^/\\:\x00-\x1f]{1,220}\.jar$/i.test(filename)||filename.startsWith(".")||!/^https:\/\/cdn\.modrinth\.com\//.test(url)||!/^[a-f0-9]{128}$/i.test(sha512))
    throw Error("Modrinth hat eine ungültige Datei gemeldet. Installation abgebrochen.");
  return {projectId:String(version.project_id??""),title,versionNumber:String(version.version_number??version.name??""),filename,url,sha512,
    sha1:typeof file?.hashes?.sha1==="string"?file.hashes.sha1:undefined,size:Number(file?.size??0)};
}

/**
 * Löst eine Mod (und alle benötigten Abhängigkeiten) in konkrete, kompatible Dateien auf.
 * Es werden nur Dateien von cdn.modrinth.com mit SHA-512-Prüfsumme akzeptiert.
 */
export async function planModrinthInstall(input:{projectId:string;versionId?:string;loaders:string[];gameVersion:string;projectType:"mod"|"plugin"}):Promise<{files:ModInstallFile[];warnings:string[]}>{
  if(!idPattern.test(input.projectId))throw Error("Ungültige Modrinth-Projekt-ID.");
  if(input.versionId&&!idPattern.test(input.versionId))throw Error("Ungültige Modrinth-Versions-ID.");
  const files:ModInstallFile[]=[],warnings:string[]=[],visited=new Set<string>();
  async function add(projectId:string,versionId:string|undefined,isRoot:boolean){
    if(!idPattern.test(projectId)){warnings.push("Ungültige Projekt-ID einer Abhängigkeit wurde übersprungen.");return;}
    if(visited.has(projectId))return;
    visited.add(projectId);
    if(files.length>=MAX_FILES){warnings.push(`Maximal ${MAX_FILES} Mods pro Installation; weitere Abhängigkeiten wurden übersprungen.`);return;}
    let meta:any=null;
    try{meta=await getJson(`${api}/project/${encodeURIComponent(projectId)}`);}catch{if(isRoot)throw Error("Modrinth-Projekt nicht gefunden.");}
    if(meta&&isRoot){
      if(meta.project_type&&meta.project_type!==input.projectType)throw Error(input.projectType==="plugin"?"Dieses Projekt ist kein Server-Plugin.":"Dieses Projekt ist kein Mod.");
      if(meta.server_side==="unsupported")throw Error("Dieses Projekt ist laut Modrinth nicht für Server geeignet.");
    }
    let version:any=null;
    if(versionId){
      try{version=await getJson(`${api}/version/${encodeURIComponent(versionId)}`);}catch{version=null;}
      if(version){
        const compatible=version.project_id===projectId&&(version.loaders??[]).some((loader:string)=>input.loaders.includes(loader))&&(version.game_versions??[]).includes(input.gameVersion);
        if(!compatible){warnings.push(`${meta?.title??projectId}: festgelegte Version ist nicht kompatibel, neueste passende Version wird verwendet.`);version=null;}
      }
    }
    if(!version){
      try{version=(await versionsFor(projectId,input.loaders,input.gameVersion))[0];}catch{if(isRoot)throw Error("Modrinth-Versionen konnten nicht geladen werden.");version=null;}
    }
    if(!version){
      if(isRoot)throw Error("Keine passende Version für diesen Server gefunden. Mod-Loader und Minecraft-Version prüfen.");
      warnings.push(`Für die benötigte Abhängigkeit ${projectId} gibt es keine passende Version für diesen Server.`);
      return;
    }
    files.push(toInstallFile(version,meta?.title??projectId));
    for(const dependency of Array.isArray(version.dependencies)?version.dependencies:[]){
      if(dependency?.dependency_type!=="required"||!dependency.project_id)continue;
      await add(String(dependency.project_id),dependency.version_id?String(dependency.version_id):undefined,false);
    }
  }
  await add(input.projectId,input.versionId,true);
  return {files,warnings};
}

export async function downloadModrinthFile(file:ModInstallFile){
  if(!/^https:\/\/cdn\.modrinth\.com\//.test(file.url))throw Error("Unerlaubte Downloadquelle für Mods.");
  if(!Number.isFinite(file.size)||file.size<=0||file.size>MAX_BYTES)throw Error("Mod-Datei hat eine unerwartete Größe.");
  const response=await fetch(file.url,{redirect:"error",signal:timeoutSignal(120000)});
  if(!response.ok)throw Error(`Download von ${file.filename} fehlgeschlagen (HTTP ${response.status}).`);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length!==file.size||bytes.length>MAX_BYTES||createHash("sha512").update(bytes).digest("hex")!==file.sha512.toLowerCase())
    throw Error(`Prüfsumme oder Größe von ${file.filename} stimmt nicht. Download beschädigt.`);
  if(file.sha1&&/^[a-f0-9]{40}$/i.test(file.sha1)&&createHash("sha1").update(bytes).digest("hex")!==file.sha1.toLowerCase())
    throw Error(`SHA-1-Prüfung von ${file.filename} fehlgeschlagen. Download beschädigt.`);
  return bytes;
}
