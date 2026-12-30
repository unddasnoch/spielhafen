import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MANAGED_KINDS,managedConfigSpecs} from "../packages/docker/management.ts";
import {applyConfigChanges,optionId,verifyConfig,type ConfigSpec} from "../packages/config/managed.ts";
import {initialProperties,properties} from "../packages/config/properties.ts";
import {parseDraft} from "../packages/config/creation-draft.ts";
import {creationChanges} from "../packages/config/creation.ts";
import {joinGuide} from "../packages/config/join.ts";

test("Jeder verwaltete Typ hat Beitrittshinweise in beiden Sprachen",()=>{
  for(const kind of MANAGED_KINDS){
    for(const en of [false,true]){
      const guide=joinGuide(kind,en,"127.0.0.1:23456");
      assert.ok(guide&&!guide.includes("HOST:PORT"),kind);
    }
  }
});

test("Bedrock: Welt bleibt im Weltenordner; 7 Days: Seed nur für RWG",()=>{
  const bedrock=managedConfigSpecs("bedrock");
  for(const name of ["..","../world","C:\\world","CON","a/b","test."])
    assert.throws(()=>creationChanges("bedrock",bedrock,{"level-name":name}));
  const specs=managedConfigSpecs("seven-days-to-die");
  for(const GameWorld of ["Navezgane",undefined])
    assert.throws(()=>creationChanges("seven-days-to-die",specs,{...GameWorld?{GameWorld}:{},WorldGenSeed:"seed"}),/RWG/);
});

function fixture(kind:string,spec:ConfigSpec){
  if(kind==="enshrouded")return readFileSync("images/enshrouded/run.sh","utf8").split("<<'JSON'")[1].split("\nJSON")[0].trim();
  if(spec.format==="propertyxml")return `<ServerSettings>\n${spec.options.map(o=>`<property name="${optionId(o)}" value="0" />`).join("\n")}\n</ServerSettings>`;
  if(spec.format==="palworld")return "[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(Unknown=True)\n";
  if(spec.format==="json")return '{"unmanaged":"keep"}';
  return "";
}
test("Erste Welt: ungültige Schalter nicht als ausgeschaltet bestätigen",()=>{
  const spec=managedConfigSpecs("valheim")[0];
  for(const value of ["","unknown","2","fals"])assert.throws(()=>verifyConfig(spec,`public=${value}`,{public:"false"}));
  for(const value of ["False","0"])verifyConfig(spec,`public=${value}`,{public:"false"});
});
test("INI: fehlende Werte auch bei nachfolgenden fremden Abschnitten korrekt einfügen",()=>{
  for(const kind of MANAGED_KINDS)for(const spec of managedConfigSpecs(kind)){
    if(spec.format!=="ini")continue;
    const sections=[...new Set(spec.options.map(o=>o.key[0]))];
    const source=sections.map(name=>`[${name}]\n; keep`).join("\n")+"\n[Other]\nKeep=1\n";
    for(const o of spec.options){
      const value=o.type==="boolean"?"true":o.type==="choice"?o.values[0]:o.type==="number"||o.type==="integer"?String(o.min??1):"Test123";
      const changes={[optionId(o)]:value};
      const written=applyConfigChanges("ini",source,spec.options,changes);
      verifyConfig(spec,written,changes);
      assert(written.endsWith("[Other]\nKeep=1\n"));
    }
  }
});
for(const kind of MANAGED_KINDS){
  const specs=managedConfigSpecs(kind);
  if(!specs.length)continue;
  test(`Erste Welt: ${kind} – Schreiben und Rücklesen im Vorlagenformat`,()=>{
    for(const spec of specs){
      for(const edge of [false,true]){
        const changes:Record<string,string>={};
        for(const o of spec.options){
          changes[optionId(o)]=o.type==="boolean"?String(edge):o.type==="choice"?o.values[edge?o.values.length-1:0]:
            o.type==="integer"||o.type==="number"?String(edge?o.max??1:o.min??0):"Test123".slice(0,o.maxLength);
        }
        const written=applyConfigChanges(spec.format,fixture(kind,spec),spec.options,changes);
        verifyConfig(spec,written,changes);
        const again=applyConfigChanges(spec.format,written,spec.options,changes);
        verifyConfig(spec,again,changes);
        assert.throws(()=>verifyConfig(spec,written,{[optionId(spec.options[0])]:"wrong"}));
      }
    }
  });
}
test("Minecraft: Seed und Hardcore vor Weltstart auch ohne vorhandene Defaults",()=>{
  const values={"level-seed":"ä 42","hardcore":"true","white-list":"true"};
  const draft=parseDraft("minecraft",[],{name:"Welt",values});
  const raw=initialProperties("other=keep\nhardcore=false",draft.values);
  assert.match(raw,/other=keep/);
  assert.deepEqual({...properties(raw).values},values);
  assert.throws(()=>initialProperties("",{"server-port":"1234"}));
  assert.throws(()=>initialProperties("",{"level-seed":"a\nb"}));
});
