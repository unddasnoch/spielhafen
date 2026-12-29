import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {duneArgs,duneConfig,duneToken} from "../packages/docker/dune.ts";

test("Dune: dauerhafte Daten, feste Ports und temporäre Token-Datei",()=>{
  const config=duneConfig.parse({name:"Arrakis",region:"Europe",address:"192.168.1.10",hours:24,keep:7});
  const owner=randomUUID(),args=duneArgs({...config,owner},"image","network","net");
  assert.ok(args.includes("7777-7801:7777-7801/udp")&&args.includes("31982:31982/tcp"));
  for(const role of ["pg","mq-admin","mq-game","director","text-router","gateway","mock-k8s"] as const){
    const service=duneArgs({...config,owner},"image",role,"anchor");
    assert.ok(service.includes("container:anchor")&&!service.includes("-p"));
    assert.ok(service.includes(`dune-${owner}-runtime:/world/runtime`));
    for(const cmd of [args,service]){
      assert.doesNotMatch(cmd.join(" "),/privileged|docker.sock|\/lib\/modules|DUNE_JWT/);
      assert.match(cmd.join(" "),/--user 1000:1000 --cap-drop ALL --security-opt no-new-privileges/);
    }
  }
  for(const override of [{name:"$(id)"},{region:"unknown"},{address:"127.0.0.1"},{keep:0},{hours:-1},{image:"other"}])
    assert.ok(!duneConfig.safeParse({...config,...override}).success);
  const jwt=(payload:object)=>"test."+Buffer.from(JSON.stringify(payload)).toString("base64url")+".test";
  assert.ok(!duneToken.safeParse(jwt({HostId:"test123",exp:1})).success);
  assert.ok(!duneToken.safeParse(jwt({})).success);
  assert.ok(!duneToken.safeParse(jwt({HostId:owner})).success);
  assert.ok(duneToken.safeParse(jwt({HostId:"test123"})).success);
});
