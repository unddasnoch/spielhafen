import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseTemplate} from "../packages/templates/index.ts";
import {applyConfigChanges,configValues} from "../packages/config/managed.ts";
import {GAME_IDS} from "../packages/docker/steam-games.ts";
import {DIRECT_IDS,isDirectGameId} from "../packages/docker/direct-games.ts";
import {managedConfigSpecs} from "../packages/docker/management.ts";

const template=(id:string)=>parseTemplate(readFileSync(`templates/${id}.yaml`,"utf8"));

test("Neue Spiele sind als direkte oder SteamCMD-Titel registriert",()=>{
  assert.deepEqual([...DIRECT_IDS],["bedrock","factorio","windrose","cod","cod-uo","cod2","cod4x","cod-waw","cod-bo3"]);
  for(const id of DIRECT_IDS)assert.equal(isDirectGameId(id),true);
  assert.equal(isDirectGameId("v-rising"),false);
  for(const id of ["v-rising","sons-of-the-forest"])assert.ok((GAME_IDS as readonly string[]).includes(id),id);
  for(const id of ["bedrock","factorio","windrose","cod","cod-uo","cod2","cod4x","cod-waw","cod-bo3"] as const)assert.ok(managedConfigSpecs(id).length>0,id);
  assert.ok(managedConfigSpecs("v-rising").length>=2);
  assert.ok(managedConfigSpecs("sons-of-the-forest").length>=1);
  assert.equal(isDirectGameId("v-rising"),false);
});

