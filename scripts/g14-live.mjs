import {roundtrip} from "./g16-roundtrip.mjs";
import {execFileSync,spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {revision} from "../packages/sources/paper.ts";
import {artifact,resolveRelease} from "../packages/sources/minecraft.ts";
import {gameAgreements} from "../packages/docker/steam-games.ts";
import {pageAgreement} from "../packages/docker/agreements.ts";
const k=process.argv[2],core=k==="core",bed=["release","preview"].includes(k),fac=["stable","experimental"].includes(k),java=!core&&!bed&&!fac;
assert(!java||["vanilla","fabric","paper"].includes(k));
const terms=core?(await gameAgreements("core-keeper"))[0].revision:fac?(await pageAgreement("https://factorio.com/terms-of-service","factorio","Factorio",["Terms of Service","Factorio"])).revision:await revision();
assert(process.env.TEST_REVISION===terms&&terms);
const owner=randomUUID(),vol="g14-"+owner,label="spielhafen.g14="+owner;
const image=java?"eclipse-temurin:25-jre":"spielhafen-g14:"+(core?"core":bed?"bedrock":"factorio");
const d=(...args)=>execFileSync("docker",args,{timeout:420000,maxBuffer:16<<20,stdio:"pipe"}).toString().trim();
const mount=["--label",label,"-v",vol+":/data","-w","/data"];
const helper=s=>d("run","--rm","--network","none",...mount,"--entrypoint","bash",image,"-ec",s);
const file=core?"data/ServerConfig.json":fac?"config/server-settings.json":"server.properties";
const world=core?"data":fac?"saves":bed?"worlds":"world";
let id="";
try{
 d("volume","create","--label",label,vol);
 async function install(old){
 if(fac&&old){
  d("run","--rm",...mount,"--entrypoint","bash",image,"-ec",`curl -fsSL --proto '=https' --max-filesize 64000000 --max-time 120 https://factorio.com/get-download/2.1.27/headless/linux64 -o /tmp/game.tar.xz
 tar -xJf /tmp/game.tar.xz
 mkdir config saves
 cp factorio/data/map-settings.example.json config/map-settings.json`);
 }else if(!java){
  const params=core?[]:fac?[k]:[`https://www.minecraft.net/bedrockdedicatedserver/bin-linux${k==="preview"?"-preview":""}/bedrock-server-${k==="preview"?"1.27.0.22":"1.26.71.1"}.zip`];
  d("run","--rm",...mount,image,"install",...params);
  if(core)console.log(helper(`grep buildid steamapps/appmanifest_1963720.acf || true`));
 }else{
  const r=await resolveRelease(k,old?(k==="paper"?"26.2":"26.4"):undefined);
  console.log(k,r.version,r.build,r.loader);
  const jar=await artifact(r);
  execFileSync("docker",["run","--rm","-i","--network","none",...mount,"--entrypoint","bash",image,"-ec","cat > server.jar; echo eula=true > eula.txt; chown 1000:1000 /data"],{input:jar});
 }
 }
 await install(java||fac);
 helper(core?`echo '{"worldName":"Hafen14","maxNumberPlayers":6,"worldMode":0,"seasonOverride":-1}' > ${file}`:fac?`echo '{"name":"Hafen14","max_players":6,"visibility":{"public":false,"lan":false},"require_user_verification":false}' > ${file}
 echo '{"seed":147258369}' > config/map-gen-settings.json`:`printf '%s\\n' level-name=world level-seed=147258369 max-players=6 server-name=Hafen14 motd=Hafen14 view-distance=3 simulation-distance=3 online-mode=true > ${file}
 ${java?"chown 1000:1000 server.properties":"sed -i s/online-mode=true/online-mode=false/ server.properties"}`);
  if(fac)helper(`cp factorio/data/server-settings.example.json ${file}
 sed -i -E 's/"public":[ ]*true/"public": false/;s/"lan":[ ]*true/"lan": false/;s/"max_players":[ ]*[0-9]+/"max_players": 6/;s/"name":[ ]*"[^"]*"/"name": "Hafen14"/' ${file}`);
  if(fac)helper(`sed -i -E 's/"require_user_verification":[ ]*true/"require_user_verification": false/;s/"lan":[ ]*false/"lan": true/' ${file}`);
  if(java){
   helper(`printf 'enable-rcon=false\\n' >> server.properties`);
   if(k!=="vanilla"){
    const dir=mkdtempSync(join(tmpdir(),"g14-plugin-")),paper=k==="paper";
    try{
     const api=paper?"org.bukkit.plugin.java.JavaPlugin":"net.fabricmc.api.DedicatedServerModInitializer";
     const stub=api.split(".").at(-1),pack=api.slice(0,api.lastIndexOf("."));
     const src=join(dir,stub+".java"),main=join(dir,"Probe.java"),out=join(dir,"out");
     mkdirSync(out);
     writeFileSync(src,`package ${pack}; public ${paper?"class":"interface"} ${stub} {}`);
     writeFileSync(main,`package harbor; public class Probe ${paper?"extends":"implements"} ${api} { public void ${paper?"onEnable":"onInitializeServer"}(){System.out.println("HafenExtension14");} }`);
     execFileSync("javac",["--release","21","-d",out,src,main]);
     rmSync(join(out,pack.split(".")[0]),{recursive:true});
     writeFileSync(join(out,paper?"plugin.yml":"fabric.mod.json"),paper?"name: HafenTest\nmain: harbor.Probe\nversion: '1.0'\napi-version: '1.21'\n":JSON.stringify({schemaVersion:1,id:"hafentest",version:"1.0.0",environment:"server",entrypoints:{server:["harbor.Probe"]}}));
     execFileSync("jar",["cf",join(dir,"probe.jar"),"-C",out,"."]);
     const folder=paper?"plugins":"mods";
     helper(`mkdir ${folder}; chown 1000:1000 ${folder}`);
     d("run","--rm","--network","none",...mount,"-v",dir+":/src:ro","--entrypoint","cp",image,"/src/probe.jar",folder+"/probe.jar");
    }finally{rmSync(dir,{recursive:true,force:true})}
   }
  }
  if(fac)helper(`mkdir -p mods/g14_1.0.0; touch .panel-mod-directory
 echo '{"name":"g14","version":"1.0.0","title":"G14","author":"Test","factorio_version":"2.1","dependencies":["base"]}' > mods/g14_1.0.0/info.json
 echo 'log("HafenMod14")' > mods/g14_1.0.0/data.lua`);
  if(bed)helper(`mkdir -p behavior_packs/Hafen14 worlds/world
 echo '{"format_version":2,"header":{"name":"HafenExtension14","description":"Test","uuid":"34332d67-926e-4e8d-aafb-985f152ff0ae","version":[1,0,0],"min_engine_version":[1,21,0]},"modules":[{"type":"data","uuid":"d3fdf728-da16-44df-b398-58ccf05e1f74","version":[1,0,0]}]}' > behavior_packs/Hafen14/manifest.json
 echo '[{"pack_id":"34332d67-926e-4e8d-aafb-985f152ff0ae","version":[1,0,0]}]' > worlds/world/world_behavior_packs.json`);
  const port=(core?7777:bed?19132:fac?34197:25565).toString(16).toUpperCase();
 const make=net=>d("create","--network",net,...mount,"--memory=3g","--cpus=3",...(java?["--user","1000:1000","--entrypoint","java",image,"-Xmx2G","-jar","server.jar","nogui"]:[image,"start"]));
 id=make(java&&k!=="vanilla"?"bridge":"none");
 for(let i=0;i<2;i++){
  d("start",id);
  const until=Date.now()+180000;
  for(;;){
   if(Date.now()>until||d("inspect","-f","{{.State.Running}}",id)!=="true"){
    const log=spawnSync("docker",["logs",id],{encoding:"utf8"});
    console.log((log.stdout+log.stderr).split("\n").filter(x=>/InitializationFailed|Server stop requested|Could not connect to Minecraft services/i.test(x)).length,"failure markers");
    throw Error("not ready");
   }
   if(bed&&d("logs",id).includes("Server started.")&&d("exec",id,"bash","-c","if (echo >/dev/tcp/127.0.0.1/19132) 2>/dev/null; then echo ready; fi")==="ready"){
    console.log(d("logs",id).split("\n").filter(x=>/Pack Stack|HafenExtension14/.test(x)).slice(-3));
    break;
   }
   if(!bed&&d("exec",id,"bash","-c",`grep -h ':${port} ' /proc/net/${java?"tcp":"udp"}* | wc -l`)!=="0"&&(!java||d("logs",id).includes("Done (")))break;
   await delay(3000);
  }
  console.log(k,i,"socket",port,d("logs",id).split("\n").filter(x=>/Version:|Factorio [0-9]|Starting minecraft server version|Fabric Loader|This server is running Paper/i.test(x)).slice(0,3));
  if(java){
   const status=d("run","--rm","--network","container:"+id,"node:24-alpine","node","-e",`
    const s=require("net").connect(25565,"127.0.0.1");
    s.on("connect",()=>s.write(Buffer.from([15,0,0,9,...Buffer.from("localhost"),99,221,1,1,0])));
    let b="";s.on("data",chunk=>{b+=chunk.toString();try{const j=JSON.parse(b.slice(b.indexOf("{")));console.log(j.players.max,JSON.stringify(j.description).includes("Hafen14"));process.exit(0)}catch{}});
    setTimeout(()=>process.exit(0),10000)`);
   console.log("status",status,"extension",d("logs",id).includes("HafenExtension14"));
   if(i||k!=="fabric")assert.equal(status,"6 true");
   if(k!=="vanilla")assert(d("logs",id).includes("HafenExtension14"));
   const rcon=d("exec",id,"bash","-c","grep -h ':63E7 ' /proc/net/tcp* | wc -l");
   console.log("RCON sockets",rcon);
   assert.equal(Number(rcon)>0,k==="vanilla"&&i===1);
  }
  if(core){
   d("exec",id,"timeout","330","bash","-ec","until test -s GameInfo.txt; do sleep 2; done");
   if(!i)await delay(120000);
  }
  if(fac){
   assert(d("logs",id).includes("HafenMod14"));
   await delay(2500);
   const result=d("run","--rm","--network","container:"+id,"-v",vol+":/data:ro","node:24-alpine","node","-e",`
    const s=require("net").connect(27015,"127.0.0.1");
    function send(type,value){
      const b=Buffer.alloc(Buffer.byteLength(value)+14);
      b.writeInt32LE(b.length-4); b.writeInt32LE(1,4); b.writeInt32LE(type,8); b.write(value,12);s.write(b)
    }
    s.on("connect",()=>send(3,require("fs").readFileSync("/data/.panel-rcon","utf8").trim()));
    let b=Buffer.alloc(0);
    s.on("data",chunk=>{
      b=Buffer.concat([b,chunk]);
      while(b.length>=4&&b.length>=b.readInt32LE()+4){
       const n=b.readInt32LE()+4;
       console.log("packet",n,b.readInt32LE(4),b.readInt32LE(8));
       if(b.readInt32LE(8)===2)for(let i=0;i<2;i++)send(2,"/silent-command rcon.print(game.surfaces[1].map_gen_settings.seed)");
       else if(n>14){console.log(b.subarray(12,n-2).toString());if(b.includes("147258369"))process.exit()}
       b=b.subarray(n)
      }
    });
    setTimeout(()=>process.exit(0),5000)`);
   console.log("seed response",result.slice(0,100));
   assert(result.includes("147258369"));
  }
  d("stop","-t","50",id);
  const exit=d("inspect","-f","{{.State.ExitCode}}",id);
  console.log("exit",exit);
  assert(exit==="0"||java&&exit==="143","unclean stop");
  if(core)helper("test -s data/worlds/0.world.gzip");
  if(!core&&!fac){
   const data=execFileSync("docker",["run","--rm","--network","none",...mount,"--entrypoint","bash",image,"-ec",java?"find world -name '*.dat' -exec gzip -dc {} + 2>/dev/null || true":"cat worlds/world/level.dat"],{maxBuffer:32<<20});
   const seed=Buffer.alloc(8);
   bed?seed.writeBigInt64LE(147258369n):seed.writeBigInt64BE(147258369n);
   if(!data.includes(seed))console.log(helper(`find ${world} -type f | head -25`));
   assert(data.includes(seed),"seed");
  }
  if(!i){
   roundtrip(vol,owner,k,bed?(k==="preview"?"1.27.0.22":"1.26.71.1"):fac?"2.1.27":k==="paper"?"26.2":"26.4",[world,fac?"config":file,...(bed?["behavior_packs"]:fac||k==="fabric"?["mods"]:k==="paper"?["plugins"]:[])]);
   helper(`cp -a ${world} snapshot; mv ${world} original; cp -a snapshot ${world}; diff -qr original ${world}; cp -a ${file} saved`);
   if(!core){
    d("rm",id);id="";
    const target=java?"server.jar":file;
    helper(`mv ${target} broken`);
    const failed=make("none");
    try{
     d("start",failed);
     assert.notEqual(d("wait",failed),"0");
    }finally{d("rm","-f",failed)}
    helper(`mv broken ${target}; diff -qr snapshot ${world}`);
    console.log("rollback OK");
    await install(false);
    helper(`diff -qr snapshot ${world}; cmp saved ${file}`);
    if(java&&k==="vanilla")helper(`umask 077; sed -i '/^enable-rcon=/d;/^rcon.password=/d' server.properties
      echo enable-rcon=true >> server.properties
      echo rcon.password=$(od -An -N16 -tx1 /dev/urandom | tr -d ' ') >> server.properties`);
    id=make(java&&k!=="vanilla"?"bridge":"none");
   }
  }
 }
 console.log(k,"restore OK");
}catch(e){console.error(k,e.status,e.stderr?.toString().slice(-300)??e.message);process.exitCode=1}
finally{
 if(id&&d("inspect","-f",'{{index .Config.Labels "spielhafen.g14"}}',id)===owner)d("rm","-f",id);
 if(d("volume","inspect","-f",'{{index .Labels "spielhafen.g14"}}',vol)===owner)d("volume","rm",vol);
}
