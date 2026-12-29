import {execFile,spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {promisify} from "node:util";
import assert from "node:assert/strict";
import {database} from "../packages/docker/database.ts";
import {crc32} from "node:zlib";
function makeZipBuffer(entries:[string,string][]){
  const parts:Buffer[]=[],directory:Buffer[]=[];
  let offset=0;
  for(const [path,content] of entries){
    const filename=Buffer.from(path),bytes=Buffer.from(content);
    const local=Buffer.alloc(30),central=Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt32LE(crc32(bytes),14);
    local.writeUInt32LE(bytes.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(filename.length,26);
    central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);local.copy(central,6,4,30);
    central.writeUInt32LE(offset,42);
    parts.push(local,filename,bytes);directory.push(central,filename);
    offset+=local.length+filename.length+bytes.length;
  }
  const end=Buffer.alloc(22),index=Buffer.concat(directory);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
  end.writeUInt32LE(index.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...parts,index,end]);
}
function resourceZip(){
  return makeZipBuffer([["fxmanifest.lua","fx_version 'cerulean'\ngame 'gta5'\n"],["install.sql","CREATE TABLE players(id INT PRIMARY KEY,nick VARCHAR(64)); INSERT INTO players VALUES(1,'Sky');"]]);
}
function multiZip(){
  return makeZipBuffer([
    ["bundle/resources/alpha/fxmanifest.lua","fx_version 'cerulean'\ngame 'gta5'\ndependencies {'beta'}\n"],
    ["bundle/resources/alpha/server.lua","print('alpha')"],
    ["bundle/resources/beta/fxmanifest.lua","fx_version 'cerulean'\ngame 'gta5'\n"],
    ["bundle/resources/beta/init.lua","print('beta')"],
    ["bundle/README.md","outside"]
  ]);
}

