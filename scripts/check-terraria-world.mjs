import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {createTerraria,discardTerraria,terrariaControl,terrariaStatus,terrariaOverview} from "../packages/docker/terraria.ts";
import {readManagedConfig,writeManagedConfig} from "../packages/docker/management.ts";

const docker=(...args)=>execFileSync("docker",args,{timeout:15000,stdio:["ignore","pipe","pipe"]});
const edition=process.argv[2]??"vanilla";
assert(["vanilla","tmodloader","tshock"].includes(edition));
assert(!process.env.PANEL_STORAGE_ROOT,"Run outside the production storage pool");
const owner=randomUUID(),port=34841+["vanilla","tmodloader","tshock"].indexOf(edition);
const server=await createTerraria("World test",port,console.log,owner,"local",edition);
const target={kind:"terraria",server},path="serverconfig.txt";
const world=edition==="tmodloader"?"/data/Worlds/World.wld":"/data/worlds/World.wld";
const changes={worldname:"HarborTest",seed:"824633",autocreate:"1",difficulty:"1",maxplayers:"5"};
try{
  assert.equal(await terrariaStatus(server),"created");
  const before=await readManagedConfig(target,path);
  await writeManagedConfig(target,path,changes,before.hash);
  const saved=await readManagedConfig(target,path);
  for(const [key,value] of Object.entries(changes))assert.equal(saved.values[key],value);
  docker("run","--rm","--network","none","-v",`terraria-${owner}:/data:ro`,"node:24-alpine","test","!","-e",world);
  let identity;
  for(let n=0;n<2;n++){
    await terrariaControl(server,"start");
    const deadline=Date.now()+240000;
    for(;;){
      const status=await terrariaOverview(server);
      assert.equal(status.state,"running");
      if(status.listening)break;
      if(Date.now()>deadline)throw Error("No Terraria listener");
      await delay(2500);
    }
    // Modern .wld file metadata: first section pointer, .NET strings, GUID, bounds and game mode.
    const data=docker("exec",server.container,"head","-c","4096",world);
    assert.equal(data.toString("ascii",4,11),"relogic");
    let pos=data.readUInt32LE(26);
    const text=()=>{const length=data[pos++];assert(length<128);pos+=length;return data.toString("utf8",pos-length,pos);};
    assert.equal(text(),"HarborTest");
    assert.equal(text(),"824633");
    pos+=8;
    const guid=data.subarray(pos,pos+16).toString("hex");
    identity??=guid;
    assert.equal(guid,identity);
    pos+=16+4+16;
    assert.equal(data.readInt32LE(pos),1200);
    assert.equal(data.readInt32LE(pos+4),4200);
    assert.equal(data.readInt32LE(pos+8),1);
    await terrariaControl(server,"stop");
    console.log(edition,server.version,n?"Restart OK":"First world OK");
  }
}finally{
  await terrariaControl(server,"stop").catch(()=>{});
  await discardTerraria(server);
}
