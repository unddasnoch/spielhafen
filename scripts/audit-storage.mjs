// Isolated Docker baseline. No panel database, game downloads or public ports.
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
import * as api from "../packages/docker/management.ts";
import {poolCommand,poolPath,enginePath} from "../packages/docker/storage-pool.ts";
import {writeVolumeTree} from "../packages/docker/mods.ts";
import * as java from "../packages/docker/paper.ts";
import {buffer} from "node:stream/consumers";
import {gunzipSync} from "node:zlib";
import {mkdtemp,rm,readFile,writeFile} from "node:fs/promises";
import {join} from "node:path";

const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:60000}).trim();
const owner=randomUUID(),kind="enshrouded",file="enshrouded_server.json";
const {volume,label}=api.managedVolume(kind,owner),tag=`${label}=${owner}`;
const image="node:24-alpine";
const verify=()=>assert.equal(docker("volume","inspect","--format",`{{index .Labels "${label}"}}`,volume),owner);
const samples=[];
async function measure(action,fn){
  const start=Date.now(),cpu=process.cpuUsage();
  const result=await fn();
  const end=Date.now(),used=process.cpuUsage(cpu);
  samples.push({action,start,end,ms:end-start,nodeCpuMs:Math.round((used.user+used.system)/1000),
    nodeRssMiB:Math.round(process.memoryUsage().rss/1048576)});
  return result;
}
const specs=api.MANAGED_KINDS.flatMap(api.managedConfigSpecs);
console.log({templates:readdirSync("templates").filter(x=>x.endsWith(".yaml")).length,
  managed:api.MANAGED_KINDS.length,options:specs.flatMap(s=>s.options).length});
