import {test} from "node:test";
import assert from "node:assert/strict";
import {gunzipSync} from "node:zlib";
import {parse} from "yaml";
import {buildTunnelBundles,checkTunnelPlan} from "../packages/setup/vps-tunnel.ts";

function unpack(archive:Buffer){
  const files=new Map<string,{text:string;mode:number}>();
  const tar=gunzipSync(archive);
  for(let offset=0;tar[offset];){
    const header=tar.subarray(offset,offset+512);
    const name=header.subarray(0,100).toString().split("\0")[0];
    const mode=parseInt(header.subarray(100,108).toString(),8);
    const size=parseInt(header.subarray(124,136).toString(),8);
    files.set(name,{text:tar.subarray(offset+512,offset+512+size).toString(),mode});
    offset+=512+Math.ceil(size/512)*512;
  }
  return files;
}
const identity={key:Buffer.from("fixture-private-key"),certificate:Buffer.from("fixture-public-certificate"),token:"a".repeat(64)};
test("Node-Tunnel: getrennte Compose-Namen, eigene Steuerports und kein Panel",()=>{
  const plan={vps:"relay.example.com",nodeSlot:4,games:[{port:7777,protocol:"tcp" as const}]};
  const bundles=buildTunnelBundles(plan,identity),vps=unpack(bundles.vps),home=unpack(bundles.home);
  const config=parse(vps.get("compose.yaml")!.text);
  assert.equal(config.name,"spielhafen-vps-node-4");
  assert.deepEqual(config.services.relay.ports,["0.0.0.0:7104:7104/tcp","0.0.0.0:7777:7777/tcp"]);
  assert.equal(vps.has("Caddyfile"),false);
  assert.match(home.get("frpc.toml")!.text,/serverPort = 7104/);
  assert.throws(()=>checkTunnelPlan({...plan,nodeSlot:17}));
  assert.throws(()=>checkTunnelPlan({...plan,panel:{domain:"panel.example.com",port:3000}}));
});

test("VPS-Pakete teilen nur Token und Zertifikat; der Panel-Port bleibt intern",()=>{
  const bundles=buildTunnelBundles({
    vps:"relay.example.com",panel:{domain:"panel.example.com",port:33100},
    games:[{port:30120,protocol:"tcp"},{port:30120,protocol:"udp"}]
  },identity);
  const vps=unpack(bundles.vps),home=unpack(bundles.home);
  assert.deepEqual(vps.get("relay.key"),{text:"fixture-private-key",mode:0o600});
  assert.equal(home.has("relay.key"),false);
  assert.equal(home.get("token")?.mode,0o600);
  assert.deepEqual(home.get("token"),vps.get("token"));
  assert.deepEqual(home.get("relay.crt"),vps.get("relay.crt"));
  assert.deepEqual(parse(vps.get("compose.yaml")!.text).services.relay.ports,[
    "0.0.0.0:7000:7000/tcp","0.0.0.0:30120:30120/tcp","0.0.0.0:30120:30120/udp"
  ]);
  assert.match(vps.get("Caddyfile")!.text,/reverse_proxy relay:7400/);
  assert.match(home.get("frpc.toml")!.text,/serverName = "spielhafen-tunnel"/);
  assert.match(home.get("frpc.toml")!.text,/localPort = 33100\nremotePort = 7400/);
  assert.equal(parse(home.get("compose.yaml")!.text).services.tunnel.network_mode,"host");
});

test("CGNAT ohne Panel veröffentlicht nur die expliziten Spielports",()=>{
  const plan={vps:"relay.example.com",games:[{port:7777,protocol:"tcp" as const}]};
  const vps=unpack(buildTunnelBundles(plan,identity).vps);
  assert.equal(vps.has("Caddyfile"),false);
  assert.deepEqual(Object.keys(parse(vps.get("compose.yaml")!.text).services),["relay"]);
  for(const port of [80,443,7000,7400,65536]){
    assert.throws(()=>checkTunnelPlan({...plan,games:[{port,protocol:"tcp"}]}),/reserviert oder ungültig/);
  }
  assert.throws(()=>checkTunnelPlan({...plan,vps:"127.0.0.1"}),/Öffentliche VPS-IPv4/);
  assert.throws(()=>checkTunnelPlan({...plan,vps:"evil.example.com\nlog.level = debug"}),/Öffentliche VPS-IPv4/);
  assert.throws(()=>checkTunnelPlan({...plan,panel:{domain:"x.test\n{",port:3000}}),/HTTPS-Zugriff/);
  assert.throws(()=>checkTunnelPlan({...plan,panel:{domain:"panel.example.com",port:7777}}),/reserviert oder ungültig/);
  assert.throws(()=>checkTunnelPlan({...plan,games:[...plan.games,...plan.games]}),/mehrfach/);
  assert.throws(()=>checkTunnelPlan({...plan,games:[]}),/Mindestens einen Spielport/);
});
