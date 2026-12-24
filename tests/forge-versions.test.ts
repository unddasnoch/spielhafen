import {test} from "node:test";
import assert from "node:assert/strict";
import {parseForgeVersions} from "../packages/sources/minecraft.ts";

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
  const versions=parseForgeVersions({promos:{"1.20.1-recommended":"47.2.0"}},xml);
  assert.equal(versions.get("1.20.1"),"47.2.0");
  assert.equal(versions.get("1.12.2"),"14.23.5.2864");
  assert.equal(versions.get("1.7.10"),"10.13.4.1614-1.7.10");
  assert.equal(versions.has("1.6.4"),false);
  assert.equal([...versions.keys()].includes("1.20.1"),true);
});
