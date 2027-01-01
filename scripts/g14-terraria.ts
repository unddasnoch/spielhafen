import {roundtrip} from "./g16-roundtrip.mjs";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {terrariaRelease,tmodloaderRelease,tshockRelease,parseTmodloaderRelease,parseTshockRelease} from "../packages/docker/terraria.ts";

const kind=process.argv[2];
assert(["vanilla","tmodloader","tshock"].includes(kind));
const release=await (kind==="vanilla"?terrariaRelease():kind==="tshock"?tshockRelease():tmodloaderRelease());
async function previous():Promise<typeof release>{
 if(kind==="vanilla"){
  const file="terraria-server-1461.zip",url="https://terraria.org/api/download/pc-dedicated-server/"+file;
  const head=await fetch(url,{method:"HEAD",redirect:"error",signal:AbortSignal.timeout(15000)});
  assert(head.ok);
  return {edition:"vanilla",version:"1.4.6.1",file,url,size:Number(head.headers.get("content-length"))};
 }
 const path=kind==="tshock"?"Pryaxis/TShock/releases/tags/v6.1.0":"tModLoader/tModLoader/releases/tags/v2026.10.3.0";
 const res=await fetch("https://api.github.com/repos/"+path,{redirect:"error",signal:AbortSignal.timeout(15000)});
 assert(res.ok);
 return kind==="tshock"?parseTshockRelease(await res.json()):parseTmodloaderRelease(await res.json());
}
const old=await previous();
assert(old.size>0&&old.size<=64*1024*1024&&old.version!==release.version);
assert(release.size>0&&release.size<=64*1024*1024);
const owner=randomUUID(),name="sh14-"+owner,image="spielhafen-g14:"+kind;
const label="spielhafen.g14="+owner,mount=`${name}:/data`;
const docker=(...args:string[])=>execFileSync("docker",args,{timeout:100000,stdio:["ignore","pipe","pipe"],maxBuffer:8<<20});
const text=(...args:string[])=>docker(...args).toString().trim();
const world=kind==="tmodloader"?"Worlds/World.wld":"worlds/World.wld";
const offline=["--network","none","--label",label,"-v",mount];
const helper=(script:string)=>text("run","--rm",...offline,"--entrypoint","bash",image,"-ec",script);
let id="";
try{
 console.log(kind,release.version,release.size);
 assert.equal(text("volume","create","--label",label,name),name);
 function install(r:typeof release){
  const params=r.edition==="vanilla"?[r.file]:r.edition==="tshock"?[r.tag,r.sha256,r.asset]:[r.tag,r.sha256];
  text("run","--rm","--label",label,"-v",mount,image,"install",...params);
 }
 install(old);
 helper(`test ! -e ${world}
 printf '%s\\n' 'world=/data/${world}' worldname=Hafen14 autocreate=1 seed=147258369 difficulty=0 maxplayers=6 port=7777 upnp=0 password= > serverconfig.txt
 test "$(wc -l <serverconfig.txt)" = 9`);
 const hook=process.env.G14_PROBE&&kind!=="vanilla"?["-v",`${resolve(process.env.G14_PROBE)}:/probe.dll:ro`,"-e","DOTNET_STARTUP_HOOKS=/probe.dll"]:[];
 id=text("create",...offline,...hook,"--memory=2g","--cpus=2","--name",name,image,"start");
 for(let pass=0;pass<3;pass++){
  text("start",id);
  const until=Date.now()+150000;
  for(;;){
   if(text("inspect","-f","{{.State.Running}}",id)!=="true"||Date.now()>until){
    const log=text("logs","--tail","100",id);
    console.log(log.split(/\r?\n/).filter(s=>/exception|error|failed|not found|version/i.test(s)&&!/password|setup|token/i.test(s)).slice(-5).map(s=>s.slice(0,160)));
    throw Error("not ready");
   }
   if(text("exec",id,"bash","-c",`if test -s /data/${world} && (echo > /dev/tcp/127.0.0.1/7777) 2>/dev/null; then echo ready; fi`)==="ready")break;
   await delay(2000);
  }
  const header=docker("exec",id,"head","-c","4096","/data/"+world);
  const start=header.readInt32LE(26);
  assert(start>0&&start<4000);
  const title=header.subarray(start+1,start+1+header[start]).toString();
  const seedOffset=start+1+header[start];
  const seed=header.subarray(seedOffset+1,seedOffset+1+header[seedOffset]).toString();
  assert.equal(title,"Hafen14");
  console.log(kind,pass,"world",title,"seed",seed,"format",header.readInt32LE());
  assert.equal(seed,"147258369");
  if(hook.length){
   const state=text("exec",id,"bash","-ec","rm -f /tmp/probe-result; touch /tmp/probe-request; sleep 2; cat /tmp/probe-result; rm /tmp/probe-request");
   assert.equal(state,pass===1?"6:True":"6:False");
   console.log(kind,"runtime",state);
  }
  if(kind!=="tmodloader"){
   const reply=text("run","--rm","--network","container:"+id,"node:24-alpine","node","-e",`
    const s=require("net").connect(7777,"127.0.0.1");
    const v=Buffer.from("Terraria${header.readInt32LE()}");
    s.on("connect",()=>s.write(Buffer.concat([Buffer.from([v.length+4,0,1,v.length]),v])));
    s.on("data",b=>{console.log(b[2]);process.exit()});
    setTimeout(()=>{console.log("timeout");process.exit()},6000)`);
   console.log(kind,"challenge",pass,reply);
  }
  assert(text("exec",id,"cat","/data/serverconfig.txt").includes("maxplayers=6"));
  text("stop","-t","45",id);
  assert.equal(text("inspect","-f","{{.State.ExitCode}}",id),"0");
  if(pass===0){
   roundtrip(name,owner,"terraria."+kind,old.version,[world.split("/")[0],"serverconfig.txt"]);
   helper(`cp -a ${world} world.copy
 cp -a serverconfig.txt config.copy
 mv ${world} world.old
 cp -a world.copy ${world}
 cmp world.old ${world}
 mv serverconfig.txt bad.config`);
   text("start",id);
   assert.equal(text("wait",id),"42");
   helper(`cp -a config.copy serverconfig.txt; cmp ${world} world.old
   sed -i "s/^password=.*/password=$(od -An -N10 -tx1 /dev/urandom | tr -d ' ')/" serverconfig.txt`);
  }
  if(pass===1){
   helper(`cp -a ${world} before-update; cp -a config.copy serverconfig.txt`);
   install(release);
   helper(`cmp ${world} before-update; cmp serverconfig.txt config.copy`);
   console.log(kind,"update",old.version,"→",release.version,"saved bytes unchanged");
  }
 }
 console.log(kind,"three local starts, restore, update and recovery OK");
}finally{
 if(id&&text("inspect","-f",'{{index .Config.Labels "spielhafen.g14"}}',id)===owner)text("rm","-f",id);
 if(text("volume","inspect","-f",'{{index .Labels "spielhafen.g14"}}',name)===owner)text("volume","rm",name);
}
