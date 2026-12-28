import {execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import {promisify} from "node:util";
import assert from "node:assert/strict";
import {inspectExtension} from "../packages/docker/extensions.ts";
import {addCs2Plugins,addRustPlugins,cs2PluginInventory,rustPluginInventory} from "../packages/docker/mods.ts";

const docker=(...args:string[])=>promisify(execFile)("docker",args);
const made:string[]=[];
async function fakeTarget(kind:"rust"|"cs2",framework:boolean){
  const owner=randomUUID(),label=kind==="rust"?"local.gameserverpanel.rust":"local.gameserverpanel.cs2",volume=`${kind}-${owner}`,name=`${kind}-${owner}-test`;
  await docker("volume","create","--label",`${label}=${owner}`,volume);made.push(volume);
  const dirs=kind==="rust"?"/data/oxide/plugins":"/data/game/csgo/addons/counterstrikesharp/plugins";
  await docker("run","--rm","-v",`${volume}:/data`,"node:24-alpine","sh","-ec",`${framework?`mkdir -p ${dirs} &&`:""} chown -R 1000:1000 /data`);
  await docker("create","--name",name,"--label",`${label}=${owner}`,"-v",`${volume}:/data`,"node:24-alpine","sleep","300");
  made.push(name);
  const id=(await docker("inspect","--format","{{.Id}}",name)).stdout.trim();
  return {kind,server:{owner,container:id,port:kind==="rust"?28015:27015,game:kind}} as any;
}
try{
  const rust=await fakeTarget("rust",true);
  const {bundles:rustBundles}=await inspectExtension("rust","Demo.cs",Buffer.from("namespace Oxide.Plugins { [Info(\"Demo\",\"Me\",\"1.0\")] class Demo : RustPlugin { } }"));
  await addRustPlugins(rust,rustBundles);
  assert.deepEqual((await rustPluginInventory(rust)).plugins,["Demo.cs"]);
  await assert.rejects(addRustPlugins(rust,rustBundles),/bereits vorhanden/);
  const noFramework=await fakeTarget("rust",false);
  assert.equal((await rustPluginInventory(noFramework)).installed,false);
  await assert.rejects(addRustPlugins(noFramework,rustBundles),/Oxide\/uMod/);

  const cs2=await fakeTarget("cs2",true);
  const cs2Bundles=[{name:"MatchZy",files:[{path:"MatchZy.dll",data:Buffer.from("MZ dll")},{path:"lang/en.json",data:Buffer.from("{}")}]}];
  await addCs2Plugins(cs2,cs2Bundles);
  assert.deepEqual((await cs2PluginInventory(cs2)).plugins,["MatchZy"]);
  await assert.rejects(addCs2Plugins(cs2,cs2Bundles),/bereits vorhanden/);
  const cs2NoFramework=await fakeTarget("cs2",false);
  await assert.rejects(addCs2Plugins(cs2NoFramework,cs2Bundles),/CounterStrikeSharp/);
  console.log("Rust/CS2: Pluginordner, Framework-Sperre und Duplikatschutz OK");
}finally{
  for(const name of made.reverse()){
    if(name.includes("-test"))await docker("rm","-f",name).catch(()=>{});
    else await docker("volume","rm",name).catch(()=>{});
  }
}