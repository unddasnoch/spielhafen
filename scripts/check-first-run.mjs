import {build} from "esbuild";
import {createRequire} from "node:module";
import {execFileSync,spawn} from "node:child_process";
import {discardTerraria,terrariaOverview,terrariaControl} from "../packages/docker/terraria.ts";
import {setTimeout as delay} from "node:timers/promises";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {createServer} from "node:net";
import {once} from "node:events";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";

const {chromium}=createRequire(import.meta.url)("playwright-core");
const live=process.argv.includes("--terraria-live");
const edition=process.argv.find(a=>a.startsWith("--edition="))?.slice(10)??"vanilla";
assert(["vanilla","tmodloader","tshock"].includes(edition));
const game=edition==="vanilla"?"terraria":`terraria-${edition}`;
const upgrade=process.argv.includes("--upgrade");
if(upgrade)assert(live&&edition!=="vanilla");
const prior=edition==="tshock"?"6.1.0":"2026.10.3.0";
const releases=`https://api.github.com/repos/${edition==="tshock"?"Pryaxis/TShock":"tModLoader/tModLoader"}/releases/`;
const preload=`const original=globalThis.fetch;
globalThis.fetch=(url,options)=>{
  if(url==="${releases}latest"){
    globalThis.fetch=original;
    return original("${releases}tags/v${prior}",options);
  }
  return original(url,options);
};`;
function docker(...args){
  try{return execFileSync("docker",args,{encoding:"utf8",timeout:20000,maxBuffer:16*1024*1024,stdio:"pipe"}).trim();}
  catch{throw Error(`Docker test operation failed: ${args[0]}`);}
}
if(live){
  assert(!process.env.PANEL_STORAGE_ROOT);
  assert(!docker("image","ls","-q",`spielhafen-${game}:1`),"Use a test engine without an existing Terraria image");
}
const {outputFiles}=await build({entryPoints:["apps/panel/web/main.tsx"],bundle:true,minify:true,write:false,outfile:"app.js"});
const browser=await chromium.launch({channel:"chrome"});
try{for(const lang of ["de","en"]){
  const tmp=await mkdtemp(join(tmpdir(),"first-run-"));
  const probe=createServer().listen(0,"127.0.0.1");
  await once(probe,"listening");
  const port=probe.address().port,base=`http://127.0.0.1:${port}`;
  probe.close();await once(probe,"close");
  let proc,output="";
  async function start(){
    const args=upgrade?["--import","data:text/javascript,"+encodeURIComponent(preload)]:[];
    proc=spawn(process.execPath,[...args,"apps/panel/api/server.ts"],{env:{...process.env,PANEL_DATA:tmp,PANEL_KEY_FILE:join(tmp,"key"),PANEL_HOST:"127.0.0.1",PANEL_PORT:String(port),PANEL_SKIP_NET_CHECKS:"1",PANEL_SKIP_NETWORK_METRICS:"1"},stdio:["ignore","pipe","pipe"]});
    let text="";
    proc.stderr.on("data",chunk=>output+=chunk);
    for await(const chunk of proc.stdout.iterator({destroyOnReturn:false})){
      output+=chunk;text+=chunk;
      if(text.includes(base))return;
    }
    throw Error("Panel startup failed");
  }
  async function stop(){if(proc?.exitCode===null){const exited=once(proc,"exit");proc.kill();await exited;}}
  try{
    await start();
    const code=(await readFile(join(tmp,"SETUP-CODE.txt"),"utf8")).match(/^Einrichtungscode: (\w+)$/m)[1];
    const password=randomUUID();
    const page=await browser.newPage();
    page.setDefaultTimeout(6000);
    await page.route("**/app.*",route=>{
      const path=new URL(route.request().url()).pathname;
      const asset=outputFiles.find(f=>f.path.replaceAll("\\","/").endsWith(path));
      return asset?route.fulfill({body:Buffer.from(asset.contents),contentType:path.endsWith(".js")?"application/javascript":"text/css"}):route.continue();
    });
    const widths=[360,390,768,1024,1366,1920,2560];
    async function fit(){
      for(const width of widths){
        await page.setViewportSize({width,height:900});
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${lang} ${width}`);
      }
    }
    await page.goto(base+(lang==="de"?`/#setup=${code}`:"/"));
    await page.locator(`.first-languages [lang=${lang}]`).click();
    assert(!page.url().includes(code));
    if(lang==="en")await page.locator('[autocomplete="one-time-code"]').fill(code);
    await page.locator(".first-account .state-good").waitFor();
    await fit();
    await page.locator("#new-admin").fill(password);
    await page.locator("#repeat-admin").fill("mismatch");
    const submit=page.locator('.first-account [type="submit"]');
    assert(await submit.isDisabled());
    await page.locator('[aria-controls="new-admin"]').click();
    assert.equal(await page.locator("#repeat-admin").getAttribute("type"),"password");
    await page.locator("#repeat-admin").fill(password);
    await submit.click();
    await page.locator(".first-cards").waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"),lang);
    assert(await page.locator('.first-cards input[value=local]').isChecked());
    for(const mode of ["local","vpn","relay","fleet","cgnat"]){
      await page.locator(`.first-cards input[value=${mode}]`).check();
      await fit();
    }
    await page.locator(".first-preview button").click();
    const host=page.locator('.wizard-box input').first();
    const saved=page.waitForResponse(r=>r.url().endsWith("/setup/draft")&&r.request().postData()?.includes("vps.example.org")&&r.ok());
    await host.fill("vps.example.org");await saved;
    await page.reload();assert.equal(await host.inputValue(),"vps.example.org");
    await stop();await start();await page.reload();
    await page.locator(".login,.wizard-box").first().waitFor();
    if(await page.locator(".login").count()){
      await page.locator('[name="password"]').fill(password);
      await page.locator(".login form button").first().click();
    }
    assert.equal(await host.inputValue(),"vps.example.org");
    await page.locator(".wizard>.section-actions button").first().click();
    for(const mode of ["vpn","relay","fleet","cgnat"]){
      await page.locator(`.first-cards input[value=${mode}]`).check();
      await page.locator(".first-preview button").click();
      const actions=page.locator(".wizard>.section-actions button");
      await actions.last().click();
      await page.locator(".wizard-footer button").last().and(page.locator(":enabled")).waitFor();
      await page.locator(".check-report").waitFor();
      await page.locator(".wizard-footer button").first().click();
      await actions.first().click();
    }
    await page.locator('.first-cards input[value=local]').check();
    await page.locator(".first-preview button").click();
    await page.route("**/api/setup/check?*",async route=>{
      const response=await route.fetch(),json=await response.json();
      json.blocker=true;
      json.missing.push({id:"docker",need:"required",status:"missing",title:"Test: Docker offline",detail:"Test"});
      await route.fulfill({response,json});
    },{times:1});
    await page.locator(".wizard>.section-actions button").last().click();
    await page.getByText("Test: Docker offline").first().waitFor();
    await page.locator(".wizard-footer button").last().click();
    const retry=page.locator(".wizard-success .wizard-actions button");
    await retry.first().waitFor();
    assert.equal(await retry.count(),1);
    await retry.first().click();
    await page.locator(".wizard-footer button").last().click();
    await page.locator(".wizard-success").waitFor();
    assert.equal(await page.locator(".wizard-success button").count()>=2,true);
    await page.locator(".wizard-success .wizard-actions button").first().click();
    const welcome=page.locator(".welcome-panel");
    await welcome.waitFor();
    await welcome.locator(".welcome-actions button").nth(1).waitFor();
    assert.equal(await page.locator(".live-dash,.harbor,.shortcuts").count(),0);
    await fit();
    await welcome.locator(".welcome-actions button").last().click();
    const network=page.locator(".network-summary");
    await network.locator("dl").waitFor();
    await fit();
    await page.route("**/api/setup/network",route=>route.fulfill({status:503,json:{error:"Test"}}),{times:1});
    await network.locator(".welcome-actions button").first().click();
    await network.locator('[role="alert"]').waitFor();
    await network.locator(".welcome-actions button").first().click();
    await network.locator("dl").waitFor();
    await network.getByRole("button",{name:"playit.gg",exact:true}).click();
    await network.locator(".network-map").nth(1).waitFor();
    await network.locator(".welcome-actions").last().locator("button").first().click();
    await network.locator(".vpn-actions").first().waitFor();
    await network.locator(".welcome-actions").first().locator("button").nth(2).click();
    await page.locator(".server-tabs button").first().click();
    await network.locator("dl").waitFor();
    await network.locator(".welcome-actions").first().locator("button").nth(3).click();
    await page.locator(".check-report").waitFor();
    await page.locator("nav.top button").first().click();
    await welcome.locator(".welcome-actions button").nth(1).waitFor();
    await welcome.locator(".welcome-actions button").first().click();
    await welcome.waitFor({state:"detached"});
    const openTerraria=()=>page.locator(".games article").filter({has:page.locator(`.cover.${game}`)}).locator("footer button").click();
    await openTerraria();
    const draftButtons=page.locator(".game-draft button");
    const name=page.locator('.setup-form input[maxlength="48"]').first();
    const toggle=page.locator(".setup-option .check-option input").first();
    const secret=page.locator(".game-password input").first();
    await draftButtons.first().waitFor();
    await name.fill("Testwelt");
    assert.equal(await secret.count(),0);
    await toggle.check();
    await page.locator(".game-password button").nth(1).click();
    const generated=await secret.inputValue();
    assert(generated.length>=16);
    await page.locator(".game-password button").first().click();
    assert.equal(await secret.getAttribute("type"),"text");
    await toggle.uncheck();
    assert.equal(await secret.count(),0);
    await toggle.check();
    assert.equal(await secret.inputValue(),"");
    await secret.fill(generated);
    const review=page.locator("[data-game-review]");
    await review.waitFor();
    assert(!(await review.innerText()).includes(generated));
    await fit();
    const request=page.waitForRequest(r=>r.url().endsWith("/creation-draft")&&r.postData()?.includes("Testwelt"));
    await draftButtons.first().click();
    assert(!(await request).postData().includes(generated));
    await draftButtons.nth(1).waitFor();
    await stop();await start();await page.reload();
    await page.locator("nav.top button").nth(2).click();
    await openTerraria();
    await draftButtons.nth(1).click();
    assert.equal(await name.inputValue(),"Testwelt");
    assert(await toggle.isChecked());
    assert.equal(await secret.inputValue(),"");
    await draftButtons.last().click();
    await draftButtons.nth(1).waitFor({state:"detached"});
    if(live&&lang==="de"){
      const localPort=34845;
      const form=page.locator("fieldset.setup-form");
      await form.locator(".port-input").fill(String(localPort));
      await secret.fill(generated);
      await form.locator(".game-extras>summary").click();
      await form.locator('.game-extras input[type="text"]').first().fill("824633");
      await form.locator(".game-extras select").first().selectOption("1");
      await form.locator(".game-extras>summary").click();
      const install=form.locator(":scope > .form-actions button").last();
      const volumes=()=>docker("volume","ls","-q","--filter","label=local.gameserverpanel.terraria");
      const initialVolumes=volumes();
      const invalid=await page.request.post(base+"/api/terraria",{headers:{origin:base},data:{
        action:"install",name:"Validation",port:localPort,exposure:"local",memoryMiB:1
      }});
      assert(!invalid.ok()&&(await invalid.text()).includes("MiB"));
      assert.equal(volumes(),initialVolumes);
      assert(!docker("image","ls","-q",`spielhafen-${game}:1`));
      const cancelled=page.waitForResponse(r=>r.url()===base+"/api/terraria"&&r.request().method()==="POST",{timeout:90000});
      await install.click({timeout:15000});
      await page.locator(".activity button.danger").first().click({timeout:30000});
      assert(!(await cancelled).ok());
      assert.equal(volumes(),initialVolumes);
      assert(await secret.inputValue()===generated);
      console.log("OK Chrome: cancellation, volume cleanup and form retention");
      const result=page.waitForResponse(r=>r.url()===base+"/api/terraria"&&r.request().method()==="POST",{timeout:300000});
      await install.click({timeout:15000});
      const response=await result;
      assert(response.ok(),`Terraria install HTTP ${response.status()}`);
      const {id}=await response.json();
      const container=docker("ps","-aq","--no-trunc","--filter",`label=local.gameserverpanel.terraria=${id}`);
      assert.match(container,/^[0-9a-f]{64}$/);
      const server={owner:id,container,name:"Testwelt",port:localPort,edition};
      try{
        const sent=response.request().postDataJSON();
        assert.equal(sent.edition??"vanilla",edition);
        assert(sent.creation.password===generated&&sent.creation.seed==="824633"&&sent.creation.autocreate==="1");
        assert(sent.port===localPort&&sent.exposure==="local");
        assert(!response.url().includes(generated));
        const card=page.locator(".server-card").filter({hasText:"Testwelt"});
        await card.waitFor({timeout:30000});
        const deadline=Date.now()+240000;
        let progress=false;
        for(;;){
          const current=await terrariaOverview(server);
          if(current.listening)break;
          if(current.generation!==undefined)progress=true;
          if(Date.now()>deadline)throw Error("Game port timeout");
          await delay(2000);
        }
        if(edition==="vanilla")assert(progress,"Missing world generation percentage");
        console.log(game,"generation percentage detected:",progress);
        assert(docker("exec",container,"cat","/data/serverconfig.txt").split(/\r?\n/).includes("password="+generated));
        assert(!docker("logs",container).includes(generated));
        if(edition==="tshock"){
          await card.locator(".server-details-action").click();
          const access=page.locator("details").filter({has:page.locator('input[name="admin"]')}).last();
          await access.locator("summary").click();
          await access.locator("input").fill(randomUUID());
          await access.locator("button").click();
          await access.locator('[role="alert"]').waitFor();
          await access.locator("input").fill(password);
          const reply=page.waitForResponse(r=>r.url().endsWith("/credential"));
          await access.locator("button").click();
          const response=await reply;
          assert(response.ok()&&response.headers()["cache-control"]==="no-store");
          const code=await page.locator("details[open] [translate=no] code").last().innerText();
          assert(/^\d{6,7}$/.test(code));
          assert(!output.includes(code)&&!docker("logs",container).includes("/setup "+code));
          await page.locator("details[open] [translate=no] code").last().waitFor({state:"detached",timeout:24000});
          await page.locator(".server-detail-back").click();
          console.log("OK TShock: wrong password denied, admin reveal, no-store, timeout");
        }
        await card.locator(".server-stop").click();
        if(upgrade){
          const version=card.locator(".server-version");
          const confirm=()=>page.locator("dialog.action-confirm[open] button").last().click();
          await card.locator(".server-delete:enabled").waitFor({timeout:120000});
          assert.equal(await version.innerText(),prior);
          await page.locator(".updates-toolbar-actions button").first().click();
          await page.locator(".updates-toolbar-actions button:enabled").nth(1).waitFor({timeout:60000});
          await card.locator(".update-pill").click({timeout:60000});
          const update=page.waitForResponse(r=>r.url().endsWith("/update"),{timeout:300000});
          await confirm();
          const updated=await update;
          assert(updated.ok(),`Update HTTP ${updated.status()}`);
          await version.filter({hasText:prior}).waitFor({state:"detached"});
          const next=await version.innerText();
          assert(next!==prior&&/^\d+\./.test(next));
          await card.locator(".server-details-action").click();
          await page.getByRole("button",{name:"Backups",exact:true}).click();
          const saved=page.locator(".backup-card").filter({hasText:`Version ${prior}`});
          await saved.getByText("Wiederherstellen",{exact:true}).click();
          assert((await page.locator(".action-confirm[open]").innerText()).includes(prior));
          const restore=page.waitForResponse(r=>r.url().endsWith("/backups")&&r.request().method()==="POST",{timeout:180000});
          await confirm();
          assert((await restore).ok());
          await page.locator(".server-detail-back").click();
          await version.filter({hasText:prior}).waitFor();
          console.log("Chrome restore OK",prior,next,prior);
        }
        await card.locator(".server-delete").click({timeout:120000});
        const dialog=page.locator("dialog.confirm-dialog[open]");
        await dialog.locator("input").fill("testwelt");
        await dialog.locator("button.danger").click();
        await card.waitFor({state:"detached",timeout:60000});
        assert(!docker("volume","ls","-q","--filter",`name=^terraria-${id}$`));
        console.log("OK Chrome → API → Terraria: local start, password, world options, stop and delete");
      }finally{
        if(docker("ps","-aq","--filter",`id=${container}`)){
          await terrariaControl(server,"stop");
          await discardTerraria(server);
        }
      }
    }
    assert(!output.includes(generated));
    await page.locator("nav.top button").nth(2).click();
    const box=page.locator(".game-search input");
    await box.waitFor();
    await page.evaluate(()=>window.scrollTo(0,420));
    await page.locator(".catalog-scroll button").nth(1).click();
    await page.waitForFunction(()=>window.scrollY+innerHeight>=document.documentElement.scrollHeight-20);
    await page.locator(".catalog-scroll button").first().click();
    await page.waitForFunction(()=>window.scrollY===0);
    await page.keyboard.type("Minecraft");
    assert.equal(await box.inputValue(),"Minecraft");
    await page.route("**/api/status",async route=>{
      const response=await route.fetch(),json=await response.json();
      json.hasServers=true;
      await route.fulfill({response,json});
    });
    await page.reload();
    await page.locator("nav.top button:first-child[aria-current=page]").waitFor();
    assert.match(await page.locator("nav.top button").first().innerText(),/Meine Server|My servers/i);
    assert.equal(await page.locator(".harbor,.catalog-scroll,.game-search").count(),0);
    assert.equal(await welcome.count(),0);
    assert(!output.includes(password)&&!output.includes(code));
    await page.close();
    console.log("OK",lang,"account, modes, reload, restart, Standard, welcome, network, retry, catalog, dashboard");
  }finally{await stop();await rm(tmp,{recursive:true,force:true,maxRetries:3});}
}}finally{await browser.close();}
