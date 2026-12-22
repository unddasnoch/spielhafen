import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {safePath,serverEntry,verify,downloadItem,ManualArchive,plan,clientJar} from "../packages/sources/packs.ts";
import {crc32} from "node:zlib";
import {inspectArchive} from "../packages/sources/local-pack.ts";
import {mergePackText} from "../packages/docker/paper.ts";
import {modrinthVersions} from "../packages/sources/packs.ts";

test("Modrinth: neuere Serverpacks mit gleichem Loader, aktuelle Minecraft-Version zuerst",()=>{
  const base={id:"base",date_published:"2026-03-01",environment:"server_only",files:[{filename:"demo.mrpack"}],
    loaders:["fabric"],game_versions:["1.21.9"],version_number:"1",downloads:2};
  const next={...base,id:"next",date_published:"2026-04-01"};
  const versions=[{...next,id:"other",loaders:["neoforge"]},next,{...next,id:"client",environment:"client_only"},
    {...next,id:"old",game_versions:["1.21.8"]},base,{...next,id:"older",date_published:"2026-02-01"},
    {...next,id:"upgrade",game_versions:["1.21.10"],date_published:"2026-05-01"}];
  const installed={file:"base",loader:"fabric",mc:"1.21.9"};
  assert.deepEqual(modrinthVersions(versions,installed).map(v=>v.file),["next","upgrade"]);
  assert.throws(()=>modrinthVersions(versions,{...installed,file:"missing"}),/nicht gefunden/);
});

test("Pack: relative Ziele unter freigegebenen Ordnern",()=>{
  assert.equal(safePath("config/fabric/example.json"),"config/fabric/example.json");
  for(const path of ["../mods/x","mods/../../x","config/../world/level.dat","mods/CON.jar","mods/x:y","mods/\\x","server.jar","mods/.hidden","eula.txt","config//file"])
    assert.throws(()=>safePath(path));
});
test("Pack: Clientdateien und optionale Mods auslassen",()=>{
  assert.ok(serverEntry());
  assert.ok(serverEntry({server:"required"}));
  assert.ok(!serverEntry({server:"unsupported"}));
  assert.ok(!serverEntry({server:"optional"}));
});
test("Pack: Größe, Anbieter und Prüfsumme vor Installation prüfen",async()=>{
  const data=Buffer.from("Datei");
  for(const alg of ["sha1","sha512"]){
    const item={size:data.length,hash:createHash(alg).update(data).digest("hex")};
    assert.equal(verify(data,item),data);
    assert.throws(()=>verify(Buffer.from("FALSCH"),item));
    assert.throws(()=>verify(Buffer.from("falsch".slice(1)),item));
    await assert.rejects(downloadItem({...item,path:"mods/x.jar",url:"https://cdn.modrinth.com.invalid/a.jar"}));
  }
});
test("Pack-Update: eigene Werte bei Konflikt behalten, neue Standardwerte übernehmen",()=>{
  const merged=mergePackText("config/game.json",'{"mine":1,"default":1}','{"mine":3,"default":1}','{"mine":2,"default":2,"added":true}');
  assert.deepEqual(JSON.parse(merged),{mine:3,default:2,added:true});
  assert.equal(mergePackText("config/game.toml","a=1","a=2","a=3"),"a=2");
});

