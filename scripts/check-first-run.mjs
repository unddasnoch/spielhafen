import {build} from "esbuild";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {createServer} from "node:net";
import {once} from "node:events";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";

const {chromium}=createRequire(import.meta.url)("playwright-core");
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
    proc=spawn(process.execPath,["apps/panel/api/server.ts"],{env:{...process.env,PANEL_DATA:tmp,PANEL_KEY_FILE:join(tmp,"key"),PANEL_HOST:"127.0.0.1",PANEL_PORT:String(port),PANEL_SKIP_NET_CHECKS:"1",PANEL_SKIP_NETWORK_METRICS:"1"},stdio:["ignore","pipe","pipe"]});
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
    const openTerraria=()=>page.locator(".games article").filter({has:page.locator(".cover.terraria")}).locator("footer button").click();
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
    assert(!output.includes(generated));
    await page.route("**/api/overview",async route=>{
      const response=await route.fetch(),json=await response.json();
      json.servers={total:1,online:0,stopped:1,unknown:0};
      await route.fulfill({response,json});
    });
    await page.locator("nav.top button").first().click();
    await page.locator(".harbor").waitFor();
    assert.equal(await welcome.count(),0);
    assert(!output.includes(password)&&!output.includes(code));
    await page.close();
    console.log("OK",lang,"account, modes, reload, restart, Standard, welcome, network, retry, catalog, dashboard");
  }finally{await stop();await rm(tmp,{recursive:true,force:true,maxRetries:3});}
}}finally{await browser.close();}
