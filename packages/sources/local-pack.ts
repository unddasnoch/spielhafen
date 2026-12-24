import {fromBufferPromise} from "yauzl";
import {buffer} from "node:stream/consumers";
import {createHash} from "node:crypto";
import {crc32} from "node:zlib";
import {z} from "zod";
import {safePath,serverEntry,type Item,type Pack} from "./packs.ts";
import {resolveRelease} from "./minecraft.ts";

const digest=(bytes:Buffer)=>createHash("sha512").update(bytes).digest("hex");
const version=z.string().regex(/^\d+\.\d+(?:\.\d+){0,2}$/);
const loader=z.enum(["fabric","quilt","forge","neoforge"]);
const roots=/^(mods|config|defaultconfigs|kubejs|scripts|serverconfig|global_packs|openloader|datapacks)\//;
const bad=():never=>{throw Error("Unsicherer oder doppelter ZIP-Eintrag. Bitte Archiv prüfen.");};
export type OverlayBase={kind:"forge"|"neoforge";mc:string;pin:string};
export async function inspectArchive(bytes:Buffer,fallback?:OverlayBase){
  const zip=await fromBufferPromise(bytes,{strictFileNames:true});
  const regular=new Map<string,Item>(),overrides=new Map<string,Item>(),server=new Map<string,Item>();
  const skipped:string[]=[],seen=new Set<string>();
  const entries=[];
  let total=0,index:any,manifest:any,variables="";
  const hints=new Set<string>();
  try{
    if(zip.entryCount>12000)bad();
    for await(const entry of zip.eachEntry()){
      if(entry.fileName.endsWith("/"))continue;
      total+=entry.uncompressedSize;
      if(total>1024*1024*1024||entry.uncompressedSize>256*1024*1024)throw Error("Archiv zu groß: maximal 1 GiB entpackt, 256 MiB je Datei.");
      if(entry.isEncrypted()||((entry.externalFileAttributes>>>16)&0xf000)===0xa000||
        entry.fileName.split("/").some(part=>!part||part===".."||part==="."))bad();
      entries.push(entry);
    }
    const top=entries[0]?.fileName.split("/")[0]+"/";
    const prefix=!roots.test(top)&&!top.endsWith("overrides/")&&entries.every(e=>e.fileName.startsWith(top))?top:"";
    for(const entry of entries){
      const path=entry.fileName.slice(prefix.length);
      if(seen.has(path.toLowerCase()))bad();
      seen.add(path.toLowerCase());
      const forge=/^libraries\/net\/(?:minecraftforge\/forge|neoforged\/neoforge)\/([\d.-]+)\/unix_args\.txt$/.exec(path);
      if(forge)hints.add((path.includes("neoforged")?"neoforge":"forge")+":"+forge[1]);
      const fabric=/^fabric-server-mc\.([\d.]+)-loader\.([\d.]+)-launcher\.[\d.]+\.jar$/.exec(path);
      if(fabric)hints.add(`fabric:${fabric[1]}-${fabric[2]}`);
      const dest=path.replace(/^(?:server-)?overrides\//,"");
      const meta=["manifest.json","modrinth.index.json","variables.txt"].includes(path);
      if(!meta&&(!roots.test(dest)||/\.(bat|cmd|ps1|exe|sh|dll|so)$/i.test(dest))){
        if(skipped.length<100)skipped.push(path.slice(0,180));
        continue;
      }
      if(meta&&entry.uncompressedSize>4194304)bad();
      const data=await buffer(await zip.openReadStreamPromise(entry));
      if(crc32(data)!==entry.crc32)bad();
      if(path==="manifest.json"){manifest=JSON.parse(data.toString());continue;}
      if(path==="modrinth.index.json"){index=JSON.parse(data.toString());continue;}
      if(path==="variables.txt"){variables=data.toString();continue;}
      const target=path.startsWith("server-overrides/")?server:path.startsWith("overrides/")?overrides:regular;
      target.set(safePath(dest),{path:dest,bytes:data,size:data.length,hash:digest(data)});
    }
  }finally{zip.close();}
  if(index&&manifest)bad();
  let title="Serverpack",label="Lokaler Import",mc="",kind="",pin="",ram;
  const files=new Map<string,Item>();
  if(index){
    if(index.game!=="minecraft"||index.formatVersion!==1||!Array.isArray(index.files)||index.files.length>4000)bad();
    title=index.name;label=index.versionId;mc=index.dependencies.minecraft;ram=index.recommendedRam;
    const deps=Object.keys(index.dependencies).filter(k=>k!=="minecraft");
    if(deps.length!==1)bad();
    kind=deps[0].replace(/-loader$/,"");pin=index.dependencies[deps[0]];
    for(const f of index.files){
      if(!serverEntry(f.env)||/^(resourcepacks|shaderpacks)\//.test(f.path)){skipped.push(z.string().parse(f.path));continue;}
      const path=safePath(f.path);
      if(files.has(path))bad();
      const url=f.downloads.find((s:string)=>/^https:\/\/cdn\.modrinth\.com\//.test(s));
      if(!url)throw Error("Externe Downloadquelle im Pack. Bitte vollständiges Server-ZIP verwenden.");
      files.set(path,{path,url,size:z.int().nonnegative().max(134217728).parse(f.fileSize),hash:z.hash("sha512").parse(f.hashes.sha512)});
    }
  }else if(manifest){
    if(manifest.manifestType!=="minecraftModpack")bad();
    title=manifest.name;label=manifest.version;mc=manifest.minecraft.version;ram=manifest.minecraft.recommendedRam??manifest.recommendedRam;
    [kind,pin]=(manifest.minecraft.modLoaders.find((l:any)=>l.primary)?.id??"").split("-");
    if(manifest.files?.length&&!Array.from(regular.keys()).some(k=>k.startsWith("mods/")))
      throw Error("CurseForge-Export mit Dateiverweisen. Bitte das vollständige Serverpack mit enthaltenen Mods hochladen.");
  }else{
    const field=(k:string)=>new RegExp(`^${k}\\s*=\\s*["']?([a-z0-9.]+)["']?\\s*$`,"im").exec(variables)?.[1]??"";
    mc=field("MINECRAFT_VERSION");kind=field("MODLOADER").toLowerCase();pin=field("MODLOADER_VERSION");
    if(hints.size>1)throw Error("Mehrere Loader im Archiv. Bitte nur eine Serverversion hochladen.");
    if(hints.size){
      const [type,id]=[...hints][0].split(":");
      const [game,build]=type==="neoforge"?[(await import("./minecraft.ts")).neoGame(id),id]:id.split("-");
      if(mc&&game!==mc||kind&&kind!==type||pin&&pin!==build)bad();
      mc=game;kind=type;pin=build;
    }
  }
  if(fallback){
    if(index||manifest||hints.size||variables){
      if(!mc||!kind||!pin)throw Error("Versionsangaben im Archiv sind unvollständig.");
      if(kind!==fallback.kind||mc!==fallback.mc||pin!==fallback.pin)
        throw Error(`Archiv passt nicht zum gewählten ${fallback.kind === "forge" ? "Forge" : "NeoForge"}-Server (${fallback.mc} · ${fallback.pin}).`);
    }else{
      mc=fallback.mc;kind=fallback.kind;pin=fallback.pin;title="Modpack-Overlay";label="Lokale Mods & Konfiguration";
    }
  }
  if(!mc||!kind||!pin)throw Error("Versionen fehlen. variables.txt mit MINECRAFT_VERSION, MODLOADER und MODLOADER_VERSION oder Pack-Manifest beilegen.");
  for(const map of [regular,overrides,server])for(const [path,item] of map)files.set(path,item);
  if(!files.size)throw Error("Keine serverrelevanten Dateien gefunden. Erlaubt sind mods/, config/, defaultconfigs/, kubejs/, scripts/, serverconfig/, global_packs/, openloader/ und datapacks/.");
  if(new Set([...files.keys()].map(k=>k.toLowerCase())).size!==files.size)bad();
  const hash=digest(bytes);
  const space=[...files.values()].reduce((s,f)=>s+f.size,bytes.length)*2+2147483648;
  const pack:Pack={source:"Import",project:hash,file:hash,title:z.string().trim().min(1).max(200).parse(title),
    version:z.string().max(100).parse(label),ram:z.int().positive().safeParse(ram).data,skipped,missing:[],count:files.size,space,digest:hash};
  return {pack,files:[...files.values()],kind:loader.parse(kind),mc:version.parse(mc),pin:version.parse(pin)};
}
export async function localPlan(bytes:Buffer,fallback?:OverlayBase){
  const {pack,files,kind,mc,pin}=await inspectArchive(bytes,fallback).catch(e=>{
    if(e instanceof Error&&/^(Unsicherer|Archiv zu groß|CurseForge-Export|Versionen fehlen|Mehrere Loader|Externe Downloadquelle|Archiv passt nicht|Versionsangaben|Keine serverrelevanten)/.test(e.message))throw e;
    throw Error("Kein gültiges Serverarchiv. Format, Pfade und Versionsangaben prüfen.");
  });
  const release=await resolveRelease(kind,mc,pin);
  release.pack=pack;
  return {pack,files,release};
}
