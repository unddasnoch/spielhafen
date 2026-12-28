import {createHash} from "node:crypto";
import {inspectExtension,type ExtensionReport,type ExtensionBundle} from "./extensions.ts";

export type FivemLibraryItem={
  id:string;repo:string;asset:string;provides:string[];dependencies:string[];
  description:{de:string;en:string};
};
export const fivemLibrary:FivemLibraryItem[]=[
  {
    id:"oxmysql",repo:"overextended/oxmysql",asset:"oxmysql.zip",provides:["oxmysql","mysql-async","ghmattimysql"],dependencies:[],
    description:{de:"MySQL-/MariaDB-Anbindung für FiveM mit automatischer Verbindungszeichenfolge.",en:"MySQL/MariaDB connector for FiveM with automatic connection string."}
  },
  {
    id:"ox_lib",repo:"overextended/ox",asset:"ox_lib.zip",provides:["ox_lib","ox","require"],dependencies:[],
    description:{de:"Gemeinsame Lua-Bibliothek für Overextended-Ressourcen inklusive require.",en:"Shared Lua library for Overextended resources including require."}
  },
  {
    id:"ox_inventory",repo:"overextended/ox_inventory",asset:"ox_inventory.zip",provides:["ox_inventory"],dependencies:["oxmysql","ox_lib"],
    description:{de:"Slotinventar mit Metadaten, Shops und Crafting. Benötigt oxmysql und ox_lib.",en:"Slot inventory with metadata, shops and crafting. Requires oxmysql and ox_lib."}
  }
];
export type LibraryRelease={tag:string;asset:string;url:string;size:number;digest:string};
export type LibraryDownload={release:LibraryRelease;bytes:Buffer;report:ExtensionReport;bundles:ExtensionBundle[]};
type FetchLike=typeof fetch;
const maxAssetBytes=32*1024*1024;
const cache=new Map<string,{at:number;value:LibraryRelease}>();
export function clearLibraryCache(){cache.clear();}
export function libraryItem(idOrName:string){
  const key=idOrName.toLowerCase();
  return fivemLibrary.find(item=>item.id.toLowerCase()===key||item.provides.some(name=>name.toLowerCase()===key));
}
export function resolveLibraryDependencies(names:string[]){
  const ids:string[]=[],unknown:string[]=[];
  const visit=(name:string,trail:string[])=>{
    const item=libraryItem(name);
    if(!item){if(!unknown.includes(name))unknown.push(name);return;}
    if(ids.includes(item.id)||trail.includes(item.id))return;
    for(const dependency of item.dependencies)visit(dependency,[...trail,item.id]);
    if(!ids.includes(item.id))ids.push(item.id);
  };
  for(const name of names)visit(name,[]);
  return {ids,unknown};
}
export async function fetchLibraryRelease(item:FivemLibraryItem,options:{fetch?:FetchLike;fresh?:boolean}={}):Promise<LibraryRelease>{
  const cached=cache.get(item.repo);
  if(!options.fresh&&cached&&Date.now()-cached.at<5*60_000)return cached.value;
  const request=options.fetch??fetch;
  const headers={"User-Agent":"spielhafen-panel","Accept":"application/vnd.github+json"};
  const apiUrl=`https://api.github.com/repos/${item.repo}/releases/latest`;
  let response:Response;
  try{response=await request(apiUrl,{headers,redirect:"follow"});}
  catch{throw Error("GitHub ist nicht erreichbar. Bibliothek später erneut prüfen.");}
  if(response.url){
    let final:URL;
    try{final=new URL(response.url);}catch{throw Error("Ungültige GitHub-Weiterleitung.");}
    if(final.protocol!=="https:"||final.hostname!=="api.github.com"||
      !(final.pathname===new URL(apiUrl).pathname||/^\/repositories\/\d+\/releases\/latest$/.test(final.pathname)))
      throw Error("Ungültige GitHub-Weiterleitung.");
  }
  if(!response.ok)throw Error(`GitHub-Release für ${item.id} nicht verfügbar (HTTP ${response.status}).`);
  const text=await response.text();
  if(text.length>262144)throw Error("GitHub-Antwort ist zu groß.");
  let release:any;
  try{release=JSON.parse(text);}catch{throw Error("GitHub-Release ist nicht lesbar.");}
  if(!release||typeof release!=="object"||release.draft||release.prerelease||typeof release.tag_name!=="string"||!Array.isArray(release.assets))
    throw Error(`Kein stabiles Release für ${item.id} gefunden.`);
  const asset=release.assets.find((entry:any)=>entry?.name===item.asset);
  if(!asset)throw Error(`Release ${release.tag_name} enthält ${item.asset} nicht.`);
  const digest=typeof asset.digest==="string"&&/^sha256:[a-f0-9]{64}$/i.test(asset.digest)?asset.digest.slice(7).toLowerCase():"";
  if(!digest)throw Error(`Release ${release.tag_name} hat keine Prüfsumme. Download abgelehnt.`);
  const url=`https://github.com/${item.repo}/releases/download/${encodeURIComponent(release.tag_name)}/${encodeURIComponent(item.asset)}`;
  if(asset.browser_download_url!==url)throw Error("Unerwartete Download-Adresse im Release.");
  if(!Number.isSafeInteger(asset.size)||asset.size<1||asset.size>maxAssetBytes)throw Error(`Release-Datei hat eine ungültige Größe.`);
  if(!/^v?[A-Za-z0-9._+-]{1,40}$/.test(release.tag_name))throw Error("Ungültige Release-Version.");
  const value={tag:release.tag_name,asset:item.asset,url,size:asset.size,digest};
  cache.set(item.repo,{at:Date.now(),value});
  return value;
}
export async function downloadLibraryRelease(item:FivemLibraryItem,options:{fetch?:FetchLike;fresh?:boolean}={}):Promise<LibraryDownload>{
  const release=await fetchLibraryRelease(item,options);
  const request=options.fetch??fetch;
  let response:Response;
  try{response=await request(release.url,{headers:{"User-Agent":"spielhafen-panel"},redirect:"follow"});}
  catch{throw Error("Release-Download fehlgeschlagen. Verbindung prüfen.");}
  if(!response.ok)throw Error(`Release-Download fehlgeschlagen (HTTP ${response.status}).`);
  const declared=Number(response.headers.get("content-length")??"");
  if(Number.isFinite(declared)&&declared>maxAssetBytes)throw Error("Release-Datei ist zu groß.");
  if(!response.body)throw Error("Release-Download hat keinen Inhalt.");
  const chunks:Buffer[]=[];let total=0;
  for await(const chunk of response.body as unknown as AsyncIterable<Uint8Array>){
    total+=chunk.length;
    if(total>maxAssetBytes)throw Error("Release-Datei ist zu groß.");
    chunks.push(Buffer.from(chunk));
  }
  const bytes=Buffer.concat(chunks);
  if(bytes.length!==release.size)throw Error("Release-Datei ist unvollständig.");
  if(createHash("sha256").update(bytes).digest("hex")!==release.digest)throw Error("Prüfsumme des Releases stimmt nicht. Download verworfen.");
  const {report,bundles}=await inspectExtension("fivem",item.asset,bytes);
  if(report.blocked.length||!report.resources?.some(resource=>resource.name===item.id))
    throw Error(`Release-Paket ${item.asset} hat eine unerwartete Struktur.`);
  return {release,bytes,report,bundles};
}