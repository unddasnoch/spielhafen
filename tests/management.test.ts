import {test} from "node:test";
import assert from "node:assert/strict";
import {safeRelativePath,validManagedBackup} from "../packages/docker/management.ts";

test("Dateibrowser: nur relative, begrenzte Pfade unterhalb des Servervolumes",()=>{
  assert.equal(safeRelativePath(""),"");
  assert.equal(safeRelativePath("config.json"),"config.json");
  assert.equal(safeRelativePath("logs/server output.txt"),"logs/server output.txt");
  for(const path of ["../etc/passwd","/etc/passwd","a/../b","a//b","a/./b","a\\b",".env","a/.hidden","a\0b","x/"+"a".repeat(240)])
    assert.throws(()=>safeRelativePath(path),/Dateipfad/);
});

test("Backups: Wiederherstellen und Export akzeptieren nur eigene Volume-Zuordnungen",()=>{
  const id="c88413f1-87ba-4948-acdd-092fbab57292",owner="86f64df5-8a77-4c4c-902e-a0a012233814";
  assert.equal(validManagedBackup("fivem",owner,{id,at:1,volume:`spielhafen-backup-fivem-${owner}-${id}`}),true);
  assert.equal(validManagedBackup("fivem",owner,{id,at:1,volume:`spielhafen-backup-openmp-${owner}-${id}`}),false);
  assert.equal(validManagedBackup("fivem",owner,{id,at:1,volume:`spielhafen-backup-fivem-${owner}-${id}-x`}),false);
  assert.equal(validManagedBackup("fivem",owner,{id:"../x",at:1,volume:`spielhafen-backup-fivem-${owner}-../x`}),false);
});
