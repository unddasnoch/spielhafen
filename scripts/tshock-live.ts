import {execFile,spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import assert from "node:assert/strict";

const root=await mkdtemp(join(tmpdir(),"panel-tshock-"));
const docker=(...args:string[])=>promisify(execFile)("docker",args);
const origin="http://127.0.0.1:39189",port=34377,password="test-password-123456";
const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_HOST:"127.0.0.1",
  PANEL_PORT:"39189",PANEL_DATA:root,PANEL_KEY_FILE:join(root,"key")},stdio:["ignore","pipe","inherit"]});
let cookie="",owner="",marker="setup";
async function request(path:string,body?:object){
  const res=await fetch(origin+"/api/"+path,{method:body?"POST":"GET",headers:{origin,cookie,...body?{"Content-Type":"application/json"}:{}},
    body:body?JSON.stringify(body):undefined});
  cookie=res.headers.get("set-cookie")?.split(";")[0]??cookie;
  const result=await res.json();
  if(!res.ok)throw Error(`${path}: HTTP ${res.status} ${result.error}`);
  return result;
}
try{
  let output="";
  for await(const chunk of child.stdout.iterator({destroyOnReturn:false})){
    output+=chunk;
    if(output.includes(origin)&&output.includes("Einrichtungscode"))break;
  }
  assert.ok(child.exitCode===null&&output.includes(origin));
  const code=(await readFile(join(root,"SETUP-CODE.txt"),"utf8")).match(/^Einrichtungscode: (\w+)$/m)?.[1];
  await request("setup/account",{code,password});
  marker="install TShock";
  const installed=await request("terraria",{action:"install",name:"TShock Test",port,exposure:"local",edition:"tshock"});
  owner=installed.id;
  const container=`terraria-${owner}`,volume=`terraria-${owner}`;
  marker="wait for TShock";
  let started=false;
  for(let i=0;i<180;i++){
    const logs=(await docker("logs","--tail","200",container).catch(()=>({stdout:"",stderr:""})));
    if(`${logs.stdout}\n${logs.stderr}`.includes("Server started")){started=true;break;}
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  assert.ok(started,"TShock-Server hat nicht innerhalb von 180 s gestartet");
  const ports=(await docker("port",container)).stdout.trim();
  assert.ok(ports.includes(`:${port}`),ports);
  const listed=await request("my-servers");
  const item=listed.list.find((entry:{owner:string})=>entry.owner===owner);
  assert.equal(item.kind,"terraria");assert.equal(item.edition,"tshock");assert.equal(item.game,"Terraria TShock");
  marker="stop TShock";
  await request("terraria",{action:"stop",id:owner});
  assert.equal((await docker("inspect","--format","{{.State.Status}}",container)).stdout.trim(),"exited");
  marker="upload TShock plugin";
  const dummy=Buffer.concat([Buffer.from("MZ"),Buffer.alloc(128,1)]);
  const upload=async(hash="")=>{
    const res=await fetch(origin+`/api/my-servers/terraria/${owner}/extensions?name=Demo.dll${hash?"&install="+hash:""}`,{method:"POST",headers:{origin,cookie,"Content-Type":"application/octet-stream"},body:dummy});
    const result=await res.json();if(!res.ok)throw Error(result.error);return result;
  };
  const plan=await upload();
  assert.equal(plan.resource,"Demo");assert.deepEqual(plan.blocked,[]);
  await upload(plan.hash);
  assert.equal((await docker("run","--rm","-v",`${volume}:/data`,"node:24-alpine","node","-e",'const fs=require("fs");console.log(fs.existsSync("/data/server/ServerPlugins/Demo.dll")&&fs.existsSync("/data/server/ServerPlugins/TShockAPI.dll"))')).stdout.trim(),"true");
  assert.ok((await upload()).blocked.includes("exists"));
  await docker("run","--rm","-v",`${volume}:/data`,"node:24-alpine","node","-e",'require("fs").rmSync("/data/server/ServerPlugins/Demo.dll")');
  marker="delete TShock";
  await request("terraria",{action:"delete",id:owner,confirm:String(port)});
  assert.ok(!(await docker("volume","ls","-q")).stdout.includes(volume));
  owner="";
  console.log("TShock: Installation, Start, Port, Profil, Plugin-Upload und Löschen OK");
}catch(error){
  console.error("TShock-Fehler nach:",marker,error);
  process.exitCode=1;
}finally{
  if(child.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  if(owner){
    await docker("rm","-f",`terraria-${owner}`).catch(()=>{});
    await docker("volume","rm",`terraria-${owner}`).catch(()=>{});
  }
  await rm(root,{recursive:true,force:true});
}