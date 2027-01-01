// Generated from OpenAPI: de39b9c3d3d8418d5942da4dcca9a3e6e884fdc0e31960927ddaf2f256b05139
export type Cleanup={requestId:string;items:Candidate[]};
export type Candidate={ID:string;Owner:string;Kind:string;Tag:string;State:string;KeepUntil:number;Reason:string;Bytes:number|null};
export type Inventory={canReview?:boolean;requestId:string;servers:ServerCard[]};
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
export const cleanupPreview=()=>get<Cleanup>("/api/v2/cleanup");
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
