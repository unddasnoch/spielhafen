import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCandidatePorts,checkPorts,rangeMessage} from "../packages/system/port-check.ts";
import type {ReservedPort} from "../packages/system/port-check.ts";

test("Portprüfung: Kandidatenports, Bereichsgrenzen und Meldungen", () => {
  assert.deepEqual(buildCandidatePorts(25565, [{protocol: "tcp"}]), {ok: true, ports: [{port: 25565, protocol: "tcp"}]});
  assert.deepEqual(buildCandidatePorts(30120, [{protocol: "tcp"}, {protocol: "udp"}]), {ok: true, ports: [{port: 30120, protocol: "tcp"}, {port: 30120, protocol: "udp"}]});
  const multi = buildCandidatePorts(25200, [{protocol: "udp", hostOffset: 0}, {protocol: "udp", hostOffset: 1}, {protocol: "tcp", hostOffset: 2}]);
  assert.equal(multi.ok, true);
  if (multi.ok) assert.deepEqual(multi.ports, [{port: 25200, protocol: "udp"}, {port: 25201, protocol: "udp"}, {port: 25202, protocol: "tcp"}]);
  const dedup = buildCandidatePorts(25200, [{protocol: "tcp", hostOffset: 1}, {protocol: "TCP", hostOffset: 1}]);
  assert.equal(dedup.ok && dedup.ports.length, 1);
  const tooHigh = buildCandidatePorts(65535, [{protocol: "udp", hostOffset: 0}, {protocol: "tcp", hostOffset: 2}]);
  assert.deepEqual(tooHigh, {ok: false, max: 65537, min: 65535});
  const tooLow = buildCandidatePorts(1024, [{protocol: "tcp", hostOffset: -1}]);
  assert.equal(tooLow.ok, false);
  assert.match(rangeMessage(65535, 65535, 65537), /zu hoch.*65537.*1024–65535/);
  assert.match(rangeMessage(1024, 1023, 1024), /zu niedrig.*ab 1023/);
});

test("Portgruppe: Prüfung läuft nach Konflikten weiter und trennt TCP und UDP",async()=>{
  const seen:string[]=[];
  const r=await checkPorts({base:7777,candidates:[
    {port:7777,protocol:"tcp"},{port:7777,protocol:"udp"},{port:7778,protocol:"tcp"},{port:7779,protocol:"udp"}
  ],reserved:[{port:7777,protocol:"tcp",owner:"a",kind:"rust",basePort:7775,name:"Test"}],
    isFree:async(p,protocol)=>{seen.push(`${p}/${protocol}`);return p!==7778;}});
  assert.equal(r.ok,false);
  assert.deepEqual(seen,["7777/udp","7778/tcp","7779/udp"]);
  assert.deepEqual(r.conflicts?.map(c=>[c.port,c.protocol,c.type]),[[7777,"tcp","server"],[7778,"tcp","process"]]);
  assert.match(r.message,/Test.*7778/);
});

