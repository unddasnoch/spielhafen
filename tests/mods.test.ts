import {test} from "node:test";
import assert from "node:assert/strict";
import {gunzipSync,crc32} from "node:zlib";
import {buildTarGz} from "../packages/docker/tar.ts";
import {inspectExtension} from "../packages/docker/extensions.ts";
import {extractBedrockPacks,normalizeSingleModArchive,parseFactorioModZip,parseModletXml,parsePzModInfo,slugifyModName} from "../packages/docker/mods.ts";

export function makeZip(files:{name:string;data:Buffer}[]){
  const local:Buffer[]=[],central:Buffer[]=[];let offset=0;
  for(const file of files){
    const name=Buffer.from(file.name,"utf8"),data=file.data,crc=crc32(data);
    const localHeader=Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50,0);localHeader.writeUInt16LE(20,4);localHeader.writeUInt32LE(crc,14);
    localHeader.writeUInt32LE(data.length,18);localHeader.writeUInt32LE(data.length,22);localHeader.writeUInt16LE(name.length,26);
    local.push(localHeader,name,data);
    const centralHeader=Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50,0);centralHeader.writeUInt16LE(20,4);centralHeader.writeUInt16LE(20,6);centralHeader.writeUInt32LE(crc,16);
    centralHeader.writeUInt32LE(data.length,20);centralHeader.writeUInt32LE(data.length,24);centralHeader.writeUInt16LE(name.length,28);centralHeader.writeUInt32LE(offset,42);
    central.push(centralHeader,name);
    offset+=localHeader.length+name.length+data.length;
  }
  const centralSize=central.reduce((sum,part)=>sum+part.length,0),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,...central,end]);
}

