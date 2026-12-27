import {test} from "node:test";
import assert from "node:assert/strict";
import {buildPlayerCommands,parse7dtdPlayers,parseArkPlayers,parseBedrockPlayers,parseCodStatus,parseConanPlayers,parseFactorioPlayers,parseOpenMpPlayers,parsePalworldPlayers,parseRustPlayers,parseSoulmaskPlayers,parseSourceStatus,parseTerrariaPlayers} from "../packages/docker/console-parsers.ts";
import {consoleSupport} from "../packages/docker/console-catalog.ts";

test("Konsolenprofil: open.mp vollständig, V Rising nur Konsole, FünfM ohne RCON",()=>{
  const omp=consoleSupport("openmp");
  assert.equal(omp.supported,true);assert.equal(omp.players?.kick,true);assert.equal(omp.players?.ban,true);
  assert.ok(omp.commands.some(command=>command.name==="players"&&command.usage==="players"));
  assert.ok(omp.commands.some(command=>command.name==="kick"&&command.usage==="kick <ID>"));
  const rising=consoleSupport("v-rising");
  assert.equal(rising.supported,true);assert.equal(rising.players,undefined);assert.ok(rising.commands.some(command=>command.name==="announce"));
  for(const id of ["cod","cod-uo","cod2","cod4x","cod-waw"])assert.equal(consoleSupport(id).players?.ban,true,id);
  assert.equal(consoleSupport("fivem").supported,false);
  assert.equal(consoleSupport("cod-bo3").supported,false);
  assert.equal(consoleSupport("rust").players?.list,true);
});

test("Source status parser liest UserID, SteamID, Name und Ping",()=>{
  const text=`hostname: Test
# userid name                uniqueid            connected ping loss state  adr
#      2 1 "Alice"           [U:1:123]           00:12       31    0 active 10.0.0.2:27005
# 3 "Bob"                  STEAM_1:0:99        01:02       44    0 active 10.0.0.3:27006
`;
  const players=parseSourceStatus(text);
  assert.equal(players.length,2);
  assert.deepEqual(players.map(p=>[p.id,p.name,p.steamId,p.ping,p.ip]),[
    ["2","Alice","[U:1:123]",31,"10.0.0.2:27005"],["3","Bob","STEAM_1:0:99",44,"10.0.0.3:27006"]
  ]);
});

test("open.mp- und Factorio-Spielerlisten",()=>{
  assert.deepEqual(parseOpenMpPlayers("ID\tName\tPing\tIP\n3\tAlice\t24\t10.0.0.2\n7\tBob\t80\t10.0.0.3\n"),[
    {id:"3",name:"Alice",ping:24,ip:"10.0.0.2",detail:"24 ms · 10.0.0.2"},
    {id:"7",name:"Bob",ping:80,ip:"10.0.0.3",detail:"80 ms · 10.0.0.3"}
  ]);
  assert.deepEqual(parseOpenMpPlayers("").length,0);
  const factorio=parseFactorioPlayers("Online players (2):\n  Alice (online)\n  Bob (online)\n  Old (offline)");
  assert.deepEqual(factorio.map(p=>p.name),["Alice","Bob"]);
});

test("Terraria und Bedrock lesen die letzte Konsolenantwort",()=>{
  const terraria=`playing
Alice (127.0.0.1:51234)
Bob (10.0.0.2:7777)
2 players connected.
playing
No players connected.`;
  assert.equal(parseTerrariaPlayers(terraria).length,0);
  assert.deepEqual(parseTerrariaPlayers("Alice (1.2.3.4:5)\n1 player connected.").map(p=>p.name),["Alice"]);
  const bedrock=`[2026-12-27 12:00:00:000 INFO] There are 2/10 players online:
[2026-12-27 12:00:00:000 INFO] Alice
[2026-12-27 12:00:00:000 INFO] Bob
[2026-12-27 12:00:01:000 INFO] Done`;
  assert.deepEqual(parseBedrockPlayers(bedrock).map(p=>p.name),["Alice","Bob"]);
  assert.deepEqual(parseBedrockPlayers("There are 2/10 players online: Alice, Bob").map(p=>p.name),["Alice","Bob"]);
  assert.deepEqual(parseBedrockPlayers("There are 0/10 players online:"),[]);
});

