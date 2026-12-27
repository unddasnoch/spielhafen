import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";

const exec=promisify(execFile);
async function docker(...args:string[]){
  const {stdout}=await exec("docker",args,{timeout:120000,maxBuffer:16777216,windowsHide:true});
  return stdout.trim();
}

export type ResourceLimits={cpuCores:number|null;memoryMiB:number|null};
export type ResourceSettings=ResourceLimits&{autoRestart:boolean};
export const MIN_CPU_CORES=0.1,MAX_CPU_CORES=256,MIN_MEMORY_MIB=128,MAX_MEMORY_MIB=1048576;

/** Empfohlene Startwerte je Spielart – entsprechen den bisherigen festen Container-Limits der Adapter. */
export const RESOURCE_DEFAULTS:Record<string,ResourceLimits>={
  "garrys-mod":{cpuCores:2,memoryMiB:4096},"dont-starve-together":{cpuCores:4,memoryMiB:6144},
  hytale:{cpuCores:4,memoryMiB:8192},"ark-survival-ascended":{cpuCores:4,memoryMiB:16384},
  dayz:{cpuCores:4,memoryMiB:10240},"arma-3":{cpuCores:4,memoryMiB:8192},"space-engineers":{cpuCores:4,memoryMiB:12288},
  fivem:{cpuCores:4,memoryMiB:4096},
  openmp:{cpuCores:2,memoryMiB:768},
  terraria:{cpuCores:2,memoryMiB:4096},
  "venice-unleashed":{cpuCores:2,memoryMiB:4096},
  enshrouded:{cpuCores:null,memoryMiB:8192},
  cs2:{cpuCores:null,memoryMiB:8192},
  palworld:{cpuCores:null,memoryMiB:8192},valheim:{cpuCores:null,memoryMiB:8192},satisfactory:{cpuCores:null,memoryMiB:8192},
  "project-zomboid":{cpuCores:null,memoryMiB:8192},"seven-days-to-die":{cpuCores:null,memoryMiB:8192},
  unturned:{cpuCores:null,memoryMiB:8192},"core-keeper":{cpuCores:null,memoryMiB:8192},soulmask:{cpuCores:null,memoryMiB:8192},
  rust:{cpuCores:null,memoryMiB:8192},"ark-se":{cpuCores:null,memoryMiB:8192},"conan-exiles":{cpuCores:null,memoryMiB:8192},
  "arma-reforger":{cpuCores:null,memoryMiB:8192},"csgo-legacy":{cpuCores:null,memoryMiB:8192},
  "v-rising":{cpuCores:null,memoryMiB:8192},"sons-of-the-forest":{cpuCores:null,memoryMiB:8192},
  bedrock:{cpuCores:2,memoryMiB:4096},factorio:{cpuCores:2,memoryMiB:4096},windrose:{cpuCores:2,memoryMiB:8192},
  cod:{cpuCores:2,memoryMiB:4096},"cod-uo":{cpuCores:2,memoryMiB:4096},cod2:{cpuCores:2,memoryMiB:4096},
  cod4x:{cpuCores:2,memoryMiB:4096},"cod-waw":{cpuCores:2,memoryMiB:4096},"cod-bo3":{cpuCores:2,memoryMiB:4096}
};

/** Empfohlene Limits für eine Spielart; Minecraft nutzt standardmäßig Java-Heap + 1024 MiB als Containerlimit. */
export function recommendedResources(kind:string,heapMiB?:number):ResourceLimits{
  if(kind==="minecraft")return {cpuCores:2,memoryMiB:typeof heapMiB==="number"?Math.round(heapMiB)+1024:null};
  const fallback=RESOURCE_DEFAULTS[kind];
  return fallback?{...fallback}:{cpuCores:2,memoryMiB:4096};
}

