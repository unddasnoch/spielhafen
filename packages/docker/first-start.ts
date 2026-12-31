import {setTimeout as delay} from "node:timers/promises";
import {withoutInstallCancellation} from "./cancellation.ts";

const ready:Record<string,RegExp>={
  minecraft:/Done \([\d.,]+s\)!/,
  bedrock:/Server started\./i,
  terraria:/Listening on port|Server started|Server is running|Type ['"]?help['"]? for a list of commands/i,
  factorio:/Hosting game at|changing state from CreatingGame to InGame/i,
  valheim:/Game server connected|Game server started|Session .* registered/i,
  enshrouded:/HostOnline.*up|Host_Online/,
  openmp:/started on port|Started server on|server started|Network.*started/i
};
export async function firstStart(kind:string,ops:{
  start:()=>Promise<void>;stop:()=>Promise<void>;state:()=>Promise<string>;
  logs:()=>Promise<string>;listening:()=>Promise<boolean>;stopping:()=>void;
},signal?:AbortSignal,timeout=900000){
  try{
    await ops.start();
    const until=Date.now()+timeout;
    let stable=0;
    while(Date.now()<until){
      signal?.throwIfAborted();
      if(await ops.state()!=="running")throw Error("Erststart fehlgeschlagen. Serverlog prüfen.");
      const marker=ready[kind];
      if(marker?.test(await ops.logs()))return;
      if(!marker||kind==="openmp"){
        stable=await ops.listening()?stable+1:0;
        if(stable>=6)return;
      }
      await delay(2000,undefined,{signal});
    }
    throw Error("Erststart nicht bestätigt. Serverlog prüfen.");
  }finally{
    await withoutInstallCancellation(async()=>{
      ops.stopping();
      await ops.stop();
      if(await ops.state()!=="stopped")throw Error("Serverstopp nicht bestätigt. Docker prüfen.");
    });
  }
}
