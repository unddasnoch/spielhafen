import {spawn} from "node:child_process";
import {createInterface} from "node:readline";

export type Transfer={phase:string;percent:number;done:number;total:number};
export function steamProgress(line:string):Transfer|undefined{
  const m=/Update state \(0x[\da-f]+\)\s+([^,]+),\s*progress:\s*([\d.]+)\s*\((\d+)\s*\/\s*(\d+)\)/i.exec(line);
  if(!m)return;
  const [,state,p,d,t]=m,percent=Number(p),done=Number(d),total=Number(t);
  if(!Number.isFinite(percent)||percent>100||!Number.isSafeInteger(total)||!total||done>total)return;
  const phase=/verif|valid/i.test(state)?"Dateien prüfen":/download/i.test(state)?"Download":
    /prealloc/i.test(state)?"Speicher reservieren":/stag|commit/i.test(state)?"Dateien installieren":"SteamCMD";
  return {phase,percent,done,total};
}

export function followSteam(container:string,report:(t:Transfer)=>void,signal?:AbortSignal){
  const logs=spawn("docker",["logs","--follow",container],{stdio:["ignore","pipe","pipe"],windowsHide:true,signal});
  // Only numeric progress and known phase names may leave the installer.
  let active=true;
  logs.on("error",()=>{active=false;});
  const readers=[logs.stdout,logs.stderr].map(input=>{
    const reader=createInterface({input,crlfDelay:Infinity});
    reader.on("error",()=>reader.close());
    reader.on("line",line=>{
      const transfer=steamProgress(line);
      if(active&&transfer)report(transfer);
    });
    return reader;
  });
  return ()=>{active=false;for(const reader of readers)reader.close();if(logs.exitCode===null)logs.kill();};
}
