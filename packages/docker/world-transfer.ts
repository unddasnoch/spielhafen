import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {createHash,randomBytes} from "node:crypto";
import {managedVolume,managedRunningState,type ManagedServer} from "./management.ts";

export const worldLimit=64*1024*1024;
export const worldHash=(world:Buffer)=>createHash("sha256").update(world).digest("hex");
export function checkWorld(world:Buffer){
  if(world.length<1024||world.length>worldLimit||world.toString("latin1",4,11)!=="relogic"||world[11]!==2)
    throw Error("Ungültige Terraria-Welt.");
}
const helper=`
const fs=require("node:fs"),crypto=require("node:crypto");
const dir="/data/worlds",file=dir+"/World.wld";
if(fs.realpathSync(dir)!==dir)throw Error();
const s=fs.lstatSync(file);
if(!s.isFile()||s.nlink!==1||s.size>${worldLimit})throw Error();
if(process.argv[1]==="export"){
  process.stdout.write(fs.readFileSync(file,{flag:fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW}));
}else{
  const tmp=dir+"/.import-"+crypto.randomUUID();
  const bytes=fs.readFileSync(0);
  if(crypto.createHash("sha256").update(bytes).digest("hex")!==process.argv[2])throw Error();
  fs.writeFileSync(tmp,bytes,{flag:"wx",mode:0o600});
  try{
    if(!fs.readFileSync(tmp).equals(bytes))throw Error();
    fs.renameSync(tmp,file);
  }finally{fs.rmSync(tmp,{force:true});}
}`;
export async function worldFile(target:ManagedServer,bytes?:Buffer):Promise<Buffer>{
  if(target.kind!=="terraria"||target.server.edition==="tmodloader"||await managedRunningState(target)!=="stopped")
    throw Error("Server zuerst stoppen.");
  if(bytes)checkWorld(bytes);
  const {volume,label,owner}=managedVolume(target.kind,target.server.owner);
  const {stdout}=await promisify(execFile)("docker",["volume","inspect","--format",`{{index .Labels "${label}"}}`,volume]);
  if(stdout.trim()!==owner)throw Error("Falsches Volume.");
  const args=["run","--rm","-i","--network","none","--cap-drop","ALL","--read-only","--user","1000:1000",
    "--security-opt","no-new-privileges","--memory","512m","--pids-limit","64","-v",`${volume}:/data${bytes?"":":ro"}`,
    "node:24-alpine","node","-e",helper,...bytes?["import",worldHash(bytes)]:["export"]];
  const result=await new Promise<Buffer>((resolve,reject)=>{
    const child=spawn("docker",args,{timeout:120000,windowsHide:true,stdio:["pipe","pipe","ignore"]});
    const chunks:Buffer[]=[];
    let size=0;
    child.stdout.on("data",(chunk:Buffer)=>{
      size+=chunk.length;
      if(size>worldLimit)child.kill();else chunks.push(chunk);
    });
    child.on("error",reject);
    child.stdin.on("error",()=>{});
    child.on("close",code=>code===0&&size<=worldLimit?resolve(Buffer.concat(chunks)):reject(Error("Weltübertragung fehlgeschlagen.")));
    child.stdin.end(bytes);
  });
  if(!bytes)checkWorld(result);
  return result;
}

// One short-lived world per controller. A second upload cannot evict a pending transfer.
let pending:{source:string;ticket:string;expires:number;world:Buffer}|undefined;
export function publishWorld(source:string,world:Buffer){
  checkWorld(world);
  if(pending&&Date.now()<pending.expires)throw Error("Ein Vorgang läuft bereits.");
  const ticket=randomBytes(24).toString("hex");
  pending={source,ticket,world,expires:Date.now()+600000};
  setTimeout(()=>{if(pending?.ticket===ticket)pending=undefined;},600000).unref();
  return ticket;
}
export function discardWorld(source:string){
  if(pending?.source===source)pending=undefined;
}
export function claimWorld(destination:string,ticket:string){
  if(!pending||pending.expires<=Date.now()||pending.source===destination||pending.ticket!==ticket)throw Error("Freigabe nicht möglich.");
  const {world}=pending;
  pending=undefined;
  return world;
}
