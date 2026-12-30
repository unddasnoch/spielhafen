import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {managedVolume,readGameCredential,readManagedConfig,writeManagedConfig} from "../packages/docker/management.ts";
import assert from "node:assert/strict";
const docker=(...args)=>execFileSync("docker",args,{encoding:"utf8"}).trim();
const owner=crypto.randomUUID(),kind="enshrouded",s=managedVolume(kind,owner),path="enshrouded_server.json",label=s.label+"="+owner;
const raw=readFileSync("images/enshrouded/run.sh","utf8").split("<<'JSON'")[1].split("\nJSON")[0].trim();
docker("volume","create","--label",label,s.volume);
let container;
try{
 docker("run","--rm","--network","none","-v",s.volume+":/data","node:24-alpine","node","-e","const fs=require('fs');fs.chownSync('/data',1000,1000);fs.writeFileSync('/data/enshrouded_server.json',process.argv[1])",raw);
 container=docker("create","--network","none","--label",label,"-v",s.volume+":/data","node:24-alpine");
 const target={kind,server:{owner,container}},key="userGroups.name=Friend.password";
 const before=await readManagedConfig(target,path);
 await writeManagedConfig(target,path,{[key]:"Example123",slotCount:"7",enableTextChat:"false"},before.hash);
 const after=await readManagedConfig(target,path);
 assert(!Object.hasOwn(after.values,key));
 assert.equal(await readGameCredential(target,path,key),"Example123");
 await assert.rejects(readGameCredential(target,path,"slotCount"));
 const doc=JSON.parse(docker("run","--rm","--network","none","-v",s.volume+":/data:ro","node:24-alpine","cat","/data/"+path));
 assert(doc.slotCount===7&&doc.enableTextChat===false&&doc.userGroups[1].password==="Example123");
 console.log("OK Docker: password, slots, chat before first start");
}finally{
 if(container)docker("rm",container);
 docker("volume","rm",s.volume);
}
