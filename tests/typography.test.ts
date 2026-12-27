import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(path:string)=>readFileSync(path,"utf8");

test("Typografie: zentrale Tokens, keine rohen Schriftgrößen oder Zwischengewichte",()=>{
  const css=source("apps/panel/web/style.css");
  for(const token of ["--text-xs","--text-sm","--text-caption","--text-body","--text-lead","--text-h4","--text-h3","--text-dialog","--text-h2","--text-h1","--weight-regular","--weight-medium","--weight-semibold","--weight-bold","--weight-heavy"]){
    assert.match(css,new RegExp(`${token}:`),token);
  }
  const withoutRoot=css.replace(/:root\{[\s\S]*?\}/,"");
  const rawSizes=[...withoutRoot.matchAll(/font-size:\s*([^;}]+)/g)].map(match=>match[1].trim()).filter(value=>value!=="inherit"&&!/^var\(--text-[a-z0-9-]+\)(!important)?$/.test(value));
  assert.deepEqual(rawSizes,[],"font-size muss überall var(--text-*) nutzen");
  const rawWeights=[...withoutRoot.matchAll(/font-weight:\s*([^;}]+)/g)].map(match=>match[1].trim()).filter(value=>value!=="inherit"&&!/^var\(--weight-[a-z]+\)$/.test(value));
  assert.deepEqual(rawWeights,[],"font-weight muss überall var(--weight-*) nutzen");
  assert.doesNotMatch(css,/font:\s*\d/,"font-Shorthand darf keine rohen Pixelgrößen enthalten");
});

test("Typografie: Beschreibungen nutzen dieselbe Größe, Kartenüberschriften eine Ebene",()=>{
  const css=source("apps/panel/web/style.css");
  assert.match(css,/\.setting-note,\.resource-note,\.heap-container-preview small[\s\S]*?font-size:var\(--text-body\)/);
  assert.match(css,/\.setting-card>header h3,\.cards h3[\s\S]*?font-size:var\(--text-h3\)/);
  assert.match(css,/h1\{font-size:var\(--text-h1\)/);
  assert.match(css,/h2\{font-size:var\(--text-h2\)/);
});

test("Minecraft und Bedrock: alle Loader nutzen HeapField, Bedrock die normale RAM-Karte",()=>{
  assert.match(source("apps/panel/web/server.tsx"),/<HeapField\b/,"Minecraft-Detailseite nutzt HeapField");
  assert.match(source("apps/panel/web/main.tsx"),/<HeapField\b/,"Minecraft-Einrichtung nutzt HeapField");
  assert.match(source("apps/panel/web/direct-game.tsx"),/<ResourceFields\b/,"Bedrock/Direct-Spiele nutzen ResourceFields");
  for(const file of ["steam-game.tsx","fivem.tsx","openmp.tsx","terraria.tsx","enshrouded.tsx","venice.tsx"]){
    assert.match(source(`apps/panel/web/${file}`),/<ResourceFields\b/,file);
  }
  assert.doesNotMatch(source("apps/panel/web/resources.tsx"),/memoryOnly/,"keine separate Container-RAM-Karte für Minecraft");
  assert.doesNotMatch(source("apps/panel/web/server.tsx"),/resource-advanced|RamInput|memoryOnly/,"keine alte/doppelte RAM-Steuerung");
});
