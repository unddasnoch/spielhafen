import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {duneArgs,duneConfig,duneToken} from "../packages/docker/dune.ts";

test("Dune: dauerhafte Daten, feste Ports und temporäre Token-Datei",()=>{
  const config=duneConfig.parse({name:"Arrakis",region:"Europe",address:"192.168.1.10",hours:24,keep:7});
  const owner=randomUUID(),args=duneArgs({...config,owner},"image");
  assert.ok(args.includes("7777-7810:7777-7810/udp")&&args.includes("31982:31982/tcp"));
  for(const path of ["data","backups","config","logs"])assert.ok(args.includes(`dune-${owner}-${path}:/${path}`));
  assert.ok(args.includes("DUNE_ACCOUNT_TOKEN_FILE=/credentials/token"));
  assert.ok(args.includes("--tmpfs")&&!args.join(" ").includes("docker.sock"));
  for(const override of [{name:"$(id)"},{region:"unknown"},{address:"127.0.0.1"},{keep:0},{hours:-1},{image:"other"}])
    assert.ok(!duneConfig.safeParse({...config,...override}).success);
  const jwt=(payload:object)=>"test."+Buffer.from(JSON.stringify(payload)).toString("base64url")+".test";
  assert.ok(!duneToken.safeParse(jwt({HostId:"test123",exp:1})).success);
  assert.ok(!duneToken.safeParse(jwt({})).success);
  assert.ok(!duneToken.safeParse(jwt({HostId:owner})).success);
  assert.ok(duneToken.safeParse(jwt({HostId:"test123"})).success);
});
