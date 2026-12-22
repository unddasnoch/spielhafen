import {execFileSync} from "node:child_process";
import {randomBytes,randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {worldControl} from "../packages/docker/enshrouded.ts";

const owner=randomUUID(),volume="cs2-"+owner,label="local.gameserverpanel.cs2="+owner;
const docker=(...args:string[])=>execFileSync("docker",args,{encoding:"utf8"}).trim();
const sample=randomBytes(16).toString("hex");
docker("volume","create","--label",label,volume);
let container="";
try{
  container=docker("create","--init","--network","none","--label",label,"-v",volume+":/data","--cap-drop","ALL",
    "--tmpfs","/run/spielhafen:rw,noexec,nosuid,nodev,size=1m,uid=1000,gid=1000,mode=0700",
    "--entrypoint","sleep","spielhafen-cs2:1","120");
  const w={owner,container,game:"cs2" as const,port:27015};
  await assert.rejects(worldControl(w,"start","bad"),/Steam-Token/);
  await worldControl(w,"start",sample);
  assert.ok(docker("exec",container,"cat","/run/spielhafen/login.cfg")===`sv_setsteamaccount "${sample}"`);
  assert.ok(!docker("inspect",container).includes(sample)&&!docker("logs",container).includes(sample));
  await worldControl(w,"stop");
  docker("start",container);
  docker("exec",container,"test","!","-e","/run/spielhafen/login.cfg");
  console.log("Testwert per stdin im tmpfs angekommen, keine Docker-Metadaten oder Logs, nach Neustart entfernt");
}finally{
  if(container){
    const w={owner,container,game:"cs2" as const,port:27015};
    await worldControl(w,"stop");await worldControl(w,"delete");
  }else if(docker("volume","inspect","--format",'{{index .Labels "local.gameserverpanel.cs2"}}',volume)===owner)docker("volume","rm",volume);
}
