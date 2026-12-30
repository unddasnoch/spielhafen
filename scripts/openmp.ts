import {execFileSync,spawn} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {once} from "node:events";
import {randomBytes} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";
import {ompVersion,ompPing,ompRunning} from "../packages/docker/openmp.ts";

const root=mkdtempSync(join(tmpdir(),"omp-test-"));
const origin="http://127.0.0.1:31878";
const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_PORT:"31878",PANEL_DATA:root,PANEL_KEY_FILE:join(root,"test.key")},stdio:["ignore","pipe","inherit"]});
let cookie="",out="",id="";
const name="Spielhafen UDP-Test",port=17779;
async function api(path:string,body?:object){
  const res=await fetch(origin+"/api/"+path,{method:body?"POST":"GET",headers:{origin,cookie,"Content-Type":Buffer.isBuffer(body)?"application/octet-stream":"application/json"},
    body:Buffer.isBuffer(body)?new Uint8Array(body):body?JSON.stringify(body):undefined});
  const data=await res.json() as any;
  if(!res.ok)throw Error(data.error);
  if(res.headers.has("set-cookie"))cookie=res.headers.get("set-cookie")!.split(";")[0];
  return data;
}
async function ready(marker:string){
  for(let n=0;n<12;n++){
    const players=await ompPing(port).catch(()=>null);
    if(players===null)continue;
    const i=(await api("openmp")).list.find((v:{owner:string})=>v.owner===id);
    assert.ok(i&&i.name===name&&await ompRunning(i));
    const log=execFileSync("docker",["logs",i.container],{encoding:"utf8"});
    assert.ok(log.includes(marker),`Startmarker fehlt: ${marker}`);
    console.log("UDP",port,players,"Spieler",i.mode,marker);return;
  }
  throw Error("Keine UDP-Antwort");
}
try{
  for await(const chunk of child.stdout.iterator({destroyOnReturn:false})){
    out+=chunk;if(out.includes(origin))break;
  }
  assert.ok(out.includes(origin));
  await api("login",{code:readFileSync(join(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1],password:randomBytes(24).toString("hex")});
  id=(await api("openmp",{action:"install",name,port,exposure:"local",rconPassword:randomBytes(16).toString("hex")})).id;
  await ready("gungame is a gun game mode");
  const tmp=join(root,"source");
  const {mkdirSync}=await import("node:fs");
  mkdirSync(tmp);
  writeFileSync(join(tmp,"game.pwn"),`#include <open.mp>
main() { print("Spielhafen-Testmodus-aktiv"); }
public OnGameModeInit() { SetGameModeText("Spielhafen"); return 1; }
`);
  execFileSync("docker",["run","--rm","--network","none","--cap-drop","ALL","-v",`${tmp}:/test`,"-w","/srv/Server/qawno","-e","LD_LIBRARY_PATH=.","--entrypoint","./pawncc",`spielhafen-openmp:${ompVersion}`,"/test/game.pwn","-iinclude","-o/test/game.amx"]);
  const bytes=readFileSync(join(tmp,"game.amx"));
  const upload=(b:Buffer)=>api("openmp?id="+id,b);
  await assert.rejects(upload(bytes),/stoppen/);
  await api("openmp",{id,action:"stop"});
  await assert.rejects(upload(Buffer.from("invalid")),/AMX/);
  await upload(bytes);
  await api("openmp",{id,action:"start"});
  await ready("Spielhafen-Testmodus-aktiv");
}finally{
  try{
    if(id){
      await api("openmp",{action:"stop",id});
      await api("openmp",{action:"delete",id,confirm:name});
    }
  }finally{
    child.kill();if(child.exitCode===null&&!child.signalCode)await once(child,"exit");
    rmSync(root,{recursive:true,force:true,maxRetries:3});
  }
}
