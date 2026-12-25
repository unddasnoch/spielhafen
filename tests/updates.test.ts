import {test} from "node:test";
import assert from "node:assert/strict";
import {compareVersions} from "../packages/docker/versions.ts";
import {formatSteamCheck,parseSteamAppInfo,steamInfo} from "../packages/docker/updates.ts";

test("Versionsvergleich: numerisch statt lexikografisch",()=>{
  assert.equal(compareVersions("1.26.71.1","1.27.0.22"),-1);
  assert.equal(compareVersions("1.27.0.22","1.26.71.1"),1);
  assert.equal(compareVersions("2.1.28","2.1.28"),0);
  assert.equal(compareVersions("Build 999","Build 1000"),-1);
  assert.equal(compareVersions("1.4.6.2","1.4.6.10"),-1);
  assert.equal(compareVersions("v1.6.7.3218","1.6.7.3218"),0);
  assert.equal(compareVersions("27032955","27032955"),0);
  assert.equal(compareVersions("27406539","27032955"),1);
});

test("SteamCMD-App-Info: Build-IDs je App aus Markdown-ähnlicher Ausgabe lesen",()=>{
  const text=[
    "\u001b[0mAppID : 896660, change number : 1/1, last change : Fri Dec 25 01:18:28 2026",
    "\"config\" { \"installdir\" \"Valheim dedicated server\" }",
    "\"depots\"",
    "{",
    "\t\"branches\"",
    "\t{",
    "\t\t\"public\"",
    "\t\t{",
    "\t\t\t\"buildid\"\t\t\"27032955\"",
    "\t\t\t\"timeupdated\"\t\t\"1766000000\"",
    "\t\t}",
    "\t\t\"beta\"",
    "\t\t{",
    "\t\t\t\"buildid\"\t\t\"11111111\"",
    "\t\t}",
    "\t}",
    "}",
    "AppID : 730, change number : 2/2, last change : Fri Dec 25 01:18:25 2026",
    "\"depots\"",
    "{",
    "\t\"branches\"",
    "\t{",
    "\t\t\"public\"",
    "\t\t{",
    "\t\t\t\"buildid\"\t\t\"27459479\"",
    "\t\t}",
    "\t}",
    "}",
    "AppID : 999, change number : 3/3, last change : never",
    "\"depots\"",
    "{",
    "\t\"branches\"",
    "\t{",
    "\t\t\"private\"",
    "\t\t{",
    "\t\t\t\"buildid\" \"42\"",
    "\t\t}",
    "\t}",
    "}",
  ].join("\n");
  assert.deepEqual(parseSteamAppInfo(text),{896660:"27032955",730:"27459479"});
  assert.deepEqual(parseSteamAppInfo("Keine Daten"),{});
});

test("SteamCMD-Prüfung: Update, aktuell, unbekannt und Fehler",()=>{
  const update=formatSteamCheck("Valheim", "27000000","27032955");
  assert.equal(update.available,true);assert.equal(update.current,"Build 27000000");assert.equal(update.latest,"Build 27032955");assert.equal(update.canUpdate,true);
  const current=formatSteamCheck("Valheim", "27032955","27032955");
  assert.equal(current.available,false);assert.equal(current.canUpdate,true);
  const unknown=formatSteamCheck("Valheim", null,"27032955");
  assert.equal(unknown.available,null);assert.equal(unknown.canUpdate,false);assert.match(unknown.detail??"",/appmanifest/);
  const missing=formatSteamCheck("Valheim", "27000000",null);
  assert.equal(missing.available,null);assert.match(missing.error??"",/Build-ID/);
  const failed=formatSteamCheck("Valheim", "27000000","27032955","SteamCMD nicht erreichbar");
  assert.equal(failed.available,null);assert.equal(failed.error,"SteamCMD nicht erreichbar");
});

test("SteamCMD-Zuordnung: App-IDs aus Vorlagen",()=>{
  assert.deepEqual(steamInfo("valheim"),{appId:896660,name:"Valheim"});
  assert.deepEqual(steamInfo("cs2"),{appId:730,name:"Counter-Strike 2"});
  assert.deepEqual(steamInfo("enshrouded"),{appId:2278520,name:"Enshrouded"});
  assert.deepEqual(steamInfo("v-rising"),{appId:1829350,name:"V Rising"});
  assert.deepEqual(steamInfo("sons-of-the-forest"),{appId:2465200,name:"Sons of the Forest"});
  assert.equal(steamInfo("terraria"),null);
  assert.equal(steamInfo("bedrock"),null);
  assert.equal(steamInfo("minecraft"),null);
});
