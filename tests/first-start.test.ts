import {test} from "node:test";
import assert from "node:assert/strict";
import {firstStart} from "../packages/docker/first-start.ts";

function fixture(){
  const events:string[]=[];
  let running=false;
  return {events,ops:{
    start:async()=>{events.push("start");running=true;},
    logs:async()=>{events.push("ready");return 'Done (3.295s)! For help, type "help"';},
    listening:async()=>false,
    stopping:()=>{events.push("saving");},
    stop:async()=>{events.push("stop");running=false;},
    state:async()=>{events.push("check");return running?"running":"stopped";}
  }};
}
test("Erststart wartet auf die Minecraft-Welt und bestätigt den Stopp",async()=>{
  const {events,ops}=fixture();
  await firstStart("minecraft",ops);
  assert.deepEqual(events,["start","check","ready","saving","stop","check"]);
});
test("Abbruch, Zeitlimit und Startfehler führen zum Stopp",async()=>{
  for(const mode of ["cancel","timeout","error"]){
    const {events,ops}=fixture();
    if(mode==="error")ops.start=async()=>{throw Error("start");};
    await assert.rejects(firstStart("minecraft",ops,mode==="cancel"?AbortSignal.abort():undefined,mode==="timeout"?0:1000));
    assert.deepEqual(events.slice(-3),["saving","stop","check"]);
  }
});
test("Ein laufender Server darf nicht als fertig gelten",async()=>{
  const {ops}=fixture();
  ops.stop=async()=>{};
  await assert.rejects(firstStart("minecraft",ops),/Serverstopp/);
});
