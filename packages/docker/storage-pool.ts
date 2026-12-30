import {execFile} from "node:child_process";
import {createHash,randomUUID} from "node:crypto";
import {constants,createReadStream} from "node:fs";
import {chmod,copyFile,lstat,mkdir,readdir,readFile,realpath,rename,rm,statfs,utimes,writeFile} from "node:fs/promises";
import {isAbsolute,join,normalize,resolve,win32} from "node:path";
import {promisify} from "node:util";

const exec=promisify(execFile);
const key="local.spielhafen.storage";
const guard=/^[a-z0-9][a-z0-9-]{1,175}$/;
const checked=new Map<string,Promise<void>>();
const docker=async(...args:string[])=>(await exec("docker",args,{timeout:60000,windowsHide:true})).stdout.trim();

// Host, panel and daemon may see different absolute paths to the same directory.
export function enginePath(root:string,override?:string,platform=process.platform){
  let path=override??root;
  if(platform==="win32"&&!override){
    if(!/^[a-z]:[\\/]/i.test(root))throw Error("Lokales Laufwerk oder Engine-Pfad erforderlich.");
    path=`/run/desktop/mnt/host/${root[0].toLowerCase()}/${win32.normalize(root).slice(3).replaceAll("\\","/")}`;
  }
  if(!path.startsWith("/")||!path.replaceAll("/","")||/[,\\:*\0\r\n]/.test(path)||path.split("/").includes(".."))
    throw Error("Absoluten Linux-Pfad für die Container-Laufzeit prüfen.");
  return path.replace(/\/+$/,"");
}

function paths(name:string){
  const backup=/^(spielhafen-backup-|backup-)/.test(name);
  const separate=backup&&!!process.env.PANEL_BACKUP_ROOT;
  const base=separate?process.env.PANEL_BACKUP_ROOT:process.env.PANEL_STORAGE_ROOT;
  if(!base)return;
  if(!guard.test(name)||!isAbsolute(base)||base.includes("*")||resolve(base)===resolve(base,".."))throw Error("Ungültiges Speicherziel.");
  const group=backup?"backups":"servers";
  const root=join(resolve(base),group);
  const engine=enginePath(resolve(base),separate?process.env.PANEL_BACKUP_ENGINE_ROOT:process.env.PANEL_STORAGE_ENGINE_ROOT)+"/"+group;
  return {root,engine,dir:join(root,name),device:`${engine}/${name}`,marker:join(root,`.${name}.owner`)};
}

async function trustedDirectory(path:string){
  const stat=await lstat(path);
  if(!stat.isDirectory()||stat.isSymbolicLink()||normalize(await realpath(path))!==normalize(path))
    throw Error("Speicherpfad ist kein eindeutiges Verzeichnis.");
}

// Once per root and process: prove that the local driver and panel see the
// same files, including actual game UID write/rename permissions.
async function probe(p:NonNullable<ReturnType<typeof paths>>){
  await mkdir(p.root,{recursive:true,mode:0o700});
  await trustedDirectory(p.root);
  const id=randomUUID(),dir=join(p.root,id),name=`spielhafen-probe-${id}`;
  await mkdir(dir,{mode:0o700});
  try{
    await writeFile(join(dir,"probe"),id,{flag:"wx"});
    await docker("volume","create","--label",`${key}=${id}`,"--opt","type=none","--opt","o=bind","--opt",`device=${p.engine}/${id}`,name);
    try{
      if(await docker("volume","inspect","--format",`{{index .Labels "${key}"}}`,name)!==id)throw Error("Fremdes Testvolume.");
      await docker("run","--rm","--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges",
        "--user","1000:1000","-v",`${name}:/test`,"node:24-alpine","node","-e",
        "const fs=require('fs');fs.writeFileSync('/test/new',fs.readFileSync('/test/probe'),{flag:'wx'});fs.renameSync('/test/new','/test/ok');fs.unlinkSync('/test/probe')");
      if(await readFile(join(dir,"ok"),"utf8")!==id)throw Error("Falscher Speicherpfad.");
    }finally{
      if(await docker("volume","inspect","--format",`{{index .Labels "${key}"}}`,name)===id)await docker("volume","rm",name);
    }
  }finally{await rm(dir,{recursive:true,force:true});}
}

async function ensureReady(p:NonNullable<ReturnType<typeof paths>>){
  const cacheKey=JSON.stringify([p.root,p.engine]);
  if(!checked.has(cacheKey))checked.set(cacheKey,probe(p).catch(()=>{
    checked.delete(cacheKey);
    throw Error("Speicherprüfung fehlgeschlagen: Engine-Pfad, UID/GID 1000 und Schreibrechte prüfen.");
  }));
  await checked.get(cacheKey);
  await trustedDirectory(p.root);
}

export async function poolPath(name:string){
  const p=paths(name);
  if(!p)return;
  const meta=JSON.parse(await docker("volume","inspect","--format",'{"key":{{json (index .Labels "local.spielhafen.storage")}},"opts":{{json .Options}}}',name));
  if(!meta.key)return;
  if(!/^[a-f0-9-]{36}$/.test(meta.key))throw Error("Unbekannte Speicherkennung.");
  await trustedDirectory(p.root);
  await trustedDirectory(p.dir);
  if(meta.opts?.type!=="none"||meta.opts.o!=="bind"||meta.opts.device!==p.device||
    !(await lstat(p.marker)).isFile()||await readFile(p.marker,"utf8")!==meta.key)
    throw Error("Speicherzuordnung geändert. Vorgang abgebrochen.");
  return p.dir;
}

