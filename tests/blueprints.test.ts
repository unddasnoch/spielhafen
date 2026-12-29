import {test} from "node:test";
import assert from "node:assert/strict";
import {kits,makeKit} from "../packages/templates/server-kits.ts";
import {readPlan,groupedPorts} from "../packages/templates/blueprint.ts";
import {existsSync} from "node:fs";
import {kitSettings} from "../packages/docker/kit-install.ts";
import {templateForGame} from "../packages/docker/steam-games.ts";

test("TF2: Optionen, Grenzen und sichere Startkarte",()=>{
  const template=templateForGame("tf2");
  assert.deepEqual(kitSettings(template),kits.tf2.options);
  assert.equal(kitSettings(template,{mp_timelimit:"0"}).mp_timelimit,"0");
  const invalid:Record<string,string>[]=[{Spieler:"101"},{Karte:"ctf_2fort;quit"},{sv_pure:"3"},{rcon_password:"test"}];
  for(const options of invalid)assert.throws(()=>kitSettings(template,options));
  assert.throws(()=>makeKit("tf2",{Karte:"ctf_2fort;quit"}));
});

test("Alle Baupläne lassen sich teilen und behalten ihre Portgruppen",()=>{
  assert.ok(kits.tf2);
  for(const [id,k] of Object.entries(kits)){
    const plan=makeKit(id,k.options);
    assert.deepEqual(readPlan(JSON.parse(JSON.stringify(plan))),plan);
    assert.ok(existsSync(`apps/panel/web/brands/${id}.jpeg`));
    assert.ok(plan.script.includes(k.app?`+app_update ${k.app}`:"HytaleServer.jar"));
    assert.deepEqual(makeKit(id,k.options,2).ports,plan.ports.map(p=>({...p,port:p.port+2})));
  }
  assert.equal(makeKit("dont-starve-together",{Hoehlen:"nein"}).ports.length,3);
  assert.throws(()=>makeKit("arma-3",{Servername:"' ; exit"}));
  assert.throws(()=>makeKit("dont-starve-together",{Spieler:"65"}));
});
test("Bauplanimport akzeptiert nur bekannte Felder, Protokolle und gültige Ports",()=>{
  const plan=makeKit("garrys-mod",{});
  for(const bad of [{version:2},{exec:true},{ports:[]},{ports:[plan.ports[0],plan.ports[0]]},{ports:[{port:70000,protocol:"tcp"}]},{format:"exe"},{script:""}])
    assert.throws(()=>readPlan({...plan,...bad}));
  assert.deepEqual(groupedPorts(plan.ports),["TCP: 27015","UDP: 27015"]);
  assert.deepEqual(groupedPorts(makeKit("arma-3",{}).ports),["UDP: 2302, 2303, 2304, 2305, 2306"]);
});