function zip(path:string,text:string){
  const name=Buffer.from(path),data=Buffer.from(text);
  const header=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);
  header.writeUInt32LE(crc32(data),14);header.writeUInt32LE(data.length,18);
  header.writeUInt32LE(data.length,22);header.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50);header.copy(central,6,4,30);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
  end.writeUInt32LE(central.length+name.length,12);
  end.writeUInt32LE(header.length+name.length+data.length,16);
  return Buffer.concat([header,name,data,central,name,end]);
}
test("JAR: Client-Markierung aus Fabric- und Quilt-Metadaten lesen",async()=>{
  assert.ok(await clientJar(zip("fabric.mod.json",'{"environment":"client"}')));
  assert.ok(await clientJar(zip("quilt.mod.json",'{"minecraft":{"environment":"client"}}')));
  assert.ok(!await clientJar(zip("fabric.mod.json",'{"environment":"*"}')));
});
test("Import: echtes Manifestformat, unvollständige Archive und unsichere Pfade",async()=>{
  const index={formatVersion:1,game:"minecraft",name:"Test",versionId:"v1",dependencies:{minecraft:"1.21.1","fabric-loader":"0.16.5"},
    files:[{path:"mods/mod.jar",fileSize:9,hashes:{sha512:"a".repeat(128)},downloads:["https://cdn.modrinth.com/data/file.jar"]}]};
  const info=await inspectArchive(zip("Projekt/modrinth.index.json",JSON.stringify(index)));
  assert.equal(info.pin,"0.16.5");assert.equal(info.pack.count,1);
  await assert.rejects(inspectArchive(zip("mods/../file.jar","x")));
  await assert.rejects(inspectArchive(zip("mods/x.jar","x")),/Versionen fehlen/);
});

test("CurseForge: gesperrte ZIP und JAR mit Anbieterlink, Schlüssel nur an API",async t=>{
  const manifest=zip("manifest.json",JSON.stringify({name:"Test",manifestType:"minecraftModpack",version:"2",
    minecraft:{version:"1.21.1",modLoaders:[{primary:true,id:"fabric-0.16.5"}]},files:[{projectID:3,fileID:4},{projectID:5,fileID:6}]}));
  const server=zip("mods/example.jar","example");
  function file(bytes:Buffer,id:number,fileName:string){
    return {id,fileName,fileLength:bytes.length,hashes:[{algo:1,value:createHash("sha1").update(bytes).digest("hex")}],gameVersions:[]};
  }
  const first=file(manifest,2,"pack.zip"),second=file(server,7,"server.zip");
  const selection={source:"CurseForge" as const,project:"1",file:"2"};
  const api:Record<string,unknown>={
    "1":{slug:"test"},"3":{slug:"example"},"1/files/2":{...first,serverPackFileId:7},"1/files/7":second,
    "3/files/4":file(Buffer.from("example"),4,"example.jar"),"5/files/6":file(Buffer.from("client"),6,"client.jar")
  };
  const metadata=JSON.stringify({javaVersion:{majorVersion:21}}),digest=createHash("sha1").update(metadata).digest("hex");
  t.mock.method(globalThis,"fetch",async(url:string,opts:RequestInit)=>{
    const key=new Headers(opts.headers).get("x-api-key");
    if(url.startsWith("https://api.curseforge.com/v1/mods/")){
      assert.equal(key,"dummy");
      return Response.json({data:api[url.split("/mods/")[1]]});
    }
    assert.equal(key,null);
    if(url.endsWith("version_manifest_v2.json"))return Response.json({versions:[{type:"release",id:"1.21.1",url:`https://piston-meta.mojang.com/v1/packages/${digest}/v.json`,sha1:digest}]});
    if(url.endsWith("v.json"))return new Response(metadata);
    if(url.endsWith("/game"))return Response.json([{stable:true,version:"1.21.1"}]);
    if(url.endsWith("/installer"))return Response.json([{stable:true,version:"1.0.0"}]);
    if(url.endsWith("/loader/1.21.1"))return Response.json([{loader:{version:"0.16.5"}}]);
    throw Error("Unerwarteter Download");
  });
  const uploads=new Map<string,Buffer>();
  for(const [f,b] of [[first,manifest],[second,server]] as const){
    await assert.rejects(plan(selection,"dummy",undefined,uploads),e=>e instanceof ManualArchive&&e.details.path===f.fileName);
    uploads.set(f.hashes[0].value,b);
  }
  const result=await plan(selection,"dummy",undefined,uploads);
  assert.deepEqual(result.pack.skipped,["client.jar"]);
  assert.equal(result.pack.missing[0].manual,"https://www.curseforge.com/minecraft/mc-mods/example/files/4");
  assert.equal(result.release.loader,"0.16.5");
});
