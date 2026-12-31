import {test} from "node:test";
import assert from "node:assert/strict";
import {crc32} from "node:zlib";
import {inspectOmpPackage,validateOmpRconPassword} from "../packages/docker/openmp.ts";
import {inspectExtension} from "../packages/docker/extensions.ts";

function zip(files:{path:string;data:Buffer}[]){
  const locals:Buffer[]=[],centrals:Buffer[]=[];
  let offset=0;
  for(const file of files){
    const name=Buffer.from(file.path),data=file.data;
    const header=Buffer.alloc(30),central=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(0,8);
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
function amx(){
  const data=Buffer.alloc(64);
  data.writeUInt32LE(64,0);data.writeUInt16LE(0xf1e0,4);data.writeUInt16LE(8,10);
  data.writeUInt32LE(56,12);data.writeUInt32LE(60,16);data.writeUInt32LE(60,20);data.writeUInt32LE(64,24);
  return data;
}
const elf32=Buffer.alloc(64);
elf32.set([0x7f,0x45,0x4c,0x46,1],0);

test("open.mp-Paket: nur Laufzeitdateien werden übernommen",async()=>{
  const archive=zip([
    {path:"openmp-server/gamemodes/main.amx",data:amx()},
    {path:"openmp-server/filterscripts/helper.amx",data:amx()},
    {path:"openmp-server/plugins/streamer.so",data:elf32},
    {path:"openmp-server/scriptfiles/settings.txt",data:Buffer.from("keep")},
    {path:"openmp-server/config.json",data:Buffer.from(JSON.stringify({pawn:{main_scripts:["main 1"],side_scripts:["helper"],legacy_plugins:["streamer"]}}))},
    {path:"openmp-server/gamemodes/main.pwn",data:Buffer.from("source")},
    {path:"openmp-server/scriptfiles/code.inc",data:Buffer.from("source")},
    {path:"openmp-server/qawno/pawncc",data:Buffer.from("tool")},
    {path:"openmp-server/plugins/old.dll",data:Buffer.from("windows")},
    {path:"openmp-server/.git/config",data:Buffer.from("hidden")}
  ]);
  const pkg=await inspectOmpPackage(archive);
  const {report}=await inspectExtension("openmp","mode.zip",archive);
  assert.equal(report.mode,"main");
  assert.ok(report.warnings.includes("windows"));
  assert.deepEqual(report.blocked,[]);
  assert.deepEqual([...pkg.files.keys()].sort(),["filterscripts/helper.amx","gamemodes/main.amx","plugins/streamer.so","scriptfiles/settings.txt"]);
  assert.deepEqual(pkg.mainScripts,["main 1"]);
  assert.deepEqual(pkg.sideScripts,["filterscripts/helper"]);
  assert.deepEqual(pkg.legacyPlugins,["streamer"]);
  assert.equal(pkg.mode,"main");
  assert.equal(pkg.skipped.some(path=>path.includes("qawno")||path.endsWith(".pwn")||path.endsWith(".dll")),true);
});

test("open.mp-Paket: Pfadausbruch und ungültige AMX werden abgelehnt",async()=>{
  await assert.rejects(inspectOmpPackage(zip([{path:"../gamemodes/x.amx",data:amx()}])));
  await assert.rejects(inspectOmpPackage(zip([{path:"gamemodes/x.amx",data:Buffer.from("not amx")}])),/AMX/);
  await assert.rejects(inspectOmpPackage(zip([{path:"gamemodes/a.amx",data:amx()},{path:"gamemodes/b.amx",data:amx()}])),/Mehrere Gamemodes/);
});

test("open.mp: RCON-Passwort ist Pflicht, 8 bis 32 alphanumerische Zeichen, kein Platzhalter",()=>{
  assert.equal(validateOmpRconPassword("MeinPasswort123"),"MeinPasswort123");
  assert.equal(validateOmpRconPassword("a".repeat(32)),"a".repeat(32));
  for(const bad of [undefined,null,123,"","short1","a".repeat(33),"mit leerzeichen1","Sonder!zeichen1","changeme","changeme1","change-me","ChangeMe42"]){
    assert.throws(()=>validateOmpRconPassword(bad),/RCON-Passwort/,String(bad));
  }
});
