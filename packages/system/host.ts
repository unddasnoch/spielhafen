import {availableParallelism, cpus, totalmem} from "node:os";
import {readFileSync} from "node:fs";
import {execFile} from "node:child_process";

export type CpuTopology={cores:number;threads:number};
export type HostResources={cpuCores:number;cpuThreads:number;cpuModel:string;memoryMiB:number};

/** Liest logische Prozessoren sowie physische Kerne aus /proc/cpuinfo (x86 mit physical/core id). */
export function parseLinuxCpuInfo(text:string):CpuTopology|null{
  const blocks=String(text).split(/\n\s*\n/).map(block=>block.trim()).filter(Boolean);
  const processors=blocks.filter(block=>/^processor\s*:/m.test(block));
  const threads=processors.length;
  if(threads<1)return null;
  const pairs=new Set<string>();
  let allHaveCoreIds=true;
  for(const block of processors){
    const physical=/^physical id\s*:\s*(\S+)/m.exec(block)?.[1];
    const core=/^core id\s*:\s*(\S+)/m.exec(block)?.[1];
    if(physical===undefined||core===undefined){allHaveCoreIds=false;break;}
    pairs.add(`${physical}:${core}`);
  }
  if(allHaveCoreIds&&pairs.size>0&&pairs.size<=threads)return {cores:pairs.size,threads};
  const perSocket=new Map<string,number>();
  for(const block of processors){
    const physical=/^physical id\s*:\s*(\S+)/m.exec(block)?.[1]??"0";
    const cores=Number(/^cpu cores\s*:\s*(\d+)/m.exec(block)?.[1]);
    if(Number.isInteger(cores)&&cores>0)perSocket.set(physical,cores);
  }
  if(perSocket.size>0){
    const cores=[...perSocket.values()].reduce((sum,value)=>sum+value,0);
    if(cores>0&&cores<=threads)return {cores,threads};
  }
  return null;
}

/** Summiert physische Kerne und logische Prozessoren aus der PowerShell-Ausgabe (eine Zeile je CPU-Sockel). */
export function parseWindowsProcessorList(text:string):CpuTopology|null{
  let cores=0,threads=0,found=false;
  for(const line of String(text).split(/\r?\n/)){
    const match=/^\s*(\d+)\s+(\d+)\s*$/.exec(line);
    if(!match)continue;
    const physical=Number(match[1]),logical=Number(match[2]);
    if(physical>=1&&logical>=physical){cores+=physical;threads+=logical;found=true;}
  }
  return found?{cores,threads}:null;
}

function windowsProcessorList():Promise<string>{
  return new Promise((resolve,reject)=>{
    const script="Get-CimInstance Win32_Processor | ForEach-Object { [string]$_.NumberOfCores + ' ' + [string]$_.NumberOfLogicalProcessors }";
    execFile("powershell.exe",["-NoProfile","-NonInteractive","-Command",script],{timeout:6000,windowsHide:true,maxBuffer:1024*1024},(error,stdout)=>{
      if(error)reject(error);else resolve(String(stdout));
    });
  });
}

export type HostDetectDeps={
  platform?:NodeJS.Platform;
  threads?:number;
  totalBytes?:number;
  cpuModel?:string;
  readCpuInfo?:()=>string;
  readWindowsProcessors?:()=>Promise<string>;
};

/** Ermittelt verfügbare CPU-Threads, physische Kerne, CPU-Modell und Gesamt-RAM des Hosts. */
export async function detectHostResources(deps:HostDetectDeps={}):Promise<HostResources>{
  const platform=deps.platform??process.platform;
  const detectedThreads=Math.round(Number(deps.threads));
  const threads=Number.isFinite(detectedThreads)&&detectedThreads>=1?detectedThreads:Math.max(1,cpus().length);
  let topology:CpuTopology|null=null;
  try{
    if(platform==="linux"){
      topology=parseLinuxCpuInfo((deps.readCpuInfo??(()=>readFileSync("/proc/cpuinfo","utf8")))());
    }else if(platform==="win32"){
      topology=parseWindowsProcessorList(await (deps.readWindowsProcessors??windowsProcessorList)());
    }
  }catch{topology=null;}
  const ratio=topology&&topology.threads>0?topology.cores/topology.threads:1;
  const cores=Math.max(1,Math.min(threads,Math.round(threads*ratio)));
  const totalBytes=Number.isFinite(deps.totalBytes)?Number(deps.totalBytes):totalmem();
  const model=(deps.cpuModel??cpus()[0]?.model??"").trim().replace(/\s+/g," ");
  return {cpuCores:cores,cpuThreads:threads,cpuModel:model,memoryMiB:Math.max(1,Math.round(totalBytes/(1024*1024)))};
}

let cached:Promise<HostResources>|undefined;

/** Einmalig erkannte Host-Werte für die Ressourcenauswahl (inkl. Windows-PowerShell-Abfrage gecacht). */
export function hostResources():Promise<HostResources>{
  if(!cached){
    const total=cpus().length;
    let available=total;
    try{available=Math.max(1,Math.min(total,availableParallelism()));}catch{}
    cached=detectHostResources({threads:available}).catch(()=>({
      cpuCores:Math.max(1,available),cpuThreads:Math.max(1,available),cpuModel:"",memoryMiB:Math.max(1,Math.round(totalmem()/(1024*1024)))
    }));
  }
  return cached;
}
