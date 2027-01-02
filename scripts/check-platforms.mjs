import {execFileSync} from "node:child_process";
import {randomUUID,X509Certificate} from "node:crypto";
import {createRequire} from "node:module";
import {createServer} from "node:net";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const game=process.env.SH_OPENMP==="1"?await import("./platform-game.mjs"):null;
const meta=JSON.parse(readFileSync("deploy/platforms.json"));
if(process.env.SH_TEST_IMAGE){
 assert.match(process.env.SH_TEST_IMAGE,/^spielhafen-v2:[a-z0-9-]+$/);
 meta.previewImage=process.env.SH_TEST_IMAGE;
}
let initial=process.env.SH_UPGRADE_20==="1";
const docker=(...args)=>execFileSync("docker",args,{timeout:90000,encoding:"utf8",input:args[0]==="compose"&&(initial||process.env.SH_TEST_IMAGE)?JSON.stringify({services:{panel:{image:initial?"ghcr.io/unddasnoch/spielhafen@sha256:a14e1017695b16d0408bbad9945d353fcd3636f644233162c6ce745d38fa588a":meta.previewImage}}}):undefined,stdio:["pipe","pipe","pipe"]}).trim();
const project="sh23-"+randomUUID(),socket="/var/run/docker.sock";
const local=(...args)=>docker("run","--rm","--network","none",...args);
process.env.DOCKER_GID=local("-v",`${socket}:${socket}:ro`,"node:24-alpine","stat","-c","%g",socket);
const compose=(...args)=>docker("compose","-p",project,"-f","deploy/compose.v2.yml",...(initial||process.env.SH_TEST_IMAGE?["-f","-"]:[]),...(game&&existsSync(game.override)?["-f",game.override]:[]),...args);
const listener=createServer();
await new Promise(r=>listener.listen(0,"127.0.0.1",r));
const port=listener.address().port,url=`https://127.0.0.1:${port}`;
process.env.PANEL_HTTPS_PORT=String(port);process.env.PANEL_IP="127.0.0.1";
const read=(vol,path)=>local("-v",`${project}_${vol}:/read:ro`,"node:24-alpine","cat","/read/"+path);
let browser;
function testGame(){
 const data=project+"_data";
 assert.equal(docker("volume","inspect","--format",'{{index .Labels "com.docker.compose.project"}}',data),project);
 const row=local("-v",`${data}:/data:ro`,"node:24-alpine","node","-e",`
 const file="/data/games/panel.db";
 if(!require("node:fs").existsSync(file))process.exit(0);
 const db=new (require("node:sqlite").DatabaseSync)(file,{readOnly:true});
 const games=JSON.parse(db.prepare("SELECT v FROM settings WHERE k='openmp'").get()?.v??"[]");
 for(const {name,owner,container} of games)if(name===${JSON.stringify(project)})console.log(JSON.stringify({owner,container}));`);
 if(!row)return;
 const {owner,container}=JSON.parse(row);
 assert.match(owner,/^[0-9a-f-]{36}$/);assert.match(container,/^[0-9a-f]{64}$/);
 const volume="omp-"+owner,label="local.gameserverpanel.openmp";
 const [c]=JSON.parse(docker("container","inspect",container));
 assert.equal(c.Config.Labels[label],owner);
 assert(c.Mounts.some(m=>m.Name===volume));
 assert.equal(JSON.parse(docker("volume","inspect",volume))[0].Labels[label],owner);
 docker("rm","-f",container);
 docker("volume","rm",volume);
 for(const name of docker("volume","ls","-q","--filter",`label=${label}=${owner}`).split("\n")){
  if(name.startsWith("spielhafen-backup-openmp-"+owner+"-")&&/^[a-f0-9-]{36}$/.test(name.slice(-36)))docker("volume","rm",name);
 }
}
try{
 if(game)await game.provision(project);
 compose("config","--quiet");
 assert.throws(()=>compose("up","-d","--pull","never"),e=>/bind|allocated|ports are not available/i.test(e.stderr));
 await new Promise(r=>listener.close(r));
 compose("up","-d","--pull","never");
 const args=["-v",`${socket}:${socket}:ro`,"-e","PANEL_PREVIEW=1","-e","PANEL_ORIGIN="+url,meta.previewImage];
 assert.throws(()=>local(...args),e=>e.stderr.includes("missing_mount_/data"));
 assert.throws(()=>local("-v",`${project}_data:/data:ro`,"-v",`${project}_keys:/keys:ro`,...args),e=>e.stderr.includes("volume_not_writable"));
 const pin=new X509Certificate(read("keys","panel.crt")).fingerprint256;
 browser=await chromium.launch({channel:"chrome"});
 const page=await browser.newPage({ignoreHTTPSErrors:true,locale:"de",viewport:{width:390,height:844}});
 page.setDefaultTimeout(15000);
 await page.goto(url);
 await page.waitForSelector("[name=setupCode]");
 const secret=read("data","setup-code.txt");assert.equal(secret.length,64);
 assert(!compose("logs").includes(secret));
 await page.fill("[name=setupCode]",secret);await page.fill("[name=user]","Pruefung");
 await page.fill("[name=password]","temporary-check-only");
 const next=()=>page.click(".wizard .primary");
 for(let step=1;step<=5;step++){await page.waitForSelector(`progress[value="${step}"]`);await next()}
 await page.waitForSelector(".catalog-grid");
 if(process.env.SH_GAMES){
  const api=body=>page.evaluate(async body=>{
   const r=await fetch("/api/v2/games",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":sessionStorage.getItem("panel-csrf")},body:JSON.stringify(body)});
   return {status:r.status,...await r.json()};
  },body);
  assert.deepEqual(await api({operation:"list"}),{status:200,list:[]});
  assert.equal((await api({operation:"exec"})).status,400);
  if(process.env.SH_VERSIONS){
   const versions=await api({operation:"versions",game:"minecraft",variant:"vanilla"});
   assert(versions.versions?.length>1,"Minecraft versions");
   const plan=await api({operation:"prepare",game:"minecraft",variant:"vanilla",name:"Versionstest",port:25565,heap:2048,version:versions.versions[0],exposure:"local"});
   assert.equal(plan.version,versions.versions[0]);
   assert.equal(plan.terms.length,1);
   assert.equal((await api({operation:"install",ticket:plan.ticket,accepted:[],values:{}})).status,400);
   console.log("OK Minecraft version and EULA review, rejected without consent");
  }
  await page.fill("[type=search]","open.mp");await page.click(".prepare");
  assert.equal(await page.getByText("Entwurf speichern").count(),0);
  await page.fill("[name=draftName]",project);
  await page.fill("[name=gamePort]",String(port));
  await page.getByRole("switch",{name:"Zusätzlich playit.gg vorbereiten"}).click();
  const password=randomUUID().replaceAll("-","");
  await page.locator("dialog label").filter({hasText:"RCON-Passwort"}).locator("input").fill(password);
  const submit=async()=>{
   const response=page.waitForResponse(r=>r.url().endsWith("/games")&&["prepare","install"].includes(r.request().postDataJSON().operation),{timeout:420000});
   await page.click("dialog .primary");
   const r=await response;
   if(!r.ok())throw Error("games "+r.status()+" "+(await r.json()).error);
  };
  await submit();
  if(process.env.SH_GAMES==="live"){
   await submit();
   const {list}=await api({operation:"list"});
   assert.equal(list.length,1);assert.equal(list[0].name,project);
   const target={game:"openmp",id:list[0].owner};
   assert.equal(list[0].state,"stopped");
   const detail=section=>api({...target,operation:"details",section});
   const files=await detail("files");
   assert(files.entries?.length,"file list");
   const config=await detail("config");
   assert(config.configs?.length,"configuration");
   assert(!JSON.stringify(config).includes(password)&&!JSON.stringify(list).includes(password));
   const current=config.configs.find(c=>c.options.some(o=>o.key.join(".")==="max_players"));
   assert(current);
   const edit={...target,operation:"config",path:current.path,hash:current.hash,changes:{max_players:"27"}};
   assert.equal((await api(edit)).status,200);
   assert.equal((await api(edit)).status,400);
   assert.equal((await detail("config")).configs.find(c=>c.path===current.path).values.max_players,"27");
   assert.equal((await api({...target,operation:"resources",cpuCores:1.5,memoryMiB:768,autoRestart:false})).status,200);
   assert.equal((await detail("config")).limits.memoryMiB,768);
   const relay=await api({...target,operation:"relay",port,protocol:"udp",action:"add",address:"hafen-test.playit.gg:41000"});
   assert.equal(relay.status,200);
   assert(list[0].exposure==="playit");
   const after=await api({operation:"list"});
   assert(after.list[0].exposure==="playit"&&after.list[0].relay[0].addresses.includes("hafen-test.playit.gg:41000"));
   assert.equal((await api({...target,operation:"relay",port,protocol:"tcp",action:"add",address:"other.playit.gg:41000"})).status,400);
   assert.equal((await api({...target,operation:"relay",port,protocol:"udp",action:"add",address:"localhost:41000"})).status,400);
   assert.equal((await api({...target,operation:"relay",port,protocol:"udp",action:"remove",address:"hafen-test.playit.gg:41000"})).status,200);
   assert.equal((await api({operation:"list"})).list[0].relay.length,0);
   const interval=await api({...target,operation:"schedule",schedule:{type:"interval",minutes:60},action:"restart"});
   assert.equal(interval.tasks?.length,1);
   assert.equal((await api({...target,operation:"task",task:interval.tasks[0].id,action:"disable"})).tasks[0].enabled,false);
   assert.equal((await api({...target,operation:"task",task:interval.tasks[0].id,action:"enable"})).tasks[0].enabled,true);
   const daily=await api({...target,operation:"schedule",schedule:{type:"daily",time:"04:30",days:[1,3,5]},action:"command",command:"say backup"});
   assert.equal(daily.tasks.length,2);
   for(const item of daily.tasks)assert.equal((await api({...target,operation:"task",task:item.id,action:"delete"})).tasks.length,item===daily.tasks[0]?1:0);
   console.log("OK playit mappings and recurring schedules with pause and deletion");
   const copy=await api({...target,operation:"backup"});
   assert.equal(copy.backups?.length,1);
   assert.equal((await api({...target,operation:"restore",backup:copy.backups[0].id})).backups?.length,2);
   console.log("OK files, configuration, schedule, backup, restore with safety copy");
   for(const action of ["start","restart","stop"])assert.equal((await api({...target,operation:"control",action})).status,200);
   await page.goto(url+"#servers");await page.locator(".server-cards").getByText(project,{exact:true}).first().waitFor();
   await page.click('.server-cards article>button[aria-label^="Details und Einstellungen"]');
   const sections=page.locator(".server-cards article nav select");
   await sections.selectOption("network");
   await page.locator(".relay-editor").waitFor();
   await sections.selectOption("schedules");
   await page.locator(".game-actions select").first().selectOption("daily");
   assert.equal(await page.locator(".game-actions input[name=days]:checked").count(),7);
   console.log("OK managed network mappings and schedule controls in browser");
   await page.goto(url+"#servers");await page.locator(".server-cards").getByText(project,{exact:true}).first().waitFor();
   await page.click('.rail [href="#catalog"]');
  }else{
   page.once("dialog",d=>d.accept());await page.keyboard.press("Escape");
  }
  console.log("OK game workflow",process.env.SH_GAMES);
 }
 if(!process.env.SH_UPGRADE_20)await page.click('.rail [href="#drafts"]');
 await page.fill("[type=search]","Terraria");await page.click(".prepare");
 await page.fill("[name=draftName]","Hafen 23");await page.click("dialog .primary");
 await page.getByText(/Entwurf gespeichert/).waitFor();
  if(game){
    await page.keyboard.press("Escape");
    page.once("dialog",d=>d.accept());
    await page.click('.rail [href="#catalog"]');
    await page.getByText("Testserver anlegen",{exact:true}).click();
    await page.getByText("open.mp · Offline",{exact:true}).first().waitFor();
    await page.waitForSelector('[data-state=running]');
    game.query();
    game.restart();
    game.query();
  }
  await page.close();
  compose("down");
  initial=false;
  const relay=process.env.SH_RELAY_FIXTURE==="1";
  if(relay){
    assert(!game);
    const data=project+"_data";
    assert.equal(docker("volume","inspect","--format",'{{index .Labels "com.docker.compose.project"}}',data),project);
    local("--user","1000:1000","-v",`${data}:/data`,"node:24-alpine","node","-e",`
      const db=new (require("node:sqlite").DatabaseSync)("/data/generation-0/panel.db");
      if(db.prepare("SELECT count(*) n FROM servers").get().n!==0)throw Error("Not empty");
      const id=require("node:crypto").randomUUID();
      db.exec("PRAGMA foreign_keys=ON; BEGIN IMMEDIATE");
      db.prepare("INSERT INTO servers VALUES(?,'local','valheim',?)").run(id,JSON.stringify({name:"Testinsel",owner:id,port:2456,exposure:"playit"}));
      db.prepare("INSERT INTO containers VALUES(?,'local',?)").run(id,"test-"+id);
      db.prepare("INSERT INTO storage VALUES(?,'local',?)").run(id,"test-"+id);
      db.exec("COMMIT");db.close()`);
  }
  for(const [kept,missing] of [["keys","data"],["data","keys"]]){
    assert.throws(()=>local("-v",`${project}_${kept}:/${kept}`,"-v",`/${missing}`,...args),
      e=>e.stderr?.includes("restore_matching_key_and_data_volumes"));
  }
  compose("up","-d","--pull","never");
  const p=await browser.newPage({ignoreHTTPSErrors:true,locale:"en"});
 p.setDefaultTimeout(15000);
  await p.goto(url);await p.fill("[name=login]","Pruefung");await p.fill("[name=password]","temporary-check-only");await p.click(".inventory-login button");
  if(process.env.SH_GAMES==="live"){
    await p.click('.rail [href="#servers"]');
    await p.locator(".server-cards").getByText(project,{exact:true}).first().waitFor();
    console.log("OK game after panel recreation");
  }
  if(relay){
    const editor=async()=>{
      await p.click(".server-cards article>button");
      const menu=p.locator("article nav select");
      if(await menu.isVisible())await menu.selectOption("network");
      else await p.getByRole("button",{name:"Network",exact:true}).click();
      await p.click(".relay-editor summary");
    };
    await editor();
    for(const [port,address] of [["2456/udp","one.example.org:41000"],["2457/udp","two.example.org:41001"]]){
      await p.selectOption(".relay-editor select",port);
      await p.fill("[name=relayAddress]",address);
      await p.click(".relay-editor form button");
      await p.locator(".join-line code").filter({hasText:address}).waitFor();
    }
    await p.goto("about:blank");
    compose("restart","panel");
    await p.goto(url+"#servers");
    await p.locator(".join-line code").filter({hasText:"two.example.org:41001"}).waitFor();
    assert.equal(await p.locator(".join-line").count(),4);
    await editor();
    p.once("dialog",d=>d.accept());
    await p.locator(".relay-editor p").filter({hasText:"one.example.org"}).locator("button").click();
    await p.locator(".join-line code").filter({hasText:"one.example.org"}).waitFor({state:"detached"});
    assert.equal(await p.locator(".join-line").count(),3);
    console.log("OK HTTPS + SSE: two saved mappings, restart, single removal; isolated inventory fixture");
  }
  if(game){
    await p.getByText("open.mp · Offline",{exact:true}).first().waitFor();
    await p.waitForSelector('[data-state=running]');
    game.query();
    console.log("OK created by owner via HTTPS, UDP before and after restart, live card after panel recreation");
  }
  await p.click('.rail [href="#drafts"]');await p.fill("[type=search]","Terraria");await p.click(".prepare");
 await p.waitForSelector("[name=draftName]");assert.equal(await p.inputValue("[name=draftName]"),"Hafen 23");
 assert.equal(pin,new X509Certificate(read("keys","panel.crt")).fingerprint256);
  console.log("OK port collision, missing, replaced and read-only mounts, local TLS, setup TCP fixture, account, certificate & draft after recreation");
}catch(e){console.error(compose("logs","--tail","5").replace(/[a-f0-9]{64}/g,"[redacted]"));throw e}
finally{
 if(listener.listening)listener.close();
  await browser?.close();
  compose("down");
  game?.cleanup();
 if(process.env.SH_GAMES==="live")testGame();
 for(const vol of docker("volume","ls","-q","--filter",`label=com.docker.compose.project=${project}`).split("\n")){
  if([project+"_data",project+"_keys"].includes(vol))docker("volume","rm",vol)
 }
}
