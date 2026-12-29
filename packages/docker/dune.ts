import {execFile} from "node:child_process";
import {readFile,statfs} from "node:fs/promises";
import {z} from "zod";

export const runtime="https://github.com/Kurganprime/dune-awakening-on-docker.git#6231d7b1f02c215f39fd0a5c5ab88ee0f10c4b17:image";
export const image="spielhafen-dune:1";
const label="local.gameserverpanel.dune";
export const duneConfig=z.strictObject({
  name:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,47}$/),
  address:z.ipv4().refine(ip=>!/^(0|127|2[2-5]\d)\./.test(ip)),
  region:z.enum(["Europe","Asia","North America","South America","Oceania"]),
  hours:z.int().min(1).max(168),keep:z.int().min(1).max(100)
});
export type DuneWorld=z.infer<typeof duneConfig>&{owner:string;container:string};
export const duneToken=z.string().trim().max(12000).regex(/^[\w-]+\.[\w-]+\.[\w-]+$/).refine(raw=>{
  try{
    const data=JSON.parse(Buffer.from(raw.split(".")[1],"base64url").toString());
    return typeof data.HostId==="string"&&/^[a-z0-9]+$/i.test(data.HostId)&&(data.exp===undefined||data.exp*1000>Date.now());
  }catch{return false;}
});

function docker(args:string[],timeout=15000,input?:string){
  return new Promise<string>((resolve,reject)=>{
    const child=execFile("docker",args,{timeout,windowsHide:true,maxBuffer:8*1024*1024},(err,out)=>{
      if(err)reject(Error("Docker: Dune-Vorgang fehlgeschlagen. Speicher, Ports und Containerstatus prüfen."));
      else resolve(out.trim());
    });
    child.stdin?.on("error",()=>{}).end(input);
  });
}
export async function duneHost(){
  const linux=process.platform==="linux"&&process.arch==="x64";
  const info=JSON.parse(await docker(["info","--format","{{json .}}"]));
  const disk=linux?await statfs(process.env.PANEL_IN_CONTAINER==="1"?"/":info.DockerRootDir).catch(()=>null):null;
  const read=(file:string)=>readFile(file,"utf8").catch(()=>"");
  const avx2=linux&&/\bavx2\b/.test(await read("/proc/cpuinfo"));
  const inotify=linux&&Number(await read("/proc/sys/fs/inotify/max_user_instances"))>=1024&&
    Number(await read("/proc/sys/fs/inotify/max_user_watches"))>=524288;
  const ram=Math.floor(info.MemTotal/2**30),free=disk?Math.floor(disk.bavail*disk.bsize/2**30):null;
  const enabled=process.env.PANEL_DUNE_DEDICATED==="1"&&!process.env.DOCKER_HOST&&!process.env.DOCKER_CONTEXT&&
    await docker(["context","show"])==="default";
  return {linux,avx2,inotify,ram,free,enabled,ready:enabled&&linux&&avx2&&inotify&&ram>=20&&free!==null&&free>=100&&info.OSType==="linux"};
}
const paths=["data","config","logs","backups"];
export function duneArgs(world:Omit<DuneWorld,"container">,imageId:string){
  const {owner,name,region,address,hours,keep}=world;
  return ["create","--name",`dune-${owner}`,"--label",`${label}=${owner}`,"--privileged","--stop-timeout","300",
    "--log-opt","max-size=20m","--log-opt","max-file=3","--tmpfs","/credentials:rw,noexec,nosuid,nodev,mode=0700,size=1m",
    "-v","/lib/modules:/lib/modules:ro",...paths.flatMap(dir=>["-v",`dune-${owner}-${dir}:/${dir}`]),
    "-p","7777-7810:7777-7810/udp","-p","31982:31982/tcp",
    "-e",`DUNE_WORLD_NAME=${name}`,"-e",`DUNE_WORLD_REGION=${region}`,"-e",`DUNE_SERVER_IP=${address}`,
    "-e","DUNE_ACCOUNT_TOKEN_FILE=/credentials/token","-e","DUNE_AUTO_START=true","-e","DUNE_UPDATE_ON_START=true",
    "-e",`DUNE_BACKUP_INTERVAL_HOURS=${hours}`,"-e",`DUNE_BACKUP_KEEP=${keep}`,
    "--entrypoint","/usr/bin/tini",imageId,"--","/bin/bash","-c",
    'for i in {1..120}; do if test -s /credentials/token; then exec /opt/dune/bin/entrypoint; fi; sleep 1; done; exit 43'];
}
export async function createDune(world:Omit<DuneWorld,"container">){
  if(!(await duneHost()).ready)throw Error("Linux-Voraussetzungen für Dune nicht erfüllt.");
  const id=await docker(["build","-q","-t",image,runtime],1200000);
  if(!/^sha256:[a-f0-9]{64}$/.test(id))throw Error("Dune-Image konnte nicht geprüft werden.");
  const volumes:string[]=[];
  try{
    for(const dir of paths){
      const vol=`dune-${world.owner}-${dir}`;
      await docker(["volume","create","--label",`${label}=${world.owner}`,vol]);
      if(await docker(["volume","inspect","--format",`{{index .Labels "${label}"}}`,vol])!==world.owner)throw Error("Fremdes Volume.");
      volumes.push(vol);
    }
    return await docker(duneArgs(world,id));
  }catch(e){
    for(const vol of volumes)await docker(["volume","rm",vol]).catch(()=>{});
    throw e;
  }
}
export async function duneState(world:DuneWorld){
  const {container,owner}=world;
  const [config]=JSON.parse(await docker(["inspect","--type","container",container]));
  if(config.Id!==container||config.Config.Labels[label]!==owner||config.Name!==`/dune-${owner}`)throw Error("Fremder Container.");
  const state=String(config.State.Status);
  if(state!=="running")return {state,health:""};
  const status=await docker(["exec",container,"cat","/run/dune/health"]).catch(()=>"");
  return {state,health:status==="running"||status==="stopped"?status:status.startsWith("error")?"error":status.startsWith("installing")?"installing":"starting"};
}
export async function controlDune(world:DuneWorld,action:"start"|"stop"|"backup"|"update",token?:string){
  const {state,health}=await duneState(world);
  const id=world.container;
  if(action==="stop"&&state==="running")return void await docker(["stop","--time","300",id],330000);
  if(process.env.PANEL_DUNE_DEDICATED!=="1"||process.platform!=="linux")throw Error("Dune ist auf diesem Host deaktiviert.");
  if(action==="start"&&["created","exited"].includes(state)&&token){
    const value=duneToken.parse(token);
    await docker(["start",id],60000);
    try{
      await docker(["exec","-i",id,"sh","-ec","umask 077; cat > /credentials/new; chmod 400 /credentials/new; mv /credentials/new /credentials/token"],15000,value+"\n");
    }catch(e){await docker(["stop",id],330000).catch(()=>{});throw e;}
    return;
  }
  if((action==="backup"||action==="update")&&health==="running"){
    await docker(["exec",id,"battlegroup","backup",`panel-${Date.now()}.backup`],600000);
    if(action==="update")await docker(["exec",id,"battlegroup","update"],1800000);
    return;
  }
  throw Error("Status prüfen und erneut versuchen.");
}
