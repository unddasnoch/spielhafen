import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {createTerraria,discardTerraria,terrariaControl,terrariaStatus,terrariaOverview,terrariaUpdate} from "../packages/docker/terraria.ts";
import {readManagedConfig,writeManagedConfig,managedFile,managedFiles,readGameCredential,managedLogs,createManagedBackup,restoreManagedBackup,deleteManagedBackup} from "../packages/docker/management.ts";

const docker=(...args)=>execFileSync("docker",args,{timeout:15000,stdio:["ignore","pipe","pipe"]});
const edition=process.argv[2]??"vanilla";
assert(["vanilla","tmodloader","tshock"].includes(edition));
assert(!process.env.PANEL_STORAGE_ROOT,"Run outside the production storage pool");
const owner=randomUUID(),port=34841+["vanilla","tmodloader","tshock"].indexOf(edition);
const upgrade=process.argv.includes("--upgrade");
async function install(){
  const original=globalThis.fetch;
  if(upgrade){
    assert(edition!=="vanilla");
    const [repo,tag]=edition==="tshock"?["Pryaxis/TShock","v6.1.0"]:["tModLoader/tModLoader","v2026.10.3.0"];
    const base=`https://api.github.com/repos/${repo}/releases/`;
    // Use real metadata and the normal URL and digest checks for the older release.
    globalThis.fetch=(url,options)=>original(url===base+"latest"?base+"tags/"+tag:url,options);
  }
  try{return await createTerraria("World test",port,console.log,owner,"local",edition);}
  finally{globalThis.fetch=original;}
}
const server=await install();
const originalVersion=server.version;
let backup;
const binary=edition==="tshock"?"server/ServerPlugins/TShockAPI.dll":"server/tModLoader.dll";
const hash=()=>docker("run","--rm","--network","none","-v",`terraria-${owner}:/data:ro`,"node:24-alpine","sha256sum","/data/"+binary);
let oldHash;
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
  let firstCode;
  for(let n=0;n<(upgrade?3:2);n++){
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
    if(edition==="tshock"){
      const code=await readGameCredential(target,"server/tshock/setup-code.txt","setup-code");
      assert(/^\d{6,7}$/.test(code));
      firstCode??=code;
      assert(firstCode===code);
      assert(!(await managedLogs(target)).log.includes(code));
      await assert.rejects(readGameCredential({...target,server:{...server,edition:"vanilla"}},"server/tshock/setup-code.txt","setup-code"));
    }
    await terrariaControl(server,"stop");
    if(edition==="tshock"){
      assert(!(await managedFiles(target,"server/tshock")).entries.some(e=>e.name==="setup-code.txt"));
      await assert.rejects(managedFile(target,"server/tshock/setup-code.txt"));
    }
    console.log(edition,server.version,n?"Restart OK":"First world OK");
    if(n===0&&edition!=="vanilla"){
      if(upgrade){
        oldHash=hash();
        backup=await createManagedBackup(target);
      }
      const marker=edition==="tshock"?"server/ServerPlugins/HarborTest.dll":"Mods/HarborTest.tmod";
      const inspect=(action)=>docker("run","--rm","--network","none","--user","1000:1000","-v",`terraria-${owner}:/data`,"node:24-alpine","node","-e",`
        const fs=require("fs"),crypto=require("crypto");
        process.chdir("/data");
        const [marker,action,edition]=process.argv.slice(1);
        if(action==="add")fs.writeFileSync(marker,"test",{flag:"wx"});
        const files=["serverconfig.txt",marker,...(edition==="tshock"?["server/tshock/tshock.sqlite","server/tshock/config.json"]:[])];
        for(const file of files)console.log(crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"));
        if(action==="remove")fs.unlinkSync(marker);
      `,marker,action,edition);
      const snapshot=inspect("add");
      const updated=await terrariaUpdate(server,console.log);
      if(upgrade){
        assert.notEqual(updated.version,originalVersion);
        assert(!oldHash.equals(hash()),"Unchanged game binary");
      }
      server.version=updated.version;
      assert(snapshot.equals(inspect("remove")),"Update changed saved settings or plugin files");
      console.log(edition,"Update preserved state");
    }
    if(n===1&&upgrade){
      await restoreManagedBackup(target,backup);
      assert(oldHash.equals(hash()),"Rollback did not restore original binary");
      assert.equal(backup.terrariaVersion,originalVersion);
      server.version=backup.terrariaVersion;
      console.log(edition,"Rollback verified");
    }
  }
}finally{
  await terrariaControl(server,"stop").catch(()=>{});
  try{if(backup)await deleteManagedBackup(target,backup);}
  finally{await discardTerraria(server);}
}
