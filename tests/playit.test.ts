import {test} from "node:test";
import assert from "node:assert/strict";
import {playitAddresses,playitData,claimStatus,exchangeClaim,publishGame} from "../packages/setup/playit.ts";

const target={port:25565,protocol:"tcp"};
const tunnel={port_type:"tcp" as const,port_count:1,display_address:"demo.example:11222",
  agent_config:{fields:[{name:"local_ip",value:"127.0.0.1"},{name:"local_port",value:"25565"}]}};
const snapshot={agent_id:"00000000-0000-4000-8000-000000000001",tunnels:[tunnel],pending:[]};
test("playit: Freigabe, Agentenprüfung und automatischer Minecraft-Tunnel",async t=>{
  const managed={...snapshot,permissions:{is_self_managed:true},tunnels:[]};
  let created=0;
  t.mock.method(globalThis,"fetch",async(url:string,init:RequestInit)=>{
    const body=JSON.parse(String(init.body)),path=new URL(url).pathname;
    assert.equal(init.redirect,"error");
    const auth=new Headers(init.headers).get("Authorization");
    assert.equal(auth,path.startsWith("/claim/")?null:"Agent-Key example-secret");
    const ok=(data:unknown)=>Response.json({status:"success",data});
    if(path==="/claim/setup"){assert.equal(body.agent_type,"self-managed");return ok("UserAccepted");}
    if(path==="/claim/exchange")return ok({secret_key:"example-secret"});
    if(path==="/v1/agents/rundata")return ok(managed);
    assert.equal(path,"/tunnels/create");
    assert.equal(body.tunnel_type,"minecraft-java");
    assert.equal(body.port_count,1);
    assert.deepEqual(body.origin.data,{agent_id:snapshot.agent_id,local_ip:"127.0.0.1",local_port:25565});
    created++;return ok({id:"test"});
  });
  assert.equal(await claimStatus("example"),"UserAccepted");
  const linked=await exchangeClaim("example");
  assert.equal(linked.id,snapshot.agent_id);
  for(const s of [snapshot,{...managed,pending:[{}]},{...managed,tunnels:[tunnel]}])
    await assert.rejects(publishGame(linked.secret,s,target,"minecraft"));
  await publishGame(linked.secret,managed,target,"minecraft");
  assert.equal(created,1);
});
test("playit: Nur passende aktive Spielziele, Protokolle und Portbereiche übernehmen",()=>{
  assert.deepEqual(playitAddresses(snapshot,target,[]),["demo.example:11222"]);
  assert.deepEqual(playitAddresses(snapshot,{...target,protocol:"udp"},[]),[]);
  assert.deepEqual(playitAddresses(snapshot,{...target,port:25566},[]),[]);
  assert.deepEqual(playitAddresses({...snapshot,tunnels:[{...tunnel,port_count:2,port_type:"both"}]},{port:25566,protocol:"udp"},[]),["demo.example:11223"]);
  for(const entry of [{...tunnel,disabled_reason:"inactive"},{...tunnel,display_address:"https://bad.example"},{...tunnel,agent_config:{fields:[{name:"local_ip",value:"192.168.0.44"},tunnel.agent_config.fields[1]]}}])
    assert.deepEqual(playitAddresses({...snapshot,tunnels:[entry]},target,[]),[]);
});
test("playit: Agent-Aufruf ohne Weiterleitung und einzelner bestätigter Port",async t=>{
  const requests:string[]=[];
  t.mock.method(globalThis,"fetch",async(url:string,init:RequestInit)=>{
    requests.push(url);
    assert.equal(init.redirect,"error");
    assert.equal(new Headers(init.headers).get("Authorization"),"Agent-Key test-example");
    assert.equal(init.body,"{}");
    return Response.json({status:"success",data:{...snapshot,tunnels:[]}});
  });
  const data=await playitData("test-example");
  assert.deepEqual(data.tunnels,[]);
  assert.deepEqual(requests,["https://api.playit.gg/v1/agents/rundata"]);
});
