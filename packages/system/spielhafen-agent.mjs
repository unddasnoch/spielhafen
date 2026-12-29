import {randomBytes} from "node:crypto";
import {availableParallelism,freemem,totalmem,homedir} from "node:os";
import {join} from "node:path";
import {existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createInterface} from "node:readline/promises";
import {setTimeout as delay} from "node:timers/promises";

const dir=join(homedir(),".spielhafen");
const file=join(dir,"agent.json");
const paired=existsSync(file);
let {origin,key}=paired?JSON.parse(readFileSync(file,"utf8")):
  {origin:process.argv[2],key:randomBytes(32).toString("hex")};
if(!origin||!/^https:\/\/[^/?#@]+$|^http:\/\/127\.0\.0\.1:\d+$/.test(origin)||new URL(origin).origin!==origin){
  console.error("Usage: node spielhafen-agent.mjs https://panel.example.org");
  process.exit(1);
}
let code;
if(!paired){
  mkdirSync(dir,{recursive:true,mode:0o700});
  const input=createInterface({input:process.stdin,terminal:false});
  console.log("Pairing code:");
  code=(await input.question("")).trim();
  input.close();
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
    process.exit(1);
  }
  if(response?.ok&&(await response.json().catch(()=>null))?.ok===true){
    if(code){
      writeFileSync(file,JSON.stringify({origin,key}),{mode:0o600,flag:"wx"});
      code=undefined;
      console.log("Paired.");
    }
  }else console.error("Report failed. Retrying in 15 seconds.");
  await delay(15000);
}
