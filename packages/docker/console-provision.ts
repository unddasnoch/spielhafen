import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {PROVISION_HELPER_SCRIPT} from "./console-helper-scripts.ts";

const exec=promisify(execFile);
export const CONSOLE_HELPER_IMAGE="node:24-alpine";
const PROVISION_KINDS=new Set(["palworld","v-rising","ark-se","seven-days-to-die","openmp"]);

async function patchVolume(kind:string,volume:string){
  await exec("docker",[
    "run","--rm","--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--pids-limit","32","--memory","128m","--cpus","1","--user","1000:1000",
    "-v",`${volume}:/data`,CONSOLE_HELPER_IMAGE,"node","-e",PROVISION_HELPER_SCRIPT,kind
  ],{timeout:30000,maxBuffer:1048576,windowsHide:true});
}

/**
 * Richtet die lokale, nicht nach außen veröffentlichte Konsole vor dem Serverstart ein
 * (fester, zufälliger Schlüssel; vorhandene echte Zugangsdaten bleiben erhalten).
 */
export async function prepareConsoleBeforeStart(kind:string,volume:string){
  if(!PROVISION_KINDS.has(kind))return;
  try{await patchVolume(kind,volume);}
  catch(error){console.warn(`Konsole für ${kind} konnte nicht vorbereitet werden: ${(error as Error).message.split(/\r?\n/)[0]}`);}
}

import {activeVolume} from "./volume-names.ts";
export async function ensureOpenMpConsole(owner:string){
  await prepareConsoleBeforeStart("openmp",activeVolume(`omp-${owner}`));
}
