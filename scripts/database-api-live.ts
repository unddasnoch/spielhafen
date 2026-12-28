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
let temporary="";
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
  const sql=database(owner,"mariadb",(await action("credentials",{password})).password,independent);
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
  await action("user",{login:"reader",role:"read",password});
  assert.ok((await action("user-password",{login:"reader",password})).password.length===64);
  await action("remove-user",{login:"reader",password});
  const {token}=await action("import",{password});
  const upload=()=>fetch(origin+`/api/${path}database/import`,{method:"POST",headers:{origin,cookie,"Content-Type":"application/octet-stream","x-sql-upload":token},
    body:Buffer.from("CREATE TABLE players(id INT PRIMARY KEY,nick VARCHAR(64)); INSERT INTO players VALUES(1,'Sky');")});
  const imported=await upload();
  assert.ok(imported.ok);
  assert.equal((await upload()).status,400);
  const copy=(await imported.json()).id;
  assert.equal((await request(path+"database/tables?table=sample")).rows[0][0],"42");
  await action("restore",{password,id:copy});
  await action("edit",{password,table:"players",column:"nick",id:"1",old:"Sky",value:"Moon"});
  assert.equal((await request(path+"database/tables?table=players")).rows[0][1],"Moon");
  await action("drop-copy",{password,id:copy});
  await action("delete",{password});
  assert.ok((await action("create",{engine:"mariadb"})).available);
  await action("delete",{password});
  console.log("API: create, auth, backup, restore, rotate, delete OK");
}finally{
  if(child.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  if(temporary)await database(owner,"mariadb","0".repeat(64),temporary).destroy(container);
  await database(owner,"mariadb","0".repeat(64)).destroy(container);
  await docker("rm","-f",container);
  await docker("volume","rm",container);
  await rm(root,{recursive:true,force:true});
}
