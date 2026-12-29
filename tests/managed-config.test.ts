import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseTemplate} from "../packages/templates/index.ts";
import {applyConfigChanges,configValues} from "../packages/config/managed.ts";

const enshrouded=parseTemplate(readFileSync("templates/enshrouded.yaml","utf8"));
const cs2=parseTemplate(readFileSync("templates/cs2.yaml","utf8"));

test("Enshrouded: JSON-Editor ändert nur freigegebene Felder und erhält Passwort",()=>{
  const spec=enshrouded.configs[0];
  const raw=JSON.stringify({name:"Alt",password:"geheim",slotCount:8,enableVoiceChat:false,enableTextChat:true,voiceChatMode:"Proximity",gameSettingsPreset:"Default",saveDirectory:"./savegame",extra:{x:1}},null,2);
  const values=configValues("json",raw,spec.options);
  assert.equal(values.name,"Alt");assert.equal(values.slotCount,"8");assert.equal(values.enableVoiceChat,"false");
  assert.equal(values.password,undefined);
  const next=applyConfigChanges("json",raw,spec.options,{name:"Neu",slotCount:"16",enableVoiceChat:"true",voiceChatMode:"Global",gameSettingsPreset:"Hard"});
  const parsed=JSON.parse(next);
  assert.equal(parsed.name,"Neu");assert.equal(parsed.slotCount,16);assert.equal(parsed.enableVoiceChat,true);assert.equal(parsed.voiceChatMode,"Global");
  assert.equal(parsed.password,"geheim");assert.deepEqual(parsed.extra,{x:1});
  assert.throws(()=>applyConfigChanges("json",raw,spec.options,{slotCount:"17"}),/Zahl zwischen/);
  assert.throws(()=>applyConfigChanges("json",raw,spec.options,{password:"x"}),/Nicht freigegebene/);
  assert.throws(()=>applyConfigChanges("json",raw,spec.options,{name:"a\nb"}),/Steuerzeichen/);
});

test("Enshrouded: Gruppenpasswörter werden über den Gruppennamen geändert",()=>{
  const spec=enshrouded.configs[0];
  const options=[{key:["userGroups","name=Admin","password"],type:"password",maxLength:64,label:{de:"Admin"}}] as any;
  const raw=JSON.stringify({userGroups:[
    {name:"Admin",password:"alt",reservedSlots:1},
    {name:"Friend",password:"freund"},
  ]});
  assert.equal(configValues("json",raw,options)["userGroups.name=Admin.password"],"alt");
  const next=applyConfigChanges("json",raw,options,{"userGroups.name=Admin.password":"neu"});
  const doc=JSON.parse(next);
  assert.equal(doc.userGroups[0].password,"neu");
  assert.equal(doc.userGroups[0].reservedSlots,1);
  assert.equal(doc.userGroups[1].password,"freund");
  assert.throws(()=>applyConfigChanges("json",raw,options,{"userGroups.name=Missing.password":"neu"}));
});

test("CS2: Source-Cvar-Editor erhält Kommentare und unbekannte Zeilen",()=>{
  const spec=cs2.configs[0];
  const raw=['// Kopf','hostname "Mein Server"','sv_lan 0 // nur lokal','mp_maxrounds 24','bot_quota 0',''].join("\n");
  const values=configValues("source",raw,spec.options);
  assert.equal(values.hostname,"Mein Server");assert.equal(values.sv_lan,"false");assert.equal(values.mp_maxrounds,"24");assert.equal(values.mp_autoteambalance,undefined);
  const next=applyConfigChanges("source",raw,spec.options,{hostname:'Neu "Test"',sv_lan:"true",mp_autoteambalance:"true",mp_limitteams:"4"});
  assert.match(next,/^\/\/ Kopf$/m);
  assert.match(next,/^hostname "Neu \\"Test\\""$/m);
  assert.match(next,/^sv_lan 1$/m);
  assert.match(next,/^mp_maxrounds 24$/m);
  assert.match(next,/^bot_quota 0$/m);
  assert.match(next,/^mp_autoteambalance 1$/m);
  assert.match(next,/^mp_limitteams 4$/m);
  assert.deepEqual(configValues("source",next,spec.options),{hostname:'Neu "Test"',sv_lan:"true",mp_maxrounds:"24",bot_quota:"0",mp_autoteambalance:"true",mp_limitteams:"4"});
  assert.throws(()=>applyConfigChanges("source",raw,spec.options,{mp_maxrounds:"61"}),/Zahl zwischen/);
  assert.throws(()=>applyConfigChanges("source","hostname \"A\"\nhostname \"B\"\n",spec.options,{}),/Mehrdeutige/);
  assert.throws(()=>applyConfigChanges("source",raw,spec.options,{rcon_password:"x"}),/Nicht freigegebene/);
});

test("Vorlagen: Textoption und Source-Format werden geprüft",()=>{
  assert.equal(enshrouded.configs[0].options.find(o=>o.type==="text")?.type,"text");
  assert.equal(cs2.configs[0].format,"source");
  const base=JSON.parse(JSON.stringify(cs2));
  base.configs[0].options[0]={key:["hostname"],type:"text",label:{de:"Name"}};
  assert.throws(()=>parseTemplate(JSON.stringify(base)));
  const multi=JSON.parse(JSON.stringify(cs2));
  multi.configs[0].options[0].key=["a","b"];
  assert.throws(()=>parseTemplate(JSON.stringify(multi)));
});
