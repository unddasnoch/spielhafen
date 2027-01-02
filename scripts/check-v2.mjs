import {execFileSync,spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {readFileSync,mkdtempSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

const image=process.argv[2];
assert(/^spielhafen-v2:(ci|g02)$/.test(image));
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:30000}).trim();
const dir=mkdtempSync(join(tmpdir(),"sh-contract-"));
try{
  for(const name of ["frontend","backend"])mkdirSync(join(dir,name));
  copyFileSync("frontend/client.ts",join(dir,"frontend/client.ts"));
  const spec=JSON.parse(readFileSync("backend/openapi.json","utf8"));
  spec.paths["/api/v2/status"].get.operationId="changed";
  writeFileSync(join(dir,"backend/openapi.json"),JSON.stringify(spec));
  assert.throws(()=>execFileSync(process.execPath,[resolve("frontend/generate.mjs"),"--check"],{cwd:dir,stdio:"pipe"}),e=>e.status===1);
}finally{rmSync(dir,{recursive:true,force:true})}
const legacy=spawnSync("docker",["run","--rm","--network","none","-e","PANEL_IN_CONTAINER=1",image],{encoding:"utf8",timeout:10000});
assert.equal(legacy.status,1);
assert.match(legacy.stderr,/legacy configuration.*1\.25\.0/);
for(const mode of ["engine_unavailable","maintenance","invalid_config"]){
  const name="sh-v2-"+randomUUID();
  const flags=mode==="maintenance"?["-e","PANEL_MAINTENANCE=1"]:mode==="invalid_config"?["-e","PANEL_PORT=bad"]:[];
  const id=docker("run","-d","--read-only","--cap-drop=ALL","--security-opt=no-new-privileges","--name",name,
    "-p","127.0.0.1::3000",...flags,image);
  try{
    const info=JSON.parse(docker("inspect",id))[0];
    assert.equal(info.Config.User,"1000:1000");
    assert.equal(info.Mounts.length,0);
    if(mode==="invalid_config"){
      const logs=spawnSync("docker",["logs","--tail","10",id],{encoding:"utf8"});
      assert.equal(logs.status,0);
      assert.match(logs.stdout+logs.stderr,/invalid_config: diagnostic endpoint on loopback only/);
      assert.equal(await fetch("http://"+docker("port",id,"3000/tcp"),{signal:AbortSignal.timeout(1500)}).then(()=>true,()=>false),false);
    }else{
      const base="http://"+docker("port",id,"3000/tcp");
      for(let i=0;i<30;i++){
        if(await fetch(base+"/livez").then(r=>r.ok).catch(()=>false))break;
        await delay(100);
      }
      for(const path of ["/","/app.css","/app.js","/livez","/api/v2/status","/readyz"]){
        const res=await fetch(base+path,{signal:AbortSignal.timeout(3000)});
        assert.equal(res.headers.get("referrer-policy"),"no-referrer");
        assert.equal(res.headers.get("x-content-type-options"),"nosniff");
        assert.match(res.headers.get("content-security-policy")??"",/form-action 'self'/);
        assert.equal(res.status,path==="/readyz"?503:200);
        const text=await res.text();
        assert(text.length>20);
        if(res.headers.get("content-type").includes("application/json")){
          const value=JSON.parse(text);
          assert.equal(value.state??value.code,mode);
          assert.equal(value.requestId,res.headers.get("x-request-id"));
        }
      }
      if(process.env.V2_CHROME){
        const {createRequire}=await import("node:module");
        const browser=await createRequire(import.meta.url)("playwright-core").chromium.launch({channel:"chrome"});
        try{
          for(const width of [320,1440]){
            const p=await browser.newPage({locale:"de-DE",viewport:{width,height:800}});
            await p.goto(base);
            await p.getByText(mode==="maintenance"?/Wartungsmodus/:/Docker nicht erreichbar/).waitFor({timeout:5000});
            await p.locator("button").click();
            await p.getByText(mode==="maintenance"?/Maintenance mode/:/Docker unavailable/).waitFor({timeout:5000});
            assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
          }
        }finally{await browser.close()}
      }
    }
    docker("stop","-t","10",id);
    assert.equal(docker("inspect","-f","{{.State.ExitCode}}",id),"0");
    console.log("OK",mode);
  }finally{docker("rm","-f",id)}
}
