import {test} from "node:test";
import assert from "node:assert/strict";
import {enginePath,poolCommand} from "../packages/docker/storage-pool.ts";
import {directFile} from "../packages/docker/direct-storage.ts";
import {mkdtemp,rm,writeFile,readFile,mkdir,symlink} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";

test("Speicher: Desktop-Pfade und abweichender Docker-Host",()=>{
  assert.equal(enginePath("F:\\Game Files\\Daten",undefined,"win32"),"/run/desktop/mnt/host/f/Game Files/Daten");
  assert.equal(enginePath("/panel/storage","/mnt/user/appdata/spielhafen/","linux"),"/mnt/user/appdata/spielhafen");
  assert.equal(enginePath("/srv/data",undefined,"linux"),"/srv/data");
  for(const path of ["relative","/","/invalid/../path","/storage,ro","/storage/*","//"])
    assert.throws(()=>enginePath(path,undefined,"linux"));
  assert.throws(()=>enginePath("\\\\host\\share",undefined,"win32"));
});

test("Speicher: nur explizite, sichere Pool-Ziele anlegen",async()=>{
  const old=process.env.PANEL_STORAGE_ROOT;
  try{
    process.env.PANEL_STORAGE_ROOT=tmpdir();
    for(const name of ["../fremd","a/b","a\\b","test:stream","..","a,b"])
      await assert.rejects(poolCommand(["volume","create",name]),/Speicherziel/);
    assert.equal(await poolCommand(["inspect","example"]),undefined);
  }finally{
    if(old===undefined)delete process.env.PANEL_STORAGE_ROOT;
    else process.env.PANEL_STORAGE_ROOT=old;
  }
});

test("Speicher: Dateiwechsel, Hashkonflikt und Verzeichnisumleitung",{skip:!["linux","win32"].includes(process.platform)||process.getuid?.()===0},async()=>{
  const tmp=await mkdtemp(join(tmpdir(),"spielhafen-"));
  try{
    const root=join(tmp,"server");
    await mkdir(root);
    await writeFile(join(root,"safe.txt"),"before");
    await symlink(tmp,join(root,"outside"),process.platform==="win32"?"junction":"dir");
    await assert.rejects(directFile(root,["read","outside/server/safe.txt"]));
    await assert.rejects(directFile(root,["read","safe.txt:stream"]));
    const file=JSON.parse(await directFile(root,["read","safe.txt"]));
    await directFile(root,["write","safe.txt",file.hash],"after");
    await assert.rejects(directFile(root,["write","safe.txt",file.hash],"stale"));
    assert.equal(await readFile(join(root,"safe.txt"),"utf8"),"after");
  }finally{await rm(tmp,{recursive:true,force:true});}
});
