import {test} from "node:test";
import assert from "node:assert/strict";
import {steamProgress} from "../packages/docker/progress.ts";

test("SteamCMD: Fortschritt über 4 GiB und Phasen korrekt auswerten",()=>{
  assert.deepEqual(steamProgress("\x1b[0m Update state (0x61) downloading, progress: 95.42 (67886592610 / 71146539492)"),
    {phase:"Download",percent:95.42,done:67886592610,total:71146539492});
  assert.equal(steamProgress("Update state (0x81) verifying update, progress: 0.00 (0 / 300)")?.phase,"Dateien prüfen");
});
test("SteamCMD: keine Rohmeldungen oder ungültigen Zähler übernehmen",()=>{
  for(const s of ["","login","Update state (0x61) downloading, progress: 105 (1 / 1)",
    "Update state (0x61) downloading, progress: 0 (0 / 0)","Update state (0x61) downloading, progress: 80 (20 / 10)"])
    assert.equal(steamProgress(s),undefined);
  assert.equal(steamProgress("Update state (0x1) private text, progress: 50 (1 / 2)")?.phase,"SteamCMD");
});
