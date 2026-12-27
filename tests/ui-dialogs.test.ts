import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

test("Keine nativen Browser-Bestätigungen im Panel",()=>{
  for(const file of readdirSync("apps/panel/web").filter(name=>/\.(ts|tsx)$/.test(name))){
    const source=readFileSync(`apps/panel/web/${file}`,"utf8");
    assert.doesNotMatch(source,/window\.(?:confirm|prompt|alert)\s*\(/,file);
    assert.doesNotMatch(source,/\bconfirmAction\b/,file);
  }
});

test("Zentraler Bestätigungsdialog ist eingebunden, fokussiert und übersetzt",()=>{
  const main=readFileSync("apps/panel/web/main.tsx","utf8");
  assert.match(main,/<ConfirmHost\s*\/>/);
  const confirm=readFileSync("apps/panel/web/confirm.tsx","utf8");
  assert.match(confirm,/export function confirmDialog\(/);
  assert.match(confirm,/showModal\(\)/);
  assert.match(confirm,/onCancel=/);
  assert.match(confirm,/autoFocus onClick=\{\(\)=>finish\(false\)\}/);
  assert.match(confirm,/tone==="danger"\?"danger":tone==="kick"\?"moderation-kick":""/);
  const messages=JSON.parse(readFileSync("apps/panel/web/english.json","utf8"));
  assert.equal(messages["BESTÄTIGUNG"],"CONFIRMATION");
  assert.equal(messages["Bestätigen"],"Confirm");
  assert.equal(messages["Spieler kicken?"],"Kick player?");
  assert.equal(messages["Spieler bannen?"],"Ban player?");
  assert.equal(messages["Kein Grund angegeben."],"No reason provided.");
});