export async function inspectPool(backup:boolean){
  const p=paths(backup?"backup-check":"storage-check");
  if(!p)return;
  await ensureReady(p);
  const stats=await statfs(p.root);
  return {root:p.root,free:stats.bavail*stats.bsize};
}

export async function migrationSpace(){
  const p=paths("migration-check");
  if(!p)throw Error("Zuerst PANEL_STORAGE_ROOT einrichten.");
  await ensureReady(p);
  const space=await statfs(p.root);
  return space.bavail*space.bsize;
}

// Preserve existing volume names, owner labels and game mount destinations.
export async function poolCommand(args:string[]){
  if(args[0]!=="volume"||!["create","rm"].includes(args[1]))return;
  const name=args.at(-1)!;
  if(args[1]==="rm"){
    const token=await docker("volume","inspect","--format",`{{index .Labels "${key}"}}`,name);
    if(!token||token==="<no value>")return;
    const dir=await poolPath(name);
    if(!dir)throw Error("Speicherpfad fehlt. Daten wurden nicht gelöscht.");
    await docker(...args);
    await rm(dir,{recursive:true});
    await rm(paths(name)!.marker);
    return name;
  }
  const p=paths(name);
  if(!p)return;
  await ensureReady(p);
  if(!/^(spielhafen-backup-|backup-)/.test(name)){
    const backup=paths("backup-probe");
    if(backup)await ensureReady(backup);
  }
  const token=randomUUID();
  await mkdir(p.dir,{mode:0o700});
  await writeFile(p.marker,token,{flag:"wx",mode:0o600}).catch(async e=>{await rm(p.dir,{recursive:true});throw e;});
  try{
    const created=await docker(...args.slice(0,-1),"--label",`${key}=${token}`,"--driver","local",
      "--opt","type=none","--opt","o=bind","--opt",`device=${p.device}`,name);
    if(await poolPath(name)!==p.dir)throw Error("Speicherziel nicht bestätigt.");
    return created;
  }catch(error){
    // Never delete a pre-existing, foreign or already used volume.
    const names=await docker("volume","ls","--filter",`name=^${name}$`,"-q");
    if(names===name&&await docker("volume","inspect","--format",`{{index .Labels "${key}"}}`,name)===token)
      await docker("volume","rm",name);
    if(!(await readdir(p.dir)).length&&await readFile(p.marker,"utf8")===token){
      await rm(p.dir,{recursive:true});
      await rm(p.marker);
    }
    throw error;
  }
}

async function digest(file:string){
  const hash=createHash("sha256");
  for await(const chunk of createReadStream(file))hash.update(chunk);
  return hash.digest("hex");
}

async function tree(root:string){
  const files:{rel:string;dir:boolean;size:number;mode:number;mtime:Date}[]=[];
  let bytes=0;
  async function visit(parent:string){
    for(const name of await readdir(join(root,parent))){
      const rel=join(parent,name),stat=await lstat(join(root,rel));
      if(stat.isSymbolicLink()||!stat.isDirectory()&&(!stat.isFile()||stat.nlink!==1))
        throw Error("Sicherung enthält Links oder Spezialdateien. Isolierte Sicherung erforderlich.");
      if(process.platform==="linux"&&stat.uid!==process.getuid?.())
        throw Error("Abweichender Dateieigentümer. Für die Sicherung ist eine Rechteprüfung erforderlich.");
      files.push({rel,dir:stat.isDirectory(),size:stat.size,mode:stat.mode&0o777,mtime:stat.mtime});
      if(stat.isDirectory())await visit(rel);
      else bytes+=stat.size;
    }
  }
  await visit("");
  return {files,bytes};
}

export async function copyPool(source:string,destination:string,replace=false){
  const from=await poolPath(source),to=await poolPath(destination);
  if(!from||!to)return false;
  if(from===to)throw Error("Quelle entspricht Ziel.");
  const {files,bytes}=await tree(from);
  const old=await readdir(to);
  if(!replace&&old.length)throw Error("Sicherungsziel nicht leer.");
  const space=await statfs(to);
  if(space.bavail*space.bsize<=bytes)throw Error("Zu wenig Speicher für geprüfte Sicherung.");
  const stage=join(to,`.stage-${randomUUID()}`);
  await mkdir(stage,{mode:0o700});
  try{
    for(const item of files){
      const src=join(from,item.rel),dest=join(stage,item.rel);
      if(item.dir){await mkdir(dest,{mode:0o700});continue;}
      await copyFile(src,dest,constants.COPYFILE_EXCL);
      if((await lstat(dest)).size!==item.size||await digest(src)!==await digest(dest))throw Error("Sicherungsprüfung fehlgeschlagen.");
      await utimes(dest,item.mtime,item.mtime);
      if(process.platform!=="win32")await chmod(dest,item.mode);
    }
    for(const item of files.reverse())if(item.dir){
      await utimes(join(stage,item.rel),item.mtime,item.mtime);
      if(process.platform!=="win32")await chmod(join(stage,item.rel),item.mode);
    }
    if(await poolPath(destination)!==to)throw Error("Speicherzuordnung geändert.");
    if(replace&&await docker("ps","--filter",`volume=${destination}`,"-q"))
      throw Error("Servervolume wird verwendet. Wiederherstellung abgebrochen.");
    for(const entry of old)await rm(join(to,entry),{recursive:true});
    for(const entry of await readdir(stage))await rename(join(stage,entry),join(to,entry));
  }finally{await rm(stage,{recursive:true,force:true});}
  return true;
}
