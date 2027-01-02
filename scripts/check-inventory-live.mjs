import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {createServer} from "node:net";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const tag=process.env.SH_G22==="1"?"g22":process.env.SH_G21==="1"?"g21":process.env.SH_G20==="1"?"g20":process.env.SH_G19==="1"?"g19":process.env.SH_G18==="1"?"g18":process.env.SH_G17==="1"?"g17":"g15";
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:180000}).trim();
const prefix="sh-g15-"+randomUUID(),label="test.g15="+prefix;
const fault=({config:["Invalid configuration","SH-105"],world:["Failed to load level.dat","SH-106"],network:["Network is unreachable","SH-102"],heap:["OutOfMemoryError","SH-104"]})[process.env.SH_FAULT]??["Address already in use","SH-101"];
const volumes=[],containers=[];
const volume=name=>{
  const id=docker("volume","create","--label",label,prefix+"-"+name);
  volumes.push(id);
  return id;
};
const run=(...args)=>{
  const id=docker("run","-d","--label",label,...args);
  containers.push(id);
  return id;
};
let browser;
try{
  const temp=volume("fixture"),data=volume("game");
  const owner="12345678-0000-4000-8000-000000000000";
  // An isolated protocol fixture, no game download, EULA acceptance or host publication.
  const game=run("--network","bridge","--label",`local.gameserverpanel.owner=${owner}`,"-v",`${data}:/game`,"node:24-alpine","node","-e",`
    const fs=require('node:fs');
    fs.mkdirSync('/game/mods');
    fs.writeFileSync('/game/server.properties','test-only');
    const status=Buffer.from(JSON.stringify({version:{name:"fixture"},players:{online:2}}));
    require("node:net").createServer(c=>c.once("data",()=>c.end(Buffer.concat([Buffer.from([status.length+2,0,status.length]),status])))).listen(25565);
    for(let i=0;i<10000;i++)console.log('[main/WARN]: private-marker');
    process.on('SIGTERM',()=>{if(${tag==="g21"}){console.error("${fault[0]} password=private-marker token=private-marker");process.exitCode=1;setImmediate(()=>process.exit(1))}else process.exit(0)});
  `);
  docker("run","--rm","--network","none","-v",`${temp}:/work`,"-v",`${process.cwd()}/backend:/src:ro`,
    "-e","SH_FIXTURE=/fixture","-e","SH_INVENTORY_FIXTURE=1","-e",`SH_CONTAINER_ID=${game}`,"-e",`SH_GAME_VOLUME=${data}`,
    `spielhafen-v2:${tag}-build`,"go","test","-count=1","-run","^TestInventoryExport$","./internal/database");
  const listener=createServer();
  await new Promise(resolve=>listener.listen(0,"127.0.0.1",resolve));
  const port=listener.address().port;
  await new Promise(resolve=>listener.close(resolve));
  const url=`https://127.0.0.1:${port}`;
  const gid=docker("run","--rm","--network","none","-v","/var/run/docker.sock:/var/run/docker.sock:ro","node:24-alpine","stat","-c","%g","/var/run/docker.sock");
  if(tag==="g20"){
    const fresh=volume("fresh");
    const local=(...args)=>docker("run","--rm","--network","none","-v",`${fresh}:/data`,"node:24-alpine",...args);
    local("sh","-c","mkdir -m 700 /data/private && chown 1000:1000 /data/private");
    const id=run("--group-add",gid,"-v","/var/run/docker.sock:/var/run/docker.sock","-v",`${temp}:/work:ro`,"-v",`${fresh}:/data`,
      "-e","PANEL_V2_ROOT=/data/private","-e","PANEL_V2_FRESH=1","-e","PANEL_TLS_KEY=/work/fixture/key.pem",
      "-e","PANEL_TLS_CERT=/work/fixture/cert.pem","-e",`PANEL_ORIGIN=${url}`,"-p",`127.0.0.1:${port}:3000`,`spielhafen-v2:${tag}-runtime`);
    browser=await chromium.launch({channel:"chrome"});
    let p=await browser.newPage({ignoreHTTPSErrors:true,locale:"de",viewport:{width:320,height:800}});
    await p.goto(url);
    await p.waitForSelector("[name=setupCode]");
    const code=local("cat","/data/private/setup-code.txt");
    assert.equal(code.length,64);
    await p.fill("[name=setupCode]",code);
    await p.fill("[name=user]","TestOwner");
    await p.fill("[name=password]","fixture-only-password");
    await p.click(".wizard .primary");
    await p.waitForSelector("[name=mode]");
    assert(await p.isChecked('[value=standard]'));
    await p.check('[value=vpn]');
    await p.click(".wizard .primary");
    await p.waitForSelector("[name=goal]");
    await p.close();
    docker("restart",id);
    p=await browser.newPage({ignoreHTTPSErrors:true,locale:"en"});
    await p.goto(url);
    await p.fill("[name=login]","TestOwner");
    await p.fill("[name=password]","fixture-only-password");
    await p.click(".inventory-login button");
    await p.waitForSelector("[name=goal]");
    assert((await p.innerText(".wizard")).includes("VPN"));
    const back=()=>p.click(".wizard button[type=button]");
    const next=()=>p.click(".wizard .primary");
    await back();
    for(const online of [true,false]){
      await p.evaluate(v=>{Object.defineProperty(navigator,"onLine",{value:v,configurable:true});dispatchEvent(new Event(v?"online":"offline"))},online);
      for(const mode of ["vpn","tunnel","fleet","vps","standard"]){
        await p.check(`[value=${mode}]`);await next();
        await p.selectOption("[name=goal]","lan");await next();
        await p.waitForSelector('progress[value="4"]');await next();
        await p.waitForSelector('progress[value="5"]');
        if(!online)assert((await p.innerText(".wizard")).includes("Offline"));
        if(online||mode!=="standard"){
          for(const n of [4,3,2]){await back();await p.waitForSelector(`progress[value="${n}"]`)}
        }
      }
    }
    await next();await p.waitForSelector(".catalog-grid");
    await p.reload();await p.waitForSelector(".catalog-grid");
    assert(!docker("logs",id).includes(code));
    assert(!local("ls","/data/private").includes("setup-code.txt"));
    console.log("OK fresh HTTPS, browser close, restart, DE/EN, five modes with both browser connectivity signals, local TCP, catalog");
    await browser.close();docker("stop",id);
  }
  const panel=run("--group-add",gid,"-v","/var/run/docker.sock:/var/run/docker.sock","-v",`${temp}:/work`,
    ...(tag==="g22"?["-e","PANEL_AGENT_CA=/work/fixture/cert.pem"]:[]),
    "-e","PANEL_V2_ROOT=/work/fixture","-e","PANEL_KEY_FILE=/work/fixture/legacy.key","-e","PANEL_TLS_KEY=/work/fixture/key.pem",
    "-e","PANEL_TLS_CERT=/work/fixture/cert.pem","-e",`PANEL_ORIGIN=${url}`,"-p",`127.0.0.1:${port}:3000`,`spielhafen-v2:${tag}-runtime`);
  browser=await chromium.launch({channel:"chrome"});
  const page=await browser.newPage({ignoreHTTPSErrors:true,locale:"de-DE"});
  page.setDefaultTimeout(16000);
  try{
    await page.goto(url);
    await page.fill("[name=login]","admin");
    await page.fill("[name=password]","fixture-only-password");
    await page.click("form button");
    const card=page.locator("article").filter({hasText:"Hafen 0"});
    await card.locator("[data-state=running]").waitFor();
    assert.match(await card.innerText(),/MiB/);
    assert.match(await card.innerText(),/Spiel antwortet/);
    const metric=label=>card.getByText(label,{exact:true}).locator("+ dd");
    assert.equal(await metric("Spieler").innerText(),"2");
    await metric("CPU").filter({hasText:"%"}).waitFor();
    assert.match(await metric("Speicher").innerText(),/B/);
    await card.getByRole("button",{name:/^Details und Einstellungen:/}).click();
    const section=async label=>{
      const menu=card.locator("nav select");
      if(await menu.isVisible())await menu.selectOption({label});
      else await card.getByRole("button",{name:label,exact:true}).click();
    };
    await section("Konsole");
    assert.match(await card.innerText(),/ausgelassen/);
    assert.doesNotMatch(await card.innerText(),/private-marker/);
    await section("Dateien");
    assert.match(await card.innerText(),/server.properties/);
    await section("Mods");
    assert.match(await card.innerText(),/mods/);
    await card.locator("img").evaluate(i=>i.decode());
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await card.waitFor({state:"detached"});
    docker("stop",game);
    await page.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await card.locator("[data-state=stopped]").waitFor();
    if(tag==="g22"){
      await page.click('[href="#system"]');
      await page.getByText(/^Weitere Hosts/).click();
      await page.fill("[name=hostName]","HafenTest");
      await page.fill("[name=pin]","ab".repeat(32));
      await page.getByText("Kopplung vorbereiten",{exact:true}).click();
      await page.getByText(/Einmalcode/).first().waitFor();
      await page.getByText("Ausblenden",{exact:true}).click();
      await page.setViewportSize({width:320,height:780});
      await page.getByText("Agent widerrufen",{exact:true}).waitFor();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      page.once("dialog",d=>d.accept());
      await page.getByText("Agent widerrufen",{exact:true}).click();
      await page.getByText(/^Widerrufen ·/).waitFor();
      console.log("OK HTTPS owner pairing, mobile layout, revocation");
    }
    if(tag==="g21"){
      await card.locator(".diagnosis > summary").filter({hasText:fault[1]}).click();
      if(fault[1]==="SH-101"){
      await card.getByText("Alternativen prüfen",{exact:true}).click();
      await card.getByText(/Vorschlag nach Docker/).waitFor();
      }else assert.equal(await card.getByText("Alternativen prüfen",{exact:true}).count(),0);
      const pending=page.waitForEvent("download");
      await card.getByText("Diagnose exportieren",{exact:true}).click();
      const report=(await import("node:fs")).readFileSync(await (await pending).path(),"utf8");
      assert.equal(JSON.parse(report).code,fault[1]);
      for(const value of [game,owner,"private-marker","Hafen 0","fixture-only-password",url])assert(!report.includes(value));
      assert.equal(docker("inspect","--format","{{.State.Status}}",game),"exited");
      console.log("OK HTTPS Docker exit",fault[1],"redacted download, no automatic start");
    }
    if(tag==="g19"){
      await page.click('[href="#catalog"]');
      await page.fill('input[type=search]',"valheim");
      await page.click(".prepare");
      await page.fill('[name=draftName]',"Hafen 19");
      await page.locator('dialog input[type=password]').first().fill("Secret-Fixture-19");
      const request=page.waitForRequest(r=>r.url().endsWith("/api/v2/draft"));
      await page.click("dialog .primary");
      assert(!((await request).postData()??"").includes("Secret-Fixture-19"));
      await page.getByText(/Entwurf gespeichert/).waitFor();
      await page.keyboard.press("Escape");
      docker("restart",panel);
      await page.reload();
      await page.fill('input[type=search]',"valheim");
      await page.click(".prepare");
      await page.waitForSelector("[name=draftName]");
      assert.equal(await page.inputValue("[name=draftName]"),"Hafen 19");
      assert.equal(await page.locator('dialog input[type=password]').first().inputValue(),"");
      await page.keyboard.press("Escape");
      console.log("OK G19 HTTPS draft across Docker restart, no password in request or restored input");
    }
    if(tag==="g17"||tag==="g18"||tag==="g19"){
      await page.click('[href="#system"]');
      await page.getByText("Bereinigung prüfen",{exact:true}).click();
      await page.getByText(/Geschätzt freigebbar: 0 B/).waitFor();
    }
    if(tag==="g18"||tag==="g19"){
      await page.getByText("Benutzer und Sitzungen",{exact:true}).click();
      await page.getByText("Eigene Rolle erstellen",{exact:true}).click();
      await page.fill(".access [name=name]","Archivteam");
      await page.check('.access [value=backup]');
      await page.locator(".access form button").click();
      await page.locator(".access option",{hasText:"Archivteam"}).waitFor({state:"attached"});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.getByText("Einladung für 1 Stunde erstellen",{exact:true}).click();
      const code=await page.locator(".access code").innerText();
      assert.equal(code.length,64);
      const guest=await browser.newPage({ignoreHTTPSErrors:true,locale:"en",viewport:{width:320,height:760}});
      guest.setDefaultTimeout(16000);
      await guest.goto(url);
      await guest.getByText("Use invitation",{exact:true}).click();
      await guest.fill("[name=invite]",code);
      await guest.fill("[name=user]","BrowserGuest");
      await guest.fill("[name=new]","fixture-only-password");
      await guest.getByText("Create account",{exact:true}).click();
      await guest.getByText("Account created. Sign in above.",{exact:true}).waitFor();
      await guest.fill("[name=invite]",code);
      await guest.fill("[name=user]","BrowserReplay");
      await guest.fill("[name=new]","fixture-only-password");
      await guest.getByText("Create account",{exact:true}).click();
      await guest.getByText("Check the invitation, username and password.",{exact:true}).waitFor();
      await guest.fill("[name=login]","BrowserGuest");
      await guest.fill("[name=password]","fixture-only-password");
      await guest.click(".inventory-login button");
      await guest.getByText("Hafen 0",{exact:true}).waitFor();
      assert.equal(await guest.locator("article").count(),1);
      await guest.click('[href="#system"]');
      await guest.getByText("Users and sessions",{exact:true}).click();
      await guest.getByText("Active sessions",{exact:true}).waitFor();
      assert.equal(await guest.locator(".access select").count(),0);
      assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.getByText("Aktualisieren",{exact:true}).click();
      await page.locator(".access fieldset > div").filter({hasText:"BrowserGuest"}).getByText("Widerrufen",{exact:true}).click();
      await guest.waitForSelector("[name=login]");
      assert.equal(await guest.locator("article").count(),0);
      await guest.close();
      console.log("OK HTTPS DE/EN invitation, viewer scope, session list, live revocation");
    }
    await page.getByText("Abmelden",{exact:true}).click();
    await page.waitForSelector("[name=login]");
    console.log("OK HTTPS login, Docker CPU/RAM, disk, Java status fixture, limited console, cover, inactive tab, external stop, SSE, logout");
  }catch(err){
    console.error(docker("inspect","--format","{{.State.Status}}",panel));
    throw err;
  }
}finally{
  await browser?.close();
  for(const id of containers.reverse())if(docker("inspect","--format",'{{index .Config.Labels "test.g15"}}',id)===prefix)docker("rm","-f",id);
  for(const id of volumes)if(docker("volume","inspect","--format",'{{index .Labels "test.g15"}}',id)===prefix)docker("volume","rm",id);
}
