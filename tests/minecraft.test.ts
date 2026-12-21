import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {neoGame,profiles} from "../packages/sources/minecraft.ts";
import {minecraftArgs,type Instance} from "../packages/docker/paper.ts";
import {parseTemplate} from "../packages/templates/index.ts";

test("NeoForge ordnet beide Versionsschemata Minecraft zu",()=>{
  assert.equal(neoGame("21.1.200"),"1.21.1");
  assert.equal(neoGame("26.3.0.119"),"26.3");
  assert.equal(neoGame("26.1.2.129"),"26.1.2");
});

test("Sieben Profile verwenden die passenden Startdateien",()=>{
  const t=parseTemplate(readFileSync("templates/paper.yaml","utf8"));
  const files={
    paper:"server.jar",purpur:"server.jar",vanilla:"server.jar",
    quilt:"quilt-server-launch.jar",fabric:"panel-source.jar",
    forge:"@libraries/net/minecraftforge/forge/26.3-1.2.3/unix_args.txt",
    neoforge:"@libraries/net/neoforged/neoforge/1.2.3/unix_args.txt"
  };
  for(const {id,content} of profiles){
    const release={kind:id,version:"26.3",loader:content==="mods"?"1.2.3":undefined};
    const args=minecraftArgs(t,{heap:2048,release} as Instance);
    assert.ok(args.includes(files[id]),id);
    assert.ok(args.includes("-Xmx2048M"));
  }
});
