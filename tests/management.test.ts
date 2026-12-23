import {test} from "node:test";
import assert from "node:assert/strict";
import {safeRelativePath} from "../packages/docker/management.ts";

test("Dateibrowser: nur relative, begrenzte Pfade unterhalb des Servervolumes",()=>{
  assert.equal(safeRelativePath(""),"");
  assert.equal(safeRelativePath("config.json"),"config.json");
  assert.equal(safeRelativePath("logs/server output.txt"),"logs/server output.txt");
  for(const path of ["../etc/passwd","/etc/passwd","a/../b","a//b","a/./b","a\\b",".env","a/.hidden","a\0b","x/"+"a".repeat(240)])
    assert.throws(()=>safeRelativePath(path),/Dateipfad/);
});