/** Validiert CPU-/RAM-Auswahl; `undefined` übernimmt den Fallback (empfohlener Startwert), `null` bedeutet unbegrenzt. */
export function parseResourceLimits(cpuCores:unknown,memoryMiB:unknown,fallback:ResourceLimits):ResourceLimits{
  const cpu=cpuCores===undefined?fallback.cpuCores:cpuCores===null?null:Number(cpuCores);
  const mem=memoryMiB===undefined?fallback.memoryMiB:memoryMiB===null?null:Number(memoryMiB);
  if(cpu!==null&&(!Number.isFinite(cpu)||cpu<MIN_CPU_CORES||cpu>MAX_CPU_CORES))
    throw Error(`CPU-Limit muss zwischen ${MIN_CPU_CORES} und ${MAX_CPU_CORES} liegen oder unbegrenzt sein.`);
  if(mem!==null&&(!Number.isInteger(mem)||mem<MIN_MEMORY_MIB||mem>MAX_MEMORY_MIB))
    throw Error(`Arbeitsspeicher muss zwischen ${MIN_MEMORY_MIB} MiB und ${MAX_MEMORY_MIB} MiB liegen oder unbegrenzt sein.`);
  return {cpuCores:cpu===null?null:Math.round(cpu*100)/100,memoryMiB:mem};
}

/** Mindestgröße des Container-RAM für Minecraft: Java-Heap plus 1024 MiB Overhead (wie beim Standard-Container). */
export function minecraftMemoryMinimum(heapMiB:number){
  return Math.max(MIN_MEMORY_MIB,Math.round(heapMiB)+1024);
}

/** Prüft ein endliches Minecraft-Container-RAM-Limit gegen den Java-Heap; `null` (unbegrenzt) ist immer gültig. */
export function validateMinecraftMemoryLimit(memoryMiB:number|null,heapMiB:number){
  if(memoryMiB===null)return;
  const minimum=minecraftMemoryMinimum(heapMiB);
  if(memoryMiB<minimum)
    throw Error(`Container-Arbeitsspeicher muss mindestens Java-Heap + 1024 MiB betragen (mindestens ${minimum} MiB) oder unbegrenzt sein.`);
}

/**
 * Bestimmt die Minecraft-Ressourcenlimits nach einer Heap-Änderung: Ein noch auf dem alten Standardwert
 * (alter Heap + 1024 MiB) stehendes Container-RAM-Limit folgt dem neuen Heap; ein bewusst eigener Wert bleibt
 * erhalten und wird gegen den neuen Heap geprüft.
 */
export function reconcileMinecraftResourceSettings(stored:Partial<ResourceSettings>|undefined,oldHeapMiB:number,newHeapMiB:number){
  const oldDefault=recommendedResources("minecraft",oldHeapMiB);
  const newDefault=recommendedResources("minecraft",newHeapMiB);
  const settings:ResourceSettings={
    cpuCores:stored?.cpuCores===undefined?newDefault.cpuCores:stored.cpuCores,
    memoryMiB:stored?.memoryMiB===undefined?newDefault.memoryMiB:stored.memoryMiB,
    autoRestart:stored?.autoRestart===true
  };
  let memoryAdjusted=false;
  if(stored&&oldHeapMiB!==newHeapMiB&&settings.memoryMiB!==null&&settings.memoryMiB===oldDefault.memoryMiB){
    settings.memoryMiB=newDefault.memoryMiB;
    memoryAdjusted=true;
  }
  validateMinecraftMemoryLimit(settings.memoryMiB,newHeapMiB);
  return {settings,memoryAdjusted};
}

/** Setzt die Docker-Restart-Policy (`on-failure` = Neustart nach Absturz, `no` = aus). Funktioniert auch bei laufendem Container. */
export async function setContainerRestartPolicy(container:string,autoRestart:boolean){
  await docker("update","--restart",autoRestart?"on-failure":"no",container);
}

type InspectMount={Type?:string;Name?:string;Source?:string;Destination?:string;RW?:boolean};
type InspectContainer={
  Name?:string;
  Config?:{Image?:string;Cmd?:string[]|null;Entrypoint?:string[]|null;Env?:string[];Labels?:Record<string,string>|null;User?:string;WorkingDir?:string;OpenStdin?:boolean;Tty?:boolean};
  HostConfig?:{Init?:boolean;PortBindings?:Record<string,{HostIp?:string;HostPort?:string}[]|null>;CapDrop?:string[]|null;SecurityOpt?:string[]|null;
    PidsLimit?:number|null;LogConfig?:{Type?:string;Config?:Record<string,string>|null};Tmpfs?:Record<string,string>|null;NetworkMode?:string};
  Mounts?:InspectMount[];
};

