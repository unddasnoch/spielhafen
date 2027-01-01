import {execFileSync,spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
const name="sh22-"+randomUUID(),label="test.g22="+name;
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:180000}).trim();
const volumes=[],containers=[];
const image="spielhafen-v2:g22-build";
const real=process.env.SH_REAL_TARGETS==="1";
const network=docker("network","create","--internal","--label",label,name);
try{
 for(const key of ["a","b","bin"])volumes.push(docker("volume","create","--label",label,name+"-"+key));
 const [a,b,bin]=volumes;
 docker("run","--rm","--network","none","-v",`${process.cwd()}/backend:/src:ro`,"-v",bin+":/binlab",image,"go","test","-c","-o","/binlab/live","./internal/database");
 function launch(mode,...args){
  const id=docker("run","-d","--network",name,"--label",label,"-v",bin+":/binlab:ro","-e","SH_FIXTURE=/fixture","-e","SH_FLEET_LAB="+mode,...args,image,"/binlab/live","-test.run=^TestFleetLive$","-test.timeout=105s","-test.v");
  containers.push(id);
  assert.equal(docker("port",id),"");return id;
 }
 const controller=launch("controller","--network-alias","controller","-e",`SH_REAL_TARGETS=${real?1:0}`,"-v",a+":/a","-v",b+":/b");
 await new Promise((resolve,reject)=>{
  const logs=spawn("docker",["logs","-f",controller]);
  let text="";
  logs.stdout.on("data",chunk=>{text+=chunk;if(text.includes("ready for agents")){resolve();logs.kill()}});
  logs.on("exit",()=>reject(Error("controller unavailable: "+text)));
 });
 const targets=[];
 if(real){
  const socket="/var/run/docker.sock";
  const gid=docker("run","--rm","--network","none","-v",`${socket}:${socket}:ro`,"node:24-alpine","stat","-c","%g",socket);
  const img=docker("image","inspect","--format","{{.Id}}","node:24-alpine");
  for(const vol of [a,b]){
   const [host,server]=docker("run","--rm","--network","none","-v",vol+":/lab:ro","node:24-alpine","cat","/lab/ids").split(" ");
   const owner=randomUUID(),target="spielhafen-"+owner,ownership="local.spielhafen.owner="+owner;
   volumes.push(docker("volume","create","--label",label,"--label",ownership,target));
   const id=docker("create","--name",target,"--network","none","--label",label,"--label",ownership,"--mount",`type=volume,source=${target},target=/game`,img,"node","-e",'require("node:net").createServer(c=>c.end()).listen(25565,"127.0.0.1");process.on("SIGTERM",()=>process.exit(0))');
   containers.push(id);targets.push(id);
   const env={AGENT_HOST:host,AGENT_SERVER:server,AGENT_OWNER:owner,AGENT_CONTAINER:id,AGENT_IMAGE:img,AGENT_DIR:"/lab",AGENT_CERT:"/lab/cert.pem",AGENT_KEY:"/lab/key.pem",AGENT_PANEL_CA:"/lab/ca.pem",PANEL_ORIGIN:"https://controller:9443"};
   const agent=docker("run","-d","--network",name,"--label",label,"--group-add",gid,"-v",vol+":/lab","-v",`${socket}:${socket}`,...Object.entries(env).flatMap(([k,v])=>["-e",`${k}=${v}`]),"spielhafen-v2:g22-runtime","agent");
   containers.push(agent);assert.equal(docker("port",agent),"");
  }
 }else for(const vol of [a,b])launch("agent","-v",vol+":/lab");
 for(const id of real?[controller]:containers){
  const status=docker("wait",id),out=docker("logs",id);
  assert.equal(status,"0",out);assert.match(out,id===controller?/isolated actions/:/local listener operational/);
 }
 for(const id of targets){
  assert.equal(docker("inspect","--format","{{.State.Status}}",id),"running");
  docker("exec",id,"node","-e",'require("node:net").connect(25565,"127.0.0.1").on("connect",()=>process.exit(0))');
 }
 console.log("OK: internal TLS 1.3, two agent namespaces, 127.0.0.1:25565 twice, independent actions, revocation, local service retained");
}finally{
 for(const id of containers)if(docker("inspect","--format",'{{index .Config.Labels "test.g22"}}',id)===name)docker("rm","-f",id);
 for(const vol of volumes)if(docker("volume","inspect","--format",'{{index .Labels "test.g22"}}',vol)===name)docker("volume","rm",vol);
 docker("network","rm",network);
}
