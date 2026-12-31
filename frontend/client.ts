// Generated from OpenAPI: aa00ad2518139d3ebc89de0e0895ec4cde896de4b33c8f86f0801adba0ca1ae0
export type Inventory={requestId:string;servers:ServerCard[]};
export type ServerCard={id:string;name:string;game:string;version?:string;state:"running"|"stopped"|"starting"|"installing"|"failed"|"unknown";backupAt:number|null;observedAt?:number;cpuPercent?:number;ramBytes?:number;addresses?:string[];capacity?:number;history?:string[];update?:"current"|"available";diskBytes?:number;gameReady?:boolean;files?:string[];extensions?:string[];console?:string[];truncated?:boolean;heap?:number;scheduled?:number;players?:number;dropped?:number};
export type Health={state:"starting"|"ready"|"engine_unavailable"|"invalid_config"|"maintenance"|"stopping";requestId:string};
export type Failure={code:string;field?:string;requestId:string};
export type Login={login:string;password:string;code?:string};
export type Logout={};
export type SessionResult={ok:boolean;csrf?:string};
async function get<T>(path:string):Promise<T>{
  const r=await fetch(path,{signal:AbortSignal.timeout(5000),cache:"no-store",redirect:"error"});
  const body=await r.json();
  if(!r.ok)throw body as Failure;
  return body;
}
export const serverCards=()=>get<Inventory>("/api/v2/servers");
export const status=()=>get<Health>("/api/v2/status");
export const live=()=>get<Health>("/livez");
export const ready=()=>get<Health>("/readyz");
export async function login(body:Login,csrf=""):Promise<SessionResult>{
  const r=await fetch("/api/v2/security/login",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function logout(body:Logout,csrf=""):Promise<SessionResult>{
  const r=await fetch("/api/v2/security/logout",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export const events=()=>new EventSource("/api/v2/events");
