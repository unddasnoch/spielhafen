import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "yaml";

for(const [platform,base] of [["casaos","/DATA/AppData"],["unraid","/mnt/user/appdata"]]){
  test(`NAS-Compose ${platform}: lokales Image, persistente Daten und Schlüssel`,()=>{
    const config=parse(readFileSync(`deploy/compose.${platform}.yml`,"utf8"));
    const site=readFileSync("docs/compose.js","utf8");
    assert.ok(site.includes(JSON.stringify(readFileSync(`deploy/compose.${platform}.yml`,"utf8").replaceAll("\r\n","\n"))),"node scripts/pages-compose.mjs ausführen");
    const panel=config.services.panel;
    assert.equal(panel.pull_policy,"never");
    assert.equal(panel.build,undefined);
    assert.deepEqual(panel.command,["node","nas.mjs"]);
    assert.equal(panel.privileged,undefined);
    assert.deepEqual(panel.volumes,[`${base}/spielhafen/data:/data`,`${base}/spielhafen/keys:/keys`,"/var/run/docker.sock:/var/run/docker.sock"]);
    assert.equal(panel.ports[0],`${panel.environment.PANEL_PUBLIC_PORT}:3000`);
    if(platform==="casaos")assert.equal(config["x-casaos"].main,"panel");
    else assert.ok(panel.labels["net.unraid.docker.webui"]);
  });
}
