import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseTemplate} from "../packages/templates/index.ts";
import {applyConfigChanges,configValues} from "../packages/config/managed.ts";
import {checkGameSpace} from "../packages/docker/steam-games.ts";

const template = parseTemplate(readFileSync("templates/palworld.yaml","utf8"));
const spec = template.configs[0];
test("Palworld: Schlüssel in Texten und verschachtelten Listen bleiben unverändert",()=>{
  const raw='OptionSettings=(ServerName="Harbor,ExpRate=7",Extra=(Pair=(A=1,B=2),ExpRate=3),ExpRate=1)';
  const next=applyConfigChanges(spec.format,raw,spec.options,{ExpRate:"1.25",AdminPassword:"Demo123"});
  assert(next.includes('ServerName="Harbor,ExpRate=7",Extra=(Pair=(A=1,B=2),ExpRate=3),ExpRate=1.25'));
  assert.equal(configValues(spec.format,next,spec.options).AdminPassword,"Demo123");
  assert.throws(()=>applyConfigChanges(spec.format,"OptionSettings=(ExpRate=1,ExpRate=2)",spec.options,{ExpRate:"3"}));
});
const sample = `[/Script/Pal.PalGameWorldSettings]
OptionSettings=(Difficulty=None,ExpRate=1,DeathPenalty=All,ServerName="Test, Welt",ServerPlayerMaxNum=32,bIsPvP=False,RCONEnabled=False,RESTAPIEnabled=False,CrossplayPlatforms=(Steam,Xbox,PS5,Mac),Unknown=(Keep, Me))
`;

test("Palworld: keyloses SteamCMD-Profil mit UDP 8211",()=>{
  assert.equal(template.source.kind,"steamcmd");
  assert.equal(template.start,"palworld");
  assert.deepEqual(template.ports.map(p=>`${p.container}/${p.protocol}`),["8211/udp"]);
  assert.equal(template.requirements.some(r=>r.type==="secret"),false);
});

test("Palworld: OptionSettings nur freigegebene Felder ändern",()=>{
  const values=configValues(spec.format,sample,spec.options);
  assert.equal(values.ServerName,"Test, Welt");
  assert.equal(values.ServerPlayerMaxNum,"32");
  const next=applyConfigChanges(spec.format,sample,spec.options,{ServerPlayerMaxNum:"16",bIsPvP:"true",ExpRate:"2"});
  assert.match(next,/ServerPlayerMaxNum=16/);
  assert.match(next,/bIsPvP=True/);
  assert.match(next,/ExpRate=2/);
  assert.match(next,/ServerName="Test, Welt"/);
  assert.match(next,/Unknown=\(Keep, Me\)/);
  assert.equal(configValues(spec.format,next,spec.options).ServerPlayerMaxNum,"16");
});

test("Palworld: Speicherprüfung mit 30 GiB",()=>{
  const min=30*1024**3;
  for(const size of [NaN,Infinity,-1,min-1])assert.throws(()=>checkGameSpace(size,"palworld"),/30 GiB/);
  assert.doesNotThrow(()=>checkGameSpace(min,"palworld"));
});
