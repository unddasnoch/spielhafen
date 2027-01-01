// Host-side test supervisor. Uses only newly allocated fixture volumes.
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const key=randomUUID(),label="test.g17="+key;
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:180000}).trim();
const volumes=[],containers=[];
const volume=()=>{
 const v=docker("volume","create","--label",label,"g17-"+randomUUID());
 volumes.push(v);return v;
};
let browser;
try{
 const old=volume(),next=volume();
 docker("run","--rm","--network","none","-v",`${old}:/work`,"-e","SH_FIXTURE=/fixture","-e","SH_INVENTORY_FIXTURE=1",
 "-e","SH_CONTAINER_ID=fixture-only","-e","SH_GAME_VOLUME=fixture-volume","spielhafen-v2:g17-build","go","test","-count=1","-run","^TestInventoryExport$","./internal/database");
 const gid=docker("run","--rm","--network","none","-v","/var/run/docker.sock:/var/run/docker.sock:ro","node:24-alpine","stat","-c","%g","/var/run/docker.sock");
 browser=await chromium.launch({channel:"chrome"});
 const port=34000+Math.floor(Math.random()*10000),url=`https://127.0.0.1:${port}`;
 const run=async(v,version)=>{
 const id=docker("run","-d","--label",label,"--group-add",gid,"-v","/var/run/docker.sock:/var/run/docker.sock","-v",`${v}:/work`,
 "-e","PANEL_V2_ROOT=/work/fixture","-e","PANEL_KEY_FILE=/work/fixture/legacy.key","-e","PANEL_TLS_KEY=/work/fixture/key.pem",
 "-e","PANEL_TLS_CERT=/work/fixture/cert.pem","-e",`PANEL_ORIGIN=${url}`,"-p",`127.0.0.1:${port}:3000`,`spielhafen-v2:g17-${version}`);
 containers.push(id);
 const page=await browser.newPage({ignoreHTTPSErrors:true,locale:"de-DE"});
 page.setDefaultTimeout(15000);
 await page.goto(url);
 await page.fill("[name=login]","admin");
 await page.fill("[name=password]","fixture-only-password");
 await page.click("form button");
 await page.getByText("Hafen 0",{exact:true}).waitFor();
 const preview=page.getByText("Bereinigung prüfen",{exact:true});
 if(version==="runtime"){
  await preview.click();
  await page.getByText(/Geschätzt freigebbar: 0 B/).waitFor();
 }else assert.equal(await preview.count(),0);
 await page.close();
 docker("stop",id);
 console.log(version,"HTTPS login and inventory OK");
 };
 const migrate=readFileSync("backend/internal/database/schema/00008_updates.sql","utf8");
 const db=(v,code)=>docker("run","--rm","--network","none","--user","1000:1000","-v",`${v}:/work`,"node:24-alpine","node","-e",`
 const fs=require("node:fs"),root="/work/fixture/";
 const path=root+fs.readdirSync(root).find(x=>fs.statSync(root+x).isDirectory())+"/panel.db";
 const db=new (require("node:sqlite").DatabaseSync)(path);
 ${code}
 console.log(db.prepare("SELECT count(*) n FROM sqlite_schema WHERE name='resource_journal'").get().n);
 db.close();`);
 assert.equal(db(old,""),"0");
 await run(old,"previous");
 docker("run","--rm","--network","none","-v",`${old}:/old:ro`,"-v",`${next}:/new`,"node:24-alpine","cp","-a","/old/fixture","/new/");
 assert.equal(db(next,`db.exec(${JSON.stringify("BEGIN;"+migrate+"\nCOMMIT;")})`),"1");
 await run(next,"runtime");
 assert.equal(db(old,""),"0");
 await run(old,"previous");
 console.log("Panel image + SQLite rollback OK");
}finally{
 await browser?.close();
 for(const c of containers)if(docker("inspect","-f",'{{index .Config.Labels "test.g17"}}',c)===key)docker("rm","-f",c);
 for(const v of volumes)if(docker("volume","inspect","-f",'{{index .Labels "test.g17"}}',v)===key)docker("volume","rm",v);
}
