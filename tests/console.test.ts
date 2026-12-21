import {test} from "node:test";
import assert from "node:assert/strict";
import {consoleLine} from "../packages/docker/paper.ts";

test("Konsole: nur die Spielkonsole erhält eine einzelne Zeile",()=>{
  assert.equal(consoleLine("  /list  "),"list\n");
  assert.equal(consoleLine('say $HOME & "Hallo"; test'), 'say $HOME & "Hallo"; test\n');
  for(const s of [""," / ","list\nstop","help\r","say \0","a\u2028b","a\u001bb","ü".repeat(1025)])
    assert.throws(()=>consoleLine(s));
});
