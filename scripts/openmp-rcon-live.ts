import {execFile,spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {promisify} from "node:util";
import assert from "node:assert/strict";
import {changeOmpRconPassword} from "../packages/docker/openmp.ts";

const docker=(...args:string[])=>promisify(execFile)("docker",args);
const owner=randomUUID(),volume=`omp-${owner}`,name=`omp-${owner}-test`,label=`local.gameserverpanel.openmp=${owner}`;
try{
  await docker("volume","create","--label",label,volume);
  await docker("run","--rm","-v",`${volume}:/srv/Server`,"node:24-alpine","sh","-ec",'mkdir -p /srv/Server && printf \'{"name":"Alt","network":{"port":7777},"rcon":{"enable":true,"password":"oldpassword123"}}\' > /srv/Server/config.json && chown -R 1000:1000 /srv/Server');
  await docker("create","--name",name,"--label",label,"-v",`${volume}:/srv/Server`,"node:24-alpine","sleep","300");
  const id=(await docker("inspect","--format","{{.Id}}",name)).stdout.trim();
  const target={owner,container:id,name:"Test",port:7777,mode:"custom"};
  await assert.rejects(changeOmpRconPassword(target,"changeme123"),/Standardplatzhalter/);
  await changeOmpRconPassword(target,"newpassword456");
  const config=JSON.parse((await docker("run","--rm","-v",`${volume}:/srv/Server`,"node:24-alpine","node","-e",'console.log(require("fs").readFileSync("/srv/Server/config.json","utf8"))')).stdout);
  assert.equal(config.name,"Alt");assert.equal(config.network.port,7777);assert.deepEqual(config.rcon,{enable:true,password:"newpassword456"});
  await docker("start",name);
  await assert.rejects(changeOmpRconPassword(target,"anotherPassword789"),/zuerst stoppen/);
  console.log("open.mp: RCON-Passwortwechsel bei gestopptem Server, Schutz bei laufendem Server OK");
}finally{
  await docker("rm","-f",name).catch(()=>{});
  await docker("volume","rm",volume).catch(()=>{});
}