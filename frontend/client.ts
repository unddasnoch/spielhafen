// Generated from OpenAPI: 729058ba8bbbec45fe5b1ea24385b9384c014fb9eafd0459c2af2a6ec0c81a9d
export type Health={state:"starting"|"ready"|"engine_unavailable"|"invalid_config"|"maintenance"|"stopping";requestId:string};
export type Failure={code:string;field?:string;requestId:string};
async function get(path:string):Promise<Health>{
  const r=await fetch(path,{signal:AbortSignal.timeout(5000),cache:"no-store",redirect:"error"});
  const body=await r.json();
  if(!r.ok)throw body as Failure;
  return body;
}
export const status=()=>get("/api/v2/status");
export const live=()=>get("/livez");
export const ready=()=>get("/readyz");
