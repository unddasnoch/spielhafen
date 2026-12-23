import {createServer} from "node:net";
import {createSocket} from "node:dgram";
import {z} from "zod";

export const exposureSchema=z.enum(["local","network"]);
export type Exposure="local"|"network";
export function bindAddress(value:Exposure|undefined){return value==="network"?"0.0.0.0":"127.0.0.1";}
export function portMapping(port:number,inside:number,protocol:"tcp"|"udp",exposure?:Exposure){
  if(!Number.isInteger(port)||port<1||port>65535||!Number.isInteger(inside)||inside<1||inside>65535)
    throw Error("Ungültiger Spielport.");
  return `${bindAddress(exposure)}:${port}:${inside}/${protocol}`;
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
export function privateIp(value:string){
  const a=value.split(".").map(Number);
  if(a.length!==4||a.some(x=>!Number.isInteger(x)||x<0||x>255))return false;
  return a[0]===10||a[0]===192&&a[1]===168||a[0]===172&&a[1]>=16&&a[1]<=31;
}
