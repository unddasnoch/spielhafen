// Generated from OpenAPI: f6aa44176e4878d208f256fd11b5b3c628299abb463fe3c9a0c9aafe042b80f8
export type GameRequest={operation:"list"|"progress"|"cancel"|"versions"|"prepare"|"install"|"control"|"details"|"resources"|"schedule"|"task"|"unschedule"|"relay"|"toggle"|"modId"|"modRemove"|"upgrade"|"backup"|"restore"|"directory"|"file"|"write"|"player"|"console"|"config"|"release"|"updatePanel";game?:string;id?:string;name?:string;port?:number;variant?:string;version?:string;ticket?:string;accepted?:string[];values?:Record<string,string>;action?:string;section?:string;contact?:string;heap?:number;cpuCores?:number|null;memoryMiB?:number|null;autoRestart?:boolean;exposure?:"local"|"network"|"playit";options?:Record<string,string>;rcon?:string;tokens?:Record<string,string>;path?:string;hash?:string;text?:string;task?:string;at?:number;backup?:string;enabled?:boolean;player?:string;line?:string;changes?:Record<string,string>;protocol?:string;address?:string;schedule?:object;command?:string;modId?:string};
export type GameResponse={ok?:boolean;ticket?:string;version?:string;versions?:string[];step?:string;cancelable?:boolean};
export type RelayEdit={operation:"add"|"remove";server:string;protocol:string;port:number;address:string};
export type RelayResult={ok:boolean;requestId:string};
export type TrialInput={confirm:"openmp-offline"};
export type TrialResult={requestId:string;state:"running"};
export type AgentReport={Host:string;Server:string;State:string;Code?:string;Ack?:string;Result?:string};
export type AgentCommand={ReceiptOnly:boolean;Host:string;Server:string;ID:string;Action:string;Until:number};
export type FleetInput={operation:"list"|"pair"|"revoke"|"start"|"stop";host?:string;server?:string;name?:string;fingerprint?:string;request?:string};
export type FleetResult={ok:boolean;host?:string;server?:string;code?:string;items?:FleetItem[]};
export type FleetItem={Host:string;Server:string;Name:string;State:string;Job:string;Seen:number;Control:boolean;Revoked:boolean};
export type PortRequest={server:string};
export type PortPreview={ports:string[]};
export type SetupInput={operation:"status"|"claim"|"mode"|"configure"|"back"|"test"|"finish";login?:string;password?:string;code?:string;mode?:string;goal?:string};
export type SetupState={step:number;mode?:string;goal?:string;cpus?:number;free?:number};
export type DraftInput={port?:number;operation:"read"|"save"|"reset";game:string;revision?:number;name?:string;mode?:string;variant?:string;values?:Record<string,string>;enabled?:string[]};
export type DraftResult={port?:number;requestId:string;revision:number;name:string;mode:string;variant:string;values:Record<string,string>;missing:string[]};
export type VaultInput={server:string;role:string;password?:string;code?:string};
export type VaultResult={ok:boolean;configured?:boolean;value?:string;seconds?:number};
export type AccessInput={operation:"overview"|"check"|"custom"|"invite"|"accept"|"assign"|"remove"|"revoke";host?:string;server?:string;action?:string;actions?:string[];role?:string;target?:string;name?:string;minutes?:number;login?:string;password?:string;invitation?:string};
export type AccessResult={ok:boolean;requestId:string;owner?:boolean;role?:string;invitation?:string;expires?:number;devices?:Device[];accounts?:Account[];roles?:CustomRole[];audit?:AuditEvent[]};
export type Device={handle:string;login:string;created:number;expires:number;current:boolean};
export type Account={id:string;login:string;role:string};
export type CustomRole={id:string;name:string;actions:string};
export type AuditEvent={at:string;actor:string;event:string;target:string};
export type Cleanup={requestId:string;items:Candidate[]};
export type Candidate={ID:string;Owner:string;Kind:string;Tag:string;State:string;KeepUntil:number;Reason:string;Bytes:number|null};
export type Inventory={canReview?:boolean;localTrial?:boolean;requestId:string;servers:ServerCard[]};
export type CardEndpoint={scope:"local"|"lan"|"playit";address:string;protocol:string;role:"game"|"query"|"voice";localPort:number};
export type ServerCard={id:string;name:string;game:string;version?:string;state:"running"|"stopped"|"starting"|"installing"|"failed"|"unknown";backupAt:number|null;observedAt?:number;cpuPercent?:number;ramBytes?:number;editRelay?:boolean;connections?:CardEndpoint[];addresses?:string[];capacity?:number;history?:string[];update?:"current"|"available";diskBytes?:number;gameReady?:boolean;diagnosis?:string;loop?:boolean;portCheck?:boolean;files?:string[];extensions?:string[];console?:string[];truncated?:boolean;heap?:number;scheduled?:number;players?:number;dropped?:number};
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
export async function gameRequest(body:GameRequest,csrf=""):Promise<GameResponse>{
  const r=await fetch("/api/v2/games",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3600000)});
  if(!r.ok)throw Error((await r.json()).error??"failed");
  return r.json();
}
export async function editRelay(body:RelayEdit,csrf=""):Promise<RelayResult>{
  const r=await fetch("/api/v2/relay-address",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function localTrial(body:TrialInput,csrf=""):Promise<TrialResult>{
  const r=await fetch("/api/v2/local-trial",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function fleet(body:FleetInput,csrf=""):Promise<FleetResult>{
  const r=await fetch("/api/v2/fleet",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function agentPoll(body:AgentReport,csrf=""):Promise<AgentCommand>{
  const r=await fetch("/api/v2/fleet/poll",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function portPreview(body:PortRequest,csrf=""):Promise<PortPreview>{
  const r=await fetch("/api/v2/diagnosis/ports",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function setup(body:SetupInput,csrf=""):Promise<SetupState>{
  const r=await fetch("/api/v2/setup",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function draft(body:DraftInput,csrf=""):Promise<DraftResult>{
  const r=await fetch("/api/v2/draft",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function mask(body:VaultInput,csrf=""):Promise<VaultResult>{
  const r=await fetch("/api/v2/security/mask",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export async function reveal(body:VaultInput,csrf=""):Promise<VaultResult>{
  const r=await fetch("/api/v2/security/reveal",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
export const cleanupPreview=()=>get<Cleanup>("/api/v2/cleanup");
export const serverCards=()=>get<Inventory>("/api/v2/servers");
export const status=()=>get<Health>("/api/v2/status");
export const live=()=>get<Health>("/livez");
export const ready=()=>get<Health>("/readyz");
export async function access(body:AccessInput,csrf=""):Promise<AccessResult>{
  const r=await fetch("/api/v2/access",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error("denied");
  return r.json();
}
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
