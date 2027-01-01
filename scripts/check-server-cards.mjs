import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import "./frontend/style.css";
  import {ServerCards} from "./frontend/server-cards.tsx";
  const server={game:"Minecraft Java",name:"Test",cover:"/brands/minecraft-java.png",version:"1.21",
    state:"running",players:0,capacity:10,cpuPercent:0,ramBytes:1073741824,diskBytes:2048,
    addresses:["192.168.1.20:25565","example.invalid:25565"],backupAt:null,update:"available"};
  createRoot(document.querySelector("main")).render(<ServerCards en={document.documentElement.lang==="en"} now={60000}
    servers={[{...server,id:"1",observedAt:60000},{...server,id:"2",observedAt:1},
      {id:"3",name:"X".repeat(90),game:"Test",state:"failed",observedAt:60000}]}/>);
`},bundle:true,jsx:"automatic",write:false,outfile:"preview.js"});
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const lang of ["de","en"])for(const width of [320,390,768,1366,1920]){
    const page=await browser.newPage({viewport:{width,height:800}});
    await page.route("https://panel.invalid/**",route=>route.request().url().endsWith(".png")
      ?route.fulfill({contentType:"image/png",body:readFileSync("apps/panel/web/brands/minecraft-java.png")})
      :route.fulfill({contentType:"text/html",body:`<html lang="${lang}"><body><main></main></body></html>`}));
    await page.goto("https://panel.invalid/");
    for(const f of outputFiles)await (f.path.endsWith(".css")?page.addStyleTag({content:f.text}):page.addScriptTag({content:f.text}));
    await page.locator("article img").first().evaluate(img=>img.decode());
    const cards=page.locator("article");
    const boxes=await cards.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert(boxes.every(b=>b.width===boxes[0].width&&Math.abs(b.height-boxes[0].height)<1));
    assert(boxes[1].y>=boxes[0].bottom&&boxes[2].y>=boxes[1].bottom);
    assert(await cards.first().evaluate(n=>n.querySelector("img").getBoundingClientRect().right<=n.querySelector("header").getBoundingClientRect().left));
    assert.equal(await cards.first().locator("strong").textContent(),"Online");
    assert.equal(await cards.last().locator("strong").textContent(),"Offline");
    assert.deepEqual(await page.locator(".card-status strong").evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n,"::before").backgroundColor)),["rgb(66, 223, 133)","rgb(162, 175, 194)","rgb(255, 87, 106)"]);
    assert.match(await cards.first().innerText(),/0 \/ 10/);
    assert.match(await cards.first().innerText(),/1 GiB/);
    assert.equal(await cards.nth(1).locator("strong").getAttribute("data-state"),"unknown");
    assert.doesNotMatch(await cards.nth(1).innerText(),/0 %|1 GiB/);
    assert.match(await cards.last().innerText(),lang==="de"?/Fehler/:/Failed/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();
  }
  console.log("Server cards: DE/EN 320–1920, equal rows, left covers and status dots OK");
}finally{await browser.close()}
