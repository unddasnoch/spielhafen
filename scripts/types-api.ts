import {spawn,execFileSync} from "node:child_process";
import {once} from "node:events";
import {randomBytes} from "node:crypto";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {kindSchema,profiles} from "../packages/sources/minecraft.ts";
import {ping,type Instance} from "../packages/docker/paper.ts";
import {downloadItem,plan} from "../packages/sources/packs.ts";

const revision=process.env.TEST_EULA_REVISION;
const packTest=process.env.TEST_MODPACK==="1";
const updateTest=packTest&&process.env.TEST_PACK_UPDATE==="1";
const vanillaPlus=packTest&&!updateTest&&process.env.TEST_VANILLA_PLUS==="1";
const first={source:"Modrinth" as const,...(updateTest?{project:"2wkV8mHp",file:"TlBzBeXb"}:
  vanillaPlus?{project:"Iq7FmTc8",file:"rNRTN2wp"}:{project:"cm9Ke4UE",file:"G2xrUEZf"})};
assert.ok(revision&&(packTest||process.env.PAPER_CONTACT));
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
  const code=readFileSync(join(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
  assert.ok(code&&out.includes(origin));
  await api("login",{code,password:randomBytes(24).toString("hex")});
  for(const kind of kinds){
    try{
      if(packTest){
        assert.equal(kind,"fabric");
        if(process.env.TEST_IMPORT==="1"){
          assert.ok(!updateTest&&!vanillaPlus);
          const v=await (await fetch("https://api.modrinth.com/v2/version/"+first.file)).json() as any;
          const f=v.files[0];
          const bytes=await downloadItem({url:f.url,size:f.size,path:"pack",hash:f.hashes.sha512});
          const res=await fetch(origin+"/api/import",{method:"POST",headers:{origin,cookie,"Content-Type":"application/octet-stream"},body:new Uint8Array(bytes)});
          assert.ok(res.ok,await res.text());
          await action("save");await action("prepare");
          assert.equal((await api("status")).draft.release.pack.source,"Import");
        }else await api("pack",first);
      }else await action("prepare",{kind});
      const {draft}=await api("status");
      assert.equal(draft.release.kind,kind);
      assert.equal(draft.revision,revision);
      await action("accept",{revision});
      await action("install",{revision,name:"API-Test "+kind});
      const i:Instance=(await api("status")).servers[0];
      if(packTest){
        assert.equal(i.release.loader,updateTest?"0.18.4":vanillaPlus?"0.20.1":"0.16.5");
        const mods=await api(i.owner+"/mods");
        console.log("Mod-Liste",mods);
        assert.ok(updateTest?mods.length>0:mods.length===(vanillaPlus?18:7));
        await assert.rejects(api(i.owner+"/mods?action=remove&name="+encodeURIComponent(mods[0]),{}),/stoppen/);
      }
      const db=new DatabaseSync(join(root,"panel.db"),{readOnly:true});
      const record=db.prepare("SELECT v FROM settings WHERE k LIKE ?").get(`defaults:${kind}:%`);
      db.close();
      assert.ok(record&&JSON.parse(String(record.v)).raw.includes("max-players="));
      let ok=false;
      for(let n=0;n<65;n++){
        const status=await api(i.owner+"/live");
        if(!status.running)throw Error(status.log.slice(-600));
        if(!status.ping){await delay(1200);continue;}
        const log=!vanillaPlus&&status.log.includes("Done (")?status.log:
          execFileSync("docker",["logs",i.container],{encoding:"utf8",maxBuffer:16777216,stdio:["ignore","pipe","ignore"]});
        const done=log.split("\n").find((s:string)=>s.includes("Done ("));
        if(done){
          if(vanillaPlus)console.log("REI-Rezeptfehler:",log.match(/\[REI\] Failed to fill display/g)?.length??0);
          console.log("OK",kind,"Java",i.release.java,i.release.loader??i.release.build,await ping(i.port),
            done);
          ok=true;break;
        }
        await delay(1200);
      }
      if(!ok){
        const status=await api(i.owner+"/live");
        throw Error(`Start nicht bestätigt: Ping ${JSON.stringify(status.ping)} ${status.log.slice(-1800)}`);
      }
      if(updateTest){
        await action("stop",{id:i.owner});
        const available=await api("pack-versions?"+new URLSearchParams({source:first.source,project:first.project,update:i.owner}));
        assert.ok(available.some((v:{file:string})=>v.file==="mFGJP1Ye"));
        assert.ok(!available.some((v:{file:string})=>v.file==="qylADQmH"));
        assert.equal(available[0].mc,"1.21.11");
        await assert.rejects(api("pack",{...first,file:"qylADQmH",update:i.owner}),/kompatible Modrinth-Version/);
        const mod=(await plan(first)).files.find(f=>f.path.startsWith("mods/")&&f.path.endsWith(".jar"))!;
        const jar=await downloadItem(mod);
        const name=mod.path.slice(5);
        await api(i.owner+"/mods?action=remove&name="+encodeURIComponent(name),{});
        assert.ok(!(await api(i.owner+"/mods")).includes(name));
        const upload=await fetch(origin+"/api/"+i.owner+"/mods?action=add&name="+encodeURIComponent(name),{
          method:"POST",headers:{origin,cookie,"Content-Type":"application/octet-stream"},body:new Uint8Array(jar)});
        assert.ok(upload.ok,await upload.text());
        assert.ok((await api(i.owner+"/mods")).includes(name));
        console.log("Entfernen und Hochladen im Stopp bestätigt",name);
        const files=await api(i.owner+"/files");
        await api(i.owner+"/manage",{action:"edit",name:i.name,port:i.port,heap:i.heap,version:i.release.version,
          hash:files.hash,changes:{"max-players":"17"},start:false});
        await api("pack",{...first,file:"mFGJP1Ye",update:i.owner});
        await action("save");
        await action("prepare");
        assert.equal((await api("status")).draft.update,i.owner);
        assert.equal((await api("status")).draft.revision,revision);
        await action("accept",{revision});
        await action("install",{revision});
        assert.equal((await api(i.owner+"/files")).values["max-players"],"17");
        assert.equal((await api(i.owner+"/mods")).length,11);
        assert.equal((await api(i.owner+"/backups")).backups[0].reason,"upgrade");
        await action("start",{id:i.owner});
        let version="";
        for(let n=0;n<100&&!version;n++){
          await delay(1200);
          version=await ping(i.port).catch(()=>"");
        }
        assert.ok(version);
        console.log("Update 2.0 → 2.1: Backup, 11 Mods, max-players=17, Ping",version);
      }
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
