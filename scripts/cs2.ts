import {execFileSync} from "node:child_process";
import {agreements,createWorld,worldControl,worldStatus} from "../packages/docker/enshrouded.ts";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";

const [terms]=await agreements("cs2");
assert.equal(terms.revision,process.env.TEST_STEAM_REVISION);
const w=await createWorld(29015,console.log,"cs2");
const docker=(...args:string[])=>execFileSync("docker",args,{encoding:"utf8",maxBuffer:16777216,stdio:["ignore","pipe","pipe"]}).trim();
let probe="";
try{
  assert.equal(await worldStatus(w),"created");
  await assert.rejects(worldControl(w,"start"),/Steam-Token/);
  console.log("SteamCMD-Installation geprüft, Start ohne Token blockiert");
  probe=docker("run","-d","--network","none","--cap-drop","ALL","--memory","8g","--label",`spielhafen.test=${w.owner}`,
    "-v",`cs2-${w.owner}:/data`,"--entrypoint","bash","spielhafen-cs2:1","-c",
    "mkdir -p ~/.steam/sdk64 && ln -s /data/steamclient.so ~/.steam/sdk64/steamclient.so && cd game && exec ./cs2.sh -dedicated +sv_lan 1 +map de_dust2");
  for(let n=0;n<60;n++){
    await delay(2000);
    const log=docker("logs",probe);
    const marker=log.split("\n").find(l=>/SV:.*Sending server info|Host activate|Server is hibernating|game started|CGameRulesGameSystem::GameInit|SV:.*activated/i.test(l));
    if(marker){console.log("CS2 isoliert",marker.slice(0,120));break;}
    if(n===59||docker("inspect","--format","{{.State.Running}}",probe)!=="true"){
      console.log(log.slice(-550));throw Error("Kein Startmarker");
    }
  }
}finally{
  if(probe&&docker("inspect","--format",'{{index .Config.Labels "spielhafen.test"}}',probe)===w.owner)docker("rm","-f",probe);
  await worldControl(w,"delete");
}
