import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";

const docker=(...args)=>execFileSync("docker",args,{timeout:30000,encoding:"utf8"}).trim();
const owner=randomUUID(),label="local.spielhafen.test";
const id=docker("run","-d","--label",`${label}=${owner}`,"--network","none","--read-only","--cap-drop=ALL",
  "--security-opt=no-new-privileges","--tmpfs","/tmp:mode=1777,size=64m","--memory=256m","--memory-swap=512m",
  "-v","/var/run/docker.sock:/var/run/docker.sock:ro","-e","SH_LIMIT_FIXTURE=1","spielhafen-v2:g06-limits");
function verify(){
  const c=JSON.parse(docker("inspect",id))[0];
  assert.equal(c.Id,id);
  assert.equal(c.Config.Labels[label],owner);
  assert.equal(c.Config.Image,"spielhafen-v2:g06-limits");
  assert(c.Mounts.some(m=>m.Destination==="/var/run/docker.sock"&&!m.RW));
}
try{
  for(let i=0;i<80;i++){
    if(docker("logs",id).includes("result memory"))break;
    assert.equal(docker("inspect","-f","{{.State.Running}}",id),"true",docker("logs",id));
    await delay(100);
  }
  assert.match(docker("logs",id),/result memory/);
  verify();
  docker("update","--memory=512m","--memory-swap=512m",id);
  const code=docker("wait",id),log=docker("logs",id);
  console.log(log);
  assert.equal(code,"0");
  assert.match(log,/result ok/);
}finally{verify();docker("rm","-f",id)}
