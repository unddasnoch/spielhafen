import {test} from "node:test";
import assert from "node:assert/strict";
import {parseForgeVersions,runtimeJava,minecraftJava} from "../packages/sources/minecraft.ts";

test("Java-Auswahl: verfügbare Temurin-LTS-Images für alle Minecraft-Versionen",()=>{
  assert.equal(runtimeJava(8),8);
  assert.equal(runtimeJava(16),17);
  assert.equal(runtimeJava(17),17);
  assert.equal(runtimeJava(18),21);
  assert.equal(runtimeJava(21),21);
  assert.equal(runtimeJava(22),25);
  assert.equal(runtimeJava(25),25);
  for(const major of [7,NaN,0,8.5])assert.throws(()=>runtimeJava(major));
  assert.equal(minecraftJava("1.6.4"),8);
  assert.equal(minecraftJava("1.17.1",16),17);
  assert.equal(minecraftJava("1.20.4",17),17);
  assert.equal(minecraftJava("1.20.5",21),21);
  assert.equal(minecraftJava("26.1",25),25);
});

test("Forge: alte und neue Minecraft-Versionen aus Maven-Metadaten",()=>{
  const xml=`<metadata><versioning><versions>
    <version>1.20.1-47.4.32</version>
    <version>1.20.1-47.2.0</version>
    <version>1.20.1-47.3.0-beta</version>
    <version>1.12.2-14.23.5.2863</version>
    <version>1.12.2-14.23.5.2864</version>
    <version>1.7.10-10.13.4.1614-1.7.10</version>
    <version>1.7.10-10.13.4.1558-1.7.10</version>
    <version>1.6.4-9.11.1.965</version>
  </versions></versioning></metadata>`;
  const versions=parseForgeVersions({promos:{"1.20.1-recommended":"47.2.0","1.7.10-recommended":"10.13.4.1614"}},xml);
  assert.equal(versions.get("1.20.1"),"47.2.0");
  assert.equal(versions.get("1.12.2"),"14.23.5.2864");
  assert.equal(versions.get("1.7.10"),"10.13.4.1614-1.7.10");
  assert.equal(versions.has("1.6.4"),false);
  assert.equal([...versions.keys()].includes("1.20.1"),true);
});
