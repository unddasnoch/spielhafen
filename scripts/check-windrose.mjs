import {execFileSync} from "node:child_process";
import {randomBytes,randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {windroseAdapter as adapter,WINDROSE_IMAGE} from "../packages/docker/windrose.ts";
import {managedConfigSpecs,readManagedConfig,writeManagedConfig,readGameCredential,managedFile} from "../packages/docker/management.ts";
import {creationChanges} from "../packages/config/creation.ts";

assert(!process.env.PANEL_STORAGE_ROOT);
assert(process.env.TEST_WINDROSE_REVISION);
assert.equal((await adapter.terms())[0].revision,process.env.TEST_WINDROSE_REVISION);
const owner=randomUUID(),volume=`windrose-${owner}`,label=`local.gameserverpanel.windrose=${owner}`;
const root="/home/ue_user/app/R5/Saved",path="ServerDescription.json",prefix="ServerDescription_Persistent.";
function docker(...args){
  try{return execFileSync("docker",args,{encoding:"utf8",stdio:"pipe",timeout:600000,maxBuffer:16000000}).trim();}
  catch{throw Error(`Docker ${args[0]} failed`);}
}
const args=["--network","none","--cap-drop","ALL","--security-opt","no-new-privileges","--memory","8g","--cpus","2","--label",label,"-v",`${volume}:${root}`];
docker("build","-q","-t",WINDROSE_IMAGE,"images/windrose");
assert(!docker("volume","ls","-q","--filter",`name=^${volume}$`));
docker("volume","create","--label",label,volume);
let server;
try{
  docker("run","--rm",...args,WINDROSE_IMAGE,"init");
  const c=docker("create",...args,WINDROSE_IMAGE,"start");
  server={owner,container:c,name:"Testwelt",port:7777,version:"official",versionId:"official",exposure:"local"};
  const target={kind:"windrose",server},password=randomBytes(12).toString("hex"),invite=randomBytes(5).toString("hex");
  let world,assigned=0;
  for(let n=0;n<2;n++){
    const config=await readManagedConfig(target,path);
    const values={[prefix+"ServerName"]:"HarborTest",[prefix+"MaxPlayerCount"]:"6",[prefix+"InviteCode"]:invite};
    if(!n)values[prefix+"Password"]=password;
    const changes=creationChanges("windrose",managedConfigSpecs("windrose"),values).get(path);
    await writeManagedConfig(target,path,changes,config.hash);
    const view=JSON.stringify(await readManagedConfig(target,path));
    assert(!view.includes(password)&&!view.includes(invite));
    assert(await readGameCredential(target,path,prefix+"InviteCode")===invite);
    await assert.rejects(managedFile(target,path));
    await adapter.control(server,"start");
    for(let i=0;i<30;i++){
      await delay(2000);
      if(await adapter.status(server)!=="running")break;
      const state=JSON.parse(docker("exec",c,"cat",`${root}/${path}`)).ServerDescription_Persistent;
      if(state.WorldIslandId&&i>=5)break;
    }
    const log=docker("logs",c);
    assert(!log.includes(invite)&&!log.includes(password));
    console.log("Diagnostic categories",[...new Set(log.split("\n").filter(l=>/Error|Failed/i.test(l)).map(l=>l.match(/Log[A-Za-z0-9_]+:/)?.[0]??"other"))].slice(0,12));
    assert.equal(await adapter.status(server),"running");
    const state=JSON.parse(docker("exec",c,"cat",`${root}/${path}`)).ServerDescription_Persistent;
    assert(state.ServerName==="HarborTest"&&state.MaxPlayerCount===6);
    assert(state.Password===(n?"":password)&&state.IsPasswordProtected===!n);
    assert(state.InviteCode===invite);
    console.log("Configuration OK, world assigned",!!state.WorldIslandId);
    const bound=(protocol,flag)=>["","6"].some(suffix=>docker("exec",c,"cat","/proc/net/"+protocol+suffix)
      .split("\n").some(line=>{const fields=line.trim().split(/\s+/);return fields[1]?.endsWith(":1E61")&&fields[3]===flag;}));
    assert(bound("tcp","0A")&&bound("udp","07"),"Missing Windrose listeners");
    const saved=docker("exec",c,"find",root,"-type","f","-size","+0c").split("\n");
    assert(saved.some(s=>s.endsWith(".sst"))&&saved.some(s=>s.endsWith(".blob")));
    if(state.WorldIslandId){world??=state.WorldIslandId;assert(world===state.WorldIslandId);assigned++;}
    await adapter.control(server,"stop");
  }
  assert(assigned===2,"Missing world identity");
}finally{
  if(server){
    await adapter.control(server,"stop");
    await adapter.control(server,"delete");
  }else if(docker("volume","ls","-q","--filter",`label=${label}`)===volume)docker("volume","rm",volume);
}
