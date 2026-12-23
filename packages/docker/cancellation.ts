import {AsyncLocalStorage} from "node:async_hooks";
import {randomUUID} from "node:crypto";

type InstallContext={signal:AbortSignal;id:string;sequence:number;cleanup:Array<()=>Promise<unknown>>};
const context=new AsyncLocalStorage<InstallContext|undefined>();
let active:{controller:AbortController;at:number;id:string}|undefined;

export class InstallCancelled extends Error{
  constructor(){super("Installation abgebrochen. Temporäre Installationsdaten wurden entfernt; der Entwurf bleibt zur Fortsetzung erhalten.");this.name="InstallCancelled";}
}
export class InstallCleanupFailed extends Error{
  constructor(){super("Docker konnte temporäre Installationsdaten nicht vollständig entfernen. Docker-Status und Serverliste prüfen.");this.name="InstallCleanupFailed";}
}

export async function cancellableInstall<T>(work:()=>Promise<T>){
  if(active)throw Error("Eine Installation läuft bereits.");
  const controller=new AbortController();
  const ctx:InstallContext={signal:controller.signal,id:randomUUID().replaceAll("-",""),sequence:0,cleanup:[]};
  active={controller,at:Date.now(),id:ctx.id};
  let result:T|undefined,failure:unknown,failed=false;
  try{
    result=await context.run(ctx,work);
  }catch(error){
    failed=true;failure=error;
  }finally{
    if(failed||controller.signal.aborted){
      let cleanupFailed=false;
      for(const cleanup of ctx.cleanup.reverse())try{await context.run(undefined,cleanup);}catch{cleanupFailed=true;}
      if(cleanupFailed){failed=true;failure=new InstallCleanupFailed();}
    }
    if(active?.controller===controller)active=undefined;
  }
  if(failed){
    if(controller.signal.aborted&&!(failure instanceof InstallCleanupFailed))throw new InstallCancelled();
    throw failure;
  }
  if(controller.signal.aborted)throw new InstallCancelled();
  return result as T;
}

export function installSignal(){return context.getStore()?.signal;}
export function cancelInstall(){
  if(!active||active.controller.signal.aborted)return false;
  active.controller.abort();
  return true;
}
export function installCancelable(){return Boolean(active&&!active.controller.signal.aborted);}
export function installCancelling(){return Boolean(active?.controller.signal.aborted);}
export function installStarted(){return active?.at??0;}
export function withoutInstallCancellation<T>(work:()=>Promise<T>){return context.run(undefined,work);}
export function nextInstallContainerName(){
  const ctx=context.getStore();
  if(!ctx)return;
  return `spielhafen-job-${ctx.id.slice(0,12)}-${++ctx.sequence}`;
}
export function registerInstallCleanup(cleanup:()=>Promise<unknown>){
  const list=context.getStore()?.cleanup;
  if(!list)return ()=>{};
  list.push(cleanup);
  return ()=>{const index=list.indexOf(cleanup);if(index>=0)list.splice(index,1);};
}
export function timeoutSignal(ms:number){
  const signal=installSignal();
  return signal?AbortSignal.any([signal,AbortSignal.timeout(ms)]):AbortSignal.timeout(ms);
}
