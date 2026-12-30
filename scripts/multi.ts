import { spawn,execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { ping,type Instance } from "../packages/docker/paper.ts";
const root=resolve("data/stage3-test");
const mode=process.argv[2];
const origin="http://127.0.0.1:31989";
const secret=root+"/test-session";
if(mode==="create"){
  assert.ok(process.env.TEST_EULA_REVISION);
  assert.ok(!existsSync(secret));
  assert.ok(!existsSync(root+"/panel.db"));
}
mkdirSync(root,{recursive:true});
let cookie=existsSync(secret)?readFileSync(secret,"utf8"):"";
if(mode==="legacy"){
  const db=new DatabaseSync(root+"/panel.db");
  const list=JSON.parse(String(db.prepare("SELECT v FROM settings WHERE k='servers'").get()?.v));
  assert.equal(list[1].name,"Test B");
  delete list[1].console;
  db.prepare("UPDATE settings SET v=? WHERE k='servers'").run(JSON.stringify(list));
  db.close();
}
const server=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_DATA:root,PANEL_PORT:"31989"},stdio:["ignore","pipe","inherit"]});
let output="";
async function api(path:string,body?:object,status=200){
  const res=await fetch(`${origin}/api/${path}`,{method:body?"POST":"GET",headers:{origin,cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
  const json=await res.json() as any;
  assert.equal(res.status,status,JSON.stringify(json).slice(0,200));
  if(res.headers.has("set-cookie")){
    cookie=res.headers.get("set-cookie")!.split(";")[0];
    writeFileSync(secret,cookie,{mode:0o600});
  }
  return json;
}
const all=async():Promise<Instance[]> =>(await api("status")).servers;
const manage=(i:Instance,body:object,code=200)=>api(i.owner+"/manage",body,code);
const read=(i:Instance)=>api(i.owner+"/files");
const control=(i:Instance,action:string)=>api("action",{action,id:i.owner});
async function online(i:Instance){
  for(let n=0;n<65;n++){
    const result=await ping(i.port).catch(()=>null);
    if(result){console.log(i.name,i.port,result);return;}
    await delay(2000);
  }
  throw Error("Keine Antwort: "+i.name);
}
try{
  for await (const chunk of server.stdout.iterator({destroyOnReturn:false})){
    output+=chunk;if(output.includes(origin))break;
  }
  assert.ok(output.includes(origin));
  if(mode==="create"){
    const code=readFileSync(resolve(root,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1];
    assert.ok(code);
    await api("login",{code,password:randomBytes(24).toString("hex")});
    await api("contact",{contact:"bad"},400);
    const contact=process.env.PAPER_CONTACT;
    await api("contact",{contact});
    assert.equal((await api("status")).contact,contact);
    for(const [name,version] of [["Test A","26.2"],["Test B","26.3"]]){
      await api("action",{action:"prepare"});
      const {revision}=(await api("status")).draft;
      assert.equal(revision,process.env.TEST_EULA_REVISION);
      await api("action",{action:"accept",revision});
      await api("action",{action:"install",name,revision,heap:2048,version});
    }
    const list=await all();
    assert.equal(list.length,2);
    assert.notEqual(list[0].port,list[1].port);
    await Promise.all(list.map(online));
  }
  const [a,b]=await all();
  if(mode==="backups"){
    await control(a,"stop");
    await control(b,"stop");
    const path=a.owner+"/backups";
    await api(path,{action:"schedule",hours:1,keep:2});
    await api(path,{action:"schedule",hours:1,keep:0},400);
    await api(path,{action:"manual"});
    let result=await api(path);
    assert.equal(result.backups[0].reason,"manual");
    const first=result.backups[0].name;
    await api(b.owner+"/backups",{action:"rollback",name:first},400);
    console.log("Manuell, Limit und fremde Sicherung OK");
    const config={action:"edit",name:a.name,heap:a.heap,port:25589,version:"26.2",hash:(await read(a)).hash,
      changes:{motd:"Bleibt nach Upgrade","max-players":"16"},start:false};
    await manage(a,config);
    const db=new DatabaseSync(root+"/panel.db");
    db.prepare("UPDATE settings SET v=? WHERE k=?").run(JSON.stringify({...result.policy,due:Date.now()-1}),"policy:"+a.owner);
    db.close();
    for(let n=0;n<40;n++){
      result=await api(path);
      if(result.backups[0].reason==="scheduled")break;
      await delay(1000);
    }
    assert.equal(result.backups[0].reason,"scheduled");
    await api(path,{action:"schedule",hours:0,keep:2});
    console.log("Fällige Sicherung OK");
    const body={...config,version:"26.3",changes:{},hash:(await read(a)).hash};
    let upgrade=await manage(a,body);
    if(upgrade.conflicts){
      console.log("Konflikte",upgrade.conflicts.map((c:any)=>c.key));
      const choices=Object.fromEntries(upgrade.conflicts.map((c:any)=>[c.id,"mine"]));
      upgrade=await manage(a,{...body,ticket:upgrade.ticket,choices});
    }
    assert.ok(upgrade.ok);
    result=await api(path);
    assert.equal(result.backups.length,2);
    assert.equal(result.backups[0].reason,"upgrade");
    assert.ok(!result.backups.some((v:any)=>v.name===first));
    const f=await read(a);
    assert.equal(f.values.motd,"Bleibt nach Upgrade");
    assert.equal(f.values["max-players"],"16");
    const updated=(await all())[0];
    await control(updated,"start");await online(updated);
    assert.equal(await ping(updated.port),"Paper 26.3");
    console.log("Merge, Upgrade, Aufbewahrung OK");
  }
  if(mode==="restore"){
    const path=a.owner+"/backups";
    const saved=(await api(path)).backups.find((v:any)=>v.reason==="upgrade");
    assert.ok(saved);
    await api(path,{action:"rollback",name:saved.name},400);
    await control(a,"stop");
    const world=()=>execFileSync("docker",["run","--rm","--network","none","-v",`panel-${a.owner}:/game:ro`,
      "node:24-alpine","sh","-ec","cd /game; find world -type f -exec sha256sum {} + | sort"],{encoding:"utf8"});
    const before=world();
    assert.ok(before.includes("level.dat"));
    await api(path,{action:"rollback",name:saved.name});
    assert.equal(world(),before);
    assert.equal((await all())[0].release.version,"26.2");
    assert.equal((await read(a)).values.motd,"Bleibt nach Upgrade");
    await api("action",{action:"start",id:a.owner},400);
    console.log("Rollback: Welt identisch, Schutz vor Downgrade OK");
    await api(path,{action:"clone",name:saved.name});
    const copy=(await all())[2];
    assert.notEqual(copy.owner,a.owner);
    await control(copy,"start");await online(copy);
    assert.equal(await ping(copy.port),"Paper 26.2");
    await api(copy.owner+"/backups",{action:"manual"});
    await online(copy);
    await control(copy,"stop");
    await manage(copy,{action:"delete",confirm:copy.name});
    console.log("Getrennte Weltkopie, Live-Sicherung und Neustart OK");
  }
  if(mode==="legacy"){
    await control(b,"restart");
    const updated=(await all())[1];
    assert.ok(updated.console&&updated.container!==b.container&&updated.owner===b.owner);
    await online(updated);
    assert.deepEqual((await api(b.owner+"/players",{})).names,[]);
    console.log("Recreation with volume retained OK");
  }
  if(mode==="verify"){
    const versions=await api("versions");
    console.log("Versionen",versions.slice(0,4));
    assert.ok(versions.includes(a.release.version));
    const f=await read(a);
    assert.equal(f.values.difficulty,"normal");
    assert.equal(f.values.motd,"Grüße");
    assert.ok((await api(a.owner+"/live")).log.includes("Done ("));
    console.log("Formular, UTF-8 und Log OK");
    assert.deepEqual((await api(b.owner+"/players",{})).names,[]);
    await control(a,"stop");
    const docker=(...args:string[])=>execFileSync("docker",args,{encoding:"utf8"});
    docker("run","--rm","--user","1000:1000","--network","none","-v",`panel-${a.owner}:/game`,"node:24-alpine","node","-e",
      'require("fs").appendFileSync("/game/server.properties","\\n# test-after-start\\n")');
    await control(a,"start");await online(a);
    await control(a,"restart");await online(a);
    await control(a,"stop");
    const result=docker("run","--rm","--network","none","-v",`panel-${a.owner}:/game:ro`,"node:24-alpine","grep","-E","test-after-start|x-unknown","/game/server.properties");
    assert.ok(result.includes("# test-after-start")&&result.includes("x-unknown=hello"));
    await manage(a,{action:"delete",confirm:"wrong"},400);
    await online(b);
    console.log("Kommentare nach Neustart, Spielerabfrage, Löschschutz OK");
  }
  if(mode==="cleanup"){
    for(const i of [a,b]){
      assert.match(i.name,/^Test [AB]( neu)?$/);
      assert.equal(i.console,true);
      await control(i,"stop");
      await manage(i,{action:"delete",confirm:i.name});
      console.log(i.name,"gelöscht");
    }
    assert.equal((await all()).length,0);
  }
  if(mode==="kick"||mode==="ban"){
    const player=process.argv[3];
    const live=await api(b.owner+"/live");
    console.log(b.name,live.cpu,live.memory,live.ping);
    assert.ok(live.ping.names.includes(player));
    await manage(b,{action:"player",command:mode,player});
    try{
      await delay(6500);
      const after=await api(b.owner+"/live");
      console.log(after.log.slice(-350));
      assert.ok(!after.ping.names.includes(player));
      if(mode==="ban")assert.ok((await read(b)).bans.includes(player));
    }finally{
      if(mode==="ban"){
        await manage(b,{action:"player",command:"pardon",player});
        await delay(900);
        assert.ok(!(await read(b)).bans.includes(player));
        console.log("Entbannt");
      }
    }
  }
  if(mode==="edit"){
    const config={action:"edit",name:"Test A neu",heap:2304,port:25579,version:"26.2",hash:(await read(a)).hash,changes:{},start:false};
    await manage(a,config,400);
    await control(a,"stop");
    await assert.rejects(ping(a.port));
    await online(b);
    const docker=(...args:string[])=>execFileSync("docker",args,{encoding:"utf8"});
    docker("run","--rm","--user","1000:1000","--network","none","-v",`panel-${a.owner}:/game`,"node:24-alpine","node","-e",
      'require("fs").appendFileSync("/game/server.properties","\\n# panel-test\\nx-unknown=hello\\n")');
    config.hash=(await read(a)).hash;
    await manage(a,{...config,version:"26.1.2"},400);
    await manage(a,{...config,port:b.port},400);
    await manage(a,{...config,changes:{"max-players":"0"}},400);
    await manage(a,{...config,changes:{"online-mode":"false"}},400);
    await manage(a,{...config,changes:{"motd":"Grüße","max-players":"14","difficulty":"hard","allow-flight":"true",
      "view-distance":"7","rate-limit":"500","op-permission-level":"3"}});
    const updated=(await all())[0];
    assert.equal(updated.name,config.name);
    assert.equal(updated.heap,config.heap);
    assert.equal(updated.port,config.port);
    const f=await read(updated);
    assert.equal(f.values.motd,"Grüße");
    assert.equal(f.values["max-players"],"14");
    assert.equal(f.values.difficulty,"hard");
    assert.equal(f.values["allow-flight"],"true");
    const saved=docker("run","--rm","--network","none","-v",`panel-${a.owner}:/game:ro`,"node:24-alpine","grep","-A1","# panel-test","/game/server.properties");
    assert.ok(saved.includes("x-unknown=hello"));
    console.log("Edit lock, port conflicts, downgrade protection, name, RAM, forms, comments OK");
    await manage(updated,{...config,hash:f.hash,version:"26.3",start:true});
    const next=(await all())[0];
    assert.ok(next.backup);
    console.log("Backup",next.backup,docker("run","--rm","--network","none","-v",`${next.backup}:/backup:ro`,"node:24-alpine","du","-sh","/backup"));
    await online(next);
    assert.equal(await ping(next.port),"Paper 26.3");
    await online(b);
    console.log("Upgrade and independent start OK");
  }
  if(mode==="players"){
    const player="Notch";
    assert.deepEqual((await api(b.owner+"/players",{})).names,[]);
    console.log("Offline-Test: Niemand online");
    for(const invalid of ["","bad\nstop","Test Name","01234567890123456","@a"]){
      const {error}=await manage(b,{action:"player",command:"op",player:invalid},400);
      assert.match(error,/Ungültiger Spielername/);
    }
    for(const [command,key,want] of [["on","white-list",true],["add","whitelist",true],["remove","whitelist",false],
      ["off","white-list",false],["op","ops",true],["deop","ops",false],["ban","bans",true],["pardon","bans",false]] as const){
      await manage(b,{action:"player",command,player});
      let ok=false;
      for(let n=0;n<6;n++){
        await delay(800);
        const f=await read(b);
        ok=key==="white-list"?f.values[key]===String(want):f[key].includes(player)===want;
        if(ok)break;
      }
      if(!ok)console.log((await api(b.owner+"/live")).log.slice(-600));
      assert.ok(ok,command);
      console.log(command,"OK");
    }
  }
  if(mode==="inspect"){
    for(const i of [a,b]){
      const live=await api(i.owner+"/live");
      console.log(i.name,i.port,live.cpu,live.memory,live.ping,live.log.slice(-600));
      console.log((await read(i)).values);
    }
  }
}finally{
  server.kill();
  if(server.exitCode===null&&!server.signalCode)await once(server,"exit");
}
if(mode==="cleanup"){
  unlinkSync(secret);
  unlinkSync(root+"/panel.db");
}
