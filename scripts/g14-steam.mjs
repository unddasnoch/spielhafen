import {roundtrip} from "./g16-roundtrip.mjs";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {gameAgreements} from "../packages/docker/steam-games.ts";
const game=process.argv[2];
assert(["core-keeper","valheim"].includes(game));
const terms=await gameAgreements(game);
assert(terms.length===1&&terms[0].revision&&terms[0].revision===process.env.TEST_REVISION);
const core=game==="core-keeper",image="spielhafen-g14:"+(core?"core":"val");
const key=randomUUID(),vol="g14-"+key,mount=["--label","spielhafen.g14="+key,"-v",vol+":/data"];
function d(...args){
 try{return execFileSync("docker",args,{timeout:900000,stdio:"pipe",maxBuffer:32<<20,encoding:"utf8"}).trim()}
 catch(e){throw Error(`Docker ${args[0]}: ${e.status}`)}
}
const helper=s=>d("run","--rm","--network","none",...mount,"--entrypoint","bash",image,"-ec",s);
const world=core?"data":"save-data",app=core?"1963720":"896660";
let id="";
try{
 assert.equal(d("volume","create","--label","spielhafen.g14="+key,vol),vol);
 for(let i=0;i<2;i++){
  if(process.env.SH_G16==="fixture"){
   d("run","--rm",...mount,"--entrypoint","bash",image,"-ec",`
    /home/game/run.sh install || {
      code=$?
      test "$code" = 8 || exit "$code"
      /home/game/run.sh install
    }`);
  }else d("run","--rm",...mount,image,"install");
  console.log(game,i,helper(`grep buildid steamapps/appmanifest_${app}.acf`));
  if(i)helper(`diff -qr ${world} snapshot; ${core?"":"cmp panel/valheim.cfg config.old"}`);
  else helper(core?`echo '{"worldName":"Hafen14","worldMode":0,"maxNumberPlayers":6,"seasonOverride":-1}' > data/ServerConfig.json`:
   `sed -i "s/Dedicated/Hafen14/;s/^password=.*/password=$(od -An -N10 -tx1 /dev/urandom | tr -d ' ')/" panel/valheim.cfg; cp panel/valheim.cfg config.old`);
  id=d("create","--network","none",...mount,"--stop-timeout","90",image,"start");
  d("start",id);
  d("exec",id,"timeout","330","bash","-ec",core?"until test -s GameInfo.txt && grep -q :1E61 /proc/net/udp6; do sleep 2; done; grep -q Hafen14 data/ServerConfig.json; grep -Eq 'maxNumberPlayers[^0-9]+6' data/ServerConfig.json; sleep 100":"until grep -q :0999 /proc/net/udp && test -d save-data/worlds_local/Hafen14; do sleep 2; done; sleep 25");
  d("stop",id);
  assert.equal(d("inspect","-f","{{.State.ExitCode}}",id),"0");
  helper(core?"test -s data/worlds/0.world.gzip":"find save-data/worlds_local/Hafen14 -name '*.db2' -size +0c | grep -q .");
  if(!i){
   roundtrip(vol,key,game,helper(`grep buildid steamapps/appmanifest_${app}.acf`),core?[world]:[world,"panel"]);
   helper(`cp -a ${world} snapshot`);
  }
  else helper(core?"cmp snapshot/worlds/0.world.gzip data/worlds/0.world.gzip.pugbackup":"test -s save-data/worlds_local/Hafen14/_main.2.db2");
  console.log(game,"saved",i);
  d("rm",id);id="";
 }
}finally{
 if(id&&d("inspect","-f",'{{index .Config.Labels "spielhafen.g14"}}',id)===key)d("rm","-f",id);
 if(d("volume","inspect","-f",'{{index .Labels "spielhafen.g14"}}',vol)===key)d("volume","rm",vol);
}
