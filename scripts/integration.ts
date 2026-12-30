import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync,existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { ping } from "../packages/docker/paper.ts";

const consent=process.env.TEST_EULA_REVISION;
if (!consent) throw Error("Persönliche EULA-Zustimmung für Testserver und Revisionshash erforderlich");
const dir=mkdtempSync(join(tmpdir(),"paper-test-"));
const origin="http://127.0.0.1:31987";
const password=randomBytes(24).toString("hex");
let cookie="";
function start(){
  return spawn(process.execPath,["apps/panel/api/server.ts"],{
    env:{...process.env,PANEL_DATA:dir,PANEL_PORT:"31987"},stdio:["ignore","pipe","inherit"]});
}
let server=start();
async function ready(){
  let out="";
  for await (const chunk of server.stdout.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(origin)) return existsSync(join(dir,"SETUP-CODE.txt"))?readFileSync(join(dir,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1]:undefined;
  }
  throw Error("API nicht gestartet");
}
async function api(path:string,body?:object,status=200){
  const res=await fetch(`${origin}/api/${path}`,{method:body?"POST":"GET",
    headers:{origin,cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
  const json=await res.json() as any;
  assert.equal(res.status,status,JSON.stringify(json));
  if(res.headers.has("set-cookie")) cookie=res.headers.get("set-cookie")!.split(";")[0];
  return json;
}
const docker=(...args:string[])=>execFileSync("docker",args,{encoding:"utf8"}).trim();
let container="", volume="";
async function online(){
  for(let n=0;n<100;n++){
    const result=await ping().catch(()=>null);
    if(result && (await api("status")).status.startsWith("Online")){
      console.log("Minecraft Status 127.0.0.1:25565",result);
      console.log(docker("logs","--tail","50",container).split("\n").filter(l=>/Done \(|Starting Minecraft server on|Starting minecraft server version/.test(l)).slice(-3).join("\n"));
      return;
    }
    if(docker("inspect","-f","{{.State.Running}}",container)!=="true") break;
    await delay(2000);
  }
  console.log(docker("logs","--tail","30",container));
  throw Error("Server nicht bereit");
}
try{
  const code=await ready();
  await api("status",undefined,401);
  await api("login",{code,password});
  await api("logout",{});
  await api("login",{password:"wrong-password"},400);
  await api("login",{password});
  console.log("Login, Logout und Zugriffsschutz OK");
  await api("action",{action:"prepare"});
  const d=(await api("status")).draft;
  assert.equal(d.revision,consent);
  await api("action",{action:"decline"});
  assert.equal((await api("status")).draft,null);
  await api("action",{action:"prepare"});
  await api("action",{action:"save",heap:2304});
  server.kill(); await once(server,"exit");
  server=start();await ready();
  const resumed=(await api("status")).draft;
  assert.equal(resumed.heap,2304);
  assert.equal(resumed.revision,consent);
  await api("action",{action:"install",revision:consent},400);
  await api("action",{action:"accept",revision:"stale"},400);
  await api("action",{action:"accept",revision:consent});
  console.log("Ablehnung, Fortsetzen nach Panel-Neustart, Revisionsprüfung und Zustimmung OK",d.release.version,d.release.build);
  await api("action",{action:"install",revision:consent});
  const i=(await api("status")).instance;
  container=i.container;volume=`panel-${i.owner}`;
  console.log("Docker",container);
  await online();
  await api("action",{action:"stop",id:i.owner});
  assert.equal((await api("status")).status,"Gestoppt");
  await assert.rejects(ping());
  console.log("Stopp bestätigt, keine Statusantwort");
  await api("action",{action:"start",id:i.owner});
  await online();
  await api("action",{action:"restart",id:i.owner});
  await online();
  await api("action",{action:"stop",id:i.owner});
  console.log(docker("logs","--tail","12",container));
}finally{
  server.kill();
  if(container && docker("inspect","-f","{{.Name}}",container).startsWith(`/${volume}-`)){
    docker("stop","-t","120",container);
    docker("rm",container);
    docker("volume","rm",volume);
  }
  if(server.exitCode===null && !server.signalCode) await once(server,"exit");
  rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
