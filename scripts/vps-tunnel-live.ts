import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdir,mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {promisify} from "node:util";
import {buildTunnelBundles,CADDY_IMAGE,FRPC_IMAGE,FRPS_IMAGE,makeTunnelIdentity} from "../packages/setup/vps-tunnel.ts";

const exec=promisify(execFile);
const docker=async(...args:string[])=>(await exec("docker",args,{timeout:30000,windowsHide:true})).stdout.trim();
const root=await mkdtemp(join(tmpdir(),"spielhafen-tunnel-test-"));
const id=randomUUID();
const label=`spielhafen.tunnel-test=${id}`;
const newNetwork=`spielhafen-tunnel-test-${id}`;
const containers:string[]=[];
let network=false;

async function extract(name:string,bundle:Buffer){
  const archive=join(root,name+".tar.gz"),directory=join(root,name);
  await mkdir(directory);
  await writeFile(archive,bundle,{mode:0o600});
  await exec("tar",["-xzf",archive,"-C",directory],{windowsHide:true});
  return directory;
}
function mount(source:string,target:string){
  return `type=bind,source=${source},target=${target},readonly`;
}
function rejectedFor(reason:RegExp){
  return (error:unknown)=>{
    const processError=error as {code?:number;stdout?:string;stderr?:string};
    return processError.code===1&&reason.test(`${processError.stdout??""}\n${processError.stderr??""}`);
  };
}
async function run(network:string,args:string[],image:string,...command:string[]){
  const container=await docker("run","-d","--pull=never","--label",label,"--network",network,...args,image,...command);
  containers.push(container);
  return container;
}
async function eventually(fn:()=>Promise<string>,expected:string){
  let last="";
  for(let retry=0;retry<30;retry++){
    try{last=await fn();if(last===expected)return;}
    catch(error){last=String((error as {stderr?:string;code?:number}).stderr||`Probe fehlgeschlagen (Exit ${(error as {code?:number}).code??"?"}).`).slice(0,600);}
    await delay(400);
  }
  assert.equal(last,expected);
}