if(process.argv.includes("--inventory")){
  // Static candidates, not execution counts. Never print command arguments.
  const files=execFileSync("git",["ls-files","-z"],{encoding:"utf8"}).split("\0");
  for(const path of files.filter(p=>/\.(?:m?ts|mjs|sh|ya?ml)$/.test(p)&&!p.startsWith("tests/"))){
    const lines=readFileSync(path,"utf8").split(/\r?\n/);
    const matches=[];
    lines.forEach((line,i)=>{
      if(/^\s*(?:\/\/|#)/.test(line)||/["'](?:volume|network)["']\s*,\s*["']create["']/.test(line))return;
      const action=/--rm\b/.test(line)?"temporary":
        /\/containers\/create|docker\s+(?:run|create)\b|["'](?:run|create)["']\s*,\s*["']-/.test(line)?"start":
        /(?:compose|\$COMPOSE).*?\bup\b|^services:/.test(line)?"compose":null;
      if(action)matches.push(`${i+1}:${action}`);
    });
    if(matches.length)console.log(path,matches.join(" "));
  }
  console.table(api.MANAGED_KINDS.map(kind=>{
    const configs=api.managedConfigSpecs(kind);
    return {kind,root:api.managedVolume(kind,owner).root,configs:configs.length,
      options:configs.flatMap(spec=>spec.options).length};
  }));
}else if(process.argv.includes("--inside-panel")){
  assert.match(process.env.AUDIT_OWNER??"",/^[a-f0-9-]{36}$/);
  assert.equal(docker("inspect","--type","container","--format",'{{index .Config.Labels "spielhafen.audit"}}',process.env.AUDIT_CONTAINER),process.env.AUDIT_OWNER);
  const target={kind,server:{owner:process.env.AUDIT_OWNER,container:process.env.AUDIT_CONTAINER}};
  await fileActions(target);
  console.log(JSON.stringify(samples));
}else if(process.argv.includes("--linux-pool")){
  const tmp=await mkdtemp(join(process.cwd(),".storage-test-"));
  const panelImage=process.env.AUDIT_PANEL_IMAGE;
  assert(panelImage,"Set AUDIT_PANEL_IMAGE to a trusted local panel image");
  try{
    console.log(docker("run","--rm","--pull=never","--network","none","--read-only","--group-add","0",
      "-v","/var/run/docker.sock:/var/run/docker.sock","-v",`${tmp}:/storage`,
      ...["packages","scripts","templates","images/enshrouded"].flatMap(dir=>["-v",`${process.cwd()}/${dir}:/app/${dir}:ro`]),
      "-e","PANEL_STORAGE_ROOT=/storage","-e",`PANEL_STORAGE_ENGINE_ROOT=${enginePath(tmp)}`,
      "--entrypoint","node",panelImage,"scripts/audit-storage.mjs","--inner-pool"));
  }finally{await rm(tmp,{recursive:true,force:true});}
}else if(process.argv.includes("--pool")){
  const tmp=await mkdtemp(join(process.cwd(),".storage-test-"));
  process.env.PANEL_STORAGE_ROOT=tmp;
  delete process.env.PANEL_STORAGE_ENGINE_ROOT;
  delete process.env.PANEL_BACKUP_ROOT;
  try{await benchmark();}
  finally{await rm(tmp,{recursive:true,force:true});}
}else{
  await benchmark();
}

async function fileActions(target){
  const read=()=>api.readManagedConfig(target,file);
  await measure("status",()=>api.managedRunningState(target));
  await measure("container logs",()=>api.managedLogs(target));
  const initial=await measure("config read",read);
  await measure("config save",()=>api.writeManagedConfig(target,file,{slotCount:"7"},initial.hash));
  assert.equal((await measure("config reload",read)).values.slotCount,"7");
  await measure("directory",()=>api.managedFiles(target));
  await measure("file read",()=>api.managedFile(target,"logs/test.log"));
  const logs=await measure("log list",()=>api.managedLogFiles(target));
  assert.equal(logs.files[0]?.path,"logs/test.log");
  assert.equal((await measure("log read",()=>api.managedLogFile(target,"logs/test.log"))).text,"audit");
}

async function checkJava(){
  const s=api.managedVolume("minecraft",owner);
  const label=`${s.label}=${owner}`;
  let id;
  assert(!docker("volume","ls","-q").split(/\r?\n/).includes(s.volume));
  await poolCommand(["volume","create","--label",label,s.volume]);
  try{
    const root=await poolPath(s.volume);
    await writeFile(join(root,"server.properties"),"motd=StorageTest\n");
    id=docker("create","--network","none","--label",label,"-v",`${s.volume}:/game`,image);
    const server={owner,container:id,release:{kind:"paper",version:"1.21"}};
    assert.equal((await java.files(server)).raw,"motd=StorageTest\n");
    const name="StorageTest.jar";
    assert.equal((await java.mods(server,name,Buffer.from([80,75,3,4])))[0].enabled,true);
    await java.toggleMod(server,name,false);
    assert.equal((await java.mods(server))[0].enabled,false);
    await java.removeMod(server,name);
    assert.deepEqual(await java.mods(server),[]);
    const snapshot=await java.snapshot(server,"manual");
    try{
      assert.equal(await readFile(join(await poolPath(snapshot.name),"server.properties"),"utf8"),"motd=StorageTest\n");
    }finally{await java.dropBackup(server,snapshot);}
    console.log("OK Java: properties, plugin add/toggle/remove, snapshot");
  }finally{
    if(id){
      assert.equal(docker("inspect","--type","container","--format",`{{index .Config.Labels "${s.label}"}}`,id),owner);
      docker("rm",id);
    }
    assert.equal(docker("volume","inspect","--format",`{{index .Labels "${s.label}"}}`,s.volume),owner);
    await poolCommand(["volume","rm",s.volume]);
  }
}

async function benchmark(){
const raw=readFileSync("images/enshrouded/run.sh","utf8").replaceAll("\r","").split("<<'JSON'")[1].split("\nJSON")[0].trim();
JSON.parse(raw);
docker("image","inspect","--format","{{.Id}}",image);
assert(!docker("volume","ls","-q").split(/\r?\n/).includes(volume));
const pooled=process.argv.includes("--pool")||process.argv.includes("--inner-pool");
if(pooled)await poolCommand(["volume","create","--label",tag,volume]);
else docker("volume","create","--label",tag,volume);
let container,backup;
try{
  verify();
  docker("run","--rm","--network","none","-v",`${volume}:/data`,image,"node","-e",`
    const fs=require('node:fs');
    fs.chownSync('/data',1000,1000);
    fs.mkdirSync('/data/logs');
    fs.chownSync('/data/logs',1000,1000);
    fs.writeFileSync('/data/logs/test.log','audit');
    fs.chownSync('/data/logs/test.log',1000,1000);
    fs.writeFileSync('/data/enshrouded_server.json',process.argv[1]);
    fs.chownSync('/data/enshrouded_server.json',1000,1000);
  `,raw);
  container=docker("create","--network","none","--label",tag,"--label",`spielhafen.audit=${owner}`,"-v",`${volume}:/data`,image);
  const target={kind,server:{owner,container}};
  if(pooled){
    const root=await poolPath(volume);
    assert.equal(JSON.parse(await readFile(join(root,file),"utf8")).slotCount,JSON.parse(raw).slotCount);
    const marker=join(root,"..",`.${volume}.owner`);
    const original=await readFile(marker,"utf8");
    try{
      await writeFile(marker,randomUUID());
      await assert.rejects(poolPath(volume),/Speicherzuordnung/);
    }finally{await writeFile(marker,original);}
  }
  const read=()=>api.readManagedConfig(target,file);
  const firstControl=Date.now();
  docker("run","--rm","--network","none","--read-only","-v",`${volume}:/data:ro`,image,"true");
  if(process.argv.includes("--direct")){
    // Explicit test only: requires a trusted local panel image with Docker CLI.
    const panelImage=process.env.AUDIT_PANEL_IMAGE;
    assert(panelImage,"Set AUDIT_PANEL_IMAGE to a trusted local panel image");
    const output=docker("run","--rm","--pull=never","--network","none","--read-only","--group-add","0",
      "-v","/var/run/docker.sock:/var/run/docker.sock","-v",`${volume}:/srv/spielhafen-volumes/${volume}`,
      ...["packages","scripts","templates"].flatMap(dir=>["-v",`${process.cwd()}/${dir}:/app/${dir}:ro`]),
      "-e","PANEL_DIRECT_VOLUMES=1","-e",`AUDIT_OWNER=${owner}`,"-e",`AUDIT_CONTAINER=${container}`,
      "--entrypoint","node",panelImage,"scripts/audit-storage.mjs","--inside-panel");
    samples.push(...JSON.parse(output.split("\n").at(-1)));
  }else await fileActions(target);
  if(pooled){
    const root=await poolPath(volume);
    await measure("mod upload",()=>writeVolumeTree(target,"/data/Mods/audit",[{path:"nested/test.txt",data:Buffer.from("ok")}]));
    assert.equal(await readFile(join(root,"Mods/audit/nested/test.txt"),"utf8"),"ok");
    const before=await api.managedFile(target,"Mods/audit/nested/test.txt");
    await measure("file edit",()=>api.writeManagedFile(target,before.path,"updated",before.hash));
    await assert.rejects(api.writeManagedFile(target,before.path,"stale",before.hash));
  }
  backup=await measure("backup",()=>api.createManagedBackup(target));
  if(pooled)await measure("export",async()=>{
    const child=await api.exportManagedBackup(target,backup);
    const data=await buffer(child.stdout);
    assert(gunzipSync(data).includes(Buffer.from("updated")));
  });
  const saved=await read();
  await api.writeManagedConfig(target,file,{slotCount:"8"},saved.hash);
  assert.equal((await read()).values.slotCount,"8");
  await measure("restore",()=>api.restoreManagedBackup(target,backup));
  assert.equal((await read()).values.slotCount,"7");
  if(pooled)assert.equal((await api.managedFile(target,"Mods/audit/nested/test.txt")).text,"updated");
  // Independent positive control, even once all ordinary reads use direct storage.
  const control=Date.now();
  docker("run","--rm","--network","none","--read-only","-v",`${volume}:/data:ro`,image,"true");

  // Match container creations only to mounts of this private fixture.
  const events=(type,action,format,...filters)=>docker("events","--since",String(Math.floor(firstControl/1000)-3),
    "--until",String(Math.ceil(Date.now()/1000)),"--filter",`type=${type}`,"--filter",`event=${action}`,
    ...filters,"--format",format).split(/\r?\n/).filter(Boolean);
  const mounts=new Set(events("volume","mount",'{{.Actor.ID}} {{.Actor.Attributes.container}}')
    .map(line=>line.split(" ")).filter(([name])=>name.includes(owner)).map(([,id])=>id));
  const starts=events("container","create","{{.TimeNano}} {{.Actor.ID}}")
    .map(line=>line.split(" ")).filter(([,id])=>mounts.has(id)).map(([time])=>Number(time)/1e6);
  assert(starts.some(t=>t>=firstControl&&t<samples[0].start),"First control missing: Docker history truncated; repeat without concurrent workloads");
  assert(starts.filter(t=>t>=control).length===1,"Control missing: check daemon clock and event retention");
  const rows=samples.map(({start,end,...sample})=>({...sample,
    creates:starts.filter(t=>t>=start&&t<end).length}));
  console.table(rows);
  if(process.argv.includes("--direct"))assert(rows.slice(0,-2).every(row=>row.creates===0));
  else if(!pooled)assert.deepEqual(rows.map(row=>row.creates),[0,0,1,2,1,1,1,1,1,1,2]);
  if(pooled){
    assert(rows.every(row=>row.creates===0));
    await checkJava();
  }
}finally{
  try{
    if(backup)await api.deleteManagedBackup({kind,server:{owner,container}},backup);
  }finally{
    if(container){
      assert.equal(docker("inspect","--type","container","--format",`{{index .Config.Labels "${label}"}}`,container),owner);
      docker("rm",container);
    }
    verify();
    if(pooled)await poolCommand(["volume","rm",volume]);
    else docker("volume","rm",volume);
  }
}
}