test("Portprüfung: frei, Serverkonflikt, Panel, Prozess, unverändert", async () => {
  const reserved: ReservedPort[] = [
    {owner: "owner-a", kind: "fivem", name: "Mein FiveM-Server", basePort: 30120, port: 30120, protocol: "tcp"},
    {owner: "owner-a", kind: "fivem", name: "Mein FiveM-Server", basePort: 30120, port: 30120, protocol: "udp"},
    {owner: "owner-b", kind: "venice-unleashed", name: "Battlefield 3", basePort: 25200, port: 25200, protocol: "udp"},
    {owner: "owner-b", kind: "venice-unleashed", name: "Battlefield 3", basePort: 25200, port: 25201, protocol: "udp"},
    {owner: "owner-b", kind: "venice-unleashed", name: "Battlefield 3", basePort: 25200, port: 25202, protocol: "tcp"},
  ];
  const candidates = (base: number, ...protocols: ("tcp" | "udp")[]) => protocols.map(protocol => ({port: base, protocol}));

  let r = await checkPorts({base: 25565, candidates: candidates(25565, "tcp"), reserved, isFree: async () => true});
  assert.equal(r.ok, true);
  assert.equal(r.code, "free");
  assert.equal(r.message, "25565 ist frei (TCP).");
  assert.deepEqual(r.protocols, ["TCP"]);

  r = await checkPorts({base: 30120, candidates: candidates(30120, "udp"), reserved, isFree: async () => true});
  assert.equal(r.ok, false);
  assert.equal(r.code, "server_conflict");
  assert.equal(r.conflict?.type, "server");
  assert.equal(r.conflict?.name, "Mein FiveM-Server");
  assert.equal(r.message, "30120 ist nicht frei: Der Server „Mein FiveM-Server“ belegt Port 30120 bereits.");

  // Eigener Server: unveränderter Port → „aktueller Port“; eigene Reservierungen werden sonst ignoriert.
  r = await checkPorts({base: 30120, candidates: candidates(30120, "udp"), reserved, owner: "owner-a", unchanged: true, isFree: async () => false});
  assert.equal(r.ok, true);
  assert.equal(r.code, "unchanged");
  assert.match(r.message, /30120 ist der aktuelle Port dieses Servers/);
  r = await checkPorts({base: 30120, candidates: candidates(30120, "udp"), reserved, owner: "owner-a", isFree: async () => true});
  assert.equal(r.ok, true, "eigene Reservierung blockiert die Prüfung nicht");

  // Basisport-Nummer eines anderen Servers ist auch bei anderem Protokoll reserviert (Panel-Regel).
  const tcpOnly: ReservedPort[] = [{owner: "x", kind: "terraria", name: "Terraria", basePort: 7777, port: 7777, protocol: "tcp"}];
  r = await checkPorts({base: 7777, candidates: candidates(7777, "udp"), reserved: tcpOnly, isFree: async () => true});
  assert.equal(r.code, "server_conflict");

  // Panel-Port (TCP) wird gesondert genannt.
  r = await checkPorts({base: 3000, candidates: candidates(3000, "tcp"), reserved: [], panelPort: 3000, isFree: async () => true});
  assert.equal(r.ok, false);
  assert.equal(r.conflict?.type, "panel");
  assert.equal(r.message, "3000 ist nicht frei: Das Spielhafen-Panel selbst nutzt TCP 3000.");

  // Belegter Host-Port → Prozess/Container-Hinweis.
  r = await checkPorts({base: 25565, candidates: candidates(25565, "tcp"), reserved: [], isFree: async () => false});
  assert.equal(r.code, "host_conflict");
  assert.equal(r.conflict?.type, "process");
  assert.match(r.message, /25565 ist nicht frei: Ein anderes Programm oder ein Container belegt TCP 25565 auf diesem Rechner\./);

  // FiveM: TCP+UDP gleicher Port → eine Meldung für beide Protokolle.
  r = await checkPorts({base: 30120, candidates: candidates(30120, "tcp", "udp"), reserved: [], isFree: async () => true});
  assert.equal(r.message, "30120 ist frei (TCP/UDP).");

  // Mehrere Ports (BF3): Offset-Konflikt wird mit dem konkreten Port gemeldet; gleiche Nummer mit anderem Protokoll stört nicht.
  r = await checkPorts({base: 25200, candidates: [
    {port: 25200, protocol: "udp"}, {port: 25201, protocol: "udp"}, {port: 25202, protocol: "tcp"},
  ], reserved, owner: "owner-b", isFree: async () => true});
  assert.equal(r.ok, true);
  assert.equal(r.message, "25200 ist frei – UDP 25200, UDP 25201 und TCP 25202 sind verfügbar.");
  r = await checkPorts({base: 25200, candidates: [{port: 25200, protocol: "udp"}, {port: 25201, protocol: "udp"}, {port: 25202, protocol: "tcp"}],
    reserved: [{owner: "c", kind: "x", name: "Anderer", basePort: 25201, port: 25201, protocol: "tcp"}], isFree: async () => true});
  assert.equal(r.ok, true, "25201/UDP kollidiert nicht mit 25201/TCP eines anderen Servers");
  r = await checkPorts({base: 25200, candidates: [{port: 25200, protocol: "udp"}, {port: 25201, protocol: "udp"}],
    reserved: [{owner: "c", kind: "x", name: "Anderer", basePort: 25201, port: 25201, protocol: "udp"}], isFree: async () => true});
  assert.equal(r.ok, false);
  assert.equal(r.conflict?.port, 25201);
  assert.match(r.message, /^25201 ist nicht frei: Der Server „Anderer“ belegt Port 25201 bereits\.$/);

  // Host-Belegung auf einem Offset-Port.
  r = await checkPorts({base: 25200, candidates: [{port: 25200, protocol: "udp"}, {port: 25201, protocol: "udp"}],
    reserved: [], isFree: async (port, protocol) => !(port === 25201 && protocol === "udp")});
  assert.equal(r.ok, false);
  assert.equal(r.conflict?.port, 25201);
  assert.match(r.message, /25201 ist nicht frei: Ein anderes Programm oder ein Container belegt UDP 25201/);
});
