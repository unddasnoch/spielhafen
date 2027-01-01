// One disposable, offline open.mp server. Never attach a user's existing game.
import {execFileSync} from "node:child_process";
import {createHash,randomBytes,randomUUID} from "node:crypto";
import {mkdtempSync,writeFileSync,copyFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";

const d=(...args)=>execFileSync("docker",args,{timeout:240000,encoding:"utf8"}).trim();
const owner=randomUUID(),volume="omp-"+owner,image="spielhafen-g23:"+owner;
const label="local.gameserverpanel.openmp="+owner;
let id="",created=false,built=false;
export function cleanup(){
  if(id)d("rm","-f",id);
  if(created&&d("volume","inspect","--format",'{{index .Labels "local.gameserverpanel.openmp"}}',volume)===owner)d("volume","rm",volume);
  if(built)d("image","rm",image);
}
export function query(){
  const result=d("run","--rm","--network","container:"+id,"node:24-alpine","node","-e",`
    const udp=require("node:dgram").createSocket("udp4");
    const packet=Buffer.from([83,65,77,80,127,0,0,1,97,30,105]);
    udp.on("message",m=>{
      if(m.length<20||!m.subarray(0,11).equals(packet))return;
      console.log(m.subarray(20,20+m.readUInt32LE(16)).toString());process.exit(0)
    });
    setInterval(()=>udp.send(packet,7777,"127.0.0.1"),300);
    setTimeout(()=>process.exit(2),20000)`);
  assert.equal(result,"Hafen23");
}
export async function provision(project){
  assert.match(project,/^sh23-[a-f0-9-]{36}$/);
  const data=project+"_data";
  assert.equal(d("volume","inspect","--format",'{{index .Labels "com.docker.compose.project"}}',data),project);
  const dir=mkdtempSync(join(tmpdir(),"sh23-"));
  try{
    const response=await fetch("https://github.com/openmultiplayer/open.mp/releases/download/v1.6.7.3218/open.mp-linux-x86.tar.gz",{signal:AbortSignal.timeout(120000)});
    const size=Number(response.headers.get("content-length"));
    assert(response.ok&&size>0&&size<64000000);
    const pkg=Buffer.from(await response.arrayBuffer());
    assert.equal(pkg.length,size);
    assert.equal(createHash("sha256").update(pkg).digest("hex"),"0f7bfe70bb68ea780fe24a910b69412046e53d10feb65a9d4a9de8ff1f7f1329");
    writeFileSync(join(dir,"openmp.tar.gz"),pkg);
    copyFileSync("images/openmp/Dockerfile",join(dir,"Dockerfile"));
    d("build","--label",label,"-q","-t",image,dir);built=true;
    assert(+d("image","inspect","--format","{{.Size}}",image)<1000000000);
    assert(!d("volume","ls","-q").split(/\r?\n/).includes(volume));
    d("volume","create","--label",label,volume);created=true;
    id=d("create","--name",volume,"--network","none","--label",label,"--memory=512m","-v",`${volume}:/srv/Server`,image);
    const config=join(dir,"config.json");
    writeFileSync(config,JSON.stringify({name:"Hafen23",max_players:10,announce:false,enable_query:true,network:{port:7777},
      rcon:{enable:false,password:randomBytes(12).toString("hex")},pawn:{main_scripts:["gungame 1"]}}));
    d("cp",config,id+":/srv/Server/config.json");
    d("start",id);query();
    // Test fixture only: the panel is stopped, and only the fresh test volume is mounted.
    const record={owner,container:id,name:"Hafen23",port:7777,exposure:"local",mode:"gungame"};
    d("run","--rm","--network","none","--user","1000:1000","-v",`${data}:/data`,"node:24-alpine","node","-e",`
      const db=new (require("node:sqlite").DatabaseSync)("/data/generation-0/panel.db",{open:true,readOnly:false});
      const r=${JSON.stringify(record)};
      db.exec("PRAGMA foreign_keys=ON;BEGIN IMMEDIATE");
      if(db.prepare("SELECT count(*) n FROM servers").get().n!==0)throw Error("expected empty test inventory");
      db.prepare("INSERT INTO servers VALUES(?,'local','openmp',?)").run(r.owner,JSON.stringify(r));
      db.prepare("INSERT INTO containers VALUES(?,'local',?)").run(r.owner,r.container);
      db.prepare("INSERT INTO storage VALUES(?,'local',?)").run(r.owner,"omp-"+r.owner);
      db.exec("COMMIT");db.close()`);
    d("restart",id);query();
    console.log("open.mp 1.6.7.3218:",size,"bytes, UDP response before and after restart");
  }finally{rmSync(dir,{recursive:true,force:true})}
}
