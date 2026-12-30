import {execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import {request} from "node:http";
import {promisify} from "node:util";
import {managedRunningState,originalVolume,type ManagedServer} from "./management.ts";
import {migrationSpace,poolCommand,poolPath} from "./storage-pool.ts";
import {activeVolume} from "./volume-names.ts";

const exec=promisify(execFile);
const command=async(...args:string[])=>(await exec("docker",args,{timeout:3600000,windowsHide:true,maxBuffer:4*1024*1024})).stdout.trim();
type Source=ReturnType<typeof originalVolume>;
type Inventory={count:number;bytes:number;free:number;hash:string};
export function migrationBudget(bytes:number,count:number,free:number){
  const required=bytes*2+count*8192+64*1024*1024;
  return {required,free,ready:Number.isSafeInteger(required)&&required<=free};
}
export type Move={
  phase:"copying"|"staged"|"review"|"confirmed"|"reverted"|"failed";
  old:string;oldId:string;next:string;nextId:string;destination:string;snapshot:string;
  running:boolean;started:number;hash:string;bytes:number;count:number;
};
type Hooks={
  save:(m:Move,activate?:boolean)=>void;
  control:(action:"start"|"stop")=>Promise<void>;
  progress:(text:string)=>void;
};

// No file names, contents, command lines or credentials leave the helper.
const scan=String.raw`
const fs=require("node:fs"),crypto=require("node:crypto");
let bytes=0,count=0;
const sum=crypto.createHash("sha256");
async function visit(rel){
  for(const name of fs.readdirSync("/from/"+rel).sort()){
    const key=rel+name,src="/from/"+key,stat=fs.lstatSync(src);
    if(!stat.isDirectory()&&(!stat.isFile()||stat.nlink!==1))throw Error();
    count++;if(stat.isFile())bytes+=stat.size;
    if(process.argv[1]==="size") {
      if(stat.isDirectory())await visit(key+"/");
      continue;
    }
    const dst="/to/"+key,mode=stat.mode&511;
    const entry=[key,stat.isDirectory(),mode,stat.uid,stat.gid];
    if(stat.isDirectory()){
      if(process.argv[1]==="copy")fs.mkdirSync(dst);
      await visit(key+"/");
    }else{
      if(process.argv[1]==="copy")fs.copyFileSync(src,dst,fs.constants.COPYFILE_EXCL);
      const digest=crypto.createHash("sha256");
      for await(const part of fs.createReadStream(src))digest.update(part);
      entry.push(stat.size,digest.digest("hex"));
    }
    if(process.argv[1]==="copy"){
      fs.chownSync(dst,stat.uid,stat.gid);fs.chmodSync(dst,mode);
      fs.utimesSync(dst,stat.atime,stat.mtime);
      if(Math.abs(fs.lstatSync(dst).mtimeMs-stat.mtimeMs)>2000)throw Error();
    }
    sum.update(JSON.stringify(entry)+"\n");
  }
}
(async()=>{
  if(process.argv[1]==="copy"&&fs.readdirSync("/to").length)throw Error();
  await visit("");
  const space=fs.statfsSync("/from");
  console.log(JSON.stringify({bytes,count,free:space.bavail*space.bsize,hash:sum.digest("hex")}));
})().catch(()=>process.exit(41));`;

async function inventory(volume:string,mode:"size"|"hash"|"copy",dest?:string):Promise<Inventory>{
  try{
    return JSON.parse(await command("run","--rm","--network","none","--read-only","--cap-drop","ALL",
      "--cap-add","DAC_OVERRIDE","--security-opt","no-new-privileges","--pids-limit","32","--memory","384m","--cpus","1",
      "-v",`${volume}:/from:ro`,...dest?["--cap-add","CHOWN","--cap-add","FOWNER","-v",`${dest}:/to`]:[],
      "node:24-alpine","node","-e",scan,mode));
  }catch{throw Error("Dateiprüfung fehlgeschlagen. Speicherplatz, Rechte, Links und Spezialdateien prüfen.");}
}

async function owned(s:Source,name:string){
  if(await command("volume","inspect","--format",`{{index .Labels "${s.label}"}}`,name)!==s.owner)
    throw Error("Fremdes Datenvolume. Vorgang abgebrochen.");
}
async function inspect(s:Source,ref:string,volume:string){
  await owned(s,volume);
  const [info]=JSON.parse(await command("inspect","--type","container",ref));
  const mount=info.Mounts.filter((m:{Destination:string})=>m.Destination===s.root);
  if(info.Config.Labels?.[s.label]!==s.owner||mount.length!==1||mount[0].Type!=="volume"||
    mount[0].Name!==volume||!mount[0].RW||!["running","created","exited"].includes(info.State.Status))
    throw Error("Serverzuordnung oder Zustand ungültig.");
  return info;
}
async function exclusive(s:Source,id:string,volume:string){
  const info=await inspect(s,id,volume);
  if(info.State.Running||await command("ps","-q","--filter",`volume=${volume}`))throw Error("Datenvolume ist noch in Benutzung.");
  return info;
}
function validateClone(info:any,s:Source){
  const hc=info.HostConfig;
  if(hc.Privileged||hc.AutoRemove||hc.VolumesFrom?.length||hc.Mounts?.length||
    !["bridge","default","none"].includes(hc.NetworkMode)||!["no","on-failure",""].includes(hc.RestartPolicy?.Name??"")||
    !hc.Binds?.some((x:string)=>x===`${s.volume}:${s.root}`||x===`${s.volume}:${s.root}:rw`)||
    info.Mounts.some((m:{Name:string;Type:string;RW:boolean;Destination:string})=>
      m.Destination!==s.root&&(m.Type!=="bind"||m.RW))||
    Object.keys(info.NetworkSettings.Networks??{}).some(n=>!["bridge","none"].includes(n)))
    throw Error("Zusätzliche Mounts, Netzwerke oder Startregeln erfordern eine separate Migration.");
}

// Use the local Engine socket rather than passing game environment values in argv.
async function engine(){
  const host=process.env.DOCKER_HOST||await command("context","inspect","--format","{{.Endpoints.docker.Host}}");
  const socketPath=host.startsWith("unix:///")?host.slice(7):host.startsWith("npipe:////./pipe/")?host.slice(8).replaceAll("/","\\"):"";
  if(!socketPath)throw Error("Migration erfordert eine lokale Docker Engine.");
  return (path:string,body?:object)=>new Promise<any>((resolve,reject)=>{
    const fail=()=>reject(Error("Docker Engine konnte die Serverkonfiguration nicht übernehmen."));
    const data=body?JSON.stringify(body):undefined;
    const req=request({socketPath,path,agent:false,method:data?"POST":"GET",
      headers:data?{"Content-Type":"application/json","Content-Length":Buffer.byteLength(data)}:{}},res=>{
      let raw="";
      res.setEncoding("utf8").on("data",chunk=>{raw+=chunk;if(raw.length>4*1024*1024)req.destroy();});
      res.on("error",fail).on("end",()=>{
        if(![200,201].includes(res.statusCode??0))return fail();
        try{resolve(JSON.parse(raw));}catch{fail();}
      });
    });
    req.on("error",fail).setTimeout(30000,()=>req.destroy());
    req.end(data);
  });
}
async function clone(s:Source,m:Move){
  const send=await engine();
  const info=await send(`/containers/${m.oldId}/json`);
  if(info.Id!==m.oldId||info.State.Running||info.Config.Labels?.[s.label]!==s.owner)throw Error("Quellserver hat sich geändert.");
  validateClone(info,s);
  const hc=info.HostConfig;
  hc.Binds=hc.Binds.map((b:string)=>b.startsWith(s.volume+":")?m.destination+b.slice(s.volume.length):b);
  const cfg={...info.Config,Image:info.Image,HostConfig:hc};
  if(cfg.Hostname===m.oldId.slice(0,12))delete cfg.Hostname;
  const result=await send(`/containers/create?name=${m.destination}`,cfg);
  if(!/^[a-f0-9]{64}$/.test(result.Id))throw Error("Neue Container-ID fehlt.");
  m.nextId=result.Id;
  m.next=s.label==="local.gameserverpanel.fivem"?m.destination:m.nextId;
  const next=await exclusive(s,m.nextId,m.destination);
  if(next.Image!==info.Image||JSON.stringify(next.HostConfig.PortBindings)!==JSON.stringify(hc.PortBindings))
    throw Error("Image oder Portzuordnung weicht ab.");
}

export async function migrationPlan(target:ManagedServer){
  const s=originalVolume(target.kind,target.server.owner);
  if(!process.env.PANEL_STORAGE_ROOT||activeVolume(s.volume)!==s.volume||await poolPath(s.volume))
    throw Error("Kein klassisches Volume oder kein Speicherziel eingerichtet.");
  const info=await inspect(s,target.server.container,s.volume);
  validateClone(info,s);
  const send=await engine();
  if((await send(`/containers/${info.Id}/json`)).Id!==info.Id)throw Error("Docker-Kontext stimmt nicht überein.");
  const free=await migrationSpace(),size=await inventory(s.volume,"size");
  return {id:info.Id as string,running:!!info.State.Running,bytes:size.bytes,count:size.count,
    ...migrationBudget(size.bytes,size.count,Math.min(free,size.free))};
}

export async function moveStorage(target:ManagedServer,approvedId:string,h:Hooks){
  const s=originalVolume(target.kind,target.server.owner),plan=await migrationPlan(target);
  if(!plan.ready||approvedId!==plan.id)throw Error("Speicherplatz oder Serverzuordnung erneut prüfen.");
  const token=randomUUID().replaceAll("-","");
  const m:Move={phase:"copying",old:target.server.container,oldId:plan.id,next:"",nextId:"",
    destination:`${s.volume}-pool-${token}`,snapshot:`spielhafen-original-${token}`,running:plan.running,
    started:Date.now(),hash:"",bytes:plan.bytes,count:plan.count};
  h.save(m);
  try{
    h.progress("Server anhalten und Speicher prüfen");
    if(m.running)await h.control("stop");
    await exclusive(s,m.oldId,s.volume);
    const final=await migrationPlan(target);
    if(!final.ready||final.running||final.id!==m.oldId)throw Error("Speicherprüfung nach dem Stoppen fehlgeschlagen.");
    h.progress("Original sichern und Prüfsummen vergleichen");
    const label=`${s.label}=${s.owner}`;
    await command("volume","create","--label",label,"--label",`local.spielhafen.migration=${token}`,m.snapshot);
    await owned(s,m.snapshot);
    const source=await inventory(s.volume,"copy",m.snapshot);
    if(source.hash!==(await inventory(m.snapshot,"hash")).hash)throw Error("Sicherung stimmt nicht überein.");
    Object.assign(m,{bytes:source.bytes,count:source.count,hash:source.hash});
    h.save(m);
    h.progress("Daten in den neuen Speicher kopieren und prüfen");
    await poolCommand(["volume","create","--label",label,m.destination]);
    await owned(s,m.destination);
    const copied=await inventory(m.snapshot,"copy",m.destination);
    if(copied.hash!==source.hash||(await inventory(m.destination,"hash")).hash!==source.hash||
      (await inventory(s.volume,"hash")).hash!==source.hash)throw Error("Dateiinhalte oder Berechtigungen weichen ab.");
    await exclusive(s,m.oldId,s.volume);
    await clone(s,m);
    m.phase="staged";h.save(m);
    h.progress("Geprüfte Kopie aktivieren");
    m.phase="review";h.save(m,true);
    if(m.running)await h.control("start");
    if(m.running)await new Promise(resolve=>setTimeout(resolve,3000));
    const next=await inspect(s,m.nextId,m.destination);
    if(!!next.State.Running!==m.running||next.State.Health?.Status==="unhealthy"||
      await managedRunningState({ ...target,server:{...target.server,container:m.next}} as ManagedServer)!==(m.running?"running":"stopped"))
      throw Error("Startzustand stimmt nicht überein.");
    return m;
  }catch(error){
    if(m.phase==="review"&&activeVolume(s.volume)===m.destination){
      await revertStorage({...target,server:{...target.server,container:m.next}} as ManagedServer,m,h);
    }else{
      m.phase="failed";h.save(m);
      if(m.running&&await managedRunningState(target)==="stopped")await h.control("start");
    }
    throw error;
  }
}

export async function revertStorage(target:ManagedServer,m:Move,h:Hooks){
  const s=originalVolume(target.kind,target.server.owner);
  if(m.phase!=="review"||target.server.container!==m.next||activeVolume(s.volume)!==m.destination)
    throw Error("Server wurde inzwischen geändert. Rückkehr gesperrt.");
  await exclusive(s,m.oldId,s.volume);
  if((await inventory(s.volume,"hash")).hash!==m.hash)throw Error("Original wurde verändert. Rückkehr gesperrt.");
  const current=await inspect(s,m.nextId,m.destination);
  if(current.State.Running)await h.control("stop");
  await exclusive(s,m.nextId,m.destination);
  m.phase="reverted";h.save(m,false);
  if(m.running)await h.control("start");
}
