import {randomBytes} from "node:crypto";
import {availableParallelism,freemem,totalmem,homedir} from "node:os";
import {join} from "node:path";
import {existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createInterface} from "node:readline/promises";
import {setTimeout as delay} from "node:timers/promises";

const dir=join(homedir(),".spielhafen");
const file=join(dir,"agent.json");
const paired=existsSync(file);
const service=process.argv[2]==="--service";
const pairOnly=process.argv[3]==="--pair";
if(service&&!paired)throw Error("Pair the agent before starting the service.");
let {origin,key}=paired?JSON.parse(readFileSync(file,"utf8")):
  {origin:process.argv[2],key:randomBytes(32).toString("hex")};
if(!origin||!/^https:\/\/[^/?#@]+$|^http:\/\/127\.0\.0\.1:\d+$/.test(origin)||new URL(origin).origin!==origin){
  console.error("Usage: node spielhafen-agent.mjs https://panel.example.org");
  process.exit(1);
}
let code;
if(pairOnly&&paired){
  if(origin!==process.argv[2])throw Error("Already paired with another panel.");
  console.log("Using existing pairing.");
  process.exit(0);
}
if(!paired){
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(process.stdin.isTTY){
    process.stdout.write("Pairing code: ");
    process.stdin.setRawMode(true);
    code="";
    try{
      for await(const chunk of process.stdin.iterator({destroyOnReturn:false})){
        const text=chunk.toString();
        if(text.includes("\x03"))throw Error("Cancelled");
        code+=text.split(/[\r\n]/)[0];
        if(/[\r\n]/.test(text)||code.length>32)break;
      }
    }finally{
      process.stdin.setRawMode(false);
      process.stdin.pause();
    }
    process.stdout.write("\n");
  }else{
    const input=createInterface({input:process.stdin,terminal:false});
    code=(await input.question("")).trim();
    input.close();
  }
  if(!/^[a-f0-9]{32}$/.test(code))process.exit(1);
}
for(;;){
  const response=await fetch(`${origin}/api/agent/report`,{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
    headers:{origin,"content-type":"application/json"},
    body:JSON.stringify({code,key,platform:process.platform,cores:availableParallelism(),memory:totalmem(),free:freemem()})
  }).catch(()=>null);
  if(response?.status===403){
    console.error("Access denied. Check panel address, pairing code or registration.");
    if(!service)process.exit(1);
    await delay(300000);
    continue;
  }
  if(response?.ok&&(await response.json().catch(()=>null))?.ok===true){
    if(code){
      writeFileSync(file,JSON.stringify({origin,key}),{mode:0o600,flag:"wx"});
      code=undefined;
      console.log("Paired.");
      if(pairOnly)process.exit(0);
    }
  }else{
    if(code)throw Error("Pairing failed. Check HTTPS and generate a new code.");
    console.error("Report failed. Retrying in 15 seconds.");
  }
  await delay(15000);
}
