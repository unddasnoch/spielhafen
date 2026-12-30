import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync,existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { ping,statusPing,files,discardInstance,type Instance } from "../packages/docker/paper.ts";
import {gunzipSync} from "node:zlib";
import {revision} from "../packages/sources/paper.ts";
import {factorioAdapter} from "../packages/docker/factorio.ts";
import {sendManagedCommand} from "../packages/docker/console.ts";
import {readManagedConfig,writeManagedConfig,type ManagedServer} from "../packages/docker/management.ts";

const kind=process.argv[2]??"paper";
const factory=kind==="factorio"||kind==="factorio-experimental";
const consent=factory?process.env.TEST_FACTORIO_REVISION:process.env.TEST_EULA_REVISION;
assert(factory||["paper","vanilla","fabric","quilt","purpur","forge","neoforge","bedrock","bedrock-preview"].includes(kind));
if (!consent) throw Error("Persönliche EULA-Zustimmung für Testserver und Revisionshash erforderlich");
assert(!process.env.PANEL_STORAGE_ROOT);
assert.equal(factory?(await factorioAdapter.terms())[0].revision:await revision(),consent);
const dir=mkdtempSync(join(tmpdir(),"paper-test-"));
const origin="http://127.0.0.1:31987";
const password=randomBytes(24).toString("hex");
let cookie="";
function start(){
  return spawn(process.execPath,["apps/panel/api/server.ts"],{
    env:{...process.env,PANEL_DATA:dir,PANEL_HOST:"127.0.0.1",PANEL_KEY_FILE:join(dir,"test.key"),PANEL_PORT:"31987"},stdio:["ignore","pipe","inherit"]});
}
let server=start();
async function ready(){
  let out="";
  for await (const chunk of server.stdout.iterator({destroyOnReturn:false})){
    out+=chunk;
    if(out.includes(origin)) return existsSync(join(dir,"SETUP-CODE.txt"))?readFileSync(join(dir,"SETUP-CODE.txt"),"utf8").match(/^Einrichtungscode: (\w+)$/m)?.[1]:undefined;
  }
  throw Error("API nicht gestartet");
}
async function api(path:string,body?:object,status=200){
  const res=await fetch(`${origin}/api/${path}`,{method:body?"POST":"GET",
    headers:{origin,cookie,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
  const json=await res.json() as any;
  assert.equal(res.status,status,`${path}: ${json.error??res.status}`);
  if(res.headers.has("set-cookie")) cookie=res.headers.get("set-cookie")!.split(";")[0];
  return json;
}
const docker=(...args:string[])=>execFileSync("docker",args,{encoding:"utf8",stdio:"pipe"}).trim();
let container="",instance:Instance|undefined;
async function factorio(){
  const versionId=kind==="factorio"?"stable":"experimental",port=34848;
  assert(!docker("image","ls","-q","spielhafen-factorio:1"));
  const {terms}=await api("factorio",{action:"prepare",name:"Testwelt",versionId,port,exposure:"local"});
  assert.deepEqual(terms.map((t:{revision:string})=>t.revision),[consent]);
  const {pending,versions}=await api("factorio"),id=pending.owner;
  const gamePassword=randomBytes(12).toString("hex");
  const creation={name:"HarborTest",game_password:gamePassword,max_players:"17","visibility.public":"false",
    "visibility.lan":"false",seed:"824633",peaceful_mode:"true","autoplace_controls.iron-ore.richness":"2"};
  const find=()=>docker("ps","-aq","--no-trunc","--filter",`label=local.gameserverpanel.factorio=${id}`);
  try{
    await api("factorio",{action:"install",owner:id,revisions:[consent],creation});
    const c=find();
    assert.match(c,/^[a-f0-9]{64}$/);
    const version=versions.find((v:{id:string})=>v.id===versionId).version;
    const target:ManagedServer={kind:"factorio",server:{owner:id,container:c,name:"Testwelt",port,versionId,version}};
    assert.equal(docker("port",c,"34197/udp"),`127.0.0.1:${port}`);
    const path="config/server-settings.json";
    for(let n=0;n<2;n++){
      if(n)await api("factorio",{action:"start",id});
      for(let j=0;j<90;j++){
        await delay(1000);
        if(docker("inspect","-f","{{.State.Running}}",c)!=="true")throw Error("Factorio stopped before readiness");
        if(docker("logs",c).includes("Hosting game"))break;
      }
      const read=(file:string)=>docker("exec",c,"cat","/data/"+file);
      const settings=JSON.parse(read(path));
      assert(JSON.parse(read("mods/mod-list.json")).mods.some((m:{name:string;enabled:boolean})=>m.name==="base"&&m.enabled));
      assert(settings.game_password===(n?"":gamePassword)&&settings.max_players===17&&!settings.visibility.public);
      const logs=docker("logs",c);
      assert(!logs.includes(gamePassword)&&!logs.includes(read(".panel-rcon")));
      const map=JSON.parse(read("config/map-gen-settings.json"));
      assert(map.seed===824633&&map.peaceful_mode&&map.autoplace_controls["iron-ore"].richness===2);
      const command=async(text:string)=>(await sendManagedCommand(target,text)).output;
      assert((await command("/seed")).includes("824633"),"Seed not confirmed by server");
      assert((await command("/config get max-players")).includes("17"));
      await api("factorio",{action:"stop",id});
      const config=await readManagedConfig(target,path);
      assert(!JSON.stringify(config).includes(gamePassword));
      if(!n)await writeManagedConfig(target,path,{game_password:""},config.hash);
      console.log(kind,version,n?"restart without password":"password configured","seed and slots confirmed");
    }
  }finally{
    if(find()){
      await api("factorio",{action:"stop",id});
      await api("factorio",{action:"delete",id,confirm:String(port)});
    }
  }
}
async function bedrock(){
  const versionId=kind==="bedrock"?"release":"preview",port=34847;
  assert(!docker("image","ls","-q","spielhafen-bedrock:1"));
  const {terms}=await api("bedrock",{action:"prepare",name:"Testwelt",versionId,port,exposure:"local"});
  assert.deepEqual(terms.map((t:{revision:string})=>t.revision),[consent]);
  const {pending}=await api("bedrock"),id=pending.owner;
  const creation={"level-name":"HarborTest","level-seed":"824633","max-players":"17",difficulty:"hard"};
  try{
    await api("bedrock",{action:"install",owner:id,revisions:[consent],creation});
    const c=docker("ps","-aq","--filter",`label=local.gameserverpanel.bedrock=${id}`);
    assert.match(c,/^[a-f0-9]{12}$/);
    assert.equal(docker("port",c,"19132/udp"),`127.0.0.1:${port}`);
    assert.equal(docker("port",c,"19132/tcp"),`127.0.0.1:${port}`);
    for(let n=0;n<2;n++){
      if(n)await api("bedrock",{action:"start",id});
      let response;
      for(let j=0;j<25&&!response;j++){
        await delay(1000);
        response=await fetch(`http://127.0.0.1:${port}/`,{signal:AbortSignal.timeout(2000),redirect:"error"}).catch(()=>undefined);
      }
      assert(response,"Bedrock HTTP signaling unavailable");
      await response.body?.cancel();
      const settings=docker("exec",c,"cat","/data/server.properties").split(/\r?\n/);
      assert(settings.includes(`server-udp-ports=${port}:19132`)&&settings.includes("max-players=17"));
      assert(!docker("logs",c).includes("Contents of server.properties"));
      await api("bedrock",{action:"stop",id});
      const path=join(dir,`bedrock-${n}.dat`);
      docker("cp",`${c}:/data/worlds/HarborTest/level.dat`,path);
      const raw=readFileSync(path),seed=Buffer.alloc(8);
      seed.writeBigInt64LE(824633n);
      assert(raw.includes(Buffer.concat([Buffer.from("\x04\x0a\x00RandomSeed"),seed])),"Bedrock seed missing");
      assert(raw.includes(Buffer.from("\x03\x0a\x00Difficulty\x03\x00\x00\x00")),"Bedrock difficulty missing");
      console.log(kind,n?"restart":"first start","HTTP",response.status,"UDP mapping, configured slots, seed and difficulty OK");
    }
  }finally{
    if(docker("ps","-aq","--filter",`label=local.gameserverpanel.bedrock=${id}`)){
      await api("bedrock",{action:"stop",id});
      await api("bedrock",{action:"delete",id,confirm:String(port)});
    }
  }
}
async function online(){
  for(let n=0;n<100;n++){
    const result=await ping().catch(()=>null);
    if(result && (await api("status")).status.startsWith("Online")){
      assert.equal((await statusPing(25565)).max,17);
      console.log("Minecraft Status 127.0.0.1:25565",result);
      console.log(docker("logs","--tail","50",container).split("\n").filter(l=>/Done \(|Starting Minecraft server on|Starting minecraft server version/.test(l)).slice(-3).join("\n"));
      return;
    }
    if(docker("inspect","-f","{{.State.Running}}",container)!=="true") break;
    await delay(2000);
  }
  throw Error("Server nicht bereit");
}
try{
  const code=await ready();
  await api("status",undefined,401);
  await api("login",{code,password});
  await api("setup/profile",{path:"local",access:"local"});
  await api("logout",{});
  await api("login",{password:"wrong-password"},400);
  await api("login",{password});
  console.log("Login, Logout und Zugriffsschutz OK");
  if(factory)await factorio();
  else if(kind.startsWith("bedrock"))await bedrock();
  else await javaTest();
}finally{
  server.kill();
  if(instance)await discardInstance(instance);
  if(server.exitCode===null && !server.signalCode) await once(server,"exit");
  rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
async function javaTest(){
  await api("action",{action:"prepare",kind,exposure:"local"});
  const d=(await api("status")).draft;
  assert.equal(d.revision,consent);
  await api("action",{action:"decline"});
  assert.equal((await api("status")).draft,null);
  await api("action",{action:"prepare",kind,exposure:"local"});
  await api("action",{action:"save",heap:2304});
  server.kill(); await once(server,"exit");
  server=start();await ready();
  const resumed=(await api("status")).draft;
  assert.equal(resumed.heap,2304);
  assert.equal(resumed.revision,consent);
  assert.equal(resumed.release.kind??"paper",kind);
  await api("action",{action:"install",revision:consent},400);
  await api("action",{action:"accept",revision:"stale"},400);
  await api("action",{action:"accept",revision:consent});
  console.log("Ablehnung, Fortsetzen nach Panel-Neustart, Revisionsprüfung und Zustimmung OK",d.release.version,d.release.build);
  await api("action",{action:"install",revision:consent,creation:{"level-seed":"824633","max-players":"17",difficulty:"hard"}});
  const i=(await api("status")).instance;
  instance=i;container=i.container;
  assert.equal(docker("port",container,"25565/tcp"),"127.0.0.1:25565");
  console.log("Docker",container);
  await online();
  await api("action",{action:"stop",id:i.owner});
  const {values}=await files(i);
  assert.equal(values["level-seed"],"824633");
  assert.equal(values.difficulty,"hard");
  const level=join(dir,"level.dat");
  docker("cp",`${container}:/game/world/level.dat`,level);
  const nbt=gunzipSync(readFileSync(level));
  const seed=Buffer.alloc(8);
  seed.writeBigInt64BE(824633n);
  const tag=Buffer.concat([Buffer.from("\x04\x00\x04seed"),seed]);
  if(!nbt.includes(tag)){
    const settings=join(dir,"world_gen_settings.dat");
    const root=["paper","purpur"].includes(kind)?"dimensions/minecraft/overworld/":"";
    docker("cp",`${container}:/game/world/${root}data/minecraft/world_gen_settings.dat`,settings);
    assert(gunzipSync(readFileSync(settings)).includes(tag),"World seed missing");
  }
  assert(nbt.includes(Buffer.from("\x01\x00\x0aDifficulty\x03"))||
    nbt.includes(Buffer.from("\x08\x00\x0adifficulty\x00\x04hard")),"World difficulty missing");
  console.log(kind,"world seed, difficulty, slots and local binding OK");
  assert.equal((await api("status")).status,"Gestoppt");
  await assert.rejects(ping());
  console.log("Stopp bestätigt, keine Statusantwort");
  await api("action",{action:"start",id:i.owner});
  await online();
  await api("action",{action:"restart",id:i.owner});
  await online();
  await api("action",{action:"stop",id:i.owner});
}
