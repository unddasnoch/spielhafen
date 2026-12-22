import {test} from "node:test";
import assert from "node:assert/strict";
import {checkSpace} from "../packages/docker/enshrouded.ts";

test("CS2: bei unbekanntem Platz oder weniger als 100 GiB stoppen",()=>{
  const min=100*1024**3;
  for(const size of [NaN,Infinity,-1,0,min-1])assert.throws(()=>checkSpace(size,"cs2"),/100 GiB/);
  assert.doesNotThrow(()=>checkSpace(min,"cs2"));
});

test("Enshrouded: 30 GiB Mindestplatz, unlesbare Speicherwerte blockieren",()=>{
  const min=30*1024**3;
  for(const size of [NaN,Infinity,-1,0,min-1])assert.throws(()=>checkSpace(size),/30 GiB/);
  assert.doesNotThrow(()=>checkSpace(min));
});
