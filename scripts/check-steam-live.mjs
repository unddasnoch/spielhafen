import {execFileSync,spawnSync} from "node:child_process";
import {randomBytes,randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {GAME_IDS,gameAgreements,gameTemplate,createGame,gameControl,gameStatus,discardGame,gameLabel} from "../packages/docker/steam-games.ts";
import {managedConfigSpecs,readManagedConfig,writeManagedConfig} from "../packages/docker/management.ts";
import {creationChanges} from "../packages/config/creation.ts";
import {optionId} from "../packages/config/managed.ts";
import {agreements,createWorld,discardWorld} from "../packages/docker/enshrouded.ts";
import {codBo3Adapter} from "../packages/docker/cod-bo3.ts";

assert(!process.env.PANEL_STORAGE_ROOT);
assert(process.env.TEST_STEAM_REVISION);
function docker(...args){
  try{return execFileSync("docker",args,{encoding:"utf8",stdio:"pipe",timeout:150000,maxBuffer:16000000}).trim();}
  catch{throw Error(`Docker ${args[0]} failed`);}
}
async function audit(game){
  const cs=game==="cs2",bo=game==="cod-bo3";
  assert(cs||bo||GAME_IDS.includes(game)&&!["dayz","arma-3","hytale"].includes(game));
  const template=cs?null:bo?codBo3Adapter.template:gameTemplate(game),image=bo?codBo3Adapter.image:`spielhafen-${game}:1`;
  assert(!docker("image","ls","-q",image),"Existing image: use a clean test engine");
  const terms=cs?await agreements("cs2"):bo?await codBo3Adapter.terms():await gameAgreements(game);
  assert(terms.length===1&&terms[0].id==="steam"&&terms[0].revision===(bo?process.env.TEST_STEAM_PAGE_REVISION:process.env.TEST_STEAM_REVISION),"License mismatch");
  const owner=randomUUID(),volume=`${game}-${owner}`,label=`${gameLabel(game)}=${owner}`;
  const specs=managedConfigSpecs(game),values={};
  for(const o of specs.flatMap(s=>s.options)){
    const key=optionId(o);
    if(o.type==="password")values[key]=randomBytes(8).toString("hex");
    else if(/^(name|servername|hostname|worldname|world|game.name|SessionSettings.SessionName)$/i.test(key))values[key]="HarborTest";
    else if(/(^|\.)(maxplayers|serverplayermaxnum|servermaxplayercount|maxnumberplayers)$/i.test(key))values[key]="6";
    else if(/^public$/i.test(key))values[key]="false";
  }
  if(game==="rust")Object.assign(values,{seed:"824633",worldsize:"2000"});
  const changes=creationChanges(game,specs,values);
  let server;
  try{
    server=cs?await createWorld(34851,()=>{},game,owner,"local"):bo?await codBo3Adapter.create({port:34851,name:"HarborTest",versionId:"steam"},()=>{},owner,"local"):await createGame(game,34851,()=>{},owner,"local");
    const target={kind:game,server};
    for(const [path,edits] of changes){
      const before=await readManagedConfig(target,path);
      await writeManagedConfig(target,path,edits,before.hash);
      const after=await readManagedConfig(target,path);
      for(const [key,value] of Object.entries(edits)){
        if(after.protectedKeys?.includes(key))assert(!JSON.stringify(after).includes(value));
        else assert(after.values[key]===value,`Mismatch: ${key}`);
      }
    }
    console.log(game,"installation and configuration OK",Object.keys(values).length);
    if(cs||template.requirements.some(r=>r.type==="secret"))return console.log(game,"token required, no start");
    if(bo)return console.log(game,"installation only");
    assert.equal(await gameStatus(server),"created");
    const cfg=JSON.parse(docker("inspect",server.container))[0];
    assert(cfg.Mounts.some(m=>m.Name===volume&&m.Destination==="/data"));
    const env=cfg.Config.Env.filter(v=>/^(GAME|SPIELHAFEN_JAVA_HEAP_MIB)=/.test(v)).flatMap(v=>["-e",v]);
    const isolated=docker("create","--network","none","--init","--label",label,"--cap-drop","ALL","--security-opt","no-new-privileges",
      "--memory",String(cfg.HostConfig.Memory),"--cpus","2","--pids-limit","1024","-v",`${volume}:/data`,...env,image,"start");
    try{docker("rm",server.container);}catch(e){docker("rm",isolated);throw e;}
    server.container=isolated;
    for(let n=0;n<2;n++){
      await gameControl(server,"start");
      let ports=[];
      for(let j=0;j<24;j++){
        await delay(2500);
        if(await gameStatus(server)!=="running")break;
        const tables=Object.fromEntries([...new Set(template.ports.map(p=>p.protocol))].map(proto=>[proto,
          docker("exec",isolated,"cat",`/proc/net/${proto}`,`/proc/net/${proto}6`)]));
        ports=template.ports.filter(p=>tables[p.protocol].split("\n").some(l=>{
          const parts=l.trim().split(/\s+/);
          return parseInt(parts[1]?.split(":")[1],16)===p.container&&parts[3]===(p.protocol==="tcp"?"0A":"07");
        })).map(p=>`${p.container}/${p.protocol}`);
        if(ports.length&&j>=4)break;
      }
      const result=spawnSync("docker",["logs","--tail","300",isolated],{encoding:"utf8",maxBuffer:16000000});
      assert.equal(result.status,0);
      const logs=result.stdout+result.stderr;
      const exposed=Object.entries(values).some(([k,v])=>/password/i.test(k)&&logs.includes(v));
      console.log(game,n?"restart":"start",await gameStatus(server),ports,"log secret",exposed);
      assert(!exposed,"Credential in Docker logs");
      if(!ports.length){
        const categories=logs.match(/[\w.]+Exception|error while loading shared libraries|not found|permission denied|no connection|failed to initialize|steam is not running|failed to connect|out of memory|unknown option|missing dependency|invalid parameter|failed to load|segmentation fault/ig);
        console.log(game,"exit",docker("inspect","-f","{{.State.ExitCode}}",isolated),[...new Set(categories)].slice(-8));
      }
      await gameControl(server,"stop");
      if(!ports.length)throw Error("No configured listener confirmed offline");
    }
  }finally{
    if(server)await (cs?discardWorld(server):bo?codBo3Adapter.discard(server):discardGame(server));
    if(docker("image","ls","-q",image)&&!docker("ps","-aq","--filter",`ancestor=${image}`))docker("image","rm",image);
  }
}
for(const game of process.argv.slice(2)){
  try{await audit(game);}
  catch(e){
    const message=e.message.split("\n")[0];
    console.error(game,/^(SteamCMD ·|License mismatch|Existing image:|Docker \w+ failed|No configured listener|Credential in Docker logs|Mismatch:)/.test(message)?message.slice(0,160):"Test failed; check local prerequisites and configuration");
    process.exitCode=1;
  }
}
