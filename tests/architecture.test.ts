import {test} from "node:test";
import assert from "node:assert/strict";
import {isX86_64,normalizeArchitecture} from "../packages/docker/architecture.ts";

test("Docker- und Podman-Architekturen werden vereinheitlicht",()=>{
  for(const value of ["x86_64","amd64","x64"," AMD64 "]) {
    assert.equal(normalizeArchitecture(value),"x86_64");
    assert.equal(isX86_64(value),true);
  }
  assert.equal(isX86_64("arm64"),false);
});
