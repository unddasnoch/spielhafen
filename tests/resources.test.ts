import {test} from "node:test";
import assert from "node:assert/strict";
import {parseResourceLimits,recommendedResources,reconcileJavaResourceSettings,reconcileMinecraftResourceSettings,RESOURCE_DEFAULTS} from "../packages/docker/resources.ts";
import {MANAGED_KINDS} from "../packages/docker/management.ts";

test("Ressourcen: Empfehlungswerte je Spielart vollständig",()=>{
  for(const kind of MANAGED_KINDS){
    const limits=recommendedResources(kind);
    assert.ok(limits.cpuCores===null||(Number.isFinite(limits.cpuCores)&&limits.cpuCores>0),kind);
    assert.ok(limits.memoryMiB===null||(Number.isInteger(limits.memoryMiB)&&limits.memoryMiB>=128),kind);
    if(kind!=="minecraft")assert.ok(RESOURCE_DEFAULTS[kind],`Empfehlung für ${kind} fehlt`);
  }
  assert.deepEqual(recommendedResources("minecraft",2048),{cpuCores:2,memoryMiB:3072});
  assert.deepEqual(recommendedResources("hytale",6144),{cpuCores:4,memoryMiB:7168});
  assert.deepEqual(recommendedResources("project-zomboid",6144),{cpuCores:null,memoryMiB:7168});
  assert.deepEqual(recommendedResources("fivem"),{cpuCores:4,memoryMiB:4096});
  assert.deepEqual(recommendedResources("cod4x"),{cpuCores:2,memoryMiB:4096});
  assert.deepEqual(recommendedResources("enshrouded"),{cpuCores:null,memoryMiB:8192});
  assert.deepEqual(recommendedResources("windrose"),{cpuCores:2,memoryMiB:8192});
  assert.deepEqual(recommendedResources("cod-bo3"),{cpuCores:2,memoryMiB:4096});
});

test("Ressourcen: Validierung, Fallback und unbegrenzt",()=>{
  const fallback={cpuCores:2,memoryMiB:4096};
  assert.deepEqual(parseResourceLimits(undefined,undefined,fallback),fallback);
  assert.deepEqual(parseResourceLimits(null,null,fallback),{cpuCores:null,memoryMiB:null});
  assert.deepEqual(parseResourceLimits(1.5,2048,fallback),{cpuCores:1.5,memoryMiB:2048});
  assert.deepEqual(parseResourceLimits(0.333,1536,fallback),{cpuCores:0.33,memoryMiB:1536});
  assert.deepEqual(parseResourceLimits(null,2048,fallback),{cpuCores:null,memoryMiB:2048});
  assert.throws(()=>parseResourceLimits(0,undefined,fallback),/CPU-Limit/);
  assert.throws(()=>parseResourceLimits(300,undefined,fallback),/CPU-Limit/);
  assert.throws(()=>parseResourceLimits("abc",undefined,fallback),/CPU-Limit/);
  assert.throws(()=>parseResourceLimits(undefined,64,fallback),/Arbeitsspeicher/);
  assert.throws(()=>parseResourceLimits(undefined,1024.5,fallback),/Arbeitsspeicher/);
  assert.throws(()=>parseResourceLimits(undefined,2_000_000,fallback),/Arbeitsspeicher/);
});

test("Minecraft-Limits: genau eine RAM-Auswahl, Container-RAM ist immer Heap + 1024 MiB",()=>{
  // Ohne gespeicherte Einstellungen gelten die neuen Standardwerte für den Heap.
  assert.deepEqual(reconcileMinecraftResourceSettings(undefined,8192),{settings:{cpuCores:2,memoryMiB:9216,autoRestart:false},memoryAdjusted:false});
  // Standard-RAM (Heap + 1024) folgt dem neuen Heap; CPU und Auto-Restart bleiben erhalten.
  const followed=reconcileMinecraftResourceSettings({cpuCores:4,memoryMiB:5120,autoRestart:true},8192);
  assert.deepEqual(followed,{settings:{cpuCores:4,memoryMiB:9216,autoRestart:true},memoryAdjusted:true});
  // Auch ein früherer eigener Container-RAM-Wert wird auf den Automatikwert normalisiert.
  const normalized=reconcileMinecraftResourceSettings({cpuCores:null,memoryMiB:16384,autoRestart:false},4096);
  assert.deepEqual(normalized,{settings:{cpuCores:null,memoryMiB:5120,autoRestart:false},memoryAdjusted:true});
  const unlimited=reconcileMinecraftResourceSettings({cpuCores:2,memoryMiB:null,autoRestart:false},4096);
  assert.deepEqual(unlimited,{settings:{cpuCores:2,memoryMiB:5120,autoRestart:false},memoryAdjusted:true});
  const unchanged=reconcileMinecraftResourceSettings({cpuCores:2,memoryMiB:5120,autoRestart:false},4096);
  assert.equal(unchanged.memoryAdjusted,false);
  assert.deepEqual(reconcileJavaResourceSettings("hytale",{cpuCores:2,memoryMiB:8192,autoRestart:true},8192),
    {settings:{cpuCores:2,memoryMiB:9216,autoRestart:true},memoryAdjusted:true});
  assert.deepEqual(reconcileJavaResourceSettings("project-zomboid",undefined,4096),
    {settings:{cpuCores:null,memoryMiB:5120,autoRestart:false},memoryAdjusted:false});
});
