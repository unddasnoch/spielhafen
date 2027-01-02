import {createServer} from "node:http";
import {randomUUID} from "node:crypto";
import {readFile,writeFile,lstat} from "node:fs/promises";
import pkg from "../../../package.json" with {type:"json"};
import {z} from "zod";
import {isGameId} from "../../../packages/docker/steam-games.ts";
import {isKit} from "../../../packages/docker/kit-install.ts";
import {isDirectGameId} from "../../../packages/docker/direct-games.ts";
import {kindSchema} from "../../../packages/sources/minecraft.ts";

type Call=(path:string,body?:object,headers?:Record<string,string>)=>Promise<any>;
const game=z.string().regex(/^[a-z0-9-]{1,48}$/);
const uuid=z.uuid();
const values=z.record(z.string().max(128),z.string().max(4096));
const cpu=z.number().min(0.1).max(256),ram=z.int().min(128).max(1048576);
const input=z.discriminatedUnion("operation",[
  z.strictObject({operation:z.literal("release")}),
  z.strictObject({operation:z.literal("updatePanel"),ticket:uuid}),
  z.strictObject({operation:z.literal("list")}),
  z.strictObject({operation:z.literal("progress")}),
  z.strictObject({operation:z.literal("cancel")}),
  z.strictObject({operation:z.literal("versions"),game,variant:game,contact:z.string().max(200).optional()}),
  z.strictObject({operation:z.literal("prepare"),game,variant:game,name:z.string().trim().min(1).max(64),
    version:z.string().max(64).optional(),port:z.int().min(1024).max(65535),exposure:z.enum(["local","network","playit"]),
    cpuCores:cpu.optional(),memoryMiB:ram.optional(),heap:z.int().min(1024).max(65536).optional(),contact:z.string().max(200).optional(),options:values.optional()}),
  z.strictObject({operation:z.literal("resources"),game,id:uuid,cpuCores:cpu.nullable(),memoryMiB:ram.nullable(),autoRestart:z.boolean()}),
  z.strictObject({operation:z.literal("install"),ticket:uuid,accepted:z.array(z.hash("sha256")),values,rcon:z.string().optional(),tokens:values.optional()}),
  z.strictObject({operation:z.literal("control"),game,id:uuid,action:z.enum(["start","stop","restart"])}),
  z.strictObject({operation:z.literal("details"),game,id:uuid,section:z.enum(["players","backups","config","files","mods","logs","automation","update"])}),
  z.strictObject({operation:z.literal("schedule"),game,id:uuid,
    schedule:z.discriminatedUnion("type",[
      z.strictObject({type:z.literal("once"),at:z.int().positive()}),
      z.strictObject({type:z.literal("interval"),minutes:z.int().min(1).max(10080)}),
      z.strictObject({type:z.literal("daily"),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),days:z.array(z.int().min(0).max(6)).min(1).max(7)})
    ]),
    action:z.enum(["start","stop","restart","command"]),command:z.string().trim().min(1).max(2048).optional()}),
  z.strictObject({operation:z.literal("task"),game,id:uuid,task:uuid,action:z.enum(["enable","disable","delete","run"])}),
  z.strictObject({operation:z.literal("unschedule"),game,id:uuid,task:uuid}),
  z.strictObject({operation:z.literal("relay"),game,id:uuid,port:z.int().min(1024).max(65535),protocol:z.enum(["tcp","udp"]),action:z.enum(["add","remove"]),address:z.string().trim().min(1).max(259)}),
  z.strictObject({operation:z.literal("toggle"),game,id:uuid,name:z.string().min(1).max(220),enabled:z.boolean()}),
  z.strictObject({operation:z.literal("modId"),game,id:uuid,modId:z.string().trim().min(1).max(64)}),
  z.strictObject({operation:z.literal("modRemove"),game,id:uuid,name:z.string().min(1).max(220)}),
  z.strictObject({operation:z.literal("upgrade"),game,id:uuid}),
  z.strictObject({operation:z.literal("backup"),game,id:uuid}),
  z.strictObject({operation:z.literal("restore"),game,id:uuid,backup:uuid}),
  z.strictObject({operation:z.literal("directory"),game,id:uuid,path:z.string().max(240)}),
  z.strictObject({operation:z.literal("file"),game,id:uuid,path:z.string().min(1).max(240)}),
  z.strictObject({operation:z.literal("write"),game,id:uuid,path:z.string().min(1).max(240),hash:z.hash("sha256"),text:z.string().max(100000)}),
  z.strictObject({operation:z.literal("player"),game,id:uuid,action:z.enum(["kick","ban"]),player:z.string().min(1).max(128)}),
  z.strictObject({operation:z.literal("console"),game,id:uuid,line:z.string().trim().min(1).max(2048)}),
  z.strictObject({operation:z.literal("config"),game,id:uuid,path:z.string().min(1).max(256),hash:z.string().max(64),changes:values})
]);
type Term={label:string;url:string;revision:string};
type Request=z.infer<typeof input>;
type Plan={ticket:string;expires:number;request:Extract<Request,{operation:"prepare"}>;owner?:string;terms:Term[]};
function route(id:string){
  if(id==="minecraft"||id==="paper")return "action";
  if(["terraria","openmp","enshrouded","cs2","fivem"].includes(id)||isDirectGameId(id))return id;
  if(isGameId(id)&&id!=="space-engineers")return "game/"+id;
  throw Error("unsupported");
}
export function gameActions(call:Call){
  let plan:Plan|undefined;
  let release:{ticket:string;cid:string;line:string;expires:number}|undefined;
  let busy=false;
  return async(raw:unknown)=>{
    const b=input.parse(raw);
    if(b.operation==="progress"){
      const {step,cancelable}=await call("activity");
      return {step,cancelable};
    }
    if(b.operation==="cancel")return call("install/cancel",{});
    if(b.operation==="list"){
      const {list}=await call("my-servers");
      return {list:list.map(({owner,kind,name,port,ports,addresses,exposure,relay,state,players,resources,version,capacity}:any)=>
        ({owner,kind,name,port,ports,addresses,exposure,relay,state,players,resources,version,capacity}))};
    }
    if(busy)throw Error("busy");
    busy=true;
    try{
      if(b.operation==="release"){
        release=undefined;
        const path="/data/update.enabled";
        const marker=await lstat(path).catch(()=>null);
        if(!marker?.isFile()||marker.uid!==0||marker.size!==64)return {enabled:false};
        const cid=await readFile(path,"ascii");
        if(!/^[a-f0-9]{64}$/.test(cid))throw Error("invalid");
        const res=await fetch("https://github.com/unddasnoch/spielhafen/releases/latest/download/spielhafen-release.txt",{signal:AbortSignal.timeout(20000)});
        if(!res.ok)throw Error("release");
        const line=(await res.text()).trim();
        if(!/^2\.\d+\.\d+ sha256:[a-f0-9]{64}$/.test(line))throw Error("release");
        const version=line.split(" ")[0];
        if(version.localeCompare(pkg.version,"en",{numeric:true})<=0)return {enabled:true,version};
        release={ticket:randomUUID(),line,cid,expires:Date.now()+60000};
        return {enabled:true,version,ticket:release.ticket};
      }
      if(b.operation==="updatePanel"){
        if(!release||release.ticket!==b.ticket||release.expires<Date.now())throw Error("review");
        const {cid,line}=release;release=undefined;
        await writeFile("/data/update.request",cid+"\n"+line,{flag:"wx",mode:0o600});
        return {ok:true};
      }
      if(b.operation==="install"){
        const p=plan;
        if(!p||p.ticket!==b.ticket||Date.now()>p.expires||b.accepted.length!==p.terms.length||
           p.terms.some((term,i)=>term.revision!==b.accepted[i]))throw Error("review");
        plan=undefined;
        const {game,name,port,variant,exposure,cpuCores,memoryMiB}=p.request,path=route(game);
        const creation=isKit(game)?Object.fromEntries(Object.entries(b.values).filter(([k])=>!Object.hasOwn(p.request.options??{},k))):b.values;
        const required:Record<string,string[]>={cs2:["steam-token"],"csgo-legacy":["steam-token"],tf2:["steam-token"],"garrys-mod":["steam-token"],"dont-starve-together":["klei-token"],fivem:["cfx-registration-key"],hytale:["hytale-session","hytale-identity"]};
        for(const kind of required[game]??[]){
          if(!b.tokens?.[kind])throw Error("credential");
          await call("secrets",{action:"save",scope:game==="fivem"?"global":p.owner,kind,value:b.tokens[kind]});
        }
        if(path==="action"){
          const revision=p.terms[0].revision;
          await call(path,{action:"accept",revision});
          await call(path,{action:"install",revision,creation});
        }else if(game==="fivem"){
          await call(path,{action:"install",owner:p.owner,revision:b.accepted[0],maxClients:Number(creation.sv_maxclients??8)});
        }else if(game==="terraria"){
          await call(path,{action:"install",name,port,exposure,edition:variant,creation,cpuCores,memoryMiB});
        }else if(game==="openmp"){
          const headers:Record<string,string>={};
          if(creation.password)headers["x-openmp-join-password"]=creation.password;
          if(creation.max_players)headers["x-openmp-slots"]=creation.max_players;
          await call(path,{action:"install",name,port,exposure,rconPassword:b.rcon,cpuCores,memoryMiB},headers);
        }else{
          await call(path,{action:"install",owner:p.owner,creation,revisions:b.accepted,...(["enshrouded","cs2"].includes(game)?{port,exposure}:{})});
        }
        return {ok:true};
      }
      const path=route(b.game);
      if(b.operation==="versions"||b.operation==="prepare"){
        if(path==="action"&&b.contact)await call("contact",{contact:b.contact});
        if(b.operation==="versions"){
          if(path==="action")return {versions:await call("versions?kind="+kindSchema.parse(b.variant))};
          if(isDirectGameId(b.game))return {versions:(await call(path)).versions.map((v:{id:string})=>v.id)};
          return {versions:[]};
        }
        plan=undefined;
        const {name,port,exposure,variant,game}=b;
        const check=await call("port-check",{kind:path==="action"?"minecraft":game,port});
        if(!check.ok)throw Error("port");
        let terms:Term[]=[],owner:string|undefined,version=b.version;
        if(path==="action"){
          const kind=kindSchema.parse(variant);
          await call(path,{action:"decline"});
          await call(path,{action:"prepare",kind});
          await call(path,{action:"save",name,port,exposure,heap:b.heap,version,cpuCores:b.cpuCores});
          const status=await call("status");
          version=status.draft.release.version;
          terms=[{label:"Minecraft EULA",url:status.termsUrl,revision:status.draft.revision}];
        }else if(game!=="openmp"&&game!=="terraria"){
          const direct=isDirectGameId(game);
          const result=await call(path,{action:"prepare",name,port,exposure,cpuCores:b.cpuCores,memoryMiB:b.memoryMiB,...(game==="fivem"?{edition:variant}:{}),...(direct?{versionId:version||(variant===game?undefined:variant)}:{}),
            ...(isKit(game)?{options:b.options}:{})});
          terms=game==="fivem"?[result.terms]:result.terms;
          owner=uuid.parse((await call(path)).pending.owner);
        }
        if(terms.some(t=>!/^https:\/\//.test(t.url)||!/^[a-f0-9]{64}$/.test(t.revision)))throw Error("terms");
        plan={request:b,ticket:randomUUID(),terms,owner,expires:Date.now()+600000};
        return {ticket:plan.ticket,terms,version};
      }
      if(b.operation==="control"){
        if(b.action==="restart"&&path!=="action")await call(path,{action:"stop",id:b.id});
        await call(path,{action:b.action==="restart"&&path!=="action"?"start":b.action,id:b.id});
        return {ok:true};
      }
      const base=`my-servers/${b.game}/${b.id}/`;
      if(b.operation==="resources")return call(base+"resources",{cpuCores:b.cpuCores,memoryMiB:b.memoryMiB,autoRestart:b.autoRestart});
      if(b.operation==="details"){
        if(b.section==="mods"&&b.game==="minecraft")return {entries:(await call(b.id+"/mods")).entries,canToggle:true};
        if(b.section==="config"){
          const {list}=await call("my-servers");
          const item=list.find((v:any)=>v.kind===b.game&&v.owner===b.id);
          if(!item)throw Error("unsupported");
          return {...await call(base+"config"),limits:item.limits};
        }
        return call(base+b.section);
      }
      if(b.operation==="schedule"){
        const step:Record<string,unknown>=b.action==="command"?{action:"command",command:b.command??""}:{action:b.action};
        return call(base+"automation",{action:"create",schedule:b.schedule,steps:[step]});
      }
      if(b.operation==="task")return call(base+"automation",{action:b.action,id:b.task});
      if(b.operation==="unschedule")return call(base+"automation",{action:"delete",id:b.task});
      if(b.operation==="relay"){
        await call("local-relay",{kind:b.game,owner:b.id,port:b.port,protocol:b.protocol,operation:b.action,address:b.address});
        return {ok:true};
      }
      if(b.operation==="toggle"){
        await call((b.game==="minecraft"?b.id+"/":base)+"mods?action=toggle&name="+encodeURIComponent(b.name)+"&enabled="+b.enabled,{});
        return {ok:true};
      }
      if(b.operation==="modId"){
        if(b.game==="minecraft")throw Error("unsupported");
        return call(base+"mods?action=add-id",{id:b.modId});
      }
      if(b.operation==="modRemove"){
        await call((b.game==="minecraft"?b.id+"/":base)+"mods?action=remove&name="+encodeURIComponent(b.name),{});
        return {ok:true};
      }
      if(b.operation==="upgrade"){
        await call(base+"update",{});
        return {ok:true};
      }
      if(b.operation==="backup")return call(base+"backups",{action:"create"});
      if(b.operation==="restore"){
        const {backups}=await call(base+"backups");
        if(!backups.some((v:{id:string})=>v.id===b.backup))throw Error("review");
        await call(base+"backups",{action:"create"});
        return call(base+"backups",{action:"restore",id:b.backup});
      }
      if(b.operation==="directory"||b.operation==="file")return call(base+(b.operation==="file"?"file":"files")+"?path="+encodeURIComponent(b.path));
      if(b.operation==="write"){
        await call(base+"file",{path:b.path,hash:b.hash,text:b.text});
        return {ok:true};
      }
      if(b.operation==="player")return call(base+"players",{action:b.action,id:b.player});
      if(b.operation==="console"){await call(base+"console",{line:b.line});return {ok:true}}
      if(b.operation==="config"){
        const {list}=await call("my-servers");
        if(!list.some((item:any)=>item.owner===b.id&&item.kind===b.game&&item.state==="stopped"))throw Error("stop");
        await call(base+"config",{path:b.path,hash:b.hash,changes:b.changes});
        return {ok:true};
      }
      throw Error("unsupported");
    }finally{busy=false}
  };
}
export function serveGames(call:Call){
  const act=gameActions(call);
  createServer(async(req,res)=>{
    res.setHeader("Content-Type","application/json");
    try{
      if(req.method!=="POST"||req.url!=="/game")throw Error("invalid");
      const chunks:Buffer[]=[];
      let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>131072)throw Error("invalid");chunks.push(chunk)}
      res.end(JSON.stringify(await act(JSON.parse(Buffer.concat(chunks).toString()))));
    }catch(error){
      const code=error instanceof Error&&["busy","port","review","stop","unsupported","credential","docker","provider","input"].includes(error.message)?error.message:"failed";
      res.statusCode=400;res.end(JSON.stringify({error:code}));
    }
  }).listen({fd:3});
}
