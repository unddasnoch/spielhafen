import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseTemplate} from "../packages/templates/index.ts";
import {applyConfigChanges,configValues} from "../packages/config/managed.ts";
import {GAME_IDS} from "../packages/docker/steam-games.ts";

test("Jeder SteamCMD-Titel hat mindestens eine freigegebene Konfigurationsdatei",()=>{
  for(const id of GAME_IDS){
    const t=parseTemplate(readFileSync(`templates/${id}.yaml`,"utf8"));
    assert.ok(t.configs.length>0,`${id} hat keine Konfiguration`);
    assert.ok(t.configs.every(c=>c.options.length>0),`${id} hat einen Editor ohne Optionen`);
  }
});

test("7 Days to Die: XML-Properties ändern nur freigegebene Werte",()=>{
  const t=parseTemplate(readFileSync("templates/seven-days-to-die.yaml","utf8"));
  const spec=t.configs[0];
  const raw=`<ServerSettings>\n  <!-- Kopf -->\n  <property name="ServerName" value="Alt &amp; Test" />\n  <property name="ServerMaxPlayerCount" value="8" />\n  <property name="ServerVisibility" value="2" />\n  <property name="GameWorld" value="Navezgane" />\n  <property name="EACEnabled" value="true" />\n  <property name="Unknown" value="bleibt" />\n</ServerSettings>\n`;
  assert.equal(configValues(spec.format,raw,spec.options).ServerName,"Alt & Test");
  const next=applyConfigChanges(spec.format,raw,spec.options,{ServerName:'Neu "Welt" & Co',ServerMaxPlayerCount:"16",EACEnabled:"false"});
  assert.match(next,/value="Neu &quot;Welt&quot; &amp; Co"/);
  assert.match(next,/ServerMaxPlayerCount" value="16"/);
  assert.match(next,/EACEnabled" value="false"/);
  assert.match(next,/ServerVisibility" value="2"/);
  assert.match(next,/Unknown" value="bleibt"/);
  assert.match(next,/<!-- Kopf -->/);
  assert.equal(configValues(spec.format,next,spec.options).ServerName,'Neu "Welt" & Co');
});

test("Unturned: Commands.dat Zeilen lesen und schreiben",()=>{
  const t=parseTemplate(readFileSync("templates/unturned.yaml","utf8"));
  const spec=t.configs[0];
  const raw="// Kopf\nName Alter Server\nMap PEI\nMaxPlayers 8\nPerspective Both\nGSLT bleibt\n";
  const values=configValues(spec.format,raw,spec.options);
  assert.equal(values.Name,"Alter Server");assert.equal(values.MaxPlayers,"8");
  const next=applyConfigChanges(spec.format,raw,spec.options,{Name:"Neuer Server",MaxPlayers:"16",Perspective:"FirstPerson"});
  assert.match(next,/^Name Neuer Server$/m);
  assert.match(next,/^MaxPlayers 16$/m);
  assert.match(next,/^Perspective FirstPerson$/m);
  assert.match(next,/^GSLT bleibt$/m);
  assert.match(next,/^\/\/ Kopf$/m);
});

test("Properties und INI: bestehende Werte, Kommentare und fremde Schlüssel bleiben erhalten",()=>{
  const valheim=parseTemplate(readFileSync("templates/valheim.yaml","utf8")).configs[0];
  const props='# Valheim\nname=Alt\nworld=Dedicated\npassword=geheim\npublic=true\nfremd=bleibt\n';
  assert.equal(configValues("properties",props,valheim.options).name,"Alt");
  const pnext=applyConfigChanges("properties",props,valheim.options,{name:"Neu",public:"false"});
  assert.match(pnext,/^name=Neu$/m);assert.match(pnext,/^public=false$/m);assert.match(pnext,/^password=geheim$/m);assert.match(pnext,/^fremd=bleibt$/m);

  const ark=parseTemplate(readFileSync("templates/ark-se.yaml","utf8")).configs[0];
  const ini='[SessionSettings]\nSessionName=Alt\n[/Script/Engine.GameSession]\nMaxPlayers=10\n[ServerSettings]\nUnknown=1\n[Other]\nMaxPlayers=99\n';
  assert.equal(configValues("ini",ini,ark.options)["/Script/Engine.GameSession.MaxPlayers"],"10");
  const inext=applyConfigChanges("ini",ini,ark.options,{"SessionSettings.SessionName":"Neu","/Script/Engine.GameSession.MaxPlayers":"20","ServerSettings.XPMultiplier":"2.5"});
  assert.match(inext,/\[SessionSettings\]\nSessionName=Neu\n\[\/Script\/Engine.GameSession\]\nMaxPlayers=20/);
  assert.match(inext,/\[ServerSettings\]\nUnknown=1\nXPMultiplier=2\.5\n\[Other\]/);
  assert.throws(()=>applyConfigChanges("ini",ini,ark.options,{"ServerSettings.DifficultyOffset":"2"}));
  assert.match(inext,/\[Other\]\nMaxPlayers=99/);
  assert.match(inext,/Unknown=1/);
});
