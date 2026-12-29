import {execFile} from "node:child_process";
import {randomBytes} from "node:crypto";
import {mkdtemp,readFile,rm,rmdir} from "node:fs/promises";
import {isIP} from "node:net";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {stringify} from "yaml";
import {buildTarGz} from "../docker/tar.ts";
import {classifyIpv4} from "./index.ts";

export const FRP_VERSION="v0.72.1";
export const FRPS_IMAGE=`ghcr.io/fatedier/frps:${FRP_VERSION}@sha256:046bd956b6c3cae4ce0756081536ec09d2fe797b4e55a0dcea3e8b63123a6b1a`;
export const FRPC_IMAGE=`ghcr.io/fatedier/frpc:${FRP_VERSION}@sha256:3029c5c8e8bed962eecedcda1d31b42b2be09c056ca33178c2b0c91155d2b3b6`;
export const CADDY_IMAGE="caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0";
export const VPS_CONTROL_PORT=7000;
export const VPS_PANEL_PORT=7400;
const TLS_NAME="spielhafen-tunnel";
const RESERVED=new Set([80,443,VPS_CONTROL_PORT,VPS_PANEL_PORT]);

type TunnelPort={port:number;protocol:"tcp"|"udp"};
type TunnelPlan={vps:string;panel?:{domain:string;port:number;address?:string};games:TunnelPort[];nodeSlot?:number};
type TunnelIdentity={certificate:Buffer;key:Buffer;token:string};
const file=(path:string,data:string|Buffer,secret=false)=>({path,data:Buffer.isBuffer(data)?data:Buffer.from(data),private:secret});

function dnsName(value:string){
  return value.length<=253&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i.test(value)&&!(/\.(?:local|localhost)$/i.test(value));
}
function validPort(port:number){return Number.isInteger(port)&&port>=1&&port<=65535;}
export function usableGamePort(port:number,protocol:string,panelPort?:number){
  return validPort(port)&&port>=1024&&!RESERVED.has(port)&&
    (protocol==="udp"||protocol==="tcp"&&port!==panelPort);
}
export function checkTunnelPlan(plan:TunnelPlan){
  if(plan.nodeSlot!==undefined&&(!Number.isInteger(plan.nodeSlot)||plan.nodeSlot<1||plan.nodeSlot>16||plan.panel||
    plan.games.some(p=>p.port>=7101&&p.port<=7116)))throw Error("Ungültiger Node-Tunnel.");
  if(!(dnsName(plan.vps)||(isIP(plan.vps)===4&&classifyIpv4(plan.vps)==="public")))
    throw Error("Öffentliche VPS-IPv4 oder DNS-Hostname ohne Port eintragen.");
  if(plan.panel&&(!dnsName(plan.panel.domain)||!validPort(plan.panel.port)||
    (plan.panel.address!==undefined&&isIP(plan.panel.address)!==4)))
    throw Error("Für den HTTPS-Zugriff eine Domain ohne Port und einen gültigen lokalen Panel-Anschluss angeben.");
  if(!plan.panel&&!plan.games.length)throw Error("Mindestens einen Spielport für die Weiterleitung auswählen.");
  if(plan.games.length>48)throw Error("Pro Tunnelpaket sind bis zu 48 Spielport-/Protokollpaare möglich.");
  const pairs=new Set<string>();
  for(const game of plan.games){
    const key=`${game.port}/${game.protocol}`;
    if(!usableGamePort(game.port,game.protocol,plan.panel?.port))
      throw Error(`Spielport ${key} ist für diesen Tunnel reserviert oder ungültig.`);
    if(pairs.has(key))throw Error(`Spielport ${key} ist mehrfach ausgewählt.`);
    pairs.add(key);
  }
}

