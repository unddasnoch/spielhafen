import {fromBufferPromise} from "yauzl";
import {createHash} from "node:crypto";
import {buffer} from "node:stream/consumers";
import {z} from "zod";
import {resolveRelease} from "./minecraft.ts";
import {timeoutSignal} from "../docker/cancellation.ts";

export const choice=z.object({source:z.enum(["Modrinth","CurseForge"]),project:z.string().regex(/^[a-zA-Z0-9]+$/),file:z.string().regex(/^[a-zA-Z0-9]+$/)});
export type Choice=z.infer<typeof choice>;
export type Item={path:string;size:number;hash:string;url?:string;manual?:string;bytes?:Buffer};
export type Pack=(Choice|{source:"Import";project:string;file:string})&{title:string;version:string;ram?:number;skipped:string[];missing:{path:string;manual:string;hash:string}[];count:number;space:number;digest:string};
const mr="https://api.modrinth.com/v2",cf="https://api.curseforge.com/v1";
const hash=(b:Buffer,alg="sha512")=>createHash(alg).update(b).digest("hex");
const invalid=():never=>{throw Error("Pack-Datei ungültig oder nicht unterstützt. Andere Version wählen.");};
export async function clientJar(bytes:Buffer){
  const zip=await fromBufferPromise(bytes);
  try{
    for await(const entry of zip.eachEntry()){
      if(!["fabric.mod.json","quilt.mod.json","mcmod.info"].includes(entry.fileName))continue;
      if(entry.uncompressedSize>1048576)invalid();
      const text=(await buffer(await zip.openReadStreamPromise(entry))).toString("utf8");
      try{
        const info=JSON.parse(text);
        if(info?.environment==="client"||info?.minecraft?.environment==="client"||
          Array.isArray(info)&&info.length&&info.every(x=>x?.clientSideOnly===true))return true;
      }catch{ /* Manche älteren Mods verwenden JSON mit Kommentaren. */ }
    }
    return false;
  }finally{zip.close();}
}
export function serverEntry(env?:{server?:string}){
  return !env||env.server==="required";
}
export function safePath(path:string){
  if(!/^(mods|config|defaultconfigs|kubejs|scripts|serverconfig|global_packs|openloader|datapacks)\/[^\\:\x00-\x1f]+$/u.test(path)||
    path.length>320||path.split("/").some(part=>!part||part.startsWith(".")||/[. ]$/.test(part)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)))invalid();
  return path;
}
async function request(url:string,key?:string){
  const headers:Record<string,string>={"User-Agent":"Spielhafen/0.5"};
  if(key&&url.startsWith(cf+"/"))headers["x-api-key"]=key;
  const r=await fetch(url,{headers,redirect:"error",signal:timeoutSignal(90000)});
  if(!r.ok)throw Error(`Anbieter antwortet mit HTTP ${r.status}. Zugriff oder Version prüfen.`);
  return r;
}
async function json(url:string,key?:string):Promise<any>{
  if(url.startsWith(cf)&&!key)throw Error("CurseForge-API-Key fehlt.");
  return (await request(url,key)).json();
}
export function verify(b:Buffer,item:Pick<Item,"size"|"hash">){
  if(b.length!==item.size||hash(b,item.hash.length===40?"sha1":"sha512")!==item.hash.toLowerCase())
    throw Error("Größe oder Prüfsumme falsch. Originaldatei prüfen.");
  return b;
}
export async function downloadItem(item:Item){
  if(item.bytes)return item.bytes;
  if(!item.url||!/^https:\/\/(cdn\.modrinth\.com|(?:edge|media|mediafilez)\.forgecdn\.net)\//.test(item.url))return invalid();
  const r=await request(item.url);
  const chunks:Buffer[]=[];let n=0;
  for await(const chunk of r.body!){
    n+=chunk.length;
    if(n>item.size||n>512*1024*1024)invalid();
    chunks.push(Buffer.from(chunk));
  }
  return verify(Buffer.concat(chunks),item);
}
const loaders=["fabric","forge","neoforge","quilt"] as const;
type Installed={file:string;loader:string;mc:string};
type VersionInfo={id:string;date_published:string;environment?:string;files:{filename:string}[];loaders:string[];game_versions:string[];version_number:string;downloads:number};
export function modrinthVersions(list:VersionInfo[],installed?:Installed){
  const base=installed&&list.find(v=>v.id===installed.file);
  if(installed&&(!base||!Number.isFinite(Date.parse(base.date_published))))
    throw Error("Installierte Version bei Modrinth nicht gefunden. Update nicht sicher bestimmbar.");
  return list.filter(v=>v.environment!=="client_only"&&v.files.some(f=>f.filename.endsWith(".mrpack"))&&
    v.loaders.some(l=>loaders.some(k=>k===l))&&(!installed||(
      Date.parse(v.date_published)>Date.parse(base!.date_published)&&v.loaders.includes(installed.loader)&&
      v.game_versions.some(mc=>/^\d+\.\d+(?:\.\d+)?$/.test(mc)&&mc.localeCompare(installed.mc,"en",{numeric:true})>=0))))
    .sort((a,b)=>{
      if(installed){
        const sameMC=Number(b.game_versions.includes(installed.mc))-Number(a.game_versions.includes(installed.mc));
        if(sameMC)return sameMC;
      }
      return Date.parse(b.date_published)-Date.parse(a.date_published);
    })
    .map(v=>({file:v.id,version:v.version_number,mc:v.game_versions.join(", "),loader:v.loaders.join(", "),downloads:v.downloads}));
}
export async function packVersions(source:Choice["source"],project:string,key?:string,installed?:Installed){
  if(source==="Modrinth"){
    const list=await json(`${mr}/project/${project}/version`);
    return modrinthVersions(list,installed);
  }
  if(!/^\d+$/.test(project))invalid();
  const {data}=await json(`${cf}/mods/${project}/files?pageSize=50`,key);
  return data.filter((v:any)=>v.serverPackFileId).map((v:any)=>({file:String(v.id),version:v.displayName,
    mc:v.gameVersions.filter((s:string)=>/^\d+\./.test(s)).join(", "),loader:v.gameVersions.filter((s:string)=>loaders.some(l=>l===s.toLowerCase())).join(", "),downloads:v.downloadCount}));
}
async function archive(bytes:Buffer,manifest:string){
  const zip=await fromBufferPromise(bytes,{strictFileNames:true});
  const overrides=new Map<string,Item>();let index:any,total=0;
  try{
    if(zip.entryCount>12000)invalid();
    for await(const entry of zip.eachEntry()){
      const path=entry.fileName;
      if(path.endsWith("/")||path!==manifest&&!/^(server-)?overrides\//.test(path))continue;
      total+=entry.uncompressedSize;
      if(total>256*1024*1024||entry.isEncrypted()||((entry.externalFileAttributes>>>16)&0xf000)===0xa000)invalid();
      const data=await buffer(await zip.openReadStreamPromise(entry));
      if(path===manifest){if(index)invalid();index=JSON.parse(data.toString());continue;}
      const dest=path.slice(path.indexOf("/")+1);
      if(/^(resourcepacks|shaderpacks|screenshots|clientmods)\//.test(dest)||/^options.*\.txt$/.test(dest))continue;
      if(!dest.includes("/"))continue;
      safePath(dest);
      if(!overrides.has(dest)||path.startsWith("server-"))overrides.set(dest,{path:dest,bytes:data,size:data.length,hash:hash(data)});
    }
  }finally{zip.close();}
  if(!index)invalid();
  return {index,overrides};
}
function cfFile(f:any):Item{
  const digest=f.hashes.find((h:any)=>h.algo===1)?.value;
  if(!digest||!f.fileName.endsWith(".jar")||/[\\/]/.test(f.fileName))invalid();
  return {path:safePath("mods/"+f.fileName),size:f.fileLength,hash:digest,url:f.downloadUrl||undefined,
    manual:f.downloadUrl?undefined:`https://www.curseforge.com/minecraft/mc-mods/${f.modId}/files/${f.id}`};
}
export class ManualArchive extends Error{
  details:{hash:string;path:string;manual:string};
  constructor(hash:string,path:string,manual:string){
    super("Bitte Originalarchiv hochladen.");
    this.details={hash,path,manual};
  }
}
export async function plan(c:Choice,key?:string,progress=(s:string)=>{},uploads=new Map<string,Buffer>()){
  const modrinth=c.source==="Modrinth";
  const skipped:string[]=[],items:Item[]=[];
  let title:string,version:string,mc:string,pin:string,kind:string,ram:number|undefined;
  let overrides:Map<string,Item>,bytes:Buffer;
  if(modrinth){
    const [project,v]=await Promise.all([json(`${mr}/project/${c.project}`),json(`${mr}/version/${c.file}`)]);
    if(project.project_type!=="modpack"||project.server_side==="unsupported"||v.environment==="client_only"||v.project_id!==project.id)invalid();
    const f=v.files.find((x:any)=>x.filename.endsWith(".mrpack"));
    if(!f)invalid();
    bytes=await downloadItem({path:"pack",url:f.url,hash:f.hashes.sha512,size:f.size});
    const a=await archive(bytes,"modrinth.index.json"),d=a.index;
    if(d.game!=="minecraft"||d.formatVersion!==1||d.files.length>4000)invalid();
    overrides=a.overrides;title=project.title;version=v.version_number;mc=d.dependencies.minecraft;
    const deps=Object.keys(d.dependencies).filter(k=>k!=="minecraft");
    if(deps.length!==1)invalid();
    kind=deps[0].replace(/-loader$/,"");pin=d.dependencies[deps[0]];
    if(!v.game_versions.includes(mc)||!v.loaders.includes(kind))invalid();
    ram=d.recommendedRam??v.recommended_ram;
    for(const f of d.files){
      if(!serverEntry(f.env)||/^(resourcepacks|shaderpacks)\//.test(f.path)){skipped.push(f.path);continue;}
      items.push({path:safePath(f.path),size:f.fileSize,hash:z.hash("sha512").parse(f.hashes.sha512),url:f.downloads.find((s:string)=>s.startsWith("https://cdn.modrinth.com/"))});
    }
  }else{
    if(!/^\d+$/.test(c.project)||!/^\d+$/.test(c.file))invalid();
    const {data:f}=await json(`${cf}/mods/${c.project}/files/${c.file}`,key);
    if(!f.serverPackFileId)throw Error("Keine Version mit Serverpaket.");
    async function archiveBytes(file:any){
      const digest=z.hash("sha1").parse(file.hashes.find((h:any)=>h.algo===1)?.value);
      const item={path:"pack",url:file.downloadUrl,size:file.fileLength,hash:digest};
      if(file.downloadUrl)return downloadItem(item);
      const upload=uploads.get(digest);
      if(upload)return verify(upload,item);
      const {data:project}=await json(`${cf}/mods/${c.project}`,key);
      throw new ManualArchive(digest,file.fileName,`https://www.curseforge.com/minecraft/modpacks/${encodeURIComponent(project.slug)}/files/${file.id}`);
    }
    bytes=await archiveBytes(f);
    const a=await archive(bytes,"manifest.json"),d=a.index;
    overrides=a.overrides;title=d.name;version=d.version;ram=d.recommendedRam??d.minecraft.recommendedRam;mc=d.minecraft.version;
    const loader=d.minecraft.modLoaders.find((l:any)=>l.primary)?.id??"";
    [kind,pin]=loader.split("-");
    if(d.manifestType!=="minecraftModpack"||d.files.length>4000)invalid();
    const {data:server}=await json(`${cf}/mods/${c.project}/files/${z.int().positive().parse(f.serverPackFileId)}`,key);
    const allowed=new Set<string>();
    {
      progress("CurseForge-Serverpaket auf Mod-Zuordnung prüfen");
      const zip=await fromBufferPromise(await archiveBytes(server));
      try{
        for await(const entry of zip.eachEntry()){
          const mod=/(?:^|\/)mods\/([^/]+\.jar)$/i.exec(entry.fileName);
          if(mod)allowed.add(mod[1]);
        }
      }finally{zip.close();}
    }
    if(!allowed.size)throw Error("Serverpaket enthält keine prüfbare Mod-Liste. Andere Version wählen.");
    for(const ref of d.files){
      const p=z.number().int().positive().parse(ref.projectID),id=z.number().int().positive().parse(ref.fileID);
      progress(`CurseForge: Datei ${items.length+skipped.length+1} von ${d.files.length} prüfen`);
      const {data:file}=await json(`${cf}/mods/${p}/files/${id}`,key);
      if(!allowed.has(file.fileName)||file.gameVersions.some((s:string)=>/^client(-side)?$/i.test(s))){skipped.push(file.fileName);continue;}
      const item=cfFile(file);
      if(item.manual){
        const {data:mod}=await json(`${cf}/mods/${p}`,key);
        item.manual=`https://www.curseforge.com/minecraft/mc-mods/${encodeURIComponent(mod.slug)}/files/${id}`;
      }
      items.push(item);
    }
  }
  if(!pin||!mc)invalid();
  const release=await resolveRelease(z.enum(loaders).parse(kind),mc,pin);
  const files=[...items.filter(f=>!overrides.has(f.path)),...overrides.values()];
  if(new Set(files.map(f=>f.path.toLowerCase())).size!==files.length)invalid();
  const space=files.reduce((s,f)=>s+z.int().nonnegative().max(536870912).parse(f.size),bytes.length)*2+2147483648;
  const pack:Pack={...c,title:z.string().parse(title),version:z.string().parse(version),ram:z.int().positive().safeParse(ram).data,
    skipped,count:files.length,space,digest:hash(bytes),missing:files.flatMap(f=>f.manual?[{path:f.path,manual:f.manual,hash:f.hash}]:[])};
  release.pack=pack;
  return {release,pack,files};
}
