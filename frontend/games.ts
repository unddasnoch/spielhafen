import type {ServerSnapshot} from "./server-cards.tsx";
import {gameRequest,type GameRequest} from "./client.ts";
import catalog from "../backend/internal/registry/catalog.json" with {type:"json"};
export type Review={ticket:string;terms:{label:string;revision:string;url:string}[];version?:string};
export async function games<T=unknown>(body:Record<string,unknown>):Promise<T>{
 return await gameRequest(body as GameRequest,sessionStorage.getItem("panel-csrf")??"") as T;
}
type GameRow={owner:string;kind:string;name:string;version?:string;state:ServerSnapshot["state"];port:number;ports:{port:number;protocol:string}[];addresses:string[];exposure?:string;relay?:{port:number;protocol:string;addresses:string[]}[];players?:{online:number;max:number};capacity?:number;resources?:{cpuPercent:number;memoryUsage:string}};
function bytes(value?:string){
 const match=value?.match(/^([\d.]+)\s*(B|KiB|MiB|GiB|TiB)$/);
 if(match)return Math.round(Number(match[1])*1024**["B","KiB","MiB","GiB","TiB"].indexOf(match[2]));
}
function endpoints(row:GameRow):ServerSnapshot["connections"]{
 const defs=catalog.games.find(g=>g.id===row.kind)?.ports;
 const role=(port:number,protocol:string)=>{
  const value=defs?.find(p=>p.protocol===protocol&&p.offset===port-row.port)?.role;
  return value==="query"?"query" as const:value==="voice"?"voice" as const:"game" as const;
 };
 const published=row.ports.flatMap(({port,protocol})=>{
  const def=defs?.find(p=>p.protocol===protocol&&p.offset===port-row.port);
  if(def&&!def.publishable)return [];
  return (row.addresses?.length?row.addresses:[""]).map(host=>({
   scope:host==="127.0.0.1"?"local" as const:"lan" as const,address:host?`${host}:${port}`:"",localPort:port,protocol,role:role(port,protocol)
  }));
 });
 const saved=row.exposure==="playit"?(row.relay??[]).flatMap(group=>group.addresses.map(address=>({
  scope:"playit" as const,address,localPort:group.port,protocol:group.protocol,role:role(group.port,group.protocol)
 }))):[];
 return [...published,...saved];
}
export async function installed():Promise<ServerSnapshot[]>{
 const {list}=await games<{list:GameRow[]}>({operation:"list"});
 return list.map(row=>({
   id:row.owner,game:row.kind,managed:true,name:row.name,version:row.version,state:row.state,observedAt:Date.now(),
   editRelay:row.exposure==="playit",
   players:row.players?.online,capacity:row.players?.max??row.capacity,cpuPercent:row.resources?.cpuPercent,ramBytes:bytes(row.resources?.memoryUsage),
   connections:endpoints(row)
 }));
}