test("Erweiterungen: FiveM erkennt statische Abhängigkeiten, ohne Skripte und SQL zu installieren",async()=>{
  const zip=makeZip([
    {name:"police/fxmanifest.lua",data:Buffer.from(`fx_version 'cerulean'\n-- dependency 'unused'\ndependencies { 'es_extended', 'oxmysql' }\nserver_script '@oxmysql/lib/MySQL.lua'`)},
    {name:"police/server.lua",data:Buffer.from("print('ok')")},
    {name:"police/install.sh",data:Buffer.from("exit 1")},
    {name:"police/tables.sql",data:Buffer.from("DROP TABLE old; CREATE TABLE IF NOT EXISTS `jobs`(id int);")}
  ]);
  const {report,bundles}=await inspectExtension("fivem","demo.zip",zip);
  assert.equal(report.resource,"police");
  assert.deepEqual(report.resources?.map(resource=>resource.name),["police"]);
  assert.deepEqual(report.order,["police"]);
  assert.deepEqual(report.dependencies,["es_extended","oxmysql"]);
  assert.deepEqual(report.sql,[{path:"police/tables.sql",tables:["jobs"],destructive:true}]);
  assert.deepEqual(bundles.map(bundle=>bundle.name),["police"]);
  assert.deepEqual(bundles[0].files.map(file=>file.path),["fxmanifest.lua","server.lua"]);
  assert.ok(report.database);
  assert.deepEqual(report.blocked,[]);
});
test("Erweiterungen: Mehrdeutige Manifeste, Pfade und Namenskollisionen werden abgewiesen",async()=>{
  const files=(...names:string[])=>makeZip(names.map(name=>({name,data:Buffer.from("x")})));
  await assert.rejects(inspectExtension("fivem","demo.zip",files("A.lua","a.lua")));
  await assert.rejects(inspectExtension("fivem","demo.zip",files("../fxmanifest.lua")));
  const bundle=await inspectExtension("fivem","demo.zip",files("a/fxmanifest.lua","b/fxmanifest.lua"));
  assert.deepEqual(bundle.report.resources?.map(resource=>resource.name),["a","b"]);
  assert.deepEqual(bundle.report.blocked,[]);
  assert.ok((await inspectExtension("fivem","demo.zip",files("a/fxmanifest.lua","a/__resource.lua"))).report.blocked.includes("manifest"));
  assert.ok((await inspectExtension("fivem","demo.zip",files("outer/fxmanifest.lua","outer/inner/fxmanifest.lua"))).report.blocked.includes("nested"));
  assert.ok((await inspectExtension("fivem","demo.zip",files("fxmanifest.lua","mod/fxmanifest.lua"))).report.blocked.includes("layout"));
  assert.ok((await inspectExtension("fivem","demo.zip",files("one/police/fxmanifest.lua","two/police/fxmanifest.lua"))).report.blocked.includes("duplicate"));
  const cycle=makeZip([{name:"a/fxmanifest.lua",data:Buffer.from("dependency 'b'")},{name:"b/fxmanifest.lua",data:Buffer.from("dependency 'a'")}]);
  assert.ok((await inspectExtension("fivem","demo.zip",cycle)).report.blocked.includes("cycle"));
  assert.ok((await inspectExtension("openmp","demo.zip",files("plugins/mysql.dll"))).report.warnings.includes("windows"));
});
test("Erweiterungen: FiveM-Paket mit mehreren Ressourcen sortiert Abhängigkeiten",async()=>{
  const zip=makeZip([
    {name:"release/resources/[esx]/jobs/fxmanifest.lua",data:Buffer.from("fx_version 'cerulean'\ngame 'gta5'\ndependencies {'es_extended'}\n")},
    {name:"release/resources/[esx]/jobs/server/main.lua",data:Buffer.from("local lib = '@oxmysql/lib/MySQL.lua'")},
    {name:"release/resources/oxmysql/fxmanifest.lua",data:Buffer.from("fx_version 'cerulean'\ngame 'gta5'")},
    {name:"release/resources/oxmysql/README.md",data:Buffer.from("readme")},
    {name:"release/resources/oxmysql/install.sql",data:Buffer.from("CREATE TABLE users(id INT);")},
    {name:"release/resources/[core]/es_extended/fxmanifest.lua",data:Buffer.from("fx_version 'cerulean'\ngame 'gta5'\ndependencies {'oxmysql'}\n")},
    {name:"release/resources/[core]/es_extended/client.lua",data:Buffer.from("CreateThread(function() end)")},
    {name:"release/README-pack.txt",data:Buffer.from("outside")}
  ]);
  const {report,bundles}=await inspectExtension("fivem","pack.zip",zip);
  assert.deepEqual(report.resources?.map(resource=>resource.name),["jobs","oxmysql","es_extended"]);
  assert.deepEqual(report.order,["oxmysql","es_extended","jobs"]);
  assert.deepEqual(report.resources?.find(resource=>resource.name==="jobs")?.dependencies,["es_extended","oxmysql"]);
  assert.deepEqual(report.sql.map(sql=>sql.path),["release/resources/oxmysql/install.sql"]);
  assert.ok(report.warnings.includes("excluded"));
  assert.ok(report.database);
  assert.deepEqual(report.blocked,[]);
  assert.deepEqual(bundles.map(bundle=>bundle.name),["oxmysql","es_extended","jobs"]);
  assert.deepEqual(bundles.find(bundle=>bundle.name==="oxmysql")?.files.map(file=>file.path),["fxmanifest.lua","README.md"]);
  assert.deepEqual(bundles.find(bundle=>bundle.name==="jobs")?.files.map(file=>file.path),["fxmanifest.lua","server/main.lua"]);
});
test("Erweiterungen: Rust prüft C#-Quellcode und akzeptiert mehrere Plugins",async()=>{
  const source=Buffer.from("using Oxide.Core.Plugins;\nnamespace Oxide.Plugins { [Info(\"Demo\",\"Me\",\"1.0.0\")] class Demo : RustPlugin { } }");
  const single=await inspectExtension("rust","Demo.cs",source);
  assert.equal(single.report.resource,"Demo");assert.deepEqual(single.report.blocked,[]);
  assert.deepEqual(single.bundles.map(bundle=>bundle.files[0].path),["Demo.cs"]);
  const packed=await inspectExtension("rust","plugins.zip",makeZip([{name:"A.cs",data:source},{name:"sub/B.cs",data:source},{name:"README.txt",data:Buffer.from("doc")}]));
  assert.deepEqual(packed.report.resources?.map(resource=>resource.name),["A","B"]);
  assert.ok(packed.report.warnings.includes("excluded"));assert.deepEqual(packed.report.blocked,[]);
  assert.ok((await inspectExtension("rust","Bad.cs",Buffer.from("class Bad {}"))).report.blocked.includes("rust-plugin"));
  await assert.rejects(inspectExtension("rust","Demo.txt",source));
});
test("Erweiterungen: CS2 erkennt CounterStrikeSharp-Pluginordner und sperrt falsche Layouts",async()=>{
  const dll=Buffer.from("MZ demo dll");
  const zip=makeZip([
    {name:"addons/counterstrikesharp/plugins/MatchZy/MatchZy.dll",data:dll},
    {name:"addons/counterstrikesharp/plugins/MatchZy/lang/en.json",data:Buffer.from("{}")},
    {name:"addons/counterstrikesharp/configs/plugins/MatchZy/MatchZy.json",data:Buffer.from("{}")},
    {name:"addons/counterstrikesharp/shared/Lib/Lib.dll",data:dll}
  ]);
  const parsed=await inspectExtension("cs2","MatchZy.zip",zip);
  assert.deepEqual(parsed.report.resources?.map(resource=>resource.name),["MatchZy"]);
  assert.deepEqual(parsed.bundles[0].files.map(file=>file.path).sort(),["MatchZy.dll","lang/en.json"]);
  assert.ok(parsed.report.warnings.includes("css-extras"));assert.deepEqual(parsed.report.blocked,[]);
  const simple=await inspectExtension("cs2","Simple.zip",makeZip([{name:"Simple/Simple.dll",data:dll},{name:"Simple/Simple.deps.json",data:Buffer.from("{}")}]));
  assert.deepEqual(simple.report.resources?.map(resource=>resource.name),["Simple"]);
  assert.deepEqual(simple.bundles[0].files.map(file=>file.path).sort(),["Simple.deps.json","Simple.dll"]);
  assert.ok((await inspectExtension("cs2","Bad.zip",makeZip([{name:"addons/counterstrikesharp/plugins/Bad/Other.dll",data:dll}]))).report.blocked.includes("css-layout"));
  assert.ok((await inspectExtension("cs2","Flat.zip",makeZip([{name:"Thing.dll",data:dll}]))).report.blocked.includes("css-layout"));
  assert.rejects(inspectExtension("cs2","Dup.zip",makeZip([{name:"a/plugins/Foo/Foo.dll",data:dll},{name:"b/plugins/Foo/Foo.dll",data:dll}])),/Doppelter Dateipfad/);
});
test("Erweiterungen: Minecraft unterscheidet optionale und erforderliche Plugins",async()=>{
  const jar=makeZip([{name:"plugin.yml",data:Buffer.from("name: Demo\nmain: org.test.Main\ndepend: [Vault]\nsoftdepend: [WorldEdit]\n")},{name:"org/test/Main.class",data:Buffer.from("demo")}]);
  const {report}=await inspectExtension("minecraft","demo.jar",jar);
  assert.deepEqual(report.dependencies,["Vault"]);
  assert.deepEqual(report.optional,["WorldEdit"]);
  assert.equal(report.plugin,"Demo");
  assert.deepEqual(report.blocked,[]);
});
function readTarGz(archive:Buffer){
  const tar=gunzipSync(archive),files:Record<string,Buffer>={};
  let offset=0;
  while(offset+512<=tar.length){
    const block=tar.subarray(offset,offset+512);
    if(block.every(byte=>byte===0))break;
    const text=(start:number,end:number)=>block.subarray(start,end).toString("utf8").replace(/\0.*$/,"");
    const name=text(0,100),prefix=text(345,500),size=Number.parseInt(text(124,136),8),stored=(Number.parseInt(text(148,156).trim(),8));
    let sum=0;for(let i=0;i<512;i++)sum+=(i>=148&&i<156?32:block[i]);
    assert.equal(stored,sum,"Header-Prüfsumme muss stimmen");
    const data=tar.subarray(offset+512,offset+512+size);
    files[prefix?prefix+"/"+name:name]=Buffer.from(data);
    offset+=512+Math.ceil(size/512)*512;
  }
  return files;
}

