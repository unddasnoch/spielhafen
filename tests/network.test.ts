import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:net";
import {createSocket} from "node:dgram";
import {bindAddress,gameHostIp,isWildcardBind,parseDockerPortOutput,portFree,portMapping,privateIp} from "../packages/docker/network.ts";
test("NAS: Spieladresse unabhängig vom WebUI-Port",()=>{
  assert.equal(gameHostIp("","192.168.1.50:3100"),"192.168.1.50");
  assert.equal(gameHostIp("10.0.0.2","192.168.1.50:3100"),"10.0.0.2");
  assert.equal(gameHostIp("example.org:443","0.0.0.0","127.0.0.1"),undefined);
});

test("Netzwerkbindung: Standard nur lokal, LAN explizit auf IPv4-Wildcard",()=>{
  assert.equal(bindAddress(undefined),"127.0.0.1");
  assert.equal(portMapping(25570,25565,"tcp"),"127.0.0.1:25570:25565/tcp");
  assert.equal(portMapping(27015,27015,"udp","network"),"0.0.0.0:27015:27015/udp");
  assert.equal(portMapping(25565,25565,"tcp","network","game"),"0.0.0.0:25565:25565/tcp");
  assert.equal(portMapping(25575,25575,"tcp","network","rcon"),"127.0.0.1:25575:25575/tcp");
  assert.equal(portMapping(25565,25565,"tcp","playit","game"),"0.0.0.0:25565:25565/tcp");
  assert.equal(portMapping(25575,25575,"tcp","playit","rcon"),"127.0.0.1:25575:25575/tcp");
  for(const port of [0,-1,65536,1.5])assert.throws(()=>portMapping(port,25565,"tcp"),/Spielport/);
});

test("Netzwerkbindung: IPv4/TCP- und UDP-Portbelegung erkennen",async t=>{
  const tcp=createServer();
  await new Promise<void>(resolve=>tcp.listen(0,"0.0.0.0",resolve));
  const tp=(tcp.address() as any).port;
  t.after(()=>new Promise<void>(resolve=>tcp.close(()=>resolve())));
  assert.equal(await portFree(tp,"tcp"),false);
  assert.equal(await portFree(0,"tcp"),false);
  const udp=createSocket("udp4");
  await new Promise<void>(resolve=>udp.bind(0,"0.0.0.0",resolve));
  const up=udp.address().port;
  t.after(()=>{try{udp.close();}catch{}});
  assert.equal(await portFree(up,"udp"),false);
  assert.equal(await portFree(0,"udp"),false);
});

test("Docker-Portausgabe: alte und neue Schreibweise samt IPv6-Wildcard lesen",()=>{
  const legacy=["127.0.0.1:25565->25565/tcp","0.0.0.0:27015->27015/udp","[::]:27015->27015/udp","", "kein-port"].join("\n");
  assert.deepEqual(parseDockerPortOutput(legacy),[
    {hostIp:"127.0.0.1",hostPort:25565,containerPort:25565,protocol:"tcp"},
    {hostIp:"0.0.0.0",hostPort:27015,containerPort:27015,protocol:"udp"},
    {hostIp:"::",hostPort:27015,containerPort:27015,protocol:"udp"},
  ]);
  const current=["80/tcp -> 127.0.0.1:31961","81/udp -> 0.0.0.0:31962","81/udp -> [::]:31962"].join("\r\n");
  assert.deepEqual(parseDockerPortOutput(current),[
    {hostIp:"127.0.0.1",hostPort:31961,containerPort:80,protocol:"tcp"},
    {hostIp:"0.0.0.0",hostPort:31962,containerPort:81,protocol:"udp"},
    {hostIp:"::",hostPort:31962,containerPort:81,protocol:"udp"},
  ]);
  assert.deepEqual(parseDockerPortOutput(""),[]);
  assert.equal(isWildcardBind("0.0.0.0"),true);
  assert.equal(isWildcardBind("::"),true);
  assert.equal(isWildcardBind("127.0.0.1"),false);
  assert.equal(isWildcardBind("192.168.1.5"),false);
});

test("LAN-Hinweise: nur private IPv4-Adressen anzeigen",()=>{
  for(const ip of ["10.1.2.3","192.168.1.99","172.16.0.1","172.31.255.254"])assert.equal(privateIp(ip),true);
  for(const ip of ["127.0.0.1","169.254.1.1","172.32.0.1","8.8.8.8","bad"])assert.equal(privateIp(ip),false);
});