test("Minecraft Bedrock: vollständige Properties mit echten true/false-Werten",()=>{
  const t=template("bedrock");
  assert.equal(t.source.kind,"bedrock");assert.equal(t.ports[0].container,19132);
  assert.deepEqual(t.ports.map(p=>[p.container,p.protocol,p.hostOffset]),[[19132,"udp",0],[19132,"tcp",0]]);
  const spec=t.configs[0],keys=spec.options.map(o=>o.key[0]);
  for(const key of ["server-name","gamemode","force-gamemode","difficulty","allow-cheats","max-players","online-mode","allow-list",
    "view-distance","tick-distance","player-idle-timeout","max-threads","level-name","level-seed","default-player-permission-level",
    "texturepack-required","compression-threshold","compression-algorithm","chat-restriction","disable-custom-skins",
    "script-watchdog-enable","diagnostics-capture-auto-start","disable-client-vibrant-visuals"])assert.ok(keys.includes(key),key);
  assert.equal(keys.includes("server-port"),false);
  const raw="# Kommentar\nserver-name=Alt\nonline-mode=true\nmax-players=10\nallow-cheats=false\nunknown-key=bleibt\n";
  assert.equal(configValues("properties",raw,spec.options)["server-name"],"Alt");
  const next=applyConfigChanges("properties",raw,spec.options,{"server-name":"Neu","allow-cheats":"true","view-distance":"16"});
  assert.match(next,/^server-name=Neu$/m);assert.match(next,/^allow-cheats=true$/m);assert.match(next,/^view-distance=16$/m);
  assert.match(next,/^online-mode=true$/m);assert.match(next,/^unknown-key=bleibt$/m);assert.match(next,/^# Kommentar$/m);
});

test("Factorio: JSON-Zahlen, verschachtelte Schlüssel und unbekannte Werte",()=>{
  const t=template("factorio");
  assert.equal(t.source.kind,"factorio");assert.equal(t.ports[0].container,34197);assert.equal(t.configs.length,3);
  const settings=t.configs[0];
  for(const value of ["admins-only","true","false"]){
    const config=JSON.parse(applyConfigChanges("json","{}",settings.options,{allow_commands:value}));
    assert.equal(config.allow_commands,value==="admins-only"?value:value==="true");
  }
  const generated=JSON.parse(applyConfigChanges("json",'{"autoplace_controls":{"iron-ore":{"size":2}}}',t.configs[1].options,{"autoplace_controls.iron-ore.richness":"1.5"}));
  assert.deepEqual(generated.autoplace_controls["iron-ore"],{size:2,richness:1.5});
  const raw=JSON.stringify({name:"Alt",max_players:0,visibility:{public:false,lan:true},game_password:"x",unknown:42});
  const values=configValues("json",raw,settings.options);
  assert.equal(values.name,"Alt");assert.equal(values["visibility.public"],"false");
  const next=applyConfigChanges("json",raw,settings.options,{name:"Neu",max_players:"8","visibility.lan":"false"});
  const parsed=JSON.parse(next);
  assert.equal(parsed.name,"Neu");assert.equal(parsed.max_players,8);assert.equal(parsed.visibility.lan,false);assert.equal(parsed.visibility.public,false);
  assert.equal(parsed.unknown,42);
  const map=applyConfigChanges("json","{}",t.configs[2].options,{"pollution.diffusion_ratio":"0.05","enemy_evolution.enabled":"true"});
  const pm=JSON.parse(map);
  assert.equal(pm.pollution.diffusion_ratio,0.05);assert.equal(pm.enemy_evolution.enabled,true);
  assert.throws(()=>applyConfigChanges("json","{}",t.configs[2].options,{"pollution.diffusion_ratio":"abc"}),/Ungültige Zahl/);
});

test("Windrose: ServerDescription-Struktur bleibt beim Bearbeiten erhalten",()=>{
  const t=template("windrose");
  assert.equal(t.source.kind,"windrose");
  assert.deepEqual(t.ports.map(p=>`${p.container}/${p.protocol}`),["7777/tcp","7777/udp"]);
  const spec=t.configs[0];
  const raw=JSON.stringify({Version:1,DeploymentId:"0.10.0.9.32-22d39a16",ServerDescription_Persistent:{
    PersistentServerId:"ABC",InviteCode:"code1234",IsPasswordProtected:false,Password:"",ServerName:"Alt",WorldIslandId:"WORLD",
    MaxPlayerCount:4,UserSelectedRegion:"EU",P2pProxyAddress:"0.0.0.0",UseDirectConnection:true,DirectConnectionServerAddress:"",
    DirectConnectionServerPort:7777,DirectConnectionProxyAddress:"0.0.0.0",AutoLoadLatestBackupIfHasBroken:true,CanLaunchMultipleServerInstances:false
  }});
  assert.equal(configValues("json",raw,spec.options)["ServerDescription_Persistent.ServerName"],"Alt");
  const next=JSON.parse(applyConfigChanges("json",raw,spec.options,{"ServerDescription_Persistent.ServerName":"Neu","ServerDescription_Persistent.MaxPlayerCount":"10"}));
  assert.equal(next.ServerDescription_Persistent.ServerName,"Neu");assert.equal(next.ServerDescription_Persistent.MaxPlayerCount,10);
  assert.equal(next.ServerDescription_Persistent.PersistentServerId,"ABC");assert.equal(next.ServerDescription_Persistent.WorldIslandId,"WORLD");
  assert.equal(next.ServerDescription_Persistent.UseDirectConnection,true);assert.equal(next.DeploymentId,"0.10.0.9.32-22d39a16");
});

test("V Rising: Host- und Game-Settings inklusive verschachteltem RCON und Zahlen",()=>{
  assert.ok((template("v-rising").configs[0].options.length)>=25);
  const t=template("v-rising"),host=t.configs[0],game=t.configs[1];
  const raw=JSON.stringify({Name:"Alt",Port:9876,QueryPort:9877,MaxConnectedUsers:40,RCON:{Enabled:false,Port:25575,Password:""},ListOnSteam:true});
  const next=JSON.parse(applyConfigChanges("json",raw,host.options,{Name:"Neu",MaxConnectedUsers:"16","RCON.Enabled":"true"}));
  assert.equal(next.Name,"Neu");assert.equal(next.MaxConnectedUsers,16);assert.equal(next.RCON.Enabled,true);assert.equal(next.Port,9876);
  const g=JSON.parse(applyConfigChanges("json","{}",game.options,{GameModeType:"1",InventoryStacksModifier:"2.5",ClanSize:"8","GameTimeModifiers.DayDurationInSeconds":"3600"}));
  assert.equal(g.GameModeType,1);assert.equal(g.InventoryStacksModifier,2.5);assert.equal(g.ClanSize,8);assert.equal(g.GameTimeModifiers.DayDurationInSeconds,3600);
  assert.throws(()=>applyConfigChanges("json","{}",game.options,{InventoryStacksModifier:"9"}),/Ungültige Zahl/);
});

test("Sons of the Forest: JSON mit Punkt-Schlüsseln und Custom Game Mode",()=>{
  const t=template("sons-of-the-forest");
  assert.deepEqual(t.ports.map(p=>`${p.container}/${p.protocol}`),["8766/udp","8767/udp","8768/udp"]);
  const spec=t.configs[0];
  assert.ok(spec.options.length>=30);
  const raw=JSON.stringify({ServerName:"Alt",MaxPlayers:8,GameMode:"Normal",GameSettings:{"Gameplay.TreeRegrowth":true},CustomGameModeSettings:{}});
  const next=JSON.parse(applyConfigChanges("json",raw,spec.options,{ServerName:"Neu",MaxPlayers:"4",GameMode:"Custom",
    "CustomGameModeSettings.GameSetting.Environment.StartingSeason":"Winter","CustomGameModeSettings.GameSetting.Vail.EnemyHealth":"High"}));
  assert.equal(next.ServerName,"Neu");assert.equal(next.MaxPlayers,4);assert.equal(next.GameMode,"Custom");
  assert.equal(next.GameSettings["Gameplay.TreeRegrowth"],true);
  assert.equal(next.CustomGameModeSettings["GameSetting.Environment.StartingSeason"],"Winter");
  assert.equal(next.CustomGameModeSettings["GameSetting.Vail.EnemyHealth"],"High");
});
