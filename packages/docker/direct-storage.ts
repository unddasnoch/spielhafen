import {createHash,randomUUID} from "node:crypto";
import {constants as flags} from "node:fs";
import {lstat,open,opendir,rename,unlink,realpath,type FileHandle} from "node:fs/promises";
import {hostname} from "node:os";
import {isAbsolute,join,normalize,posix} from "node:path";
import {poolPath} from "./storage-pool.ts";

type Mount={Type:string;Name?:string;Destination:string;RW:boolean};
type ConfiguredMount={Target:string;VolumeOptions?:{Subpath?:string}};
type Storage={volume:string;owner:string;label:string;root:string};
type Inspect=(...args:string[])=>Promise<string>;

// Explicit opt-in for a Linux panel container. Mount whole named volumes at
// /srv/spielhafen-volumes/<volume>, never the Docker daemon's data directory.
export async function directMount(s:Storage,id:string,inspect:Inspect,write:boolean){
  const pooled=await poolPath(s.volume);
  if(!pooled&&(process.env.PANEL_DIRECT_VOLUMES!=="1"||process.platform!=="linux"))return;
  const self=hostname();
  const named=s.label==="local.gameserverpanel.fivem"&&/^fivem-[a-z0-9-]+$/.test(id);
  if(!pooled&&!/^[a-f0-9]{12,64}$/.test(self)||!/^[a-z0-9-]+$/.test(s.volume)||!named&&!/^[a-f0-9]{64}$/.test(id))throw Error("Panel- oder Volume-ID ungültig.");
  const base=pooled??`/srv/spielhafen-volumes/${s.volume}`;
  if(!pooled){
    const panel=JSON.parse(await inspect("inspect","--type","container","--format",
      '{"mounts":{{json .Mounts}},"configured":{{json (index .HostConfig "Mounts")}}}',self));
    const mounts:Mount[]=panel.mounts;
    const mount=mounts.find(m=>m.Destination===base);
    if(!mount)return;
    if(mount.Type!=="volume"||mount.Name!==s.volume||write&&!mount.RW||mounts.some(m=>m.Destination.startsWith(base+"/"))
      ||panel.configured?.some((m:ConfiguredMount)=>m.Target===base&&m.VolumeOptions?.Subpath))
      throw Error("Speicherzuordnung oder Schreibrechte ungültig.");
  }
  const info=JSON.parse(await inspect("inspect","--type","container","--format",
    `{"id":{{json .Id}},"owner":{{json (index .Config.Labels "${s.label}")}},"state":{{json .State.Status}},"mounts":{{json .Mounts}},"configured":{{json (index .HostConfig "Mounts")}}}`,id));
  if(!named&&info.id!==id||info.owner!==s.owner||!info.mounts.some((m:Mount)=>m.Type==="volume"&&m.Name===s.volume&&m.Destination===s.root)
    ||info.configured?.some((m:ConfiguredMount)=>m.Target===s.root&&m.VolumeOptions?.Subpath)
    ||!["created","exited","running"].includes(info.state)||write&&info.state==="running")
    throw Error("Speicherzuordnung, Schreibrechte oder Serverzustand ungültig.");
  // Windows lacks Linux's pinned parent handles. For a live writer keep
  // reads inside the original isolated read-only volume namespace.
  if(windows&&info.state==="running")return;
  return base;
}

const directory=flags.O_DIRECTORY|flags.O_NOFOLLOW|flags.O_RDONLY;
const limit=262144;
const hash=(text:string)=>createHash("sha256").update(text).digest("hex");
const safe=(name:string)=>!name.startsWith(".")&&!/(?:^|[._-])(secret|token|password|passcode|setup[-_]?code|authcode|license|credential|key)(?:[._-]|$)/i.test(name)&&name.toLowerCase()!=="server.cfg";
const secret=/(?:invite[ _-]?code|setup\s+\d{6,7}\b|(?:password|passcode|token|secret|license[_ -]?key|sv_licensekey)\s*['"]?\s*[:=]\s*['"]?[^'"\s,}]+)/i;
const textType=/\.(json|cfg|ini|txt|properties|ya?ml|log|conf|toml|xml|md|csv)$/i;
const fdPath=(handle:FileHandle)=>`/proc/self/fd/${handle.fd}`;
const windows=process.platform==="win32";
async function windowsPath(path:string,missing=false){
  const stat=await lstat(path).catch(e=>{if(missing&&e.code==="ENOENT")return;throw e;});
  if(stat&&(stat.isSymbolicLink()||normalize(await realpath(path))!==normalize(path)))throw Error("Umleitung im Speicherpfad.");
}

