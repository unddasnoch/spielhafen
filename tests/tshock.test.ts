import {test} from "node:test";
import assert from "node:assert/strict";
import {TSHOCK_IMAGE,parseTshockRelease,terrariaEditionLabel,terrariaImage} from "../packages/docker/terraria.ts";
import {inspectExtension} from "../packages/docker/extensions.ts";

const assetName="TShock-6.2.1-for-Terraria-1.4.5.8-linux-x64-Release.zip";
function fixture(){
  return {draft:false,prerelease:false,tag_name:"v6.2.1",assets:[
    {name:"TShock-6.2.1-for-Terraria-1.4.5.8-win-x64-Release.zip",size:35183375,digest:`sha256:${"1".repeat(64)}`,browser_download_url:"https://github.com/Pryaxis/TShock/releases/download/v6.2.1/TShock-6.2.1-for-Terraria-1.4.5.8-win-x64-Release.zip"},
    {name:assetName,size:34419595,digest:`sha256:${"2".repeat(64)}`,browser_download_url:`https://github.com/Pryaxis/TShock/releases/download/v6.2.1/${assetName}`}
  ]};
}

test("TShock: Linux-Release mit Terraria-Zuordnung und Prüfsumme",()=>{
  const parsed=parseTshockRelease(fixture());
  assert.equal(parsed.version,"6.2.1");assert.equal(parsed.terrariaVersion,"1.4.5.8");assert.equal(parsed.asset,assetName);assert.equal(parsed.sha256,"2".repeat(64));
  assert.equal(terrariaEditionLabel("tshock"),"Terraria TShock");assert.equal(terrariaImage({edition:"tshock"}),TSHOCK_IMAGE);
  const clone=()=>structuredClone(fixture());
  const draft=clone();draft.draft=true;assert.throws(()=>parseTshockRelease(draft),/Release-Version/);
  const badTag=clone();badTag.tag_name="latest";assert.throws(()=>parseTshockRelease(badTag),/Release-Version/);
  const mismatch=clone();mismatch.tag_name="v6.2.2";assert.throws(()=>parseTshockRelease(mismatch),/Zuordnung/);
  const noLinux=clone();noLinux.assets=noLinux.assets.filter(a=>!a.name.includes("linux-x64"));assert.throws(()=>parseTshockRelease(noLinux),/Linux-x64/);
  const badUrl=clone();badUrl.assets[1].browser_download_url="https://evil.example/tshock.zip";assert.throws(()=>parseTshockRelease(badUrl),/Download-Adresse/);
  const badSize=clone();badSize.assets[1].size=10;assert.throws(()=>parseTshockRelease(badSize),/Paketgröße/);
  const noDigest=clone();delete (noDigest.assets[1] as {digest?:unknown}).digest;assert.throws(()=>parseTshockRelease(noDigest),/Prüfsumme/);
});
test("TShock: DLL-Erkennung, Kernschutz und Archivprüfung",async()=>{
  const dll=Buffer.concat([Buffer.from("MZ"),Buffer.alloc(100,1)]);
  const single=await inspectExtension("tshock","Demo.dll",dll);
  assert.equal(single.report.resource,"Demo");assert.deepEqual(single.report.blocked,[]);
  assert.deepEqual(single.bundles[0].files.map(file=>file.path),["Demo.dll"]);
  assert.ok((await inspectExtension("tshock","TShockAPI.dll",dll)).report.blocked.includes("tshock-core"));
  assert.ok((await inspectExtension("tshock","Broken.dll",Buffer.from("not a dll"))).report.blocked.includes("tshock-plugin"));
  await assert.rejects(inspectExtension("tshock","Demo.txt",dll));
});