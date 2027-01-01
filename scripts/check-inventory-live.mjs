import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {createServer} from "node:net";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const tag=process.env.SH_G17==="1"?"g17":"g15";
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:180000}).trim();
const prefix="sh-g15-"+randomUUID(),label="test.g15="+prefix;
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
    process.on('SIGTERM',()=>process.exit(0));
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
  const panel=run("--group-add",gid,"-v","/var/run/docker.sock:/var/run/docker.sock","-v",`${temp}:/work`,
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
    assert.equal(await card.locator("dd").nth(1).innerText(),"2");
    await card.locator("dd").nth(2).filter({hasText:"%"}).waitFor();
    assert.match(await card.locator("dd").nth(4).innerText(),/B/);
    await card.getByText("Details öffnen",{exact:true}).click();
    await card.getByText("Konsole",{exact:true}).click();
    assert.match(await card.innerText(),/ausgelassen/);
    assert.doesNotMatch(await card.innerText(),/private-marker/);
    await card.getByText("Dateien",{exact:true}).click();
    assert.match(await card.innerText(),/server.properties/);
    await card.getByText("Mods",{exact:true}).click();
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
    if(tag==="g17"){
      await page.getByText("Bereinigung prüfen",{exact:true}).click();
      await page.getByText(/Geschätzt freigebbar: 0 B/).waitFor();
    }
    await page.getByText("Abmelden",{exact:true}).click();
    await page.waitForSelector("[name=login]");
    console.log("OK HTTPS login, Docker CPU/RAM, disk, Java status fixture, limited console, cover, inactive tab, external stop, SSE, logout");
  }catch(err){
    console.error(docker("inspect","--format","{{.State.Status}}",panel),await page.locator("body").innerText().catch(()=>""));
    throw err;
  }
}finally{
  await browser?.close();
  for(const id of containers.reverse())if(docker("inspect","--format",'{{index .Config.Labels "test.g15"}}',id)===prefix)docker("rm","-f",id);
  for(const id of volumes)if(docker("volume","inspect","--format",'{{index .Labels "test.g15"}}',id)===prefix)docker("volume","rm",id);
}
