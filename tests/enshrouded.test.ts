import {test} from "node:test";
import assert from "node:assert/strict";
import {checkSpace} from "../packages/docker/enshrouded.ts";

test("Enshrouded: 30 GiB Mindestplatz, unlesbare Speicherwerte blockieren",()=>{
  const min=30*1024**3;
  for(const size of [NaN,Infinity,-1,0,min-1])assert.throws(()=>checkSpace(size),/30 GiB/);
  assert.doesNotThrow(()=>checkSpace(min));
});
