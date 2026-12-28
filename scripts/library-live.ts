import {execFile,spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {promisify} from "node:util";
import assert from "node:assert/strict";

const root=await mkdtemp(join(tmpdir(),"panel-library-"));
const owner=randomUUID(),container=`fivem-${owner}`,label=`local.gameserverpanel.fivem=${owner}`;
const docker=(...args:string[])=>promisify(execFile)("docker",args);
const origin="http://127.0.0.1:39188",password=randomUUID();
const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_HOST:"127.0.0.1",
  PANEL_PORT:"39188",PANEL_DATA:root,PANEL_KEY_FILE:join(root,"key")},stdio:["ignore","pipe","inherit"]});
let cookie="";
async function request(path:string,body?:object){
  const res=await fetch(origin+"/api/"+path,{method:body?"POST":"GET",headers:{origin,cookie,...body?{"Content-Type":"application/json"}:{}},
    body:body?JSON.stringify(body):undefined});
  cookie=res.headers.get("set-cookie")?.split(";")[0]??cookie;
  const result=await res.json();
  if(!res.ok)throw Error(`${path}: HTTP ${res.status} ${result.error}`);
  return result;
}
const path=`my-servers/fivem/${owner}/`;
let marker="setup";
try{
  let output="";
  for await(const chunk of child.stdout.iterator({destroyOnReturn:false})){
    output+=chunk;
    if(output.includes(origin)&&output.includes("Einrichtungscode"))break;
  }
  assert.ok(child.exitCode===null&&output.includes(origin));
  const code=(await readFile(join(root,"SETUP-CODE.txt"),"utf8")).match(/^Einrichtungscode: (\w+)$/m)?.[1];
  await request("setup/account",{code,password});
  await docker("volume","create","--label",label,container);
  await docker("create","--name",container,"--label",label,"-v",`${container}:/data`,"node:24-alpine","sleep","300");
  const db=new DatabaseSync(join(root,"panel.db"));
  db.prepare("INSERT OR REPLACE INTO settings VALUES(?,?)").run("fivem",JSON.stringify([{owner,container,name:"Test",port:33115,edition:"enhanced",build:"182"}]));
  db.close();
  await docker("run","--rm","--network","none","-v",`${container}:/data`,"node:24-alpine","sh","-ec","mkdir /data/resources && chown -R 1000:1000 /data");
  const dataNode=(code:string)=>docker("run","--rm","-v",`${container}:/data`,"node:24-alpine","node","-e",code).then(result=>result.stdout.trim());
  marker="library list";
  const listing=await request(path+"extensions/library");
  const ids=listing.items.map((item:{id:string})=>item.id);
  assert.deepEqual(ids,["oxmysql","ox_lib","ox_inventory"]);
  for(const item of listing.items){assert.ok(item.latestVersion,`${item.id}: ${item.error}`);assert.equal(item.installed,false);}
  const backup=(await request(path+"backups",{action:"create"})).backups[0].id;
  marker="auto dependency install";
  const installed=await request(path+"extensions/library",{action:"install",id:"ox_inventory"});
  assert.deepEqual(installed.installed.map((entry:{id:string})=>entry.id),["oxmysql","ox_lib","ox_inventory"]);
  const enabled=JSON.parse(await dataNode('console.log(require("fs").readFileSync("/data/.spielhafen-resources.json","utf8"))'));
  assert.deepEqual(enabled.slice(0,5),["oxmysql","cfxlua-require","ox_lib","ox_inventory"]);
  assert.equal(await dataNode('const fs=require("fs");console.log(["oxmysql","ox_lib","ox_inventory"].every(n=>fs.existsSync("/data/resources/"+n+"/fxmanifest.lua")))'),"true");
  marker="installed check";
  const after=await request(path+"extensions/library");
  for(const item of after.items){assert.equal(item.installed,true);assert.equal(item.updateAvailable,false);assert.equal(item.installedVersion,item.latestVersion);}
  marker="update";
  await dataNode('const fs=require("fs");const f="/data/.spielhafen-extensions.json",d=JSON.parse(fs.readFileSync(f,"utf8"));d.items.oxmysql.version="v0.0.0";fs.writeFileSync(f,JSON.stringify(d));fs.writeFileSync("/data/resources/oxmysql/old-marker","old");');
  const outdated=await request(path+"extensions/library");
  assert.equal(outdated.items.find((item:{id:string})=>item.id==="oxmysql").updateAvailable,true);
  const updated=await request(path+"extensions/library",{action:"update",id:"oxmysql"});
  assert.equal(updated.installed[0].id,"oxmysql");
  assert.equal(await dataNode('const fs=require("fs");console.log(!fs.existsSync("/data/resources/oxmysql/old-marker")&&fs.existsSync("/data/resources/oxmysql/fxmanifest.lua"))'),"true");
  assert.equal((await request(path+"extensions/library")).items.find((item:{id:string})=>item.id==="oxmysql").updateAvailable,false);
  marker="backup restore";
  await request(path+"backups",{action:"restore",id:backup});
  assert.equal(await dataNode('const fs=require("fs");console.log(fs.readdirSync("/data/resources").length===0&&!fs.existsSync("/data/.spielhafen-resources.json")&&!fs.existsSync("/data/.spielhafen-extensions.json"))'),"true");
  await request(path+"backups",{action:"delete",id:backup});
  console.log("Bibliothek: Suche, automatische Abhängigkeiten, Installation, Update und Rollback OK");
}catch(error){
  console.error("Bibliothek-Fehler nach:",marker,error);
  process.exitCode=1;
}finally{
  if(child.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  try{
    const backups=(await docker("volume","ls","-q","--filter","name=spielhafen-backup-fivem-")).stdout.trim().split(/\r?\n/).filter(Boolean);
    for(const name of backups)if(name.startsWith("spielhafen-backup-fivem-"+owner+"-"))await docker("volume","rm",name);
  }catch{}
  await docker("rm","-f",container);
  await docker("volume","rm",container);
  await rm(root,{recursive:true,force:true});
}