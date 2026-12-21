import {readFileSync} from "node:fs";
import {setTimeout as delay} from "node:timers/promises";
import {parseTemplate} from "../packages/templates/index.ts";
import {kindSchema,profiles,resolveRelease} from "../packages/sources/minecraft.ts";
import {revision} from "../packages/sources/paper.ts";
import {install,control,inspect,telemetry,retire,ping,files,portFor,type Instance} from "../packages/docker/paper.ts";

const template=parseTemplate(readFileSync("templates/paper.yaml","utf8"));
if(!process.env.TEST_EULA_REVISION||await revision()!==process.env.TEST_EULA_REVISION)
  throw Error("Persönliche Zustimmung zur aktuellen EULA für Testinstanzen erforderlich.");
const selected=process.argv.slice(2);
const todo=selected.length?selected.map(k=>kindSchema.parse(k)):profiles.map(p=>p.id);
async function worker(port:number){
  for(let kind=todo.shift();kind;kind=todo.shift()){
    let i:Instance|undefined;
    try{
      const release=await resolveRelease(kind);
      console.log(kind,release.version,release.build,release.loader,"Java",release.java);
      i=await install(template,release,2560,step=>console.log(kind,step),await portFor([],port),"Prüfung "+kind);
      await control(i,"start");
      for(let n=0;n<100;n++){
        if(!await inspect(i))break;
        const answer=await ping(i.port).catch(()=>null);
        if(answer){
          const stats=await telemetry(i);
          const done=stats.log.split("\n").find(l=>l.includes("Done ("));
          if(done){
            const f=await files(i);
            console.log("OK",kind,"Port",i.port,answer,done,"max-players",f.values["max-players"]);
            break;
          }
        }
        await delay(2000);
      }
      const report=await telemetry(i);
      if(!report.running||!report.log.includes("Done (")||!await ping(i.port).catch(()=>null)){
        console.error(kind,report.log.slice(-1800));
        throw Error("Server nicht bereit");
      }
      console.log(kind,report.log.split("\n").filter(l=>/Forge version|Fabric Loader|Quilt Loader|Starting minecraft server version|Purpur version|NeoForge version|Starting Minecraft server on/i.test(l)).slice(0,5));
      await control(i,"stop");
      if(await inspect(i))throw Error("Stopp fehlgeschlagen");
    }catch(error){
      process.exitCode=1;
      const e=error as Error&{stdout?:string;stderr?:string};
      console.error("FEHLER",kind,e.message.slice(-600),e.stdout?.slice(-650),e.stderr?.slice(-400));
    }finally{
      if(i){await control(i,"stop");await retire(i,true);}
    }
  }
}
await Promise.all([worker(25671),worker(25672)]);
