import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {clearLibraryCache,downloadLibraryRelease,fetchLibraryRelease,fivemLibrary,libraryItem,resolveLibraryDependencies} from "../packages/docker/extension-library.ts";

const item=fivemLibrary.find(entry=>entry.id==="oxmysql")!;
function release(overrides:Record<string,unknown>={}){
  return {
    draft:false,prerelease:false,tag_name:"v2.15.0",
    assets:[{name:"oxmysql.zip",size:4,digest:`sha256:${createHash("sha256").update("data").digest("hex")}`,
      browser_download_url:"https://github.com/overextended/oxmysql/releases/download/v2.15.0/oxmysql.zip",...overrides}]
  };
}
test("Bibliothek: Abhängigkeiten und Aliasse auflösen",()=>{
  assert.deepEqual(resolveLibraryDependencies(["ox_inventory"]),{ids:["oxmysql","ox_lib","ox_inventory"],unknown:[]});
  assert.deepEqual(resolveLibraryDependencies(["mysql-async"]),{ids:["oxmysql"],unknown:[]});
  assert.deepEqual(resolveLibraryDependencies(["unbekannt"]),{ids:[],unknown:["unbekannt"]});
  assert.equal(libraryItem("OXMYSQL")?.id,"oxmysql");
});
test("Bibliothek: Release nur mit gültiger Prüfsumme und offizieller Adresse",async()=>{
  clearLibraryCache();
  let calls=0;
  const good=async()=>{calls++;return new Response(JSON.stringify(release()),{status:200});};
  const result=await fetchLibraryRelease(item,{fetch:good as typeof fetch});
  assert.equal(result.tag,"v2.15.0");assert.equal(result.size,4);assert.equal(result.asset,"oxmysql.zip");
  await fetchLibraryRelease(item,{fetch:good as typeof fetch});
  assert.equal(calls,1,"Release wird kurz zwischengespeichert");
  clearLibraryCache();
  await assert.rejects(fetchLibraryRelease(item,{fetch:(async()=>new Response(JSON.stringify(release({digest:null})),{status:200})) as typeof fetch}),/keine Prüfsumme/);
  clearLibraryCache();
  await assert.rejects(fetchLibraryRelease(item,{fetch:(async()=>new Response(JSON.stringify(release({browser_download_url:"https://evil.example/oxmysql.zip"})),{status:200})) as typeof fetch}),/Download-Adresse/);
  clearLibraryCache();
  const prerelease={...release(),prerelease:true};
  await assert.rejects(fetchLibraryRelease(item,{fetch:(async()=>new Response(JSON.stringify(prerelease),{status:200})) as typeof fetch}),/stabiles Release/);
  assert.ok(!JSON.stringify(result).includes("evil"));
});
test("Bibliothek: Manipulierter Download wird verworfen",async()=>{
  clearLibraryCache();
  const mock=(async(input:RequestInfo|URL)=>{
    const url=String(input);
    if(url.includes("api.github.com"))return new Response(JSON.stringify(release({digest:`sha256:${"0".repeat(64)}`,size:4})),{status:200});
    return new Response("data",{status:200});
  }) as typeof fetch;
  await assert.rejects(downloadLibraryRelease(item,{fetch:mock,fresh:true}),/Prüfsumme/);
});