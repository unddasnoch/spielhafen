import {test} from "node:test";
import assert from "node:assert/strict";
import {parseTmodHeader} from "../packages/docker/mods.ts";
import {modsSupported} from "../packages/docker/mods.ts";
import {
  TERRARIA_IMAGE,TMODLOADER_IMAGE,parseTmodloaderRelease,terrariaEditionLabel,terrariaImage,type TmodloaderRelease,
} from "../packages/docker/terraria.ts";
import {checkTerrariaUpdate} from "../packages/docker/updates.ts";

function dotnetString(value:string){
  const bytes=Buffer.from(value,"utf8"),prefix:number[]=[];
  let length=bytes.length;
  do{let byte=length&0x7f;length>>>=7;if(length>0)byte|=0x80;prefix.push(byte);}while(length>0);
  return Buffer.concat([Buffer.from(prefix),bytes]);
}
const int32=(value:number)=>{const buffer=Buffer.alloc(4);buffer.writeInt32LE(value,0);return buffer;};
function makeTmod(options:{name:string;version:string;tmlVersion?:string;files?:{name:string;data:Buffer;storedOverride?:number}[];magic?:string;digest?:Buffer}){
  const files=options.files??[{name:`${options.name}.dll`,data:Buffer.from("fake-dll")}];
  const payload=Buffer.concat([
    dotnetString(options.name),dotnetString(options.version),int32(files.length),
    ...files.flatMap(file=>[dotnetString(file.name),int32(file.data.length),int32(file.storedOverride??file.data.length)]),
    ...files.map(file=>file.data),
  ]);
  return Buffer.concat([
    Buffer.from(options.magic??"TMOD","ascii"),dotnetString(options.tmlVersion??"2026.10.3.1"),
    options.digest??Buffer.alloc(20,1),Buffer.alloc(256,2),int32(payload.length),payload,
  ]);
}

test("tModLoader: .tmod-Header lesen und beschädigte Dateien ablehnen",()=>{
  const full=makeTmod({name:"CalamityMod",version:"2.0.7.3",files:[{name:"CalamityMod.dll",data:Buffer.from("abc")},{name:"Info",data:Buffer.from("info")}]});
  assert.deepEqual(parseTmodHeader(full),{name:"CalamityMod",version:"2.0.7.3",tmlVersion:"2026.10.3.1",fileCount:2});
  assert.deepEqual(parseTmodHeader(full.subarray(0,340),{partial:true}),{name:"CalamityMod",version:"2.0.7.3",tmlVersion:"2026.10.3.1",fileCount:2});
  assert.throws(()=>parseTmodHeader(full.subarray(0,340)),/unvollständig|beschädigt/,"abgeschnittenes Präfix ist keine vollständige Datei");
  assert.throws(()=>parseTmodHeader(Buffer.from("PK\u0003\u0004zip")),/TMOD-Signatur/);
  assert.throws(()=>parseTmodHeader(full.subarray(0,20)),/unvollständig/);
  assert.throws(()=>parseTmodHeader(Buffer.concat([full,Buffer.from([0])])),/Länge passt nicht/);
  assert.throws(()=>parseTmodHeader(full.subarray(0,full.length-1)),/Länge passt nicht|beschädigt/);
  assert.throws(()=>parseTmodHeader(makeTmod({name:"../Böse",version:"1.0"})),/Mod-Name/);
  assert.throws(()=>parseTmodHeader(makeTmod({name:"ValidMod",version:""})),/Mod-Version/);
  assert.throws(()=>parseTmodHeader(makeTmod({name:"ValidMod",version:"1.0",tmlVersion:"bad version!"})),/tModLoader-Version/);
  assert.throws(()=>parseTmodHeader(makeTmod({name:"ValidMod",version:"1.0",files:[]})),/Dateiliste/);
  // Dateiliste passt nicht zu den Daten (gespeicherte Länge kleiner als die Daten)
  const bogus=makeTmod({name:"ValidMod",version:"1.0",files:[{name:"ValidMod.dll",data:Buffer.from("fake-dll"),storedOverride:4}]});
  assert.throws(()=>parseTmodHeader(bogus),/Dateidaten passen nicht/);
  assert.throws(()=>parseTmodHeader(makeTmod({name:"ValidMod",version:"1.0",files:[{name:"../evil.dll",data:Buffer.from("x")}]})),/ungültige Dateinamen/);
});