const root=await mkdtemp(join(tmpdir(),"panel-sql-"));
const owner=randomUUID(),container=`fivem-${owner}`,label=`local.gameserverpanel.fivem=${owner}`;
const docker=(...args:string[])=>promisify(execFile)("docker",args);
const origin="http://127.0.0.1:39187",password=randomUUID();
const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_HOST:"127.0.0.1",
  PANEL_PORT:"39187",PANEL_DATA:root,PANEL_KEY_FILE:join(root,"key")},stdio:["ignore","pipe","inherit"]});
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
let temporary="",marker="setup";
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
  db.prepare("INSERT OR REPLACE INTO settings VALUES(?,?)").run("fivem",JSON.stringify([{owner,container,name:"Test",port:33114,edition:"enhanced",build:"182"}]));
  db.close();
  const action=(action:string,extra:object={})=>request(path+"database",{action,...extra});
  await docker("run","--rm","--network","none","-v",`${container}:/data`,"node:24-alpine","sh","-ec","mkdir /data/resources && chown -R 1000:1000 /data");
  const uploadExtension=async(hash="")=>{
    const r=await fetch(origin+`/api/${path}extensions?name=example.zip${hash?"&install="+hash:""}`,{method:"POST",
      headers:{origin,cookie,"Content-Type":"application/octet-stream"},body:resourceZip()});
    const report=await r.json();
    if(!r.ok)throw Error(report.error);
    return report;
  };
  const plan=await uploadExtension();
  assert.equal(plan.resource,"example");
  assert.deepEqual(plan.sql[0].tables,["players"]);
  await assert.rejects(uploadExtension("0".repeat(64)));
  await uploadExtension(plan.hash);
  const after=await uploadExtension();
  assert.ok(after.enabled.includes("example")&&after.blocked.includes("exists"));
  const before=(await request(path+"backups")).backups[0].id;
  await request(path+"backups",{action:"restore",id:before});
  assert.ok(!(await uploadExtension()).enabled.includes("example"));
  await request(path+"backups",{action:"delete",id:before});
  const dataNode=(code:string)=>docker("run","--rm","-v",`${container}:/data`,"node:24-alpine","node","-e",code).then(result=>result.stdout.trim());
  const pre=(await request(path+"backups",{action:"create"})).backups[0].id;
  const uploadMulti=async(hash="")=>{
    const r=await fetch(origin+`/api/${path}extensions?name=bundle.zip${hash?"&install="+hash:""}`,{method:"POST",
      headers:{origin,cookie,"Content-Type":"application/octet-stream"},body:multiZip()});
    const result=await r.json();
    if(!r.ok)throw Error(result.error);
    return result;
  };
  const multiPlan=await uploadMulti();
  assert.deepEqual(multiPlan.order,["beta","alpha"]);
  assert.deepEqual(multiPlan.resources.map((r:{name:string})=>r.name),["alpha","beta"]);
  assert.deepEqual(multiPlan.missing,[]);
  assert.deepEqual(multiPlan.blocked,[]);
  await uploadMulti(multiPlan.hash);
  assert.deepEqual(JSON.parse(await dataNode('console.log(require("fs").readFileSync("/data/.spielhafen-resources.json","utf8"))')),["beta","alpha"]);
  assert.equal(await dataNode('const fs=require("fs");console.log(fs.existsSync("/data/resources/alpha/server.lua")&&fs.existsSync("/data/resources/beta/init.lua")&&!fs.existsSync("/data/README.md"))'),"true");
  assert.ok((await uploadMulti()).blocked.includes("exists"));
  await request(path+"backups",{action:"restore",id:pre});
  assert.equal(await dataNode('const fs=require("fs");console.log(!fs.existsSync("/data/resources/alpha")&&!fs.existsSync("/data/resources/beta")&&!fs.existsSync("/data/.spielhafen-resources.json"))'),"true");
  await request(path+"backups",{action:"delete",id:pre});
  const {id:independent}=await request("databases",{action:"create",name:"Test SQL",engine:"mariadb"});
  temporary=independent;
  const assignment={action:"assign",id:independent,kind:"fivem",owner,password};
  const freePath=`my-servers/independent/${independent}/database`;
  await request(freePath,{action:"backup"});
  const manual=(await request(freePath)).copies[0].id;
  assert.ok((await request("databases")).list.some((row:{owner:string})=>row.owner===independent));
  await assert.rejects(request("databases",{...assignment,password:"wrong"}));
  await request("databases",assignment);
  await assert.rejects(request("databases",assignment));
  assert.ok((await request(path+"database")).available);
  await assert.rejects(action("credentials",{password:"wrong"}));
  let sql=database(owner,"mariadb",(await action("credentials",{password})).password,independent);
  await sql.query("CREATE TABLE sample(id INT); INSERT INTO sample VALUES(42);");
  assert.equal((await request(path+"database/tables?table=sample")).rows[0][0],"42");
  const download=await fetch(origin+`/api/${path}database/export?id=${manual}`,{headers:{cookie}});
  assert.ok(download.ok&&(await download.text()).includes("Dump completed"));
  await request(path+"database",{action:"drop-copy",id:manual,password});
  const {backups}=await request(path+"backups",{action:"create"});
  const id=backups[0].id;
  await sql.query("DELETE FROM sample;");
  await request(path+"backups",{action:"restore",id});
  assert.equal((await sql.query("SELECT id FROM sample;")).trim(),"42");
  await request(path+"backups",{action:"delete",id});
  await action("rotate",{password});
  sql=database(owner,"mariadb",(await action("credentials",{password})).password,independent);
  await action("user",{login:"reader",role:"read",password});
  assert.ok((await action("user-password",{login:"reader",password})).password.length===64);
  await action("remove-user",{login:"reader",password});
  const {token}=await action("import",{password});
  const upload=()=>fetch(origin+`/api/${path}database/import`,{method:"POST",headers:{origin,cookie,"Content-Type":"application/octet-stream","x-sql-upload":token,
    "x-extension-hash":plan.hash,"x-sql-index":"0"},body:resourceZip()});
  const imported=await upload();
  assert.ok(imported.ok,imported.ok?undefined:`SQL-Import HTTP ${imported.status}: ${(await imported.json()).error}`);
  assert.equal((await upload()).status,400);
  const copy=(await imported.json()).id;
  assert.equal((await request(path+"database/tables?table=sample")).rows[0][0],"42");
  await action("restore",{password,id:copy});
  marker="after replace";
  assert.deepEqual((await uploadExtension()).conflicts,["players"]);
  await action("edit",{password,table:"players",column:"nick",id:"1",old:"Sky",value:"Moon"});
  assert.equal((await request(path+"database/tables?table=players")).rows[0][1],"Moon");
  await assert.rejects(action("restore",{password,id:copy,mode:"append"}),/bereits vorhanden/);
  marker="append conflict";
  const importSql=async(text:string)=>{
    const {token:ticket}=await action("import",{password});
    const res=await fetch(origin+`/api/${path}database/import`,{method:"POST",headers:{origin,cookie,"Content-Type":"application/octet-stream","x-sql-upload":ticket},body:Buffer.from(text)});
    const result=await res.json();
    if(!res.ok)throw Error(result.error);
    return result.id as string;
  };
  marker="import extra"; const extraCopy=await importSql("CREATE TABLE extra(id INT PRIMARY KEY,label VARCHAR(20)); INSERT INTO extra VALUES(5,'ok');");
  await action("restore",{password,id:extraCopy,mode:"append"});
  marker="after append";
  assert.equal((await sql.query("SELECT id,label FROM extra;")).trim(),"5\tok");
  assert.equal((await sql.query("SELECT nick FROM players;")).trim(),"Moon");
  await action("drop-copy",{password,id:extraCopy});
  marker="import merge"; const mergeCopy=await importSql("CREATE TABLE extra(id INT PRIMARY KEY,label VARCHAR(20)); INSERT INTO extra VALUES(5,'changed'),(6,'new'); CREATE TABLE fresh(id INT PRIMARY KEY); INSERT INTO fresh VALUES(9);");
  const merged=await action("restore",{password,id:mergeCopy,mode:"merge"});
  marker="after merge";
  assert.deepEqual(merged.imported,{mode:"merge",newTables:["fresh"],mergedTables:["extra"]});
  assert.equal((await sql.query("SELECT id,label FROM extra ORDER BY id;")).trim().split(/\r?\n/).join("|"),"5\tok|6\tnew");
  assert.equal((await sql.query("SELECT id FROM fresh;")).trim(),"9");
  marker="event import";
  const eventCopy=await importSql("CREATE EVENT daily_cleanup ON SCHEDULE EVERY 1 DAY DISABLE DO SELECT 1;");
  await assert.rejects(action("restore",{password,id:eventCopy,mode:"merge"}),/nur Tabellen/);
  await action("drop-copy",{password,id:eventCopy});
  const schedulerCopy=await importSql("CREATE TABLE scheduler_check(value INT NOT NULL); INSERT INTO scheduler_check VALUES(IF(@@GLOBAL.event_scheduler='OFF',1,NULL));");
  await action("drop-copy",{password,id:schedulerCopy});
  await assert.rejects(action("event-scheduler",{password:"wrong",enabled:true}));
  assert.equal((await action("event-scheduler",{password,enabled:true})).eventScheduler,"ON");
  assert.equal((await action("event-scheduler",{password,enabled:false})).eventScheduler,"OFF");
  marker="schema migration";
  const alter="ALTER TABLE extra DROP COLUMN label;";
  await assert.rejects(action("migrate-schema",{password:"wrong",sql:alter}));
  const {id:safety}=await action("migrate-schema",{password,sql:alter});
  assert.deepEqual((await request(path+"database/tables?table=extra")).columns,["id"]);
  const savedBeforeMigration=await request(path+"database");
  assert.ok(savedBeforeMigration.copies.some((entry:{id:string})=>entry.id===safety));
  await action("restore",{password,id:safety});
  assert.equal((await sql.query("SELECT id,label FROM extra ORDER BY id;")).trim().split(/\r?\n/).join("|"),"5\tok|6\tnew");
  await action("drop-copy",{password,id:safety});
  await action("drop-copy",{password,id:mergeCopy});
  await action("drop-copy",{password,id:copy});
  await action("delete",{password});
  assert.ok((await action("create",{engine:"mariadb"})).available);
  await action("delete",{password});
  console.log("API: create, auth, backup, restore, merge, events, schema migration, rotate, delete OK");
}catch(error){
  console.error("API-Live Fehler nach:",marker,error);
  process.exitCode=1;
}finally{
  if(child.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  if(temporary)await database(owner,"mariadb","0".repeat(64),temporary).destroy(container);
  await database(owner,"mariadb","0".repeat(64)).destroy(container);
  try{
    const backups=(await docker("volume","ls","-q","--filter","name=spielhafen-backup-fivem-")).stdout.trim().split(/\r?\n/).filter(Boolean);
    for(const name of backups)if(name.startsWith("spielhafen-backup-fivem-"+owner+"-"))await docker("volume","rm",name);
  }catch{}
  await docker("rm","-f",container);
  await docker("volume","rm",container);
  await rm(root,{recursive:true,force:true});
}
