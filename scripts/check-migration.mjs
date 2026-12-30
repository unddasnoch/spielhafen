import {execFileSync} from "node:child_process";
import {mkdtemp,rm,writeFile,readFile} from "node:fs/promises";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {originalVolume,managedRunningState,managedVolume,managedFile} from "../packages/docker/management.ts";
import {selectVolume} from "../packages/docker/volume-names.ts";
import {poolPath,poolCommand} from "../packages/docker/storage-pool.ts";
import {migrationBudget,migrationPlan,moveStorage,revertStorage} from "../packages/docker/migration.ts";
assert.equal(migrationBudget(1024,1,1024).ready,false);

const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:60000}).trim();
const tmp=await mkdtemp(join(process.cwd(),".storage-test-"));
process.env.PANEL_STORAGE_ROOT=tmp;
for(const name of ["PANEL_STORAGE_ENGINE_ROOT","PANEL_BACKUP_ROOT","PANEL_BACKUP_ENGINE_ROOT"])delete process.env[name];
const image="node:24-alpine";
async function exercise(running,failStart=false,interrupt=false){
  const owner=randomUUID(),kind="enshrouded",s=originalVolume(kind,owner),tag=`${s.label}=${owner}`;
  const target={kind,server:{owner,container:""}};
  const ids=new Set(),volumes=new Set([s.volume]);
  let record;
  const hooks={
    progress:text=>{if(interrupt&&text.startsWith("Daten in"))throw Error("interrupted");},
    save(m,active){
      record=structuredClone(m);
      if(m.nextId)ids.add(m.nextId);
      volumes.add(m.snapshot);volumes.add(m.destination);
      if(active!==undefined){
        selectVolume(s.volume,active?m.destination:undefined);
        target.server.container=active?m.next:m.old;
      }
    },
    async control(action){
      if(action==="start"&&failStart&&record.phase==="review")throw Error("simulated start failure");
      docker(action,...(action==="stop"?["--time","2"]:[]),target.server.container);
    }
  };
  assert(!docker("volume","ls","-q").split(/\r?\n/).includes(s.volume));
  docker("volume","create","--label",tag,s.volume);
  try{
    docker("run","--rm","--network","none","-v",`${s.volume}:/seed`,image,"node","-e",`
      const fs=require("node:fs");
      fs.chownSync("/seed",1000,1000);
      fs.writeFileSync("/seed/world.txt","original");
      fs.chownSync("/seed/world.txt",1000,1000);
      fs.chmodSync("/seed/world.txt",0o600);`);
    const id=docker("create","--network","none","--label",tag,"-v",`${s.volume}:/data`,"--user","1000:1000","--memory","128m",image,"sleep","600");
    target.server.container=id;ids.add(id);
    if(running)docker("start",id);
    const plan=await migrationPlan(target);
    assert(plan.ready&&plan.running===running&&plan.bytes===8);
    await assert.rejects(moveStorage(target,"stale",hooks),/erneut/);
    if(interrupt){
      await assert.rejects(moveStorage(target,plan.id,hooks),/interrupted/);
      assert.equal(record.phase,"failed");
      assert(record.hash);
    }else if(failStart){
      await assert.rejects(moveStorage(target,plan.id,hooks),/simulated/);
      assert.equal(record.phase,"reverted");
    }else{
      await moveStorage(target,plan.id,hooks);
      assert.equal(record.phase,"review");
      // Reconstruct the active mapping from the persisted record after a restart.
      selectVolume(s.volume);
      selectVolume(s.volume,JSON.parse(JSON.stringify(record)).destination);
      assert.equal(await managedRunningState(target),running?"running":"stopped");
      assert.equal(docker("inspect","--format","{{.HostConfig.Memory}}",record.nextId),"134217728");
      const dest=await poolPath(record.destination);
      assert.equal(await readFile(join(dest,"world.txt"),"utf8"),"original");
      if(!running)assert.equal((await managedFile(target,"world.txt")).text,"original");
      await writeFile(join(dest,"world.txt"),"after");
      await revertStorage(target,record,hooks);
      assert.equal(await readFile(join(dest,"world.txt"),"utf8"),"after");
    }
    assert.equal(target.server.container,id);
    assert.equal(managedVolume(kind,owner).volume,s.volume);
    assert.equal(await managedRunningState(target),running?"running":"stopped");
    assert.equal(docker("run","--rm","--network","none","-v",`${s.volume}:/test:ro`,image,"cat","/test/world.txt"),"original");
    console.log("OK migration",running?"running":"stopped",interrupt?"interrupted":failStart?"automatic rollback":"manual rollback");
  }finally{
    for(const id of ids){
      assert.equal(docker("inspect","--format",`{{index .Config.Labels "${s.label}"}}`,id),owner);
      docker("rm","-f",id);
    }
    for(const name of volumes){
      if(!docker("volume","ls","-q").split(/\r?\n/).includes(name))continue;
      assert.equal(docker("volume","inspect","--format",`{{index .Labels "${s.label}"}}`,name),owner);
      if(!await poolCommand(["volume","rm",name]))docker("volume","rm",name);
    }
  }
}
try{
  await exercise(false);
  await exercise(true);
  await exercise(true,true);
  await exercise(true,false,true);
}finally{await rm(tmp,{recursive:true,force:true});}
