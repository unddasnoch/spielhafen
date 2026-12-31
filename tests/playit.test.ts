import {test} from "node:test";
import assert from "node:assert/strict";
import {playitAddresses,playitData,createPlayitTunnel} from "../packages/setup/playit.ts";

const target={port:25565,protocol:"tcp"};
const tunnel={port_type:"tcp" as const,port_count:1,display_address:"demo.example:11222",
  agent_config:{fields:[{name:"local_ip",value:"127.0.0.1"},{name:"local_port",value:"25565"}]}};
const snapshot={agent_id:"00000000-0000-4000-8000-000000000001",tunnels:[tunnel],pending:[]};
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
    if(url.endsWith("/create")){
      const body=JSON.parse(String(init.body));
      assert.deepEqual(body.ports,{type:"custom-tcp",details:1});
      assert.equal(body.origin.data.agent_id,snapshot.agent_id);
      assert.deepEqual(body.origin.data.config,tunnel.agent_config);
    }
    return Response.json({status:"success",data:{...snapshot,tunnels:[]}});
  });
  const data=await playitData("test-example");
  await createPlayitTunnel("test-example",data,target);
  await assert.rejects(createPlayitTunnel("test-example",{...data,pending:[{}]},target));
  assert.deepEqual(requests,["https://api.playit.gg/v1/agents/rundata","https://api.playit.gg/v1/tunnels/create"]);
});
