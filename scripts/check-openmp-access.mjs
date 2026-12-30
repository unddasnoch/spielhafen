import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {installOmp,configureOmp,ompControl,ompInfo,discardOmp} from "../packages/docker/openmp.ts";
import {readManagedConfig,writeManagedConfig,managedConfigSpecs} from "../packages/docker/management.ts";
import {creationChanges} from "../packages/config/creation.ts";

assert(!process.env.PANEL_STORAGE_ROOT);
const port=34844,path="config.json";
const password=randomBytes(12).toString("hex");
const {server}=await installOmp("Local access test",port,"local",{mode:"gungame"},randomBytes(16).toString("hex"));
const target={kind:"openmp",server};
async function check(locked){
  await ompControl(server,"start");
  let info;
  for(let n=0;n<12&&!info;n++)info=await ompInfo(port).catch(()=>null);
  assert.deepEqual(info,{online:0,max:17,locked});
  await ompControl(server,"stop");
  const config=await readManagedConfig(target,path);
  assert(!JSON.stringify(config).includes(password));
  assert.equal(config.protectedKeys.includes("password"),locked);
}
try{
  const initial=creationChanges("openmp",managedConfigSpecs("openmp"),{password,max_players:"17"});
  await writeManagedConfig(target,path,initial.get(path),(await readManagedConfig(target,path)).hash);
  await check(true);
  await configureOmp(server,"derby");
  await check(true);
  await writeManagedConfig(target,path,{password:""},(await readManagedConfig(target,path)).hash);
  await check(false);
  console.log("OK open.mp UDP: 17 slots, protected, protected after mode change, then open");
}finally{
  await ompControl(server,"stop").catch(()=>{});
  await discardOmp(server);
}
