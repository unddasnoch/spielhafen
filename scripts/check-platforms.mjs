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
 await page.fill("[type=search]","Terraria");await page.click(".prepare");
 await page.fill("[name=draftName]","Hafen 23");await page.click("dialog .primary");
 await page.getByText(/Entwurf gespeichert/).waitFor();
  if(game){
    await page.keyboard.press("Escape");
    page.once("dialog",d=>d.accept());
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
  await p.click('.rail [href="#catalog"]');await p.fill("[type=search]","Terraria");await p.click(".prepare");
 await p.waitForSelector("[name=draftName]");assert.equal(await p.inputValue("[name=draftName]"),"Hafen 23");
 assert.equal(pin,new X509Certificate(read("keys","panel.crt")).fingerprint256);
  console.log("OK port collision, missing, replaced and read-only mounts, local TLS, setup TCP fixture, account, certificate & draft after recreation");
}catch(e){console.error(compose("logs","--tail","5").replace(/[a-f0-9]{64}/g,"[redacted]"));throw e}
finally{
 if(listener.listening)listener.close();
  await browser?.close();
  compose("down");
  game?.cleanup();
 for(const vol of docker("volume","ls","-q","--filter",`label=com.docker.compose.project=${project}`).split("\n")){
  if([project+"_data",project+"_keys"].includes(vol))docker("volume","rm",vol)
 }
}
