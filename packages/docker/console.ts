import {spawn} from "node:child_process";
import type {ManagedKind,ManagedServer} from "./management.ts";
import {managedVolume} from "./management.ts";
import {consoleLine,sendConsole,type Instance} from "./paper.ts";
import {directAdapter} from "./direct-games.ts";
import type {DirectWorld} from "./direct.ts";
import {terrariaStatus,type TerrariaWorld} from "./terraria.ts";
import {gameStatus,type GameWorld} from "./steam-games.ts";
import {COD_CONSOLE_FIFO,isCodProfileId} from "./cod.ts";

export type ConsoleSupport={supported:boolean;reason?:string;hint?:string};
const RCON_KINDS=new Set<ManagedKind>(["v-rising","palworld"]);

export function consoleSupport(kind:ManagedKind):ConsoleSupport{
  if(kind==="minecraft")return {supported:true,hint:"Minecraft-Befehle ohne führenden Slash, z. B. list oder say Hallo."};
  if(kind==="terraria"||kind==="bedrock"||isCodProfileId(kind))return {supported:true,hint:"Befehle werden direkt an die laufende Serverkonsole gesendet. Der Server muss laufen."};
  if(RCON_KINDS.has(kind))return {supported:true,hint:"RCON muss in der Serverkonfiguration aktiviert und ein Passwort gesetzt sein. Der Server muss laufen."};
  return {supported:false,reason:"Für dieses Spiel ist keine sichere Konsoleneingabe über das Panel verfügbar."};
}

function runDockerInput(args:string[],input:string,timeoutMs=20000):Promise<string>{
  return new Promise((resolve,reject)=>{
    const child=spawn("docker",args,{windowsHide:true,stdio:["pipe","pipe","pipe"]});
    let stdout="",stderr="";
    const timer=setTimeout(()=>{child.kill();reject(Error("Konsolenbefehl: Zeitüberschreitung."));},timeoutMs);
    child.stdout.on("data",chunk=>{if(stdout.length<131072)stdout+=chunk.toString();});
    child.stderr.on("data",chunk=>{if(stderr.length<8192)stderr+=chunk.toString();});
    child.once("error",error=>{clearTimeout(timer);reject(error);});
    child.once("close",code=>{
      clearTimeout(timer);
      if(code===0)return resolve(stdout);
      const lines=stderr.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
      reject(Error(lines.at(-1)?.slice(0,300)||"Konsolenbefehl konnte nicht gesendet werden."));
    });
    child.stdin.on("error",()=>{});
    child.stdin.end(input);
  });
}

async function sendFifo(container:string,fifo:string,text:string){
  const line=consoleLine(text);
  await runDockerInput(["exec","-i",container,"timeout","3","tee",fifo],line,12000);
}

