import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,writeFileSync,mkdirSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {randomBytes} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {parseTemplate} from "../packages/templates/index.ts";
import {configValues,applyConfigChanges} from "../packages/config/managed.ts";
import {parseTerrariaPackage,terrariaListening,worldProgress,verifyUpdateVersion} from "../packages/docker/terraria.ts";
test("Terraria: Versionswechsel zwischen Prüfung und Download abweisen",()=>{
  assert.throws(()=>verifyUpdateVersion("6.2.1","6.2.2"),/erneut prüfen/);
  assert.throws(()=>verifyUpdateVersion("6.2.1","6.1.0"),/erneut prüfen/);
  assert.doesNotThrow(()=>verifyUpdateVersion("6.2.1","6.2.1"));
});
test("Terraria: Nur aktuellen Gesamtfortschritt übernehmen",()=>{
  assert.equal(worldProgress("0.1% - Generating world terrain - 21.8%\r\n"),0.1);
  assert.equal(worldProgress("1% - x - 5%\r2,3% - y - 10%"),2.3);
  for(const text of ["101% - x - 2%","3% - x - 10%\nStarted","Download 80%",""])assert.equal(worldProgress(text),undefined);
});
test("Terraria: Nur der lauschende Spielport zählt",()=>{
  for(const ip of ["00000000","0".repeat(32)])assert(terrariaListening(`  1: ${ip}:1E61 00000000:0000 0A 00`));
  for(const line of ["","1: 00000000:1E61 00000000:0000 01","1: 00000000:1E62 00000000:0000 0A","1: 0100007F:1E61 00000000:0000 0A"])
    assert(!terrariaListening(line));
});
import {listHostFolders,validateBf3Folder} from "../packages/docker/venice.ts";
import {Vault} from "../packages/secrets/vault.ts";
import {MANAGED_KINDS,managedConfigSpecs} from "../packages/docker/management.ts";
import {isOwnGameImage} from "../packages/docker/cleanup.ts";

const terraria=parseTemplate(readFileSync("templates/terraria.yaml","utf8"));
const vu=parseTemplate(readFileSync("templates/venice-unleashed.yaml","utf8"));

test("Terraria: Vorlage ohne Geheimnisse mit allen dokumentierten Serveroptionen",()=>{
  assert.equal(terraria.runtime,"linux");
  assert.equal(terraria.requirements.length,0);
  assert.deepEqual(terraria.ports.map(p=>`${p.container}/${p.protocol}`),["7777/tcp"]);
  assert.equal(terraria.configs[0].format,"terraria");
  const keys=new Set(terraria.configs[0].options.map(o=>o.key[0]));
  for(const key of ["worldname","autocreate","seed","difficulty","maxplayers","password","motd","worldrollbackstokeep",
    "secure","language","upnp","npcstream","priority","slowliquids",
    "seed_celebration","seed_theconstant","seed_notthebees","seed_notraps","seed_fortheworthy","seed_remix","seed_drunk","seed_zenith",
    "journeypermission_time_setfrozen","journeypermission_time_setdawn","journeypermission_time_setnoon","journeypermission_time_setdusk",
    "journeypermission_time_setmidnight","journeypermission_godmode","journeypermission_wind_setstrength",
    "journeypermission_rain_setstrength","journeypermission_time_setspeed","journeypermission_rain_setfrozen",
    "journeypermission_wind_setfrozen","journeypermission_increaseplacementrange","journeypermission_setdifficulty",
    "journeypermission_biomespread_setfrozen","journeypermission_setspawnrate"]) assert.ok(keys.has(key),key);
  assert.equal(keys.size,37);
  assert.equal(terraria.configs[0].options.every(o=>!["world","worldpath","banlist","port"].includes(o.key[0])),true);
});

