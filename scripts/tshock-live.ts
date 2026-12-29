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
const child=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_NODE_TEST_LOOPBACK:"1",PANEL_HOST:"127.0.0.1",
  PANEL_PORT:"39189",PANEL_DATA:root,PANEL_KEY_FILE:join(root,"key")},stdio:["ignore","pipe","inherit"]});
let cookie="",owner="",marker="setup";
const centralOrigin="http://127.0.0.1:39190",centralData=join(root,"central");
let controller:ReturnType<typeof spawn>|undefined;
let checkConsole:(()=>Promise<void>)|undefined;
let checkMigration:(()=>Promise<void>)|undefined;
async function provision(){
  const central=controller=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,
    PANEL_HOST:"127.0.0.1",PANEL_PORT:"39190",PANEL_DATA:centralData,PANEL_KEY_FILE:join(centralData,"key")},stdio:["ignore","pipe","inherit"]});
  let output="",sid="";
  for await(const chunk of central.stdout.iterator({destroyOnReturn:false})){
    output+=chunk;
    if(output.includes(centralOrigin))break;
  }
  assert.ok(output.includes(centralOrigin));
  async function remote(path:string,body?:object,status=200){
    const r=await fetch(centralOrigin+"/api/"+path,{method:body?"POST":"GET",headers:{origin:centralOrigin,cookie:sid,...body?{"Content-Type":"application/json"}:{}},
      body:body?JSON.stringify(body):undefined});
    sid=r.headers.get("set-cookie")?.split(";")[0]??sid;
    assert.equal(r.status,status,path);
    return r.json();
  }
  const code=(await readFile(join(centralData,"SETUP-CODE.txt"),"utf8")).match(/^Einrichtungscode: (\w+)$/m)?.[1];
  await remote("setup/account",{code,password});
  const invite=await remote("nodes",{action:"invite",name:"Test",password});
  checkMigration=async()=>{
    marker="world migration";
    const destination="http://127.0.0.1:39191",directory=join(root,"destination");
    const worker=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_NODE_TEST_LOOPBACK:"1",
      PANEL_HOST:"127.0.0.1",PANEL_PORT:"39191",PANEL_DATA:directory,PANEL_KEY_FILE:join(directory,"key")},stdio:["ignore","pipe","inherit"]});
    let token="",id="";
    async function dest(path:string,body?:object,status=200){
      const r=await fetch(destination+"/api/"+path,{method:body?"POST":"GET",headers:{origin:destination,cookie:token,...body?{"Content-Type":"application/json"}:{}},
        body:body?JSON.stringify(body):undefined});
      token=r.headers.get("set-cookie")?.split(";")[0]??token;
      const result=await r.json();
      assert.equal(r.status,status,result.error??path);
      return result;
    }
    try{
      let output="";
      for await(const chunk of worker.stdout.iterator({destroyOnReturn:false})){
        output+=chunk;if(output.includes(destination))break;
      }
      assert.ok(output.includes(destination));
      const code=(await readFile(join(directory,"SETUP-CODE.txt"),"utf8")).match(/^Einrichtungscode: (\w+)$/m)?.[1];
      await dest("setup/account",{code,password});
      marker="destination installation";
      id=(await dest("terraria",{action:"install",name:"Destination",port:34378,edition:"tshock",exposure:"local"})).id;
      const volume=`terraria-${id}`;
      const checksum=async(v:string)=>(await docker("run","--rm","--network","none","-v",`${v}:/data:ro`,"node:24-alpine","sha256sum","/data/worlds/World.wld")).stdout.trim();
      async function ready(){
        const since=(await docker("inspect","--format","{{.State.StartedAt}}",volume)).stdout.trim();
        for(let i=0;i<180;i++){
          const logs=await docker("logs","--since",since,volume);
          if(logs.stdout.includes("Server started")){
            assert.ok(!/load failed|failed to load world/i.test(logs.stdout+logs.stderr));
            return;
          }
          await new Promise(resolve=>setTimeout(resolve,1000));
        }
        throw Error("Destination startup timeout");
      }
      await ready();
      await dest("terraria",{action:"stop",id});
      const original=await checksum(volume);
      assert.notEqual(original,await checksum(`terraria-${owner}`));
      marker="world transfer";
      const invitation=await remote("nodes",{action:"invite",name:"Destination",password});
      await dest("nodes/link",{action:"connect",origin:centralOrigin,code:invitation.code,servers:[id],password});
      const {transfer}=await request("nodes/world",{server:owner,password});
      await dest("nodes/world",{server:id,password,transfer});
      await dest("nodes/world",{server:id,password,transfer},400);
      assert.equal(await checksum(volume),await checksum(`terraria-${owner}`));
      marker="destination start after migration";
      await dest("terraria",{action:"start",id});
      await ready();
      await dest("terraria",{action:"stop",id});
      marker="destination rollback";
      const path=`my-servers/terraria/${id}/backups`;
      const backups=(await dest(path)).backups;
      assert.equal(backups.length,1);
      await dest(path,{action:"restore",id:backups[0].id});
      assert.equal(await checksum(volume),original);
      await dest(path,{action:"delete",id:backups[0].id});
      console.log("World transfer, checksum, single use, TShock restart and destination rollback OK");
    }finally{
      if(id){
        await dest("terraria",{action:"stop",id}).catch(()=>{});
        await dest("terraria",{action:"delete",id,confirm:"34378"}).catch(()=>{process.exitCode=1;});
      }
      if(worker.exitCode===null){const exited=once(worker,"exit");worker.kill();await exited;}
    }
  };
  await request("nodes/link",{action:"connect",password,code:invite.code,servers:[],origin:centralOrigin});
  await request("nodes/link",{action:"offer",port,password});
  for(let i=0;i<20;i++){
    const [host]=await remote("nodes");
    if(host.offer){
      assert.equal(host.offer.port,port);
      const body={id:host.id,plan:{name:"TShock Test",edition:"tshock",grant:host.offer.grant}};
      await remote("nodes/provision",{...body,plan:{...body.plan,exposure:"lan"}},400);
      await remote("nodes/provision",body);
      for(let j=0;j<240;j++){
        const [node]=await remote("nodes");
        if(node.job?.status==="done"){
          assert.equal(node.servers.length,1);
          await remote("nodes/provision",body,403);
          checkConsole=async()=>{
            const read=async()=> (await remote("nodes"))[0];
            async function waitFor(test:(host:Awaited<ReturnType<typeof read>>)=>boolean){
              for(let i=0;i<35;i++){
                const h=await read();
                if(test(h))return h;
                await new Promise(resolve=>setTimeout(resolve,1000));
              }
              throw Error("Console status timeout: "+marker);
            }
            assert.equal((await read()).frame,undefined);
            marker="read-only logs";
            await request("nodes/link",{action:"console",server:owner,commands:false,password});
            const first=await waitFor(h=>h.frame?.log.includes("Server started"));
            assert.deepEqual(first.frame.commands,[]);
            assert.ok(!/setup|\b\d{6,8}\b/i.test(first.frame.log));
            const cmd={id:host.id,server:owner,grant:first.frame.grant,command:"save"};
            await remote("nodes/console",cmd,403);
            marker="enable console";
            await request("nodes/link",{action:"console",server:owner,commands:true,password});
            const enabled=await waitFor(h=>h.frame?.commands.includes("save"));
            await remote("nodes/console",cmd,403);
            cmd.grant=enabled.frame.grant;
            await remote("nodes/console",{...cmd,command:"exit"},400);
            marker="remote save";
            const modified=async()=>Number((await docker("exec","terraria-"+owner,"stat","-c","%Y","/data/worlds/World.wld")).stdout.trim());
            const before=await modified();
            await remote("nodes/console",cmd);
            const done=await waitFor(h=>h.job.action==="console"&&h.job.status!=="sent"&&h.job.status!=="queued");
            assert.equal(done.job.status,"done");
            for(let i=0;i<15&&await modified()<=before;i++)await new Promise(resolve=>setTimeout(resolve,1000));
            assert.ok(await modified()>before,"World save not observed");
            marker="revoke console";
            await request("nodes/link",{action:"console",server:null,commands:false,password});
            await waitFor(h=>!h.frame);
            await remote("nodes/console",cmd,403);
            console.log("Remote logs, permissions, world save and revoke OK");
          };
          return node.servers[0].id;
        }
        assert.ok(["queued","sent"].includes(node.job?.status),node.job?.status);
        await new Promise(resolve=>setTimeout(resolve,1000));
      }
      break;
    }
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  throw Error("Remote installation timed out");
}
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
  owner=process.env.NODE_TSHOCK_LIVE==="1"?await provision():(await request("terraria",{action:"install",name:"TShock Test",port,exposure:"local",edition:"tshock"})).id;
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
  assert.ok(ports.includes(`127.0.0.1:${port}`),ports);
  assert.ok(!ports.includes("0.0.0.0:")&&!ports.includes("[::]:"),ports);
  const listed=await request("my-servers");
  const item=listed.list.find((entry:{owner:string})=>entry.owner===owner);
  assert.equal(item.kind,"terraria");assert.equal(item.edition,"tshock");assert.equal(item.game,"Terraria TShock");
  await checkConsole?.();
  marker="stop TShock";
  await request("terraria",{action:"stop",id:owner});
  assert.equal((await docker("inspect","--format","{{.State.Status}}",container)).stdout.trim(),"exited");
  if(process.env.NODE_WORLD_LIVE==="1")await checkMigration?.();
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
  if(controller?.exitCode===null){const exited=once(controller,"exit");controller.kill();await exited;}
  if(child.exitCode===null){const exited=once(child,"exit");child.kill();await exited;}
  if(owner){
    await docker("rm","-f",`terraria-${owner}`).catch(()=>{});
    await docker("volume","rm",`terraria-${owner}`).catch(()=>{});
  }
  await rm(root,{recursive:true,force:true});
}