test("Call-of-Duty-, Palworld- und ARK-Listen",()=>{
  const cod=parseCodStatus("num: 0  score: 12  ping: 45  guid: 12345  name: Alice  lastmsg: 100  address: 10.0.0.2:28960  qport: 1234  rate: 25000");
  assert.equal(cod.length,1);assert.equal(cod[0].id,"0");assert.equal(cod[0].name,"Alice");assert.equal(cod[0].ping,45);
  const pal=parsePalworldPlayers('name,playeruid,steamid\n"Alice, A.",111,steam_76561198000000001\nBob,222,steam_76561198000000002\n');
  assert.equal(pal.length,2);assert.equal(pal[0].name,"Alice, A.");assert.equal(pal[0].id,"steam_76561198000000001");
  assert.deepEqual(parseArkPlayers("0. Alice, 76561198000000001\n1. Bob, 76561198000000002").map(p=>[p.id,p.name]),[["76561198000000001","Alice"],["76561198000000002","Bob"]]);
  assert.deepEqual(parseArkPlayers("No Players Connected"),[]);
});

test("7 Days to Die, Rust, Conan und Soulmask",()=>{
  const line=`0. id=171, Alice, pos=(-512.3, 61.1, 1203.8), pltfmid=Steam_76561198000000001, crossid=EOS_0002a1b2, ip=198.51.100.7, ping=42`;
  const seven=parse7dtdPlayers(line);assert.equal(seven.length,1);assert.equal(seven[0].id,"Steam_76561198000000001");assert.equal(seven[0].name,"Alice");assert.equal(seven[0].ping,42);
  const rust=parseRustPlayers('[{"SteamID":"76561198000000001","DisplayName":"Alice","Ping":28,"Address":"10.0.0.2:1234"}]');
  assert.deepEqual(rust.map(p=>[p.id,p.name,p.ping]),[["76561198000000001","Alice",28]]);
  const rustText=`id                name      ping connected addr                 violation kicks
76561198000000001 "Alice"   24   1832.41   198.51.100.24:52033  0.0       0`;
  assert.equal(parseRustPlayers(rustText)[0].name,"Alice");
  const conan=`Idx | Char name | Player name | User ID | Platform ID | Platform Name
0 | Alice | AliceSteam | A-1D0IFETF9F | 76561198000000001 | Steam
1 | Bob | BobSteam | A-2ABC | 76561198000000002 | Steam`;
  assert.deepEqual(parseConanPlayers(conan).map(p=>[p.id,p.name]),[["A-1D0IFETF9F","Alice"],["A-2ABC","Bob"]]);
  const soul=`| Steam Account | Player Name | Current Body ID |
| 76561198000000001 | Alice | 42 |`;
  assert.deepEqual(parseSoulmaskPlayers(soul).map(p=>[p.id,p.name]),[["76561198000000001","Alice"]]);
});

test("Spielerbefehle werden sicher aus serverseitiger Liste gebaut",()=>{
  assert.deepEqual(buildPlayerCommands("openmp",{id:"3",name:"Alice"},"kick"),["kick 3"]);
  assert.deepEqual(buildPlayerCommands("openmp",{id:"3",name:"Alice"},"ban"),["ban 3"]);
  assert.deepEqual(buildPlayerCommands("cs2",{id:"2",name:"Alice",steamId:"[U:1:123]"},"kick","AFK"),["kickid 2 AFK"]);
  assert.deepEqual(buildPlayerCommands("garrys-mod",{id:"2",name:"Alice",steamId:"STEAM_1:0:99"},"ban"),["banid 0 STEAM_1:0:99 kick","writeid"]);
  assert.deepEqual(buildPlayerCommands("palworld",{id:"steam_76561198000000001",name:"Alice"},"kick"),["KickPlayer steam_76561198000000001"]);
  assert.deepEqual(buildPlayerCommands("rust",{id:"76561198000000001",name:"Alice"},"ban",'Regeln "verletzt"'),['ban "76561198000000001" "Regeln \'verletzt\'"']);
  assert.deepEqual(buildPlayerCommands("seven-days-to-die",{id:"Steam_76561198000000001",name:"Alice"},"ban","Cheating"),['ban add Steam_76561198000000001 100 years "Cheating"']);
  assert.deepEqual(buildPlayerCommands("bedrock",{id:"Alice",name:"Alice"},"kick","AFK"),['kick "Alice" AFK']);
  assert.throws(()=>buildPlayerCommands("openmp",{id:"3;quit",name:"Alice"},"kick"),/Ungültige Spieler-ID/);
  assert.throws(()=>buildPlayerCommands("cs2",{id:"2",name:"Alice",steamId:""},"ban"),/SteamID/);
});