test("Terraria: 0/1-Booleans, Kommentare und unbekannte Schlüssel bleiben erhalten",()=>{
  const spec=terraria.configs[0];
  const raw="# Kopf\nworld=/data/worlds/World.wld\nport=7777\nsecure=0\nmaxplayers=8\nseed=abc\nunknown=1\nslowliquids=1\n";
  const values=configValues("terraria",raw,spec.options);
  assert.equal(values.secure,"false");assert.equal(values.slowliquids,"true");assert.equal(values.maxplayers,"8");assert.equal(values.seed,"abc");
  const next=applyConfigChanges("terraria",raw,spec.options,{secure:"true",maxplayers:"16",npcstream:"60",difficulty:"2"});
  assert.match(next,/^secure=1$/m);assert.match(next,/^maxplayers=16$/m);assert.match(next,/^npcstream=60$/m);assert.match(next,/^difficulty=2$/m);
  assert.match(next,/^unknown=1$/m);assert.match(next,/^# Kopf$/m);assert.match(next,/^port=7777$/m);assert.match(next,/^seed=abc$/m);
  assert.equal(configValues("terraria",next,spec.options).secure,"true");
});

test("Terraria: Paketnamen werden validiert und in Anzeigeversionen übersetzt",()=>{
  assert.deepEqual(parseTerrariaPackage(["terraria-server-1462.zip","terraria-server-1462.zip"]),{file:"terraria-server-1462.zip",version:"1.4.6.2"});
  assert.deepEqual(parseTerrariaPackage(["terraria-server-1458.zip"]),{file:"terraria-server-1458.zip",version:"1.4.5.8"});
  assert.deepEqual(parseTerrariaPackage(["terraria-server-14481.zip"]),{file:"terraria-server-14481.zip",version:"1.4.4.8.1"});
  for(const bad of [[],["terraria-server-1462.zip.exe"],["../terraria-server-1462.zip"],["terraria-server-9999.zip"],[null,5]])
    assert.throws(()=>parseTerrariaPackage(bad));
});

test("VU: Vorlage verlangt Host-Ordner, Key-Datei, EA-Token und Wine",()=>{
  assert.equal(vu.runtime,"wine");assert.equal(vu.experimental,true);
  assert.deepEqual(vu.ports.map(p=>`${p.hostOffset}/${p.container}/${p.protocol}`),["0/25200/udp","1/7948/udp","2/47200/tcp"]);
  assert.equal(vu.requirements.some(r=>r.type==="upload"&&r.validator==="game-files"&&r.required),true);
  assert.equal(vu.requirements.some(r=>r.type==="upload"&&r.validator==="key-file"&&r.required),true);
  assert.equal(vu.requirements.some(r=>r.type==="secret"&&r.validator==="ea-token"),true);
  assert.deepEqual(vu.configs.map(c=>c.path),["panel/vu.conf","Admin/Startup.txt"]);
  const startup=new Set(vu.configs[1].options.map(o=>o.key[0]));
  for(const key of ["vars.serverName","vars.gamePassword","admin.password","vars.maxPlayers","vars.friendlyFire","vars.3dSpotting",
    "vars.roundLockdownCountdown","vars.teamKillKickForBan","vu.DisablePreRound","vu.CorpseDamageEnabled","vu.TimeScale"])
    assert.ok(startup.has(key),key);
});

test("VU: Startup.txt erhält Anführungszeichen, Kommentare und fremde Befehle",()=>{
  const spec=vu.configs[1];
  const raw='# Kopf\nvars.serverName "Alt"\nvars.maxPlayers 32\nadmin.password "geheim"\nvars.friendlyFire false\ncustom.command 7\n';
  const values=configValues("vu",raw,spec.options);
  assert.equal(values["vars.serverName"],"Alt");assert.equal(values["vars.maxPlayers"],"32");assert.equal(values["vars.friendlyFire"],"false");
  const next=applyConfigChanges("vu",raw,spec.options,{"vars.serverName":'Neu "Welt" \\ Test',"vars.maxPlayers":"16","vars.friendlyFire":"true"});
  assert.match(next,/^vars\.serverName "Neu \\"Welt\\" \\\\ Test"$/m);
  assert.match(next,/^vars\.maxPlayers 16$/m);assert.match(next,/^vars\.friendlyFire true$/m);
  assert.match(next,/^admin\.password "geheim"$/m);assert.match(next,/^custom\.command 7$/m);assert.match(next,/^# Kopf$/m);
  assert.equal(configValues("vu",next,spec.options)["vars.serverName"],'Neu "Welt" \\ Test');
});

test("VU: Host-Ordner muss bf3.exe enthalten und wird nicht als Datei-Upload behandelt",t=>{
  const dir=mkdtempSync(join(tmpdir(),"bf3-host-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const game=join(dir,"Battlefield 3");const empty=join(dir,"Leer");
  mkdirSync(game);mkdirSync(empty);writeFileSync(join(game,"BF3.exe"),"dummy");
  assert.equal(validateBf3Folder(game),game);
  assert.throws(()=>validateBf3Folder(empty),/bf3\.exe/);
  const list=listHostFolders(dir);
  assert.equal(list.bf3,false);
  assert.equal(list.entries.find(e=>e.name==="Battlefield 3")?.bf3,true);
  assert.equal(list.entries.find(e=>e.name==="Leer")?.bf3,false);
});

test("Verwaltung: Terraria und VU sind für Konfiguration, Dateien und Backups registriert",()=>{
  for(const kind of ["terraria","venice-unleashed"] as const){
    assert.ok(MANAGED_KINDS.includes(kind));
    const specs=managedConfigSpecs(kind);
    assert.ok(specs.length>=1);
  }
  assert.deepEqual(managedConfigSpecs("terraria").map(c=>c.path),["serverconfig.txt"]);
  assert.deepEqual(managedConfigSpecs("venice-unleashed").map(c=>c.path),["panel/vu.conf","Admin/Startup.txt"]);
});

test("Docker-Aufräumen entfernt nur eigene Spiel-Images, nie Panel- oder Basis-Images",()=>{
  for(const name of ["spielhafen-terraria","spielhafen-venice","spielhafen-valheim","spielhafen-fivem","spielhafen-csgo-legacy","spielhafen-bedrock","spielhafen-factorio","spielhafen-windrose","spielhafen-v-rising","spielhafen-sons-of-the-forest"])
    assert.equal(isOwnGameImage(name,"1"),true,name);
  assert.equal(isOwnGameImage("windroseserver/windroseserver","latest"),true);
  assert.equal(isOwnGameImage("spielhafen-panel","local"),false);
  assert.equal(isOwnGameImage("spielhafen-openmp","<none>"),false);
  assert.equal(isOwnGameImage("node","24-alpine"),false);
  assert.equal(isOwnGameImage("eclipse-temurin","8-jre"),false);
});

test("Tresor: EA-Token und binäre server.key-Datei verschlüsselt",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"keys-"));
  const file=join(dir,"test.db"),key=join(dir,"keys","master.key"),db=new DatabaseSync(file);
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  const v=new Vault(db,key),token="EA-"+randomBytes(24).toString("hex"),keyFile=Buffer.concat([Buffer.from("SECRET-KEY-FILE-MARKER-"),randomBytes(96)]);
  assert.equal(v.status("ea-token","owner-1").status,"fehlt");
  for(const bad of ["kurz",token+"\n",token.replace(/./," ")])
    assert.throws(()=>v.save("ea-token","owner-1",bad),/Format|mindestens/);
  v.save("ea-token","owner-1",token);
  assert.equal(v.read("ea-token","owner-1"),token);
  assert.ok(!readFileSync(file).includes(token));
  assert.equal(v.status("ea-token","owner-1").status,"gespeichert");
  assert.throws(()=>v.save("ea-token","global",token),/Zuordnung/);
  v.saveBytes("server-key","owner-1",keyFile);
  assert.deepEqual(v.readBytes("server-key","owner-1"),keyFile);
  assert.equal(new Vault(db,key).readBytes("server-key","owner-1")?.length,keyFile.length);
  assert.ok(!readFileSync(file).includes(Buffer.from("SECRET-KEY-FILE-MARKER-")));
  assert.throws(()=>v.saveBytes("server-key","owner-1",Buffer.alloc(0)),/1 Byte/);
  assert.throws(()=>v.saveBytes("server-key","owner-1",Buffer.alloc(8193)),/8 KiB/);
  assert.throws(()=>v.saveBytes("ea-token","owner-1",keyFile),/Server-Key/);
  v.forget("owner-1");
  assert.equal(v.readBytes("server-key","owner-1"),null);
  assert.equal(v.read("ea-token","owner-1"),null);
});
