// One disposable, offline open.mp server. Never attach a user's existing game.
import {execFileSync} from "node:child_process";
import {createHash,randomBytes,randomUUID} from "node:crypto";
import {mkdtempSync,writeFileSync,copyFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";

const d=(...args)=>execFileSync("docker",args,{timeout:240000,encoding:"utf8"}).trim();
const owner=randomUUID(),volume="spielhafen-"+owner,image="spielhafen-g23:"+owner;
const label="local.spielhafen.owner="+owner;
let created=false,built=false;
export const override=join(tmpdir(),`trial-${owner}.yaml`);
const container=()=>d("ps","-aq","--no-trunc","--filter","label="+label,"--filter","name=^/"+volume+"$");
export function cleanup(){
  const id=container();
  if(id)d("rm","-f",id);
  if(created&&d("volume","inspect","--format",'{{index .Labels "local.spielhafen.owner"}}',volume)===owner)d("volume","rm",volume);
  if(built)d("image","rm",image);
  rmSync(override,{force:true});
}
export function restart(){d("restart",container())}
export function query(){
  const id=container();
  assert.match(id,/^[a-f0-9]{64}$/);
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
    writeFileSync(join(dir,"Dockerfile"),'\nWORKDIR /game\nENTRYPOINT ["/game/omp-server"]\n',{flag:"a"});
    d("build","--label",label,"-q","-t",image,dir);built=true;
    assert(+d("image","inspect","--format","{{.Size}}",image)<1000000000);
    assert(!d("volume","ls","-q").split(/\r?\n/).includes(volume));
    d("volume","create","--label",label,volume);created=true;
    const config=join(dir,"config.json");
    writeFileSync(config,JSON.stringify({name:"Hafen23",max_players:10,announce:false,enable_query:true,network:{port:7777},
      rcon:{enable:false,password:randomBytes(12).toString("hex")},pawn:{main_scripts:["gungame 1"]}}));
    d("run","--rm","--network","none","--user","0:0","--entrypoint","sh","-v",`${volume}:/game`,"-v",`${config}:/config.json:ro`,image,
      "-ec","cp -a /srv/Server/. /game/ && cp /config.json /game/config.json && chown -R 1000:1000 /game");
    const pinned=d("image","inspect","--format","{{.Id}}",image);
    writeFileSync(override,JSON.stringify({services:{panel:{environment:{PANEL_TRIAL_OWNER:owner,PANEL_TRIAL_IMAGE:pinned}}}}),{flag:"wx"});
    console.log("open.mp 1.6.7.3218:",size,"bytes, prepared isolated game files");
  }finally{rmSync(dir,{recursive:true,force:true})}
}
