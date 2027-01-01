import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";

const meta=JSON.parse(readFileSync("deploy/platforms.json"));
const run=(...args)=>execFileSync("docker",args,{timeout:150000,encoding:"utf8"}).trim();
const image=`ghcr.io/unddasnoch/spielhafen@${meta.digest}`;
const name="sh-upgrade-"+randomUUID();
const volumes=[];
let id;
try{
  for(const suffix of ["data","keys"]){
    const volume=name+"-"+suffix;
    assert(!run("volume","ls","-q").split(/\r?\n/).includes(volume));
    volumes.push(run("volume","create","--label","sh.test="+name,volume));
  }
  // No host ports, Docker socket or existing installation directories.
  const mounts=["-v",`${volumes[0]}:/data`,"-v",`${volumes[1]}:/keys`];
  run("run","--rm","--network","none",...mounts,"node:24-alpine","chown","1000:1000","/data","/keys");
  id=run("create","--network","none","--name",name,...mounts,image);
  for(const create of [true,false]){
    run("start",id);
    run("exec",id,"node","-e",`
      const fs=require('node:fs'),origin='http://127.0.0.1:3000';
      (async()=>{
        for(let i=0;i<120;i++){
          if(await fetch(origin+'/api/auth').then(r=>r.ok,()=>false))break;
          await new Promise(resolve=>setTimeout(resolve,250));
        }
        const body={password:'G23-disposable-panel-42!'};
        if(${create})body.code=fs.readFileSync('/data/SETUP-CODE.txt','utf8').match(/Einrichtungscode: *([a-f0-9]+)/i)[1];
        const r=await fetch(origin+'/api/${create?'setup/account':'login'}',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
        if(!r.ok||!(await r.json()).ok||!r.headers.has('set-cookie'))throw Error('account check '+r.status);
      })()`);
    run("stop",id);
    if(create)console.log(run("run","--rm","--network","none","-e","SH_PUBLISHED_COPY=1",
      "-v",`${volumes[0]}:/old-data:ro`,"-v",`${volumes[1]}:/old-keys:ro`,
      "-v",`${process.cwd()}/backend:/src:ro`,"spielhafen-v2:g23-build","go","test","-count=1","-run","^TestPublishedUpgrade$","./internal/database"));
  }
  console.log("OK published",meta.stable,"account → copy → upgrade → rollback → upgrade → v2 login → rollback refused after write; original login OK");
}finally{
  if(id)run("rm","-f",id);
  for(const v of volumes)if(run("volume","inspect","--format",'{{index .Labels "sh.test"}}',v)===name)run("volume","rm",v);
}
