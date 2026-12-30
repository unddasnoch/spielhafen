import {test} from "node:test";
import assert from "node:assert/strict";
import {MANAGED_KINDS,managedConfigSpecs} from "../packages/docker/management.ts";
import {creationChanges} from "../packages/config/creation.ts";
import {parseDraft,readStoredDraft} from "../packages/config/creation-draft.ts";
test("ARK: Name und Plätze aus älterem Entwurf übernehmen",()=>{
  const draft=readStoredDraft("ark-se",managedConfigSpecs("ark-se")[0].options,{name:"Test",values:{"ServerSettings.ServerName":"Hafen","ServerSettings.MaxPlayers":"17"}});
  assert.deepEqual(draft.values,{"SessionSettings.SessionName":"Hafen","/Script/Engine.GameSession.MaxPlayers":"17"});
});
test("Windrose: alten Einladungscode beim Fortsetzen auslassen, neue Klartextentwürfe ablehnen",()=>{
  const specs=managedConfigSpecs("windrose"),options=specs[0].options,key="ServerDescription_Persistent.InviteCode";
  const input={name:"Hafen",values:{[key]:"Example123","ServerDescription_Persistent.MaxPlayerCount":"6"}};
  const restored=readStoredDraft("windrose",options,input);
  assert.deepEqual(restored.enabled,[key]);
  assert.deepEqual(restored.values,{"ServerDescription_Persistent.MaxPlayerCount":"6"});
  assert.throws(()=>parseDraft("windrose",options,input));
  for(const code of ["abc","12345!","x".repeat(33)])assert.throws(()=>creationChanges("windrose",specs,{[key]:code}));
});

test("open.mp: Spielerlimit in Entwurf und Installation",()=>{
  const specs=managedConfigSpecs("openmp"),options=specs[0].options;
  for(const slots of [1,32,1000]){
    const draft=parseDraft("openmp",options,{name:"Test",slots,enabled:["password"]});
    assert.equal(draft.slots,slots);
    assert.equal(creationChanges("openmp",specs,{max_players:String(slots)}).get("config.json")?.max_players,String(slots));
  }
  for(const slots of [0,1.5,1001]){
    assert.throws(()=>parseDraft("openmp",options,{name:"Test",slots}));
    assert.throws(()=>creationChanges("openmp",specs,{max_players:String(slots)}));
  }
});

test("Entwürfe: alle Zugänge speichern nur den Schalter, nie das Geheimnis",()=>{
  for(const kind of MANAGED_KINDS){
    const options=managedConfigSpecs(kind).flatMap(s=>s.options);
    for(const option of options.filter(o=>o.type==="password")){
      const key=optionId(option),draft={name:"Test",enabled:[key]};
      assert.deepEqual(parseDraft(kind,options,draft).enabled,[key]);
      assert.throws(()=>parseDraft(kind,options,{...draft,values:{[key]:"DontStore123"}}));
      assert.throws(()=>creationChanges(kind,managedConfigSpecs(kind),{[key]:"change-me"}));
    }
    assert.throws(()=>parseDraft(kind,options,{name:"Test",token:"test"}));
    assert.throws(()=>parseDraft(kind,options,{name:"Test",values:{unknown:"test"}}));
  }
});
test("Kit-Zugang unterscheidet ausgeschalteten Schutz und eigenes Passwort",()=>{
  for(const kind of ["tf2","garrys-mod","dayz","arma-3","ark-survival-ascended","dont-starve-together"] as const){
    const specs=managedConfigSpecs(kind);
    const file=specs.find(s=>s.options.some(o=>optionId(o)==="JoinPassword"))!;
    assert.equal(creationChanges(kind,specs,{}).get(file.path)?.JoinPassword,"");
    assert.equal(creationChanges(kind,specs,{JoinPassword:"Demo123"}).get(file.path)?.JoinPassword,"Demo123");
  }
});
import {optionId,applyConfigChanges,configValues} from "../packages/config/managed.ts";

test("Erstellung: jede Vorlagenoption wird genau ihrer Datei zugeordnet",()=>{
  for(const kind of MANAGED_KINDS){
    const specs=managedConfigSpecs(kind);
    if(kind==="minecraft"||kind==="fivem")continue;
    assert.ok(specs.some(s=>s.options.length),kind);
    const keys=new Set<string>();
    for(const spec of specs)for(const o of spec.options){
      const key=optionId(o);
      assert.ok(!keys.has(key),kind+":"+key);
      keys.add(key);
      if(key==="ServerDescription_Persistent.IsPasswordProtected")continue;
      const value=o.type==="boolean"?"false":o.type==="choice"?o.values[0]:o.type==="number"||o.type==="integer"?String(o.min??0):o.type==="password"?"Demo123":"A";
      const values:Record<string,string>=kind==="valheim"?{password:"Demo123"}:{};
      values[key]=value;
      if(kind==="palworld"&&key==="RandomizerSeed")values.RandomizerType="Region";
      if(kind==="seven-days-to-die"&&key.startsWith("WorldGen"))values.GameWorld="RWG";
      const result=creationChanges(kind,specs,values);
      assert.equal(result.get(spec.path)?.[key],value,kind+":"+key);
    }
  }
});
test("Erstellung: Passwortschalter, Grenzen und verschachtelte Werte",()=>{
  const pal=managedConfigSpecs("palworld");
  assert.throws(()=>creationChanges("palworld",pal,{RandomizerSeed:"123"}));
  assert.throws(()=>creationChanges("palworld",pal,{bCharacterRecreateInHardcore:"true"}));
  assert.throws(()=>creationChanges("palworld",pal,{VoiceChatMaxVolumeDistance:"200",VoiceChatZeroVolumeDistance:"50"}));
  const wind=managedConfigSpecs("windrose"),flag="ServerDescription_Persistent.IsPasswordProtected";
  assert.equal(creationChanges("windrose",wind,{}).get(wind[0].path)?.[flag],"false");
  assert.equal(creationChanges("windrose",wind,{"ServerDescription_Persistent.Password":"Demo123"}).get(wind[0].path)?.[flag],"true");
  for(const password of ["","1234","change-me"])assert.throws(()=>creationChanges("valheim",managedConfigSpecs("valheim"),{password}));
  const specs=managedConfigSpecs("enshrouded");
  assert.throws(()=>creationChanges("enshrouded",specs,{slotCount:"17"}));
  assert.throws(()=>creationChanges("enshrouded",specs,{unknown:"true"}));
  const key="userGroups.name=Friend.password",spec=specs[0];
  const changes=creationChanges("enshrouded",specs,{[key]:"Demo123",enableTextChat:"false"}).get(spec.path)!;
  const json=applyConfigChanges("json",'{"userGroups":[{"name":"Friend"},{"name":"Admin"},{"name":"Guest"}]}',spec.options,changes);
  assert.ok(JSON.parse(json).userGroups[1].password.length>=16);
  assert.equal(JSON.parse(json).userGroups[2].password,undefined);
  assert.equal(JSON.parse(json).enableTextChat,false);
  assert.equal(configValues("json",json,spec.options)[key],"Demo123");
});
