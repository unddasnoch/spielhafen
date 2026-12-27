import {test} from "node:test";
import assert from "node:assert/strict";
import {detectHostResources,parseLinuxCpuInfo,parseWindowsProcessorList} from "../packages/system/host.ts";

test("Host-CPU: /proc/cpuinfo erkennt Kerne und Threads inkl. SMT",()=>{
  const cpuinfo=[
    "processor\t: 0","physical id\t: 0","core id\t\t: 0","cpu cores\t: 4","",
    "processor\t: 1","physical id\t: 0","core id\t\t: 1","cpu cores\t: 4","",
    "processor\t: 2","physical id\t: 0","core id\t\t: 0","cpu cores\t: 4","",
    "processor\t: 3","physical id\t: 0","core id\t\t: 1","cpu cores\t: 4",""
  ].join("\n");
  assert.deepEqual(parseLinuxCpuInfo(cpuinfo),{cores:2,threads:4});
  assert.equal(parseLinuxCpuInfo("keine CPU-Daten"),null);
});

test("Host-CPU: /proc/cpuinfo ohne SMT und ohne core id",()=>{
  const singleCore=[
    "processor\t: 0","physical id\t: 0","core id\t\t: 0","","processor\t: 1","physical id\t: 0","core id\t\t: 1",""
  ].join("\n");
  assert.deepEqual(parseLinuxCpuInfo(singleCore),{cores:2,threads:2});
  const arm=["processor\t: 0","processor\t: 1","processor\t: 2","processor\t: 3",""].join("\n");
  assert.equal(parseLinuxCpuInfo(arm),null);
});

test("Host-CPU: Windows-Sockel werden summiert",()=>{
  assert.deepEqual(parseWindowsProcessorList("8 16\r\n"),{cores:8,threads:16});
  assert.deepEqual(parseWindowsProcessorList(" 4 8 \n 4 8 \n"),{cores:8,threads:16});
  assert.equal(parseWindowsProcessorList("kaputt"),null);
});

test("Host-Ressourcen: Erkennung, Skalierung und Fallback",async()=>{
  const cpuinfo=["processor\t: 0","physical id\t: 0","core id\t\t: 0","","processor\t: 1","physical id\t: 0","core id\t\t: 0","","processor\t: 2","physical id\t: 0","core id\t\t: 1","","processor\t: 3","physical id\t: 0","core id\t\t: 1",""].join("\n");
  const linux=await detectHostResources({platform:"linux",threads:4,readCpuInfo:()=>cpuinfo,totalBytes:16*1024**3,cpuModel:"Test CPU"});
  assert.deepEqual(linux,{cpuCores:2,cpuThreads:4,cpuModel:"Test CPU",memoryMiB:16384});
  // Nur zwei der vier Threads verfügbar (z. B. Affinität/Cgroup) → Kerne werden mit skaliert.
  const limited=await detectHostResources({platform:"linux",threads:2,readCpuInfo:()=>cpuinfo,totalBytes:16*1024**3,cpuModel:"Test CPU"});
  assert.equal(limited.cpuThreads,2);
  assert.equal(limited.cpuCores,1);
  // Ohne Erkennung (ARM/Fehler) gelten Threads als Kerne, nie 0.
  const fallback=await detectHostResources({platform:"linux",threads:1,readCpuInfo:()=>{throw Error("kein proc");},totalBytes:1024**3/2,cpuModel:"ARM"});
  assert.deepEqual(fallback,{cpuCores:1,cpuThreads:1,cpuModel:"ARM",memoryMiB:512});
  const windows=await detectHostResources({platform:"win32",threads:16,readWindowsProcessors:async()=>"8 16\n",totalBytes:32*1024**3,cpuModel:"Ryzen"});
  assert.deepEqual(windows,{cpuCores:8,cpuThreads:16,cpuModel:"Ryzen",memoryMiB:32768});
});