async function read(path:string,missing:boolean){
  if(windows)await windowsPath(path,missing);
  const file=await open(path,flags.O_RDONLY|flags.O_NOFOLLOW|flags.O_NONBLOCK).catch(error=>{
    if(missing&&error.code==="ENOENT")return;
    throw error;
  });
  if(!file)return;
  try{
    const stat=await file.stat();
    if(!stat.isFile()||stat.nlink!==1||stat.size>limit)throw Error("Keine reguläre Textdatei bis 256 KiB.");
    const buf=Buffer.alloc(limit+1);
    let length=0;
    while(length<=limit){
      const {bytesRead}=await file.read(buf,length,buf.length-length,length);
      if(!bytesRead)break;
      length+=bytesRead;
    }
    if(length>limit)throw Error("Datei zu groß.");
    return {text:new TextDecoder("utf8",{fatal:true}).decode(buf.subarray(0,length)),stat};
  }finally{await file.close();}
}

// Pin each parent directory. Replacing a game-controlled path with a symlink
// between validation and use cannot redirect the next operation.
const writing=new Set<string>();
export async function directFile(root:string,args:string[],input?:string){
  if(input===undefined)return accessFile(root,args);
  if(writing.has(root))throw Error("Speichervorgang läuft. Bitte erneut versuchen.");
  writing.add(root);
  try{return await accessFile(root,args,input);}
  finally{writing.delete(root);}
}

async function accessFile(root:string,args:string[],input?:string){
  const admin=args.length===1&&args[0]==="zomboid-admin"&&input===undefined;
  const [action,rel="",expected]=admin?["config-read",".panel-admin"]:args,config=action==="config-read"||action==="config-write";
  const parts=rel?rel.split("/"):[];
  if(!windows&&process.platform!=="linux"||!isAbsolute(root)||!["list","read","write","config-read","config-write"].includes(action)
    ||(!rel&&action!=="list")||rel.length>240||parts.length>12||parts.some(p=>!p||!admin&&p.startsWith(".")||/[\\:\0]/.test(p)||!config&&!safe(p)
    ||windows&&(/[. ]$/.test(p)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p))))
    throw Error("Ungültiger oder geschützter Dateipfad.");
  const name=action==="list"?"":parts.pop()!;
  const handles:FileHandle[]=[];
  try{
    let parent=root;
    if(windows){
      await windowsPath(root);
      for(const part of parts){
        parent=join(parent,part);
        await windowsPath(parent);
      }
    }else{
      let dir=await open(root,directory);
      handles.push(dir);
      for(const part of parts){
        dir=await open(`${fdPath(dir)}/${part}`,directory);
        handles.push(dir);
      }
      parent=fdPath(dir);
    }
    const path=join(parent,name);
    if(action==="list"){
      const items=[];
      let count=0;
      for await(const entry of await opendir(parent)){
        if(++count>200)break;
        if(!safe(entry.name)||!entry.isDirectory()&&!entry.isFile())continue;
        const stat=await lstat(`${parent}/${entry.name}`);
        if(!stat.isDirectory()&&(!stat.isFile()||stat.nlink!==1))continue;
        items.push({name:entry.name,path:posix.join(rel,entry.name),type:stat.isDirectory()?"directory":"file",size:stat.isFile()?stat.size:0});
      }
      return JSON.stringify(items);
    }
    if(!config&&!textType.test(name))throw Error("Dateityp gesperrt.");
    const original=await read(path,config);
    if(action==="config-read")return JSON.stringify({exists:!!original,text:original?.text});
    const text=original?.text??"",editable=!/\.log$/i.test(name);
    if(!config&&secret.test(text))throw Error("Datei enthält möglicherweise Zugangsdaten.");
    if(action==="read")return JSON.stringify({path:rel,text,size:Buffer.byteLength(text),hash:hash(text),editable});
    if(input===undefined||Buffer.byteLength(input)>limit||input.includes("\0")||!config&&(!editable||secret.test(input)))
      throw Error("Dateiänderung nicht erlaubt.");
    if((original?hash(text):"")!==expected)throw Error("Datei wurde inzwischen geändert. Bitte neu laden.");
    const tmp=`${parent}/.panel-${randomUUID()}`;
    const out=await open(tmp,"wx",0o600);
    try{
      try{
        const uid=process.getuid?.(),gid=process.getgid?.();
        if(!windows&&(!uid||!gid||original&&(original.stat.uid!==uid||original.stat.gid!==gid)))
          throw Error("Dateieigentümer prüfen. Direktes Speichern erfordert die Benutzer- und Gruppenkennung des Spielservers.");
        await out.writeFile(input);
        await out.sync();
      }finally{await out.close();}
      const current=await read(path,config);
      if(current?.stat.ino!==original?.stat.ino||current?.text!==original?.text)throw Error("Datei wurde inzwischen geändert.");
      await rename(tmp,path);
      if(config&&(await read(path,true))?.text!==input)throw Error("Konfiguration konnte nicht bestätigt werden.");
    }catch(error){await unlink(tmp).catch(()=>{});throw error;}
    return "{}";
  }catch(error){
    if(error instanceof Error&&!("code" in error))throw error;
    throw Error("Direkter Dateizugriff fehlgeschlagen. Pfad, Dateityp und Berechtigungen prüfen.");
  }finally{await Promise.all(handles.map(handle=>handle.close()));}
}
