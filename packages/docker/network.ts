import {createServer} from "node:net";
import {createSocket} from "node:dgram";
import {z} from "zod";

export const exposureSchema=z.enum(["local","network","playit"]);
export type Exposure=z.infer<typeof exposureSchema>;
export function bindAddress(value:Exposure|undefined){return value==="network"||value==="playit"?"0.0.0.0":"127.0.0.1";}
export function managementPort(id?:string){
  return /rcon|admin|dashboard|web|management|rest|console|api|http|telnet/i.test(id??"");
}
export function portMapping(port:number,inside:number,protocol:"tcp"|"udp",exposure?:Exposure,purpose?:string){
  if(!Number.isInteger(port)||port<1||port>65535||!Number.isInteger(inside)||inside<1||inside>65535)
    throw Error("Ungültiger Spielport.");
  return `${bindAddress(managementPort(purpose)?"local":exposure)}:${port}:${inside}/${protocol}`;
}
export async function portFree(port:number,protocol:"tcp"|"udp"){
  if(!Number.isInteger(port)||port<1||port>65535)return false;
  if(protocol==="tcp")return new Promise<boolean>(resolve=>{
    const server=createServer();
    server.once("error",()=>resolve(false));
    server.listen(port,"0.0.0.0",()=>server.close(()=>resolve(true)));
  });
  return new Promise<boolean>(resolve=>{
    const socket=createSocket("udp4");
    socket.once("error",()=>resolve(false));
    socket.bind(port,"0.0.0.0",()=>socket.close(()=>resolve(true)));
  });
}
export function gameHostIp(...values:(string|undefined)[]){
  for(const value of values){
    const ip=value?.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?$/)?.[1];
    if(ip&&privateIp(ip))return ip;
  }
}
export function privateIp(value:string){
  const a=value.split(".").map(Number);
  if(a.length!==4||a.some(x=>!Number.isInteger(x)||x<0||x>255))return false;
  return a[0]===10||a[0]===192&&a[1]===168||a[0]===172&&a[1]>=16&&a[1]<=31;
}
export type PublishedPort={hostIp:string;hostPort:number;containerPort:number;protocol:"tcp"|"udp"};
export function isWildcardBind(hostIp:string){
  return hostIp==="0.0.0.0"||hostIp==="::"||hostIp===":::";
}
/**
 * Liest die Ausgabe von `docker port <container>`: ältere Docker-Versionen schreiben
 * `127.0.0.1:25565->25565/tcp`, neuere `25565/tcp -> 127.0.0.1:25565` (inkl. `[::]`).
 */
export function parseDockerPortOutput(output:string):PublishedPort[]{
  const normalizedHost=(value:string)=>value.replace(/^\[/,"").replace(/\]$/,"").toLowerCase();
  const bindings:PublishedPort[]=[];
  for(const raw of output.split(/\r?\n/)){
    const line=raw.trim();
    if(!line)continue;
    const legacy=/^(\[[0-9a-fA-F:]+\]|[^:\s]+):(\d+)->(\d+)\/(tcp|udp)$/.exec(line);
    if(legacy){
      bindings.push({hostIp:normalizedHost(legacy[1]),hostPort:Number(legacy[2]),containerPort:Number(legacy[3]),protocol:legacy[4] as "tcp"|"udp"});
      continue;
    }
    const current=/^(\d+)\/(tcp|udp)\s*->\s*(\[[0-9a-fA-F:]+\]|[^:\s]+):(\d+)$/.exec(line);
    if(current){
      bindings.push({hostIp:normalizedHost(current[3]),hostPort:Number(current[4]),containerPort:Number(current[1]),protocol:current[2] as "tcp"|"udp"});
    }
  }
  return bindings;
}
