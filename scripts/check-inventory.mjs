import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const {outputFiles}=await build({entryPoints:["frontend/main.tsx"],bundle:true,write:false,outfile:"preview.js"});
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const locale of ["de","en"])for(const width of [320,1366]){
    const page=await browser.newPage({locale,viewport:{width,height:760}});
    page.setDefaultTimeout(5000);
    let active=false,state="running",owner=true,relay;
    await page.route("https://panel.invalid/**",route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==="/api/v2/relay-address"){relay=route.request().postDataJSON();return route.fulfill({json:{ok:true,requestId:"test"}})}
      if(path==="/")return route.fulfill({contentType:"text/html",body:'<main id="root"></main>'});
      if(path==="/api/v2/status")return route.fulfill({json:{state:"ready"}});
      if(path==="/api/v2/security/login"){active=true;return route.fulfill({json:{ok:true,csrf:"test"}})}
      if(path==="/api/v2/security/logout"){active=false;return route.fulfill({json:{ok:true}})}
      if(path==="/api/v2/cleanup")return route.fulfill({json:{items:[{ID:"sha256:"+"a".repeat(64),Tag:"spielhafen-fixture:old",Reason:"rollback",Bytes:null},{ID:"sha256:"+"b".repeat(64),Tag:"spielhafen-fixture:unused",Reason:"",Bytes:987}]}});
      if(path==="/api/v2/servers")return active?route.fulfill({json:{canReview:owner,servers:[{
        id:"test",name:"Inventory",game:"minecraft",state,observedAt:Date.now(),ramBytes:1024,
        ...(owner?{history:["running"],dropped:4,heap:2048,scheduled:2,console:["ready"],extensions:["mods"],files:["server.properties"],players:0,backupAt:1,addresses:["127.0.0.1:25565"],
          editRelay:true,connections:["lan","playit"].flatMap(scope=>["game","query"].map((role,i)=>({scope,role,protocol:"udp",localPort:2456+i,address:scope==="lan"?`192.168.1.15:${2456+i}`:`very-long-tunnel-name-${role}.playit.gg:${30000+i}`})))
        }:{backupAt:null})
      }]}}):route.fulfill({status:403,json:{code:"forbidden"}});
      return route.fulfill({status:404});
    });
    await page.addInitScript(()=>{
      window.EventSource=class{close(){this.closed=true}};
      window.visibility=hidden=>{
        Object.defineProperty(document,"hidden",{configurable:true,value:hidden});
        document.dispatchEvent(new Event("visibilitychange"));
      };
    });
    await page.goto("https://panel.invalid/");
    for(const f of outputFiles)await (f.path.endsWith(".css")?page.addStyleTag({content:f.text}):page.addScriptTag({content:f.text}));
    await page.fill("[name=login]","test");
    await page.fill("[name=password]","fixture");
    await page.click("form button");
    await page.waitForSelector('[data-state=running]');
    assert.equal(await page.locator(".card-status strong").textContent(),"Online");
    if(width>1000)assert((await page.locator(".server-cards article").boundingBox()).height<240);
    await page.click('[href="#system"]');
    const preview=page.getByText(locale==="de"?"Bereinigung prüfen":"Preview cleanup",{exact:true});
    await preview.click();
    await page.getByText(/spielhafen-fixture:old/).first().waitFor();
    assert.match(await page.locator("body").innerText(),/987 B/);
    assert.match(await page.locator("body").innerText(),/Rückkehrimage|Rollback image/);
    await page.click('[href="#servers"]');
    await page.waitForSelector(".join-line");
    assert.equal(await page.locator(".join-line").count(),4);
    assert.match(await page.locator(".join-list").innerText(),/30001/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>window.copied=text}}));
    await page.locator(".join-line button").last().click();
    assert.equal(await page.evaluate(()=>window.copied),"very-long-tunnel-name-query.playit.gg:30001");
    const gear=page.getByRole("button",{name:/^(Details und Einstellungen|Details and settings): /});
    assert.equal(await gear.locator("svg circle").count(),1);
    await gear.click();
    assert.equal(await page.locator("article nav button").count(),11);
    const menu=page.locator("article nav select");
    const mobile=await menu.isVisible();
    assert.equal(mobile,width===320);
    assert.equal(await menu.locator("optgroup").count(),3);
    if(mobile)await menu.selectOption("network");
    else await page.getByRole("button",{name:locale==="de"?"Netzwerk":"Network",exact:true}).click();
    await page.click(".relay-editor summary");
    await page.selectOption(".relay-editor select","2457/udp");
    await page.fill("[name=relayAddress]","hafen.playit.gg:30000");
    await page.click(".relay-editor form button");
    await page.locator(".relay-editor [role=status]").filter({hasText:/Saved|Gespeichert/}).waitFor();
    assert.deepEqual(relay,{operation:"add",server:"test",port:2457,protocol:"udp",address:"hafen.playit.gg:30000"});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const button of await page.locator("article nav button").all()){
      if(mobile)await menu.selectOption({label:await button.textContent()});
      else await button.click();
      assert.equal(await button.getAttribute("aria-pressed"),"true");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    assert.match(await page.locator(".state-log").innerText(),/4 /);
    await page.evaluate(()=>window.visibility(true));
    await page.waitForSelector("article",{state:"detached"});
    owner=false;state="stopped";
    await page.evaluate(()=>window.visibility(false));
    await page.waitForSelector('[data-state=stopped]');
    assert.equal(await page.locator(".card-status strong").textContent(),"Offline");
    assert.equal(await preview.count(),0);
    assert.equal(await page.locator(".join-line").count(),0);
    await page.click("article>button");
    assert.equal(await page.locator("article nav button").count(),2);
    assert.doesNotMatch(await page.locator("article").innerText(),/KiB/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByText(locale==="de"?"Abmelden":"Sign out",{exact:true}).click();
    await page.waitForSelector("[name=login]");
    await page.close();
  }
  console.log("Chrome DE/EN 320/1366: login, scoped tabs, inactive tab, stop, permission change, logout OK (test responses)");
}finally{await browser.close()}
