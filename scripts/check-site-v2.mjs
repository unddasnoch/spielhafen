import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright-core");
const meta=JSON.parse(readFileSync("deploy/platforms.json"));
const axe=require.resolve("axe-core/axe.min.js");
const browser=await chromium.launch({channel:"chrome"});
const failures=new Set();
try{
 for(const width of [320,390,768,1440]){
  for(const lang of ["de","en"]){
   const reduced=width===320||width===1440;
   const p=await browser.newPage({viewport:{width,height:900},locale:lang,reducedMotion:reduced?"reduce":"no-preference"});
   p.setDefaultTimeout(5000);
   p.on("pageerror",e=>failures.add(e.message));
   const interruptedImages=new Set();
   p.on("requestfailed",r=>{
    if(r.resourceType()==="image"&&r.failure()?.errorText==="net::ERR_ABORTED")interruptedImages.add(r.url());
    else failures.add(r.url());
   });
   await p.addInitScript(l=>localStorage.lang=l,lang);
   const times=[];
   const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width} ${p.url()}`);
   const check=async()=>{
    const violations=await p.evaluate(async()=>{
     const r=await window.axe.run(document,{runOnly:{type:"rule",values:["color-contrast","button-name","image-alt","link-name","label","aria-valid-attr-value"]}});
     return r.violations.flatMap(v=>v.nodes.map(n=>v.id+" "+n.target.join(" ")));
    });
    for(const entry of violations)failures.add(`${p.url().split("/").pop()} ${entry}`);
   };
   for(const name of ["index","features","games","faq","install"]){
    await p.goto(pathToFileURL(`../spielhafen-site/${name}.html`).href);
    await p.waitForSelector("main h1");
    times.push(await p.evaluate(()=>Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd)));
    await fit();
    if(reduced){
     assert.equal(await p.evaluate(()=>document.getAnimations().length),0);
     await p.addScriptTag({path:axe});await check();
    }
    if(name==="index"){
     assert((await p.locator(".hero .actions .btn").first().innerText()).includes(meta.stable));
     assert.equal(await p.locator(".release").getAttribute("href"),`https://github.com/unddasnoch/spielhafen/releases/tag/v${meta.stable}`);
     await p.locator(".switcher button").last().press("Space");
     await p.locator(".shot:visible").press("Enter");
     await p.waitForSelector("dialog[open] img");await p.keyboard.press("Escape");
     assert.equal(await p.locator(".reel button").count(),38);
     if(!reduced)assert(await p.evaluate(()=>document.getAnimations().length>0));
    }
    if(name==="features"){
     for(const button of await p.locator(".connections button").all()){
      await button.press("Enter");
      assert.equal(await button.getAttribute("aria-pressed"),"true");
      await fit();
     }
     await p.locator(".peek").press("Enter");
     await p.waitForSelector("dialog figure img");await p.keyboard.press("Escape");
    }
    if(name==="games"){
     assert.equal(await p.locator(".card").count(),40);
     await p.locator(".card").first().press("Space");
     await p.waitForSelector("dialog[open]");await p.keyboard.press("Escape");
    }
    if(name==="install"){
     const download=await p.locator(".build-info a").getAttribute("href");
     assert.equal(download,`https://github.com/unddasnoch/spielhafen/archive/${meta.source}.zip`);
     for(const platform of ["unraid","casaos","windows","linux","compose","vps"]){
      await p.locator(`[data-os=${platform}]`).press("Enter");
      if(platform==="unraid"){
       await fit();
       assert.equal(await p.locator("#guide input").count(),0);
       assert(await p.locator("#xml").isVisible());
       if(reduced)await check();
       continue;
      }
      if(["linux","vps","casaos"].includes(platform)){
       const commands=p.locator("#guide > section pre");
       assert.equal(await commands.first().textContent(),"curl -fsSL https://unddasnoch.github.io/spielhafen-site/install.sh | sh");
       assert((await p.locator("#guide > section h3").innerText()).includes(meta.stable));
       assert.equal(await commands.nth(1).isVisible(),false);
       if(platform==="casaos")assert.match(await commands.nth(1).textContent(),/lan auto 192\.168\.1\.50$/);
       await fit();
       await p.locator("#guide > details > summary").press("Enter");
      }
      if(["unraid","casaos"].includes(platform)){
       await p.fill("#ip","192.168.3.15");await p.fill("#gid","999");
      }
      await fit();await p.locator("#next").press("Enter");await fit();
      if(reduced&&lang==="de"&&platform==="unraid")await check();
      await p.locator("#next").press("Enter");await fit();
      assert.match(await p.locator("#instruction a.btn").getAttribute("href"),/^https:\/\/(127\.0\.0\.1|192\.168\.3\.15):3443$/);
     }
    }
   }
   // Rapid navigation cancels lazy images. Require each interrupted image to
   // load and decode independently before counting a run as successful.
   await p.evaluate(async urls=>Promise.all(urls.map(url=>{
    const img=new Image();img.src=url;return img.decode();
   })),[...interruptedImages]);
   console.log(lang,width,"local load events (ms)",times.join("/"));
   await p.close();
  }
 }
}finally{await browser.close()}
assert.deepEqual([...failures],[]);
