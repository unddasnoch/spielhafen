import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";

const {chromium}=createRequire(import.meta.url)("playwright-core");
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {flushSync} from "react-dom";
  import "./apps/panel/web/style.css";
  import {NetworkMap} from "./apps/panel/web/network-map.tsx";
  const root=createRoot(document.querySelector("main"));
  window.draw=props=>flushSync(()=>root.render(<NetworkMap {...props}/>));
`},bundle:true,jsx:"automatic",write:false,outfile:"preview.js"});
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const lang of ["de","en"]){
    const page=await browser.newPage();
    await page.setContent(`<html lang="${lang}"><body><main class="wizard"></main></body></html>`);
    await page.addStyleTag({content:outputFiles.find(f=>f.path.endsWith(".css")).text});
    await page.addScriptTag({content:outputFiles.find(f=>f.path.endsWith(".js")).text});
    const draw=props=>page.evaluate(p=>window.draw(p),props);
    for(const width of [320,360,390,768,1024,1366,1920,2560]){
      await page.setViewportSize({width,height:800});
      for(const path of ["local","vpn","relay","cgnat","fleet"]){
        await draw({path});
        await page.waitForSelector('figure[data-paused="false"]');
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        assert(await page.evaluate(()=>{
          const svg=document.querySelector("figure>svg"),box=svg.getBoundingClientRect();
          return !!svg.getAttribute("aria-label")&&document.documentElement.scrollWidth<=innerWidth&&
            [...svg.querySelectorAll("text")].every(el=>{
              const b=el.getBoundingClientRect();
              return b.left>=box.left&&b.right<=box.right&&b.bottom<=box.bottom;
            });
        }),`${lang} ${width} ${path}`);
      }
    }
    await draw({path:"cgnat",games:false,https:true});
    assert.deepEqual(await page.locator("svg text").allTextContents().then(labels=>labels.filter(v=>["HTTPS","VPS"].includes(v))),["HTTPS"]);
    await draw({path:"cgnat",games:true,https:false});
    assert(!(await page.locator("svg text").allTextContents()).includes("HTTPS"));
    assert((await page.locator("svg text").allTextContents()).includes("VPS"));
    await page.evaluate(()=>{for(let i=0;i<20;i++)window.draw({path:i%2?"relay":"fleet"});});
    assert.equal(await page.locator(".map-packet").count(),5);
    await page.locator(".map-replay").click();
    assert(await page.evaluate(()=>[...document.querySelectorAll(".map-packet")].every(el=>getComputedStyle(el).animationPlayState==="paused")));
    await page.locator(".map-replay").click();
    assert(await page.evaluate(()=>[...document.querySelectorAll(".map-packet,.map-lamp,.map-signal")].every(el=>
      getComputedStyle(el).animationIterationCount==="infinite"&&getComputedStyle(el).animationPlayState==="running")));
    await draw({path:"relay",agent:"stopped"});
    assert.equal(await page.locator(".map-inactive .map-packet:visible").count(),0);
    await draw({path:"local"});
    assert.equal(await page.locator(".map-route").count(),3);
    assert.match(await page.locator("svg").textContent(),/127\.0\.0\.1/);
    assert.match(await page.locator("svg").textContent(),/LAN/);
    await draw({path:"vpn",vpnPanel:true});
    assert.equal((await page.locator("svg text").allTextContents()).filter(v=>v==="VPN").length,2);
    await page.evaluate(()=>document.querySelector("main").style.marginTop="150vh");
    await page.waitForSelector('figure[data-paused="true"]',{state:"attached"});
    await page.evaluate(()=>document.querySelector("main").style.marginTop="0");
    await page.waitForSelector('figure[data-paused="false"]');
    await page.emulateMedia({reducedMotion:"reduce"});
    await draw({path:"vpn"});
    assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.evaluate(()=>document.documentElement.toggleAttribute("data-reduce-motion",true));
    await draw({path:"relay",agent:"unknown"});
    assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
    assert.match(await page.getByRole("status").innerText(),/ungeprüft|unverified/);
    await page.close();
  }
  console.log("OK Chrome: 80 layouts, LAN, VPN, VPS, relay, loop, pause, visibility and both reduced motion settings");
}finally{await browser.close();}
