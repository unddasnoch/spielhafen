import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,symlink,link,rm,readFile} from "node:fs/promises";
import {tmpdir,hostname} from "node:os";
import {join} from "node:path";
import {directFile,directMount} from "../packages/docker/direct-storage.ts";
test("Zomboid: Startpasswort nur mit festem Lesevorgang abrufen",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"zomboid-access-"));
  try{
    await writeFile(join(dir,".panel-admin"),"test");
    assert.equal(JSON.parse(await directFile(dir,["zomboid-admin"])).text,"test");
    for(const action of ["read","config-read","config-write","zomboid-admin"])
      await assert.rejects(directFile(dir,[action,".panel-admin"]));
    await assert.rejects(directFile(dir,["zomboid-admin"],"other"));
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("Direktzugriff: ungültige Pfade werden vor dem Öffnen abgewiesen",async()=>{
  for(const path of ["../secret","/etc/passwd","a\\b","a//b",".hidden","token.txt","debug-passcode.txt","server.cfg","SERVER.CFG","server/tshock/setup-code.txt"])
    await assert.rejects(directFile("/missing",["read",path]),/geschützter/);
});

test("Direktzugriff: ohne Freischaltung bleibt der bisherige Speicherweg",async()=>{
  const previous=process.env.PANEL_DIRECT_VOLUMES;
  delete process.env.PANEL_DIRECT_VOLUMES;
  try{
    assert.equal(await directMount({volume:"test",root:"/data",owner:"test",label:"test"},"",async()=>assert.fail(),false),undefined);
  }finally{if(previous!==undefined)process.env.PANEL_DIRECT_VOLUMES=previous;}
});

test("Direktzugriff: falsche Mounts und laufende Schreibziele abweisen",{skip:process.platform!=="linux"||!/^[a-f0-9]{12,64}$/.test(hostname())},async()=>{
  const previous=process.env.PANEL_DIRECT_VOLUMES;
  process.env.PANEL_DIRECT_VOLUMES="1";
  try{
    const base="/srv/spielhafen-volumes/example",id="a".repeat(64);
    const storage={volume:"example",owner:"test",label:"test",root:"/data"};
    const panel={mounts:[{Type:"volume",Name:"example",Destination:base,RW:true}]};
    const game={id,owner:"test",state:"running",mounts:[{Type:"volume",Name:"example",Destination:"/data"}]};
    const inspect=async(...args:string[])=>JSON.stringify(args.at(-1)===id?game:panel);
    assert.equal(await directMount(storage,id,inspect,false),base);
    await assert.rejects(directMount(storage,id,inspect,true));
    game.state="exited";
    assert.equal(await directMount(storage,id,inspect,true),base);
    panel.mounts[0].Name="foreign";
    await assert.rejects(directMount(storage,id,inspect,false));
  }finally{
    if(previous===undefined)delete process.env.PANEL_DIRECT_VOLUMES;
    else process.env.PANEL_DIRECT_VOLUMES=previous;
  }
});

test("Direktzugriff: Links, Geheimnisse, Größenlimit und Konflikte",{skip:process.platform!=="linux"},async()=>{
  const root=await mkdtemp(join(tmpdir(),"storage-"));
  const file=join(root,"test.txt");
  try{
    await writeFile(file,"hello");
    const {hash}=JSON.parse(await directFile(root,["read","test.txt"]));
    await symlink(root,join(root,"redirect"));
    await symlink(file,join(root,"alias.txt"));
    await assert.rejects(directFile(root,["config-read","redirect/test.txt"]));
    await assert.rejects(directFile(root,["read","alias.txt"]));
    await assert.rejects(directFile(root,["write","test.txt",hash],"password=abc"));
    await assert.rejects(directFile(root,["write","test.txt","stale"],"new"),/geändert/);
    assert.equal(await readFile(file,"utf8"),"hello");
    if(process.getuid?.()&&process.getgid?.()){
      await directFile(root,["write","test.txt",hash],"updated");
      assert.equal(await readFile(file,"utf8"),"updated");
    }
    await link(file,join(root,"linked.txt"));
    await assert.rejects(directFile(root,["read","test.txt"]));
    await writeFile(join(root,"big.txt"),"x".repeat(262145));
    await assert.rejects(directFile(root,["read","big.txt"]));
    assert.deepEqual(JSON.parse(await directFile(root,["config-read","missing.ini"])),{exists:false});
  }finally{await rm(root,{recursive:true,force:true});}
});
