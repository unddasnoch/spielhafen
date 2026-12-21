import {spawn} from "node:child_process";
import {once} from "node:events";
import {randomBytes} from "node:crypto";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {kindSchema,profiles} from "../packages/sources/minecraft.ts";
import {ping,type Instance} from "../packages/docker/paper.ts";

const revision=process.env.TEST_EULA_REVISION;
assert.ok(revision&&process.env.PAPER_CONTACT);
const kinds=process.argv.length>2?process.argv.slice(2).map(k=>kindSchema.parse(k)):profiles.map(p=>p.id);
const root=mkdtempSync(join(tmpdir(),"api-minecraft-"));
const port=process.env.TEST_PANEL_PORT??"31871";
const origin=`http://127.0.0.1:${port}`;
const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_DATA:root,PANEL_KEY_FILE:join(root,"keys","test.key"),PANEL_PORT:port},stdio:["ignore","pipe","inherit"]});
let cookie="",out="";
async function api(path:string,body?:object){
  const res=await fetch(origin+"/api/"+path,{method:body?"POST":"GET",headers:{origin,cookie,"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined});
  const value=await res.json() as any;
  if(!res.ok)throw Error(value.error);
  if(res.headers.has("set-cookie"))cookie=res.headers.get("set-cookie")!.split(";")[0];
  return value;
}
const action=(action:string,data:object={})=>api("action",{action,...data});
try{
  for await(const chunk of child.stdout.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(origin))break;
  }
  const code=out.match(/Minuten\): (\w+)/)?.[1];
  assert.ok(code&&out.includes(origin));
  await api("login",{code,password:randomBytes(24).toString("hex")});
  for(const kind of kinds){
    try{
      await action("prepare",{kind});
      const {draft}=await api("status");
      assert.equal(draft.release.kind,kind);
      assert.equal(draft.revision,revision);
      await action("accept",{revision});
      await action("install",{revision,name:"API-Test "+kind});
      const i:Instance=(await api("status")).servers[0];
      const db=new DatabaseSync(join(root,"panel.db"),{readOnly:true});
      const record=db.prepare("SELECT v FROM settings WHERE k LIKE ?").get(`defaults:${kind}:%`);
      db.close();
      assert.ok(record&&JSON.parse(String(record.v)).raw.includes("max-players="));
      let ok=false;
      for(let n=0;n<65;n++){
        const status=await api(i.owner+"/live");
        if(!status.running)throw Error(status.log.slice(-600));
        if(status.ping&&status.log.includes("Done (")){
          console.log("OK",kind,"Java",i.release.java,i.release.loader??i.release.build,await ping(i.port),
            status.log.split("\n").find((s:string)=>s.includes("Done (")));
          ok=true;break;
        }
        await delay(1200);
      }
      assert.ok(ok);
    }catch(e){process.exitCode=1;console.error(kind,(e as Error).message);}
    finally{
      const state=await api("status");
      if(state.draft)await action("decline");
      for(const i of state.servers as Instance[]){
        assert.equal(i.name,"API-Test "+kind);
        await action("stop",{id:i.owner});
        await api(i.owner+"/manage",{action:"delete",confirm:i.name});
      }
    }
  }
}finally{
  child.kill();
  if(child.exitCode===null&&!child.signalCode)await once(child,"exit");
  rmSync(root,{recursive:true,force:true,maxRetries:3});
}
