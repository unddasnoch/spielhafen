import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {appArgs,appControl,appState,deploy,softwareConfig,type Software} from "../packages/docker/software.ts";

const config=softwareConfig.parse({name:"Demo",repo:"https://github.com/example/demo.git",runtime:"node",branch:"main",port:39871,auto:true});
test("Software: GitHub-Pfade, feste Laufzeiten und lokale Bindung",()=>{
  assert.equal(config.repo,"example/demo");
  for(const field of [{repo:"https://other.invalid/example/demo"},{repo:"../x"},{branch:"../../main"},{runtime:"sh"},{command:"test"}])
    assert.ok(!softwareConfig.safeParse({...config,...field}).success);
  for(const runtime of ["node","java","python","dotnet","ruby"] as const){
    const args=appArgs({...config,runtime},randomUUID());
    assert.ok(args.includes("127.0.0.1:39871:8080/tcp"));
    assert.ok(args.includes("1000:1000")&&args.includes("no-new-privileges"));
    assert.ok(!args.includes("--privileged")&&!args.includes("-v"));
    assert.ok(!args.join(" ").includes(config.repo));
  }
});

test("Software: Node-Start, Update und Rückkehr nach Fehlstart",{skip:process.env.SOFTWARE_LIVE!=="1"},async()=>{
  const dir=mkdtempSync(join(tmpdir(),"software-")),id=randomUUID(),apps:Software[]=[];
  function source(value:string){
    writeFileSync(join(dir,"repo/package.json"),JSON.stringify({name:"demo",version:"1.0.0",scripts:{start:"node index.js"}}));
    writeFileSync(join(dir,"repo/index.js"),value?`require("http").createServer((_,res)=>res.end("${value}")).listen(8080,"0.0.0.0")`:"process.exit(1)");
    return execFileSync("tar",["-czf","-","-C",dir,"repo"]);
  }
  mkdirSync(join(dir,"repo"));
  try{
    const first=await deploy(config,id,"first",source("one"));apps.push(first);
    const second=await deploy(config,id,"second",source("two"),first);apps.push(second);
    assert.equal(await (await fetch("http://127.0.0.1:39871")).text(),"two");
    await assert.rejects(deploy(config,id,"bad",source(""),second));
    assert.equal(await appState(second),"running");
  }finally{
    for(const app of apps){
      if(await appState(app)==="running")await appControl(app,"stop");
      await appControl(app,"delete");
    }
    rmSync(dir,{recursive:true});
  }
});