test("tar.gz: Dateien, Padding und lange Pfade (ustar-Präfix)",()=>{
  const longPath="media/"+Array.from({length:6},(_,i)=>`ordner-${i}-${"x".repeat(14)}`).join("/")+"/datei.txt";
  assert.ok(Buffer.byteLength(longPath)>100);
  const archive=buildTarGz([{path:"mod.info",data:Buffer.from("id=Test\n")},{path:longPath,data:Buffer.alloc(700,65)},{path:"leer.txt",data:Buffer.alloc(0)}],1700000000);
  const files=readTarGz(archive);
  assert.equal(files["mod.info"].toString(),"id=Test\n");
  assert.equal(files[longPath].length,700);assert.equal(files["leer.txt"].length,0);
  assert.throws(()=>buildTarGz([{path:"../böse.txt",data:Buffer.alloc(1)}]),/Ungültiger Pfad/);
  assert.throws(()=>buildTarGz([{path:"/absolut.txt",data:Buffer.alloc(1)}]),/Ungültiger Pfad/);
  assert.throws(()=>buildTarGz([{path:"a.txt",data:Buffer.alloc(1)},{path:"A.TXT",data:Buffer.alloc(1)}]),/Doppelter Pfad/);
});

test("Bedrock: .mcaddon mit Behavior- und Resource-Pack zerlegen",()=>{
  const manifest=(name:string,uuid:string,type:string)=>({format_version:2,header:{name,description:name+" desc",uuid,version:[1,2,3]},modules:[{type}]});
  const files=[
    {path:"MyAddon/BP/manifest.json",data:Buffer.from(JSON.stringify(manifest("Mein BP","11111111-2222-3333-4444-555555555555","data")))},
    {path:"MyAddon/BP/entities/test.json",data:Buffer.from("{}")},
    {path:"MyAddon/RP/manifest.json",data:Buffer.from(JSON.stringify(manifest("Mein RP","aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee","resources")))},
    {path:"MyAddon/RP/textures/x.png",data:Buffer.from([1,2,3])},
    {path:"__MACOSX/MyAddon/BP/._manifest.json",data:Buffer.from("junk")},
    {path:"ohne/manifest.json",data:Buffer.from(JSON.stringify({header:{name:"x",uuid:"zz"},modules:[{type:"data"}]}))},
  ];
  const {packs}=extractBedrockPacks(files);
  assert.equal(packs.length,2);
  const bp=packs.find(pack=>pack.kind==="behavior")!,rp=packs.find(pack=>pack.kind==="resource")!;
  assert.equal(bp.title,"Mein BP");assert.equal(rp.title,"Mein RP");assert.deepEqual(bp.version,[1,2,3]);assert.equal(bp.uuid,"11111111-2222-3333-4444-555555555555");
  assert.equal(bp.folder,"mein-bp-11111111");assert.equal(rp.folder,"mein-rp-aaaaaaaa");
  assert.deepEqual(bp.files.map(file=>file.path).sort(),["entities/test.json","manifest.json"]);
  assert.deepEqual(rp.files.map(file=>file.path).sort(),["manifest.json","textures/x.png"]);
  assert.equal(slugifyModName("Mein BP!"),"mein-bp");
});