export function buildTunnelBundles(plan:TunnelPlan,identity:TunnelIdentity){
  checkTunnelPlan(plan);
  const control=plan.nodeSlot?7100+plan.nodeSlot:VPS_CONTROL_PORT;
  const suffix=plan.nodeSlot?`-node-${plan.nodeSlot}`:"";
  if(!/^[a-f0-9]{64}$/.test(identity.token))throw Error("Ungültiges Tunnel-Token.");
  const allowed=[...new Set([...plan.games.map(row=>row.port),...(plan.panel?[VPS_PANEL_PORT]:[])])].sort((a,b)=>a-b);
  const auth='auth.method = "token"\nauth.additionalScopes = ["HeartBeats", "NewWorkConns"]\nauth.tokenSource.type = "file"\nauth.tokenSource.file.path = "/run/frp/token"';
  const proxy=(name:string,protocol:string,address:string,localPort:number,remotePort:number)=>
    `[[proxies]]\nname = "${name}"\ntype = "${protocol}"\nlocalIP = "${address}"\nlocalPort = ${localPort}\nremotePort = ${remotePort}`;
  const tunnels=plan.games.map(game=>proxy(`game-${game.port}-${game.protocol}`,game.protocol,"127.0.0.1",game.port,game.port));
  if(plan.panel)tunnels.unshift(proxy("panel","tcp",plan.panel.address??"127.0.0.1",plan.panel.port,VPS_PANEL_PORT));
  const frps=`bindPort = ${control}
allowPorts = [${allowed.map(port=>`{single = ${port}}`).join(", ")}]
${auth}
transport.tls.force = true
transport.tls.certFile = "/run/frp/relay.crt"
transport.tls.keyFile = "/run/frp/relay.key"
`;
  const frpc=`serverAddr = "${plan.vps}"
serverPort = ${control}
loginFailExit = false
${auth}
transport.tls.enable = true
transport.tls.trustedCaFile = "/run/frp/relay.crt"
transport.tls.serverName = "${TLS_NAME}"

${tunnels.join("\n\n")}
`;
  const serviceDefaults={restart:"unless-stopped",security_opt:["no-new-privileges:true"]};
  const mount=(name:string)=>`./${name}:/run/frp/${name}:ro`;
  const publish=({port,protocol}:TunnelPort)=>`0.0.0.0:${port}:${port}/${protocol}`;
  const vpsCompose=stringify({
    name:"spielhafen-vps"+suffix,
    services:{
      relay:{
        ...serviceDefaults,image:FRPS_IMAGE,command:["-c","/run/frp/frps.toml"],read_only:true,
        volumes:["frps.toml","token","relay.crt","relay.key"].map(mount),
        ports:[publish({port:control,protocol:"tcp"}),...plan.games.map(publish)]
      },
      ...(plan.panel?{https:{
        ...serviceDefaults,image:CADDY_IMAGE,
        ports:[publish({port:80,protocol:"tcp"}),publish({port:443,protocol:"tcp"})],
        volumes:["./Caddyfile:/etc/caddy/Caddyfile:ro","caddy-data:/data","caddy-config:/config"]
      }}:{})
    },
    ...(plan.panel?{volumes:{"caddy-data":{},"caddy-config":{}}}:{})
  });
  const homeCompose=stringify({
    name:"spielhafen-tunnel-home"+suffix,
    services:{tunnel:{
      ...serviceDefaults,image:FRPC_IMAGE,command:["-c","/run/frp/frpc.toml"],network_mode:"host",read_only:true,
      volumes:["frpc.toml","token","relay.crt"].map(mount)
    }}
  });
  const shared=[file("token",identity.token+"\n",true),file("relay.crt",identity.certificate)];
  const vpsFiles=[...shared,file("compose.yaml",vpsCompose),file("frps.toml",frps),file("relay.key",identity.key,true)];
  if(plan.panel)vpsFiles.push(file("Caddyfile",`{
  servers {
    protocols h1 h2
  }
}
${plan.panel.domain} {
  reverse_proxy relay:${VPS_PANEL_PORT}
}
`));
  return {
    vps:buildTarGz(vpsFiles),
    home:buildTarGz([...shared,file("compose.yaml",homeCompose),file("frpc.toml",frpc)])
  };
}

export async function makeTunnelIdentity():Promise<TunnelIdentity>{
  const dir=await mkdtemp(join(tmpdir(),"spielhafen-tunnel-"));
  const keyFile=join(dir,"relay.key"),certFile=join(dir,"relay.crt");
  try{
    await promisify(execFile)(process.env.PANEL_OPENSSL||"openssl",[
      "req","-x509","-newkey","ec","-pkeyopt","ec_paramgen_curve:prime256v1","-noenc","-days","365",
      "-subj",`/CN=${TLS_NAME}`,"-addext",`subjectAltName=DNS:${TLS_NAME}`,"-addext","extendedKeyUsage=serverAuth",
      "-keyout",keyFile,"-out",certFile
    ],{windowsHide:true,timeout:15000});
    return {key:await readFile(keyFile),certificate:await readFile(certFile),token:randomBytes(32).toString("hex")};
  }catch{
    throw Error("Tunnel-Zertifikat konnte nicht erstellt werden. OpenSSL auf dem Panel-Host prüfen.");
  }finally{
    await rm(keyFile,{force:true});
    await rm(certFile,{force:true});
    await rmdir(dir);
  }
}
