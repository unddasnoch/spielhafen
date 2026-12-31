// Generated from OpenAPI: 612712c245ee88fade42a54a566c42684a6ae812e083397ae17dc152418203ed
export type Inventory={requestId:string;servers:ServerCard[]};
export type ServerCard={id:string;name:string;game:string;version?:string;state:"running"|"stopped"|"starting"|"installing"|"failed"|"unknown";backupAt:number|null};
export type Health={state:"starting"|"ready"|"engine_unavailable"|"invalid_config"|"maintenance"|"stopping";requestId:string};
export type Failure={code:string;field?:string;requestId:string};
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
