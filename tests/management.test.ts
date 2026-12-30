import {test} from "node:test";
import assert from "node:assert/strict";
import {cleanGameLog,parseManagedResourceUsage,safeRelativePath,validManagedBackup} from "../packages/docker/management.ts";
test("TShock: Einrichtungscode vor Kürzung aus Logzeilen entfernen",()=>{
  const result=cleanGameLog("ready\nTo setup the server, join the game and type /setup \x1b[32m1234567\nok\n/setup 123456");
  assert(!result.includes("123456"));
  assert(result.includes("ready")&&result.includes("ok"));
});

test("Dateibrowser: nur relative, begrenzte Pfade unterhalb des Servervolumes",()=>{
  assert.equal(safeRelativePath(""),"");
  assert.equal(safeRelativePath("config.json"),"config.json");
  assert.equal(safeRelativePath("logs/server output.txt"),"logs/server output.txt");
  for(const path of ["../etc/passwd","/etc/passwd","a/../b","a//b","a/./b","a\\b",".env","a/.hidden","a\0b","x/"+"a".repeat(240)])
    assert.throws(()=>safeRelativePath(path),/Dateipfad/);
});

test("Serverübersicht: Docker-Ressourcenwerte werden als echte Messwerte validiert",()=>{
  assert.deepEqual(parseManagedResourceUsage(JSON.stringify({CPUPerc:"13.24%",MemUsage:"2.3GiB / 8GiB",MemPerc:"28.75%"})),
    {cpuPercent:13.24,memoryUsage:"2.3GiB",memoryLimit:"8GiB",memoryPercent:28.75});
  assert.throws(()=>parseManagedResourceUsage(JSON.stringify({CPUPerc:"-1%",MemUsage:"2GiB / 8GiB",MemPerc:"25%"})),/Auslastungswerte/);
  assert.throws(()=>parseManagedResourceUsage(JSON.stringify({CPUPerc:"25%",MemUsage:"2GiB",MemPerc:"25%"})),/Auslastungswerte/);
});

test("Backups: Wiederherstellen und Export akzeptieren nur eigene Volume-Zuordnungen",()=>{
  const id="c88413f1-87ba-4948-acdd-092fbab57292",owner="86f64df5-8a77-4c4c-902e-a0a012233814";
  assert.equal(validManagedBackup("fivem",owner,{id,at:1,volume:`spielhafen-backup-fivem-${owner}-${id}`}),true);
  assert.equal(validManagedBackup("fivem",owner,{id,at:1,volume:`spielhafen-backup-openmp-${owner}-${id}`}),false);
  assert.equal(validManagedBackup("fivem",owner,{id,at:1,volume:`spielhafen-backup-fivem-${owner}-${id}-x`}),false);
  assert.equal(validManagedBackup("fivem",owner,{id:"../x",at:1,volume:`spielhafen-backup-fivem-${owner}-../x`}),false);
});
