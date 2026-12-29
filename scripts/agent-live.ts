import {execFileSync} from "node:child_process";
import {randomUUID,randomBytes} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {agentCompose,agentInstaller,agentSource} from "../packages/system/agent-install.ts";

const cwd=mkdtempSync(join(tmpdir(),"agent-live-"));
const id="agent-"+randomUUID();
const code=randomBytes(16).toString("hex");
function docker(args:string[],input?:string){
  return execFileSync("docker",args,{cwd,input,encoding:"utf8",timeout:60000}).trim();
}
const compose=(...args:string[])=>docker(["compose","-p",id,...args]);
const write=(name:string,text:string)=>writeFileSync(join(cwd,name),text);
try{
  write("compose.yaml",agentCompose());
  write("agent.mjs",agentSource());
  write("install.sh",agentInstaller());
  docker(["run","--rm","-v",`${cwd}:/test:ro`,"node:24-alpine","sh","-n","/test/install.sh"]);
  execFileSync("openssl",["req","-newkey","rsa:2048","-nodes","-x509","-days","1","-subj","/CN=panel",
    "-addext","subjectAltName=DNS:panel","-keyout","key.pem","-out","ca.pem"],{cwd,stdio:"ignore"});
  write("panel.mjs",`
import {createServer} from "node:https";
import {readFileSync as read} from "node:fs";
let key;
createServer({key:read("/test/key.pem"),cert:read("/test/ca.pem")},async(req,res)=>{
  let text="";
  for await(const data of req)text+=data;
  const body=JSON.parse(text);
  if(!key&&body.code===read("/test/code","utf8"))key=body.key;
  const ok=!!key&&body.key===key&&req.headers.origin==="https://panel"&&req.url==="/api/agent/report";
  if(ok)console.log("report");
  res.writeHead(ok?200:403).end(JSON.stringify({ok}));
}).listen(443,()=>console.log("ready"));`);
  write("code",code);
  write("compose.override.yaml",`services:
  panel:
    image: node:24-alpine
    volumes: ["./:/test:ro"]
    command: ["node", "/test/panel.mjs"]
  agent:
    volumes: ["./ca.pem:/ca.pem:ro"]
    environment:
      NODE_EXTRA_CA_CERTS: /ca.pem
networks:
  default:
    internal: true
`);
  compose("up","-d","panel");
  async function expectLog(service:string,pattern:RegExp){
    for(let i=0;i<45;i++){
      if(pattern.test(compose("logs",service)))return;
      await delay(750);
    }
    throw Error(`Missing ${pattern} on ${service}`);
  }
  await expectLog("panel",/ready/);
  assert.match(docker(["compose","-p",id,"run","--rm","-T","agent","node","/agent.mjs","https://panel","--pair"],code+"\n"),/Paired/);
  compose("up","-d","agent");
  await expectLog("panel",/report.*report/s);
  compose("restart","agent");
  await expectLog("panel",/report.*report.*report/s);
  const container=compose("ps","-q","agent");
  docker(["network","disconnect",id+"_default",container]);
  await expectLog("agent",/Report failed/);
  docker(["network","connect",id+"_default",container]);
  await expectLog("panel",/report.*report.*report.*report/s);
  assert.ok(!compose("logs","agent").includes(code));
  console.log("HTTPS pairing, restart and reconnect OK");
}finally{
  try{compose("down","-v");}finally{rmSync(cwd,{recursive:true,force:true});}
}
