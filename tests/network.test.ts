import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:net";
import {createSocket} from "node:dgram";
import {bindAddress,portFree,portMapping,privateIp} from "../packages/docker/network.ts";

test("Netzwerkbindung: Standard nur lokal, LAN explizit auf IPv4-Wildcard",()=>{
  assert.equal(bindAddress(undefined),"127.0.0.1");
  assert.equal(portMapping(25570,25565,"tcp"),"127.0.0.1:25570:25565/tcp");
  assert.equal(portMapping(27015,27015,"udp","network"),"0.0.0.0:27015:27015/udp");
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

test("LAN-Hinweise: nur private IPv4-Adressen anzeigen",()=>{
  for(const ip of ["10.1.2.3","192.168.1.99","172.16.0.1","172.31.255.254"])assert.equal(privateIp(ip),true);
  for(const ip of ["127.0.0.1","169.254.1.1","172.32.0.1","8.8.8.8","bad"])assert.equal(privateIp(ip),false);
});
