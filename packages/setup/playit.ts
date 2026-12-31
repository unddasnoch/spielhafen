import {z} from "zod";

// playit-cloud/playit-agent v2.1.1: packages/api_client/src/api.rs
const tunnel=z.object({
  port_type:z.enum(["tcp","udp","both"]),port_count:z.number().int().positive(),
  display_address:z.string(),disabled_reason:z.string().nullish(),
  agent_config:z.object({fields:z.array(z.object({name:z.string(),value:z.string()}))})
});
const data=z.object({agent_id:z.uuid(),permissions:z.object({is_self_managed:z.boolean()}).optional(),tunnels:z.array(tunnel),pending:z.array(z.unknown())});
type Data=z.infer<typeof data>;
type Target={port:number;protocol:string};

async function request(path:"claim/setup"|"claim/exchange"|"v1/agents/rundata"|"tunnels/create",body:object,secret?:string){
  const res=await fetch(`https://api.playit.gg/${path}`,{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    headers:{"Content-Type":"application/json",...(secret?{Authorization:`Agent-Key ${secret}`}:{})},
    body:JSON.stringify(body)
  });
  if(!res.ok)throw Error("playit request rejected");
  return z.object({status:z.literal("success"),data:z.unknown()}).parse(await res.json()).data;
}
export async function playitData(secret:string){
  return data.parse(await request("v1/agents/rundata",{},secret));
}
export async function claimStatus(code:string){
  return z.enum(["WaitingForUserVisit","WaitingForUser","UserAccepted","UserRejected"]).parse(await request("claim/setup",{code,agent_type:"self-managed",version:"1.25.0"}));
}
export async function exchangeClaim(code:string){
  const {secret_key}=z.object({secret_key:z.string().min(8)}).parse(await request("claim/exchange",{code}));
  const snapshot=await playitData(secret_key);
  if(!snapshot.permissions?.is_self_managed)throw Error("Agent permissions");
  return {secret:secret_key,id:snapshot.agent_id};
}
export async function publishGame(secret:string,snapshot:Data,target:Target,kind:string){
  if(!snapshot.permissions?.is_self_managed||snapshot.pending.length||!["tcp","udp"].includes(target.protocol)||
    !Number.isInteger(target.port)||target.port<1024||target.port>65535||playitAddresses(snapshot,target,[]).length)throw Error("Invalid target");
  const type=kind==="minecraft"&&target.protocol==="tcp"?"minecraft-java":kind==="bedrock"&&target.protocol==="udp"?"minecraft-bedrock":null;
  await request("tunnels/create",{name:`Spielhafen ${target.port} ${target.protocol}`,enabled:true,tunnel_type:type,
    port_type:target.protocol,port_count:1,alloc:null,firewall_id:null,proxy_protocol:null,
    origin:{type:"agent",data:{agent_id:snapshot.agent_id,local_ip:"127.0.0.1",local_port:target.port}}},secret);
}
export function playitAddresses(snapshot:Data,target:Target,lan:string[]){
  const addresses=new Set<string>();
  for(const entry of snapshot.tunnels){
    if(entry.disabled_reason!=null||entry.port_type!=="both"&&entry.port_type!==target.protocol)continue;
    const field=(key:string)=>entry.agent_config.fields.find(f=>f.name===key)?.value.trim();
    if(!["localhost","127.0.0.1","::1",...lan].includes(field("local_ip")||"127.0.0.1"))continue;
    const match=/^([a-z0-9][a-z0-9.-]{0,252})(?::([0-9]{1,5}))?$/i.exec(entry.display_address);
    if(!match)continue;
    const base=Number(field("local_port")||match[2]);
    const offset=target.port-base;
    if(!Number.isInteger(base)||base<1||offset<0||offset>=entry.port_count)continue;
    if(!match[2]){
      if(entry.port_count===1)addresses.add(match[1]);
    }else if(Number(match[2])>0&&Number(match[2])+offset<=65535){
      addresses.add(`${match[1]}:${Number(match[2])+offset}`);
    }
  }
  return [...addresses];
}
