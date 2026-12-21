import {test} from "node:test";
import assert from "node:assert/strict";
import {properties} from "../packages/config/properties.ts";

test("Kommentare, unbekannte Optionen, Unicode und Zeilenenden bleiben erhalten",()=>{
  const raw="# Eigene Notiz\r\nx-test=ä\r\nmotd : Alt\r\nmax-players=20\r\n";
  const next=properties(raw,{"max-players":"16",motd:"Grüße = eins\\zwei"});
  assert.ok(next.text.startsWith("# Eigene Notiz\r\nx-test=ä\r\nmotd : "));
  assert.ok(next.text.endsWith("max-players=16\r\n"));
  assert.equal(properties(next.text).values.motd,"Grüße = eins\\zwei");
});
test("Fortsetzungen fremder Schlüssel bleiben unangetastet",()=>{
  const raw="custom=value\\\nmax-players=5\nmax-players=10\n";
  assert.equal(properties(raw,{"max-players":"9"}).text,raw.replace("10","9"));
});
test("Doppelte, interne und unzulässige Änderungen scheitern",()=>{
  assert.throws(()=>properties("motd=a\nmotd=b"));
  const s="motd=test\nmax-players=10\ndifficulty=easy\nwhite-list=true\n";
  for(const [k,v] of [["motd","\nstop"],["online-mode","false"],["max-players","-1"],["difficulty","bad"],["white-list","yes"],["__proto__","true"]])
    assert.throws(()=>properties(s,{[k]:v}));
});