test("Modlet-/PZ-Archive: Wurzel oder einzelner Oberordner, mehrere Mods abgelehnt",()=>{
  const rootFiles=[{path:"ModInfo.xml",data:Buffer.from("<x/>")},{path:"Config/a.xml",data:Buffer.from("a")}];
  assert.deepEqual(normalizeSingleModArchive(rootFiles,"ModInfo.xml").map(file=>file.path),["ModInfo.xml","Config/a.xml"]);
  const nested=[{path:"MeinMod/ModInfo.xml",data:Buffer.from("<x/>")},{path:"MeinMod/Config/a.xml",data:Buffer.from("a")},{path:"__MACOSX/MeinMod/._x",data:Buffer.from("j")}];
  assert.deepEqual(normalizeSingleModArchive(nested,"modinfo.xml").map(file=>file.path),["ModInfo.xml","Config/a.xml"]);
  assert.throws(()=>normalizeSingleModArchive([{path:"A/ModInfo.xml",data:Buffer.from("")},{path:"B/ModInfo.xml",data:Buffer.from("")}],"ModInfo.xml"),/genau eine Mod/);
  assert.throws(()=>normalizeSingleModArchive([{path:"Ordner/Datei.txt",data:Buffer.from("")}],"ModInfo.xml"),/genau eine Mod/);
  assert.throws(()=>normalizeSingleModArchive([{path:"Ordner/Unter/ModInfo.xml",data:Buffer.from("")}],"ModInfo.xml"),/genau eine Mod/);
});

