import {execFile} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {z} from "zod";

export const image="spielhafen-dune:2";
const label="local.gameserverpanel.dune";
export const duneConfig=z.strictObject({
  name:z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,47}$/),
  address:z.ipv4().refine(ip=>!/^(0|127|2[2-5]\d)\./.test(ip)),
  region:z.enum(["Europe","Asia","North America","South America","Oceania"]),
  ram:z.int().min(20).max(4096).default(20),cpus:z.int().min(1).max(64).default(4),
  hours:z.int().min(1).max(168),keep:z.int().min(1).max(100)
});
type Config=z.infer<typeof duneConfig>&{owner:string};
const roles=["pg","mq-admin","mq-game","text-router","mock-k8s","director","gateway"] as const;
type Role=typeof roles[number];
type Stack={network:string;imageId:string;services:Record<Role,string>};
export type DuneWorld=Config&{container:string;stack?:Stack;lastBackup?:number};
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
  const info=JSON.parse(await docker(["info","--format","{{json .}}"]));
  const linux=info.OSType==="linux"&&["x86_64","amd64"].includes(info.Architecture);
  const ram=Math.floor(info.MemTotal/2**30);
  const probe=linux?await docker(["run","--rm","--network","none","--read-only",...guard,"--memory","64m",
    "debian:bookworm-slim","sh","-ec","if grep -qw avx2 /proc/cpuinfo; then echo yes; else echo no; fi; df -B1 --output=avail / | tail -1"],120000).catch(()=>""):"";
  const [cpu,bytes]=probe.split("\n");
  const avx2=cpu?cpu==="yes":null,free=bytes&&Number.isFinite(+bytes)?Math.floor(+bytes/2**30):null;
  return {linux,avx2,ram,free,ready:linux&&avx2===true&&ram>=20&&free!==null&&free>=100};
}
const guard=["--user","1000:1000","--cap-drop","ALL","--security-opt","no-new-privileges","--pids-limit","2048"];
const resources={network:64,pg:1536,"mq-admin":768,"mq-game":768,"text-router":512,"mock-k8s":14336,director:1024,gateway:512};
const prefix=(w:Config)=>`dune-${z.uuid().parse(w.owner)}`;
export function duneArgs(w:Config,imageId:string,role:Role|"network",network:string){
  const root=prefix(w);
  const args=["create","--init","--name",role==="network"?root:`${root}-${role}`,"--label",`${label}=${w.owner}`,
    ...guard,"--memory",`${role==="mock-k8s"?(w.ram-6)*1024:resources[role]}m`,"--cpus",role==="mock-k8s"?String(w.cpus):"1","--log-driver","none",
    "--network",role==="network"?network:`container:${network}`];
  if(role==="network")args.push("-v",`${root}-runtime:/run/dune`,"-p","7777-7801:7777-7801/udp","-p","31982:31982/tcp");
  else args.push("--tmpfs","/tmp:rw,nosuid,nodev,size=256m,mode=1777","-v",`${root}-world:/world`,"-v",`${root}-runtime:/world/runtime`);
  if(role==="pg")args.push("-v",`${root}-backups:/backups`);
  return [...args,imageId,role];
}
async function job(w:DuneWorld,stage:"ensure"|"install"|"prepare"|"migrate",secret?:string){
  const root=prefix(w);
  const args=["run","--rm","--init","--log-driver","none",...guard,"--memory","4g","--cpus","2",
    "--network",stage==="install"?w.stack!.network:`container:${w.container}`,
    "-v",`${root}-world:/world`,"-v",`${root}-runtime:/world/runtime`];
  if(stage==="prepare")args.push("-i","-e",`DUNE_WORLD_TITLE=${w.name}`,"-e",`DUNE_REGION=${w.region}`,"-e",`DUNE_EXTERNAL_IP=${w.address}`);
  try{await docker([...args,w.stack!.imageId,stage],3600000,secret?secret+"\n":undefined);}
  catch{throw Error(`Dune: ${stage} fehlgeschlagen.`);}
}
export async function provisionDune(w:Config,imageId:string):Promise<DuneWorld>{
  const root=prefix(w),volumes:string[]=[],ids:string[]=[];
  let network="";
  try{
    network=await docker(["network","create","--label",`${label}=${w.owner}`,`${root}-net`]);
    for(const dir of ["world","backups","runtime"]){
      const vol=`${root}-${dir}`;
      const opts=dir==="runtime"?["--opt","type=tmpfs","--opt","device=tmpfs","--opt","o=uid=1000,gid=1000,mode=0700,size=64m,nosuid,nodev"]:[];
      await docker(["volume","create","--label",`${label}=${w.owner}`,...opts,vol]);
      if(await docker(["volume","inspect","--format",`{{index .Labels "${label}"}}`,vol])!==w.owner)throw Error("Fremdes Volume.");
      volumes.push(vol);
    }
    const container=await docker(duneArgs(w,imageId,"network",network));
    ids.push(container);
    const services={} as Record<Role,string>;
    for(const role of roles){
      services[role]=await docker(duneArgs(w,imageId,role,container));
      ids.push(services[role]);
    }
    return {...w,container,stack:{network,imageId,services}};
  }catch(e){
    for(const id of ids.reverse())await docker(["rm",id]).catch(()=>{});
    for(const vol of volumes)await docker(["volume","rm",vol]).catch(()=>{});
    if(network)await docker(["network","rm",network]).catch(()=>{});
    throw e;
  }
}
export async function createDune(w:Config){
  const host=await duneHost();
  if(!host.ready||host.ram<w.ram)throw Error("Docker-Voraussetzungen für Dune nicht erfüllt.");
  const id=await docker(["build","-q","-t",image,"images/dune"],1200000);
  if(!/^sha256:[a-f0-9]{64}$/.test(id))throw Error("Dune-Image konnte nicht geprüft werden.");
  return provisionDune(w,id);
}
export async function duneState(world:DuneWorld){
  const {container,owner}=world;
  const [config]=JSON.parse(await docker(["inspect","--type","container",container]));
  if(config.Id!==container||config.Config.Labels[label]!==owner||config.Name!==`/dune-${owner}`)throw Error("Fremder Container.");
  const state=String(config.State.Status);
  if(!world.stack)return {state,health:"legacy"};
  const ids=roles.map(r=>world.stack!.services[r]);
  const services=JSON.parse(await docker(["inspect","--type","container",...ids]));
  for(const [i,c] of [config,...services].entries()){
    if(c.Id!==[container,...ids][i]||c.Config.Labels[label]!==owner||c.Image!==world.stack.imageId||
      c.Name!==`/${prefix(world)}${i?"-"+roles[i-1]:""}`||c.HostConfig.Privileged||c.Config.User!=="1000:1000"||
      c.Mounts.some((m:{Type:string})=>m.Type==="bind"))throw Error("Unsicherer Dune-Container.");
  }
  const count=services.filter((c:{State:{Running:boolean}})=>c.State.Running).length;
  if(state!=="running"&&!count)return {state,health:""};
  return {state:"running",health:state==="running"&&count===roles.length?"running":"error"};
}
export async function controlDune(world:DuneWorld,action:"start"|"stop"|"backup"|"update"|"auto",token?:string){
  const {state,health}=await duneState(world);
  const id=world.container;
  if(!world.stack){
    if(action==="stop"&&state==="running")return void await docker(["stop","--time","300",id],330000);
    throw Error("Alte Dune-Installation: Migration erforderlich.");
  }
  const {services}=world.stack;
  async function stop(){
    for(const c of [...roles].reverse().map(r=>services[r]).concat(id))
      await docker(["stop","--time","120",c],140000);
  }
  if(action==="stop")return stop();
  if(action!=="start"){
    if(health!=="running")throw Error("Dune zuerst starten.");
    await docker(["exec",services.pg,"/opt/run.sh","backup",action==="auto"?"auto":"manual",String(world.keep)],600000);
    if(action!=="update")return;
  }else if(!["created","exited"].includes(state))throw Error("Dune zuerst stoppen.");
  const value=duneToken.parse(token);
  if(action==="update")await stop();
  await docker(["start",id],60000);
  try{
    await job(world,action==="update"?"install":"ensure");
    await job(world,"prepare",value);
    for(const role of roles){
      const c=services[role];
      await docker(["start",c],60000);
      await docker(["exec",c,"bash","-c","for i in {1..240}; do if test -f /tmp/ready; then exit 0; fi; sleep 1; done; exit 1"],260000);
      if(role==="pg")await job(world,"migrate");
    }
  }catch(e){await stop();throw e;}
}