try{
  const node=process.env.NODE_TUNNEL_LIVE==="1";
  const {vps,home}=buildTunnelBundles({
    vps:"relay.example.test",...node?{nodeSlot:3}:{panel:{domain:"panel.example.test",port:33101}},
    games:[{port:25565,protocol:"tcp"},{port:7777,protocol:"udp"}]
  },await makeTunnelIdentity());
  const vpsDir=await extract("vps",vps),homeDir=await extract("home",home);
  await docker("compose","-f",join(vpsDir,"compose.yaml"),"config","--quiet");
  await docker("compose","-f",join(homeDir,"compose.yaml"),"config","--quiet");
  const vpsMount=mount(vpsDir,"/run/frp"),homeMount=mount(homeDir,"/run/frp");
  await docker("run","--rm","--pull=never","--network","none","--mount",vpsMount,FRPS_IMAGE,"verify","-c","/run/frp/frps.toml");
  await docker("run","--rm","--pull=never","--network","none","--mount",homeMount,FRPC_IMAGE,"verify","-c","/run/frp/frpc.toml");

  await docker("network","create","--internal","--label",label,newNetwork);
  network=true;
  const frpFlags=["--read-only","--security-opt","no-new-privileges:true"];
  const relay=await run(newNetwork,[...frpFlags,"--network-alias","relay","--network-alias","relay.example.test","--mount",vpsMount],FRPS_IMAGE,"-c","/run/frp/frps.toml");
  const origin=await run(newNetwork,[],"node:24-alpine","node","-e",`
    require('node:http').createServer((req,res)=>res.end(req.headers.host+' '+req.headers['x-forwarded-proto'])).listen(33101,'127.0.0.1');
    require('node:net').createServer(client=>client.end('TCP OK')).listen(25565,'127.0.0.1');
    const udp=require('node:dgram').createSocket('udp4');
    udp.on('message',(_,peer)=>udp.send('UDP OK',peer.port,peer.address)).bind(7777,'127.0.0.1');
  `);
  const client=await run("container:"+origin,[...frpFlags,"--mount",homeMount],FRPC_IMAGE,"-c","/run/frp/frpc.toml");
  for(const container of [relay,origin,client])assert.equal((await docker("port",container)),"");

  const probe=(code:string,...args:string[])=>docker("exec",origin,"node","-e",code,"--",...args);
  if(!node){
  const caddyFile=join(vpsDir,"Caddyfile");
  // Only for the private fixture: issue a local certificate without DNS/ACME.
  await writeFile(caddyFile,(await readFile(caddyFile,"utf8")).replace(
    "panel.example.test {","panel.example.test {\n  tls internal"
  ));
  const https=await run(newNetwork,["--network-alias","panel.example.test","--mount",mount(caddyFile,"/etc/caddy/Caddyfile")],
    CADDY_IMAGE,"caddy","run","--config","/etc/caddy/Caddyfile");
  assert.equal(await docker("port",https),"");
  let ca="";
  for(let retry=0;retry<30&&!ca;retry++){
    try{ca=await docker("exec",https,"cat","/data/caddy/pki/authorities/local/root.crt");}
    catch{await delay(400);}
  }
  assert.match(ca,/BEGIN CERTIFICATE/);
  await eventually(()=>probe(`
    const req=require('node:https').get('https://panel.example.test/',{ca:process.argv[1]},res=>{
      if(res.statusCode!==200){res.resume();process.exitCode=2;return;}
      res.pipe(process.stdout);
    }); req.setTimeout(1500,()=>req.destroy());
  `,ca),"panel.example.test https");
  }
  await eventually(()=>probe(`
    const s=require('node:net').connect(25565,'relay');s.pipe(process.stdout);
    s.setTimeout(1000,()=>s.destroy());
  `),"TCP OK");
  await eventually(()=>probe(`
    const s=require('node:dgram').createSocket('udp4');const timer=setTimeout(()=>{s.close();process.exitCode=2;},1200);
    s.on('message',msg=>{clearTimeout(timer);console.log(String(msg));s.close();});
    s.send('test',7777,'relay');
  `),"UDP OK");

  const rejectDir=await extract("rejected",home);
  const config=join(rejectDir,"frpc.toml");
  await writeFile(config,(await readFile(config,"utf8")).replace("loginFailExit = false","loginFailExit = true"));
  await writeFile(join(rejectDir,"token"),"0".repeat(64)+"\n");
  await assert.rejects(docker("run","--rm","--pull=never","--network","container:"+origin,"--mount",mount(rejectDir,"/run/frp"),FRPC_IMAGE,"-c","/run/frp/frpc.toml"),rejectedFor(/authentication|token/i));
  await writeFile(join(rejectDir,"token"),await readFile(join(homeDir,"token")));
  await writeFile(join(rejectDir,"relay.crt"),(await makeTunnelIdentity()).certificate);
  await assert.rejects(docker("run","--rm","--pull=never","--network","container:"+origin,"--mount",mount(rejectDir,"/run/frp"),FRPC_IMAGE,"-c","/run/frp/frpc.toml"),rejectedFor(/certificate|authority/i));
  console.log(node?"Node-Tunnel: Compose, FRP, TCP, UDP, falsches Token und falsches TLS-Zertifikat geprüft.":"VPS-Fixture: Compose und FRP validiert. HTTPS, TCP, UDP, falsches Token und falsches TLS-Zertifikat geprüft.");
}finally{
  try{
    for(const container of containers.reverse()){
      assert.equal(await docker("inspect","--format",'{{index .Config.Labels "spielhafen.tunnel-test"}}',container),id);
      await docker("rm","-f","-v",container);
    }
    if(network){
      assert.equal(await docker("network","inspect","--format",'{{index .Labels "spielhafen.tunnel-test"}}',newNetwork),id);
      await docker("network","rm",newNetwork);
    }
  }finally{await rm(root,{recursive:true,force:true});}
}