test("tModLoader: Release-Antwort von GitHub prüfen",()=>{
  const valid={tag_name:"v2026.10.3.1",assets:[{name:"ExampleMod.zip",size:36686491,digest:"sha256:"+"1".repeat(64),browser_download_url:"https://github.com/tModLoader/tModLoader/releases/download/v2026.10.3.1/ExampleMod.zip"},{name:"tModLoader.zip",size:61168136,digest:"sha256:"+"a".repeat(64),browser_download_url:"https://github.com/tModLoader/tModLoader/releases/download/v2026.10.3.1/tModLoader.zip"}]};
  const parsed=parseTmodloaderRelease(valid);
  assert.equal(parsed.edition,"tmodloader");
  assert.equal(parsed.tag,"v2026.10.3.1");
  assert.equal(parsed.version,"2026.10.3.1");
  assert.equal(parsed.sha256,"a".repeat(64));
  assert.equal(parsed.url,"https://github.com/tModLoader/tModLoader/releases/download/v2026.10.3.1/tModLoader.zip");
  const clone=()=>JSON.parse(JSON.stringify(valid));
  const bad=clone();bad.tag_name="latest";assert.throws(()=>parseTmodloaderRelease(bad),/Release-Version/);
  const noAsset=clone();noAsset.assets=[];assert.throws(()=>parseTmodloaderRelease(noAsset),/Serverpaket/);
  const badUrl=clone();badUrl.assets[1].browser_download_url="https://evil.example/tModLoader.zip";assert.throws(()=>parseTmodloaderRelease(badUrl),/Download-Adresse/);
  const badSize=clone();badSize.assets[1].size=10;assert.throws(()=>parseTmodloaderRelease(badSize),/Paketgröße/);
  const noDigest=clone();delete noDigest.assets[1].digest;assert.throws(()=>parseTmodloaderRelease(noDigest),/Prüfsumme/);
  const badDigest=clone();badDigest.assets[1].digest="md5:abc";assert.throws(()=>parseTmodloaderRelease(badDigest),/Prüfsumme/);
  assert.throws(()=>parseTmodloaderRelease(null),/Release-Version/);
});

test("tModLoader: Profil-Erkennung für Mod-Verwaltung und Images",()=>{
  assert.equal(modsSupported("terraria",{edition:"tmodloader"}),true);
  assert.equal(modsSupported("terraria",{edition:"vanilla"}),false);
  assert.equal(modsSupported("terraria",{}),false);
  assert.equal(modsSupported("terraria",undefined),false);
  assert.equal(terrariaImage({edition:"tmodloader"}),TMODLOADER_IMAGE);
  assert.equal(terrariaImage({}),TERRARIA_IMAGE);
  assert.equal(terrariaImage({edition:"vanilla"}),TERRARIA_IMAGE);
  assert.equal(terrariaEditionLabel("tmodloader"),"Terraria tModLoader");
  assert.equal(terrariaEditionLabel(undefined),"Terraria");
});

test("tModLoader: Update-Prüfung vergleicht GitHub-Release mit installierter Version",async()=>{
  const release={tag_name:"v2026.10.3.1",assets:[{name:"tModLoader.zip",size:61168136,digest:"sha256:"+"b".repeat(64),browser_download_url:"https://github.com/tModLoader/tModLoader/releases/download/v2026.10.3.1/tModLoader.zip"}]};
  const original=globalThis.fetch;
  globalThis.fetch=(async()=>new Response(JSON.stringify(release),{status:200,headers:{"content-type":"application/json"}})) as typeof fetch;
  try{
    const current=await checkTerrariaUpdate({owner:"x",container:"c",name:"Test",port:7777,version:"2026.10.3.1",edition:"tmodloader"});
    assert.equal(current.available,false);
    assert.equal(current.latest,"2026.10.3.1");
    assert.equal(current.canUpdate,true);
    assert.match(current.detail??"",/aktuell/);
    const older=await checkTerrariaUpdate({owner:"x",container:"c",name:"Test",port:7777,version:"2026.9.1.0",edition:"tmodloader"});
    assert.equal(older.available,true);
    assert.equal(older.latest,"2026.10.3.1");
    assert.equal(older.canUpdate,true);
    assert.match(older.detail??"",/verfügbar/);
  }finally{globalThis.fetch=original;}
  // Erfolgreiche Antwort bleibt kurz gecacht (kein zweiter GitHub-Abruf nötig).
  globalThis.fetch=(async()=>{throw Error("soll nicht abgefragt werden");}) as typeof fetch;
  try{
    const cached=await checkTerrariaUpdate({owner:"x",container:"c",name:"Test",port:7777,version:"2026.9.1.0",edition:"tmodloader"});
    assert.equal(cached.available,true,"Erfolgreiche Antwort bleibt im 5-Minuten-Cache");
  }finally{globalThis.fetch=original;}
});