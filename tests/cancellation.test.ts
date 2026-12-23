import {test} from "node:test";
import assert from "node:assert/strict";
import {cancellableInstall,cancelInstall,installCancelable,installCancelling,installSignal,InstallCancelled,InstallCleanupFailed,nextInstallContainerName,registerInstallCleanup,withoutInstallCancellation} from "../packages/docker/cancellation.ts";

test("Installation lässt sich abbrechen und räumt temporäre Container ohne Abort-Signal auf",async()=>{
  let name="",cleaned=false,signal:AbortSignal|undefined;
  const work=cancellableInstall(async()=>{
    signal=installSignal();
    name=nextInstallContainerName()!;
    registerInstallCleanup(()=>withoutInstallCancellation(async()=>{cleaned=!installSignal();}));
    await new Promise<never>((_,reject)=>signal!.addEventListener("abort",()=>reject(Error("signal received")),{once:true}));
  });
  assert.equal(installCancelable(),true);
  assert.equal(cancelInstall(),true);
  await assert.rejects(work,InstallCancelled);
  assert.equal(signal?.aborted,true);
  assert.match(name,/^spielhafen-job-[a-f0-9]{12}-1$/);
  assert.equal(cleaned,true);
  assert.equal(installCancelable(),false);
  assert.equal(installCancelling(),false);
});

test("Nach normalem Abschluss bleibt kein globaler Abbruchstatus zurück",async()=>{
  assert.equal(await cancellableInstall(async()=>42),42);
  assert.equal(installSignal(),undefined);
  assert.equal(installCancelable(),false);
});

test("Fehlgeschlagenes Docker-Aufräumen wird nicht als erfolgreicher Abbruch gemeldet",async()=>{
  let signal:AbortSignal|undefined;
  const work=cancellableInstall(async()=>{
    signal=installSignal();
    registerInstallCleanup(async()=>{throw Error("Docker nicht erreichbar");});
    await new Promise<never>((_,reject)=>signal!.addEventListener("abort",()=>reject(Error("signal received")),{once:true}));
  });
  cancelInstall();
  await assert.rejects(work,InstallCleanupFailed);
});