/**
 * Erzeugt den gestoppten Container mit denselben Einstellungen (Image, Befehl, Labels, Mounts, Ports, Sicherheitsoptionen)
 * neu – nur mit anderen CPU-/RAM-Limits und Restart-Policy. Docker kann Limits per `update` nicht entfernen (unbegrenzt),
 * deshalb der Weg über `inspect` + `create` + Umbenennen. Der Container-ID ändert sich; der Aufrufer muss die Serverdaten aktualisieren.
 */
export async function recreateContainerWithLimits(container:string,limits:ResourceLimits,autoRestart=false):Promise<string>{
  const [info]=JSON.parse(await docker("inspect",container)) as [InspectContainer];
  const name=String(info.Name??"").replace(/^\//,"");
  if(!name)throw Error("Container konnte nicht gelesen werden.");
  const cfg=info.Config??{},hc=info.HostConfig??{};
  const args=["create","--name",name];
  if(hc.Init)args.push("--init");
  if(cfg.OpenStdin)args.push("--interactive");
  if(cfg.Tty)args.push("--tty");
  for(const [key,value] of Object.entries(cfg.Labels??{}))args.push("--label",`${key}=${value}`);
  for(const env of cfg.Env??[])args.push("-e",env);
  if(cfg.User)args.push("--user",String(cfg.User));
  if(cfg.WorkingDir)args.push("-w",String(cfg.WorkingDir));
  for(const mount of info.Mounts??[]){
    if(mount.Type==="volume"&&mount.Name&&mount.Destination)args.push("-v",`${mount.Name}:${mount.Destination}${mount.RW===false?":ro":""}`);
    else if(mount.Type==="bind"&&mount.Source&&mount.Destination)args.push("-v",`${mount.Source}:${mount.Destination}${mount.RW===false?":ro":""}`);
  }
  for(const [target,options] of Object.entries(hc.Tmpfs??{}))args.push("--tmpfs",options?`${target}:${options}`:target);
  for(const [port,bindings] of Object.entries(hc.PortBindings??{})){
    for(const binding of bindings??[]){
      const host=binding.HostIp?`${binding.HostIp}:`:"";
      args.push("-p",binding.HostPort?`${host}${binding.HostPort}:${port}`:`${host}${port}`);
    }
  }
  for(const cap of hc.CapDrop??[])args.push("--cap-drop",cap);
  for(const option of hc.SecurityOpt??[])args.push("--security-opt",option);
  if(hc.PidsLimit!=null&&Number(hc.PidsLimit)>0)args.push("--pids-limit",String(hc.PidsLimit));
  for(const [key,value] of Object.entries(hc.LogConfig?.Config??{}))args.push("--log-opt",`${key}=${value}`);
  const network=String(hc.NetworkMode??"");
  if(network==="none"||network==="host"||network.startsWith("container:"))args.push("--network",network);
  if(limits.cpuCores!==null)args.push("--cpus",String(limits.cpuCores));
  if(limits.memoryMiB!==null)args.push("--memory",`${Math.round(limits.memoryMiB)}m`);
  args.push("--restart",autoRestart?"on-failure":"no");
  let cmd=[...(cfg.Cmd??[])].map(String);
  const entry=cfg.Entrypoint??null;
  if(Array.isArray(entry)&&entry.length){
    args.push("--entrypoint",String(entry[0]));
    if(entry.length>1)cmd=[...entry.slice(1).map(String),...cmd];
  }
  if(!cfg.Image)throw Error("Container-Image konnte nicht ermittelt werden.");
  args.push(String(cfg.Image),...cmd);
  const oldName=`${name}-old-${randomUUID().slice(0,8)}`;
  await docker("rename",container,oldName);
  let created:string;
  try{
    created=await docker(...args);
  }catch(error){
    await docker("rename",oldName,name).catch(()=>{});
    throw error;
  }
  try{await docker("rm",oldName);}catch{}
  return created;
}
