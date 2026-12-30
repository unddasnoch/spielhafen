import {access,realpath,statfs,writeFile,unlink} from "node:fs/promises";
import {constants} from "node:fs";
import {randomUUID} from "node:crypto";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {inspectPool} from "../docker/storage-pool.ts";
import type {CheckReport} from "./index.ts";

type Mount={Type:string;Destination:string;RW:boolean};
export function durable(path:string,mounts:Mount[]){
  const mount=mounts.filter(m=>path===m.Destination||path.startsWith(m.Destination+"/"))
    .sort((a,b)=>b.Destination.length-a.Destination.length)[0];
  return !!mount&&["volume","bind"].includes(mount.Type);
}
export async function writable(root:string){
  const file=join(root,`.spielhafen-check-${randomUUID()}`);
  try{
    await writeFile(file,"ok",{flag:"wx",mode:0o600});
    await unlink(file);
    return true;
  }catch{return false;}
}
export async function storageChecks(report:CheckReport,data:string,key:string,container:boolean,local:boolean,
  inspect:(args:string[])=>Promise<string>){
  function result(id:string,title:string,detail:string,ok:boolean|null,hint:string){
    if(ok===null){report.info.push({id,title,detail:detail+" · "+hint,tone:"neutral"});return;}
    (ok?report.ready:report.missing).push({id,title,detail,status:ok?"ok":"missing",need:"required",hint:ok?undefined:hint});
    if(!ok)report.blocker=true;
  }
  let mounts:Mount[]|undefined;
  if(container&&/^[a-f0-9]{12,64}$/.test(process.env.HOSTNAME??"")){
    try{mounts=JSON.parse(await inspect(["inspect","--type","container","--format","{{json .Mounts}}",process.env.HOSTNAME!]));}catch{}
  }
  for(const [id,title,file] of [["database","Panel-Datenbank",join(data,"panel.db")],["vaultKey","Tresorschlüssel",key]]){
    try{
      const path=await realpath(file);
      await access(path,constants.R_OK|(id==="database"?constants.W_OK:0));
      result(id,title,path,container?mounts?durable(path,mounts):null:true,"Dauerhaften Mount prüfen und beide Dateien gemeinsam sichern.");
    }catch{result(id,title,resolve(file),false,"Datei und Zugriffsrechte prüfen. Keine neue Schlüsseldatei anlegen.");}
  }
  if(!local)return;
  const capacity=(bytes:number)=>`${(bytes/2**30).toFixed(1)} GiB frei`;
  const tmp=tmpdir();
  const space=await statfs(tmp).catch(()=>null);
  result("downloads","Temporäre Downloads",`${tmp} · ${space?capacity(space.bavail*space.bsize):"Kapazität unbekannt"}`,
    await writable(tmp)&&(!space||space.bavail>0),"Temporäres Verzeichnis und freien Platz prüfen.");
  for(const backup of [false,true]){
    const id=backup?"backupRoot":"serverRoot",title=backup?"Sicherungen":"Spielserverdaten";
    if(!(process.env.PANEL_STORAGE_ROOT||backup&&process.env.PANEL_BACKUP_ROOT)){
      result(id,title,"Benannte Docker-Volumes",null,"Kapazität und Rechte werden am jeweiligen Volume geprüft.");
      continue;
    }
    try{
      await inspect(["image","inspect","--format","{{.Id}}","node:24-alpine"]);
    }catch{
      report.blocker=true;report.unverified=true;
      result(id,title,"Speicherprüfung ausstehend",null,"Docker und lokales Prüfimage node:24-alpine prüfen.");
      continue;
    }
    try{
      const pool=await inspectPool(backup);
      if(!pool)throw Error();
      result(id,title,`${pool.root} · ${capacity(pool.free)} · UID 1000`,pool.free>0,"Speicherplatz prüfen.");
    }catch{result(id,title,"Speicherprüfung fehlgeschlagen",false,"Panel- und Engine-Pfad sowie Rechte für UID/GID 1000 prüfen.");}
  }
}
