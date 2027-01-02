import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const {outputFiles}=await build({entryPoints:["frontend/main.tsx"],bundle:true,write:false,outfile:"app.js"});
const browser=await chromium.launch({channel:"chrome"});
const errors=[];
try{
 for(const locale of ["de","en"]){
  const page=await browser.newPage({locale,viewport:{width:1440,height:960}});
  const cdp=await page.context().newCDPSession(page);
  page.setDefaultTimeout(6000);
  page.on("pageerror",err=>errors.push(err.message));
  const servers=["minecraft","valheim","terraria","database","software"].map((game,i)=>({name:["Nordlicht","Midgard","Atlantis","MariaDB","Tools"][i],id:"test-"+i,game,state:"running",gameReady:true,observedAt:Date.now(),backupAt:null,addresses:[`192.168.10.1:${[25565,2456,7777][i]??3306}`],players:[6,3,2][i]??0,capacity:10,ramBytes:2147483648,cpuPercent:12+i*4,diskBytes:4294967296}));
  const drafts=new Map();
  await page.route("https://panel.invalid/**",async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==="/")return route.fulfill({contentType:"text/html",body:readFileSync("frontend/index.html","utf8")});
   if(path==="/app.js"||path==="/app.css")return route.fulfill({contentType:path.endsWith("css")?"text/css":"application/javascript",body:outputFiles.find(f=>f.path.endsWith(path.slice(-3)))?.text});
   if(path.startsWith("/brands/"))return route.fulfill({body:readFileSync("apps/panel/web"+path),contentType:path.endsWith("png")?"image/png":"image/jpeg"});
   if(path==="/api/v2/status")return route.fulfill({json:{state:"ready"}});
   if(path==="/api/v2/servers")return route.fulfill({json:{servers:servers.map(s=>({...s,observedAt:Date.now()})),canReview:true}});
   if(path==="/api/v2/setup")return route.fulfill({json:{step:5}});
   if(path==="/api/v2/draft"){
    const b=route.request().postDataJSON();
    assert(!JSON.stringify(b).includes("TestSecret"));
    if(b.operation==="save")drafts.set(b.game,{...b,revision:1,missing:b.enabled});
    if(b.operation==="reset")drafts.delete(b.game);
    return route.fulfill({json:drafts.get(b.game)??{revision:0,values:{},missing:["password"],name:"",variant:"valheim",mode:"network"}});
   }
   return route.fulfill({status:404});
  });
  await page.addInitScript(()=>{window.EventSource=class{constructor(){window.emit=servers=>this.onmessage({data:JSON.stringify({servers,canReview:true})})}close(){}}});
  await page.goto("https://panel.invalid/");
  const go=async key=>{
   await page.click(`.rail a[href="#${key}"]`);
   await page.waitForSelector(`.rail a[href="#${key}"][aria-current]`);
  };
  const fit=async name=>{
   const bad=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("dialog[open],.catalog-grid,.content,.rail,button,select,summary")].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>n.tagName+"."+n.className));
   assert.deepEqual(bad,[],`${locale} ${name}: ${bad}`);
  };
  await page.waitForSelector('.rail [href="#servers"][aria-current]');
  if(process.env.SH_SITE){
    const capture=async id=>{
      await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode())));
      await page.screenshot({path:`../spielhafen-site/v2-${id}${locale==="en"?"-en":""}.jpg`,quality:88});
    };
    if(process.env.SH_FEATURES){
      servers.find(s=>s.game==="software").name="Discord Bot";
      await page.reload();
      for(const key of ["database","software","vault","system"]){
        await go(key);await capture(key);
      }
      await page.close();continue;
    }
    await capture("servers");
    await go("catalog");await capture("catalog");
    await page.route("https://panel.invalid/api/v2/setup",route=>route.fulfill({json:{step:2,goal:"lan",mode:"standard",cpus:8,free:98304}}));
    await page.reload();await page.waitForSelector(".wizard .route-map");await capture("setup");
    await page.close();continue;
  }
  await page.evaluate(()=>window.emit([]));
  await page.waitForSelector('.rail [href="#home"][aria-current]');
  await fit("empty");
  await page.evaluate(s=>window.emit(s),servers);
  await page.waitForSelector('.rail [href="#servers"][aria-current]');
  for(const width of [320,390,768,1024,1440]){
   for(const zoom of [1,2]){
    // Browser zoom halves the CSS viewport; use that layout width even below 320.
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:Math.floor(width/zoom),height:Math.floor(950/zoom),deviceScaleFactor:zoom,mobile:false});
    assert.equal(await page.evaluate(()=>window.devicePixelRatio),zoom);
    for(const key of ["servers","database","software","vault","system","notes","catalog","drafts"]){
     await go(key);await fit(`${width}/${zoom} ${key}`);
    }
    assert.equal(await page.locator('.rail a[href="#notes"] + a[href="#drafts"] small').textContent(),"Beta");
    await page.fill("input[type=search]","Valheim");
    await page.click(".prepare");
    await page.waitForSelector("[name=draftName]");
    await fit(`${width}/${zoom} editor`);
    await page.keyboard.press("Escape");
    await page.waitForSelector("dialog",{state:"detached"});
   }
  }
  await cdp.send("Emulation.clearDeviceMetricsOverride");
  await page.setViewportSize({width:1366,height:900});
  await page.reload();
  await page.waitForSelector(".catalog-grid");
  assert.equal(await page.locator(".catalog-grid article").count(),41);
  if(process.env.SH_SCREEN&&locale==="de")await page.screenshot({path:process.env.SH_SCREEN});
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"a",isComposing:true,bubbles:true})));
  assert.equal(await page.inputValue("input[type=search]"),"");
  await page.keyboard.type("Valheim");
  assert.equal(await page.inputValue("input[type=search]"),"Valheim");
  await page.click(".star");
  await page.selectOption(".catalog-tools select","stars");
  assert.equal(await page.locator(".catalog-grid article").count(),1);
  await page.click(".prepare");
  await page.fill("[name=draftName]","HafenTest");
  assert.equal(await page.locator('dialog [data-field="name"]').count(),0);
  assert.equal(await page.inputValue("[name=gamePort]"),"2456");
  await page.fill("[name=gamePort]","2458");
  assert((await page.locator("dialog").innerText()).includes("2458/UDP · 2459/UDP"));
  await page.focus("[name=draftName]");
  await page.keyboard.type("abc");
  assert.equal(await page.inputValue("[name=draftName]"),"HafenTestabc");
  await page.fill("[name=draftName]","HafenTest");
  await page.getByText(locale==="de"?"Passwort erzeugen":"Generate password",{exact:true}).first().click();
  assert((await page.locator("dialog input[type=password]").first().inputValue()).length>=12);
  await page.locator("dialog input[type=password]").first().fill("TestSecret-19");
  assert.equal(await page.inputValue("input[type=search]"),"Valheim");
  await page.click("dialog .primary");
  await page.waitForSelector("dialog [role=status]");
  await page.keyboard.press("Escape");
  await page.selectOption(".catalog-tools select","recent");
  await page.click(".prepare");
  await page.waitForSelector("[name=draftName]");
  assert.equal(await page.inputValue("[name=draftName]"),"HafenTest");
  assert.equal(await page.locator("dialog input[type=password]").first().inputValue(),"");
  await page.keyboard.press("Escape");
  await page.selectOption(".catalog-tools select","all");
  await page.fill("input[type=search]","");
  await page.click(".catalog-tools .flip");
  assert.equal(await page.locator(".catalog-grid .warning").count(),0);
  await page.locator(".bar .tools button").last().click();
  await page.waitForFunction(()=>document.querySelector(".catalog-grid").scrollTop>0);
  await go("servers");
  for(const [index,diagnosis] of ["port","network","oom","heap","config","world","disk","exit","loop","unknown"].entries()){
    const sample={...servers[0],diagnosis,loop:diagnosis==="loop",name:"private-marker",history:["password=private-marker"],addresses:["token=private-marker"],console:["private-marker"]};
    await page.evaluate(s=>window.emit([s]),sample);
    const code=`SH-${101+index}`;
    const box=page.locator(".diagnosis").filter({hasText:code});
    await box.locator(":scope > summary").click();
    await fit(code);
    const download=page.waitForEvent("download");
    await box.locator("button").last().click();
    const file=readFileSync(await (await download).path(),"utf8");
    assert(!file.includes("private-marker"));
    assert.equal(JSON.parse(file).code,code);
  }
  await page.evaluate(s=>window.emit(s),servers);
  await page.keyboard.type("abc");
  assert.equal(await page.locator("input[type=search]").count(),0);
  assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes("TestSecret")));
  let requests=0;
  await page.route("https://panel.invalid/api/v2/servers",r=>{requests++;return r.fulfill({status:503,json:{code:"unavailable"}})});
  await page.reload();
  await page.getByText(locale==="de"?"Versuche abbrechen":"Cancel retries",{exact:true}).click();
  await page.getByText(/Automatische Versuche gestoppt|Automatic retries stopped/).waitFor();
  assert.equal(requests,1);
  await page.getByText(locale==="de"?"Erneut versuchen":"Retry",{exact:true}).click();
  await page.getByText(/Automatische Versuche gestoppt|Automatic retries stopped/).waitFor({timeout:26000});
  assert.equal(requests,5);
  await page.close();
 }
 assert.deepEqual(errors,[]);
 if(process.env.SH_SITE)console.log("Site: illustrative panel screenshots");
 else console.log("DE/EN: ten diagnoses, marker-free downloads, cancel and retry limit OK");
 if(!process.env.SH_SITE)console.log("Chrome DE/EN 320/390/768/1024/1440, 1× and 2× layout, navigation, dialog, IME, favorites, draft OK");
}finally{await browser.close()}
