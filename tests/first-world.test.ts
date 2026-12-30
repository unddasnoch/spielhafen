import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MANAGED_KINDS,managedConfigSpecs} from "../packages/docker/management.ts";
import {applyConfigChanges,optionId,verifyConfig,type ConfigSpec} from "../packages/config/managed.ts";
import {initialProperties,properties} from "../packages/config/properties.ts";
import {parseDraft} from "../packages/config/creation-draft.ts";

function fixture(kind:string,spec:ConfigSpec){
  if(kind==="enshrouded")return readFileSync("images/enshrouded/run.sh","utf8").split("<<'JSON'")[1].split("\nJSON")[0].trim();
  if(spec.format==="propertyxml")return `<ServerSettings>\n${spec.options.map(o=>`<property name="${optionId(o)}" value="0" />`).join("\n")}\n</ServerSettings>`;
  if(spec.format==="palworld")return "[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(Unknown=True)\n";
  if(spec.format==="json")return '{"unmanaged":"keep"}';
  return "";
}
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
