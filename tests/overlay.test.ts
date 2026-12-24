import {test} from "node:test";
import assert from "node:assert/strict";
import {crc32} from "node:zlib";
import {inspectArchive} from "../packages/sources/local-pack.ts";

function zip(files:{path:string;text:string}[]){
  const locals:Buffer[]=[],centrals:Buffer[]=[];
  let offset=0;
  for(const file of files){
    const name=Buffer.from(file.path),data=Buffer.from(file.text);
    const header=Buffer.alloc(30),central=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);
    header.writeUInt32LE(crc32(data),14);header.writeUInt32LE(data.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(name.length,26);
    central.writeUInt32LE(0x02014b50,0);header.copy(central,6,4,30);central.writeUInt32LE(offset,42);
    locals.push(header,name,data);centrals.push(central,name);
    offset+=header.length+name.length+data.length;
  }
  const centralSize=centrals.reduce((sum,item)=>sum+item.length,0),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);
  end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,...centrals,end]);
}
const fallback={kind:"forge" as const,mc:"1.20.1",pin:"47.2.0"};

test("Forge/NeoForge-Overlay: nur serverrelevante Ordner werden übernommen",async()=>{
  const archive=zip([
    {path:"mein-pack/mods/jei.jar",text:"jar"},
    {path:"mein-pack/config/test.toml",text:"a=1"},
    {path:"mein-pack/defaultconfigs/base.cfg",text:"x=1"},
    {path:"mein-pack/kubejs/startup.js",text:"// script"},
    {path:"mein-pack/scripts/test.zs",text:"// script"},
    {path:"mein-pack/serverconfig/forge.toml",text:"x=1"},
    {path:"mein-pack/global_packs/data.zip",text:"zip"},
    {path:"mein-pack/openloader/options.txt",text:"x"},
    {path:"mein-pack/datapacks/pack.zip",text:"zip"},
    {path:"mein-pack/options.txt",text:"client"},
    {path:"mein-pack/saves/world/level.dat",text:"world"},
    {path:"mein-pack/server.jar",text:"jar"},
    {path:"mein-pack/libraries/foo.jar",text:"lib"},
    {path:"mein-pack/start.sh",text:"#!/bin/sh"}
  ]);
  const result=await inspectArchive(archive,fallback);
  assert.deepEqual(result.files.map(file=>file.path).sort(),[
    "config/test.toml","datapacks/pack.zip","defaultconfigs/base.cfg","global_packs/data.zip",
    "kubejs/startup.js","mods/jei.jar","openloader/options.txt","scripts/test.zs","serverconfig/forge.toml"
  ]);
  assert.equal(result.kind,"forge");assert.equal(result.mc,"1.20.1");assert.equal(result.pin,"47.2.0");
  assert.equal(result.pack.title,"Modpack-Overlay");assert.equal(result.pack.count,9);
  assert.equal(result.pack.skipped.some(p=>p.includes("libraries")||p.includes("saves")||p.endsWith("server.jar")),true);
});

test("Overlay: falsche Version und fehlende Nutzdateien werden abgelehnt",async()=>{
  await assert.rejects(inspectArchive(zip([
    {path:"mods/a.jar",text:"jar"},
    {path:"variables.txt",text:"MINECRAFT_VERSION=1.19.2\nMODLOADER=forge\nMODLOADER_VERSION=43.0.0\n"}
  ]),fallback),/passt nicht/);
  await assert.rejects(inspectArchive(zip([{path:"options.txt",text:"x"},{path:"server.properties",text:"x"}]),fallback),/Keine serverrelevanten/);
});
