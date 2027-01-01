import {execFileSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync,copyFileSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID,randomBytes,createHash} from "node:crypto";
import {ompVersion} from "../packages/docker/openmp.ts";
import assert from "node:assert/strict";

const key=randomUUID(),dir=mkdtempSync(join(tmpdir(),"sh14-"));
const docker=(...args:string[])=>execFileSync("docker",args,{timeout:30000,encoding:"utf8"}).trim();
const query=`
const s=require("node:dgram").createSocket("udp4");
const msg=Buffer.from([83,65,77,80,127,0,0,1,97,30,105]);
s.on("message",m=>{
 if(!m.subarray(0,11).equals(msg)||m.length<20)return;
 console.log(JSON.stringify({locked:m[11],players:m.readUInt16LE(14),name:m.subarray(20,20+m.readUInt32LE(16)).toString()}));
 process.exit(0)
});
setInterval(()=>s.send(msg,7777,"127.0.0.1"),500);
setTimeout(()=>process.exit(2),15000);`;
let id="",previous="";
const old="spielhafen-g14:"+key;
const owned=(c:string)=>docker("inspect","-f",'{{index .Config.Labels "spielhafen.g14"}}',c)===key;
function probe(c:string){
 return JSON.parse(docker("run","--rm","--network","container:"+c,"node:24-alpine","node","-e",query));
}
try{
 const response=await fetch("https://github.com/openmultiplayer/open.mp/releases/download/v1.5.8.3079/open.mp-linux-x86.tar.gz",{signal:AbortSignal.timeout(60000)});
 assert(response.ok&&Number(response.headers.get("content-length"))===32026872);
 const pkg=Buffer.from(await response.arrayBuffer());
 assert.equal(createHash("sha256").update(pkg).digest("hex"),"5df708898cbbb97f6c299ad5c1ff663a52ad4d3d39b3d561f1fe08a32df424f4");
 writeFileSync(join(dir,"openmp.tar.gz"),pkg);
 copyFileSync("images/openmp/Dockerfile",join(dir,"Dockerfile"));
 docker("build","--label","spielhafen.g14="+key,"-q","-t",old,dir);
 previous=docker("create","--network","none","--label","spielhafen.g14="+key,"--memory=512m",old);
 id=docker("create","--network","none","--label","spielhafen.g14="+key,"--memory=512m","spielhafen-openmp:"+ompVersion);
 const backup=join(dir,"backup.json"),marker=join(dir,"save.txt");
 writeFileSync(marker,key);
 writeFileSync(backup,JSON.stringify({name:"HafenUpdate",max_players:19,announce:false,enable_query:true,network:{port:7777},
   rcon:{enable:false,password:randomBytes(12).toString("hex")},pawn:{main_scripts:["gungame 1"]}}));
 for(const c of [previous,id]){
  docker("cp",backup,c+":/srv/Server/config.json");
  docker("cp",marker,c+":/srv/Server/scriptfiles/save.txt");
  docker("start",c);
  assert.deepEqual(probe(c),{locked:0,players:19,name:"HafenUpdate"});
  docker("stop","-t","10",c);
  docker("cp",c+":/srv/Server/config.json",backup);
  docker("cp",c+":/srv/Server/scriptfiles/save.txt",marker);
  assert.equal(readFileSync(marker,"utf8"),key);
  if(c===previous&&process.env.SH_G16==="fixture"){
   docker("run","--rm","--network","none","-v",dir+":/work","-e","SH_G16=fixture","-e","VARIANT=openmp","-e","BUILD=1.5.8.3079","spielhafen-v2:g16-test","bash","-ec",`
    mkdir -m700 /tmp/input /tmp/output
    cp /work/{backup.json,save.txt} /tmp/input/
    /check -test.v -test.run '^TestGameArchiveLive$'
    diff -qr /tmp/input /tmp/output
    cp /tmp/output/* /work/`);
  }
 }
  console.log("1.5.8.3079 →",ompVersion,"config and scriptfiles OK");
  writeFileSync(join(dir,"probe.pwn"),`#include <open.mp>
public OnFilterScriptInit(){
 new File:f = fopen("probe.txt",io_append);
 if(GetConsoleVarAsBool("rcon.enable")) fwrite(f,"1"); else fwrite(f,"0");
 fclose(f);
 return 1;
}`);
  docker("run","--rm","--network","none","-v",dir+":/out","--entrypoint","bash","spielhafen-openmp:"+ompVersion,
    "-ec","LD_LIBRARY_PATH=qawno qawno/pawncc /out/probe.pwn -iqawno/include -o/out/probe.amx");
  docker("cp",join(dir,"probe.amx"),id+":/srv/Server/filterscripts/probe.amx");
 for(const [i,mode] of ["gungame","derby","simpletdm"].entries()){
  const file=join(dir,"config.json");
  const name="Hafen14-"+mode;
  writeFileSync(file,JSON.stringify({name,announce:false,enable_query:true,max_players:12+i,network:{port:7777},
    password:i===1?randomBytes(8).toString("hex"):"",rcon:{enable:i===1,password:randomBytes(12).toString("hex")},
    pawn:{main_scripts:[mode+" 1"],side_scripts:["filterscripts/probe"],legacy_plugins:[]}}));
  docker("cp",file,id+":/srv/Server/config.json");
  docker("start",id);
  const info=probe(id);
  const states=docker("exec",id,"cat","scriptfiles/probe.txt").split("").map(Number);
  assert.deepEqual(states,[0,1,0].slice(0,i+1));
  assert.deepEqual(info,{locked:i===1?1:0,players:12+i,name});
  console.log(ompVersion,info);
  docker("stop","-t","10",id);
 }
 const exe=join(dir,"original");
 docker("cp",id+":/srv/Server/omp-server",exe);
 docker("cp",marker,id+":/srv/Server/omp-server");
 docker("start",id);
 assert.notEqual(docker("wait",id),"0");
 docker("cp",exe,id+":/srv/Server/omp-server");
 docker("cp",backup,id+":/srv/Server/config.json");
 docker("start",id);
 assert.deepEqual(probe(id),{locked:0,players:19,name:"HafenUpdate"});
 console.log("restore OK");
}finally{
 rmSync(dir,{recursive:true,force:true});
 for(const c of [previous,id])if(c&&owned(c))docker("rm","-f",c);
 if(docker("image","ls","-q",old)&&owned(old))docker("image","rm",old);
}