test("7 Days to Die- und Project-Zomboid-Metadaten lesen",()=>{
  const attributeStyle=`<?xml version="1.0"?><xml><ModInfo><Name value="MeinMod"/><DisplayName value="Mein Modlet"/><Version value="1.2.0"/><Author value="Test"/></ModInfo></xml>`;
  assert.deepEqual(parseModletXml(attributeStyle),{name:"MeinMod",displayName:"Mein Modlet",version:"1.2.0",author:"Test"});
  const elementStyle=`<ModInfo><Name>AndereMod</Name><DisplayName>Anderes Modlet</DisplayName><Version>2.0</Version><Author>Jemand</Author></ModInfo>`;
  assert.deepEqual(parseModletXml(elementStyle),{name:"AndereMod",displayName:"Anderes Modlet",version:"2.0",author:"Jemand"});
  const pz=parsePzModInfo('id=MeinPZMod\nname=Meine PZ Mod\nversion=1.0.0\ndescription="Tolle Mod"\n');
  assert.deepEqual(pz,{id:"MeinPZMod",name:"Meine PZ Mod",version:"1.0.0",description:"Tolle Mod"});
});

test("Factorio: info.json im ZIP prüfen und Abhängigkeiten extrahieren",async()=>{
  const zip=makeZip([
    {name:"info.json",data:Buffer.from(JSON.stringify({name:"mein-mod",version:"1.2.3",title:"Mein Mod",dependencies:["base >= 2.0","? optionale-mod","benoetigt-mod >= 1.0","!verboten"],factorio_version:"2.1"}))},
    {name:"data.lua",data:Buffer.from("return {}")},
  ]);
  const info=await parseFactorioModZip(zip);
  assert.equal(info.name,"mein-mod");assert.equal(info.version,"1.2.3");assert.equal(info.title,"Mein Mod");assert.deepEqual(info.required,["benoetigt-mod"]);assert.equal(info.factorioVersion,"2.1");
  await assert.rejects(()=>parseFactorioModZip(makeZip([{name:"data.lua",data:Buffer.from("")}])),/info.json fehlt/);
  await assert.rejects(()=>parseFactorioModZip(makeZip([{name:"info.json",data:Buffer.from(JSON.stringify({name:"../böse",version:"1.0"}))}])),/Mod-Name/);
  await assert.rejects(()=>parseFactorioModZip(makeZip([{name:"info.json",data:Buffer.from(JSON.stringify({name:"ok",version:"eins"}))}])),/Mod-Version/);
});