const RCON_SCRIPT=`
const net=require("node:net"),fs=require("node:fs");
function fail(message){process.stderr.write(message+"\\n");process.exit(1);}
const kind=process.argv[1],command=process.argv[2];
let host="127.0.0.1",port=25575,password="";
if(kind==="v-rising"){
  let config;
  try{config=JSON.parse(fs.readFileSync("/data/save-data/Settings/ServerHostSettings.json","utf8"));}catch{fail("V-Rising-Konfiguration konnte nicht gelesen werden.");}
  const rcon=config&&config.RCON||{};
  if(rcon.Enabled!==true)fail("RCON ist in den V-Rising-Servereinstellungen nicht aktiviert (RCON.Enabled).");
  if(typeof rcon.Password!=="string"||!rcon.Password)fail("Für RCON ist kein Passwort gesetzt (RCON.Password).");
  port=Number(rcon.Port)||25575;password=rcon.Password;
}else if(kind==="palworld"){
  let text;
  try{text=fs.readFileSync("/data/Pal/Saved/Config/LinuxServer/PalWorldSettings.ini","utf8");}catch{fail("Palworld-Konfiguration konnte nicht gelesen werden.");}
  const match=/OptionSettings=\\((.*)\\)/.exec(text);
  const inner=match?match[1]:text,parts=[];let current="",quoted=false;
  for(const ch of inner){
    if(ch==='"'){quoted=!quoted;current+=ch;}
    else if(ch===","&&!quoted){parts.push(current);current="";}
    else current+=ch;
  }
  parts.push(current);
  const values={};
  for(const part of parts){const i=part.indexOf("=");if(i<0)continue;let v=part.slice(i+1).trim();if(v.startsWith('"')&&v.endsWith('"'))v=v.slice(1,-1);values[part.slice(0,i).trim()]=v;}
  if((values.RCONEnabled||"").toLowerCase()!=="true")fail("RCON ist in den Palworld-Servereinstellungen nicht aktiviert (RCONEnabled).");
  if(!values.AdminPassword)fail("Für RCON ist kein AdminPassword gesetzt.");
  port=Number(values.RCONPort)||25575;password=values.AdminPassword;
}else fail("Unbekannte RCON-Konfiguration.");
if(!Number.isInteger(port)||port<1||port>65535)fail("Ungültiger RCON-Port.");
const packet=(id,type,body)=>{const b=Buffer.from(body,"utf8"),buf=Buffer.alloc(14+b.length);buf.writeInt32LE(10+b.length,0);buf.writeInt32LE(id,4);buf.writeInt32LE(type,8);b.copy(buf,12);return buf;};
const socket=net.createConnection({host,port});
let stage="auth",incoming=Buffer.alloc(0),output=[],done=false,timer;
function finish(code,message){
  if(done)return;done=true;clearTimeout(timer);try{socket.end();}catch{}
  if(message)process.stderr.write(message+"\\n");
  if(output.length)process.stdout.write(output.join(""));
  process.exit(code);
}
function resetTimer(ms){clearTimeout(timer);timer=setTimeout(()=>{
  if(stage==="auth")finish(1,"RCON-Anmeldung ohne Antwort. RCON aktiviert und Server läuft?");
  else finish(0,"");
},ms);}
socket.on("connect",()=>{resetTimer(8000);socket.write(packet(1,3,password));});
socket.on("data",chunk=>{
  incoming=Buffer.concat([incoming,chunk]);
  while(incoming.length>=4){
    const size=incoming.readInt32LE(0);
    if(size<10||size>1048576)finish(1,"Ungültige RCON-Antwort.");
    if(incoming.length<4+size)break;
    const id=incoming.readInt32LE(4),type=incoming.readInt32LE(8),body=incoming.subarray(12,4+size-2).toString("utf8");
    incoming=incoming.subarray(4+size);
    if(stage==="auth"){
      if(type===2){
        if(id===-1)finish(1,"RCON-Anmeldung fehlgeschlagen. Passwort in der Serverkonfiguration prüfen.");
        stage="command";output=[];resetTimer(8000);socket.write(packet(2,2,command));
      }
    }else if(stage==="command"){
      if(id===2){if(body)output.push(body);resetTimer(350);}
    }
  }
});
socket.on("error",()=>finish(1,stage==="auth"?"RCON-Verbindung fehlgeschlagen. Ist RCON aktiviert und der Server gestartet?":"RCON-Verbindung unterbrochen."));
socket.setTimeout(15000,()=>finish(1,"RCON-Zeitüberschreitung."));
`;

async function sendRcon(target:ManagedServer,kind:string,text:string){
  const command=consoleLine(text).trimEnd();
  const s=managedVolume(target.kind,target.server.owner);
  const output=await runDockerInput([
    "run","--rm","--network",`container:${target.server.container}`,"--read-only","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--pids-limit","32","--memory","128m","--cpus","1","-v",`${s.volume}:/data:ro`,"node:24-alpine","node","-e",RCON_SCRIPT,kind,command
  ],"",20000);
  return output.replace(/\x00/g,"").trim();
}

/** Sendet einen einzeiligen Befehl an die laufende Spielkonsole. Wirft bei nicht unterstützten Spielen oder gestopptem Server. */
export async function sendManagedCommand(target:ManagedServer,text:string):Promise<{ok:true;output:string}>{
  const kind=target.kind;
  if(kind==="minecraft"){
    await sendConsole(target.server as Instance,text);
    return {ok:true,output:""};
  }
  if(kind==="terraria"){
    const state=await terrariaStatus(target.server as TerrariaWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    await sendFifo(target.server.container,"/tmp/terraria-console",text);
    return {ok:true,output:""};
  }
  if(kind==="bedrock"){
    const state=await directAdapter("bedrock")!.status(target.server as DirectWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    await sendFifo(target.server.container,"/tmp/bedrock-console",text);
    return {ok:true,output:""};
  }
  if(isCodProfileId(kind)){
    const state=await directAdapter(kind)!.status(target.server as DirectWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    await sendFifo(target.server.container,COD_CONSOLE_FIFO,text);
    return {ok:true,output:""};
  }
  if(RCON_KINDS.has(kind)){
    const state=await gameStatus(target.server as GameWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    return {ok:true,output:await sendRcon(target,kind,text)};
  }
  throw Error(consoleSupport(kind).reason??"Für dieses Spiel ist keine Konsoleneingabe verfügbar.");
}
