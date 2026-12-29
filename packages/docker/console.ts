import {spawn} from "node:child_process";
import type {ManagedKind,ManagedServer} from "./management.ts";
import {managedRunningState,managedVolume} from "./management.ts";
import {command as minecraftCommand,consoleLine,playerList,sendConsole,type Instance} from "./paper.ts";
import {directAdapter} from "./direct-games.ts";
import type {DirectWorld} from "./direct.ts";
import {terrariaStatus,type TerrariaWorld} from "./terraria.ts";
import {COD_CONSOLE_FIFO,isCodProfileId} from "./cod.ts";
import {consoleSupport,type ConsolePlayer,type ConsoleSupport} from "./console-catalog.ts";
import {CONSOLE_HELPER_SCRIPT} from "./console-helper-scripts.ts";
import {CONSOLE_HELPER_IMAGE} from "./console-provision.ts";
import {buildPlayerCommands,parse7dtdPlayers,parseArkPlayers,parseBedrockPlayers,parseCodStatus,parseConanPlayers,parseFactorioPlayers,parseOpenMpPlayers,parsePalworldPlayers,parseRustPlayers,parseSoulmaskPlayers,parseSourceStatus,parseTerrariaPlayers} from "./console-parsers.ts";

export {consoleSupport};
export type {ConsoleSupport,ConsoleCommand,ConsolePlayer,PlayerSupport} from "./console-catalog.ts";
export type PlayerAction="kick"|"ban";

const FIFO_CONSOLE:Record<string,string>={terraria:"/tmp/terraria-console",bedrock:"/tmp/bedrock-console"};
function fifoFor(target:ManagedServer){
  if(target.kind==="terraria"&&target.server.edition==="tshock")return "/tmp/tshock-console";
  return isCodProfileId(target.kind)?COD_CONSOLE_FIFO:FIFO_CONSOLE[target.kind];
}
const PROTOCOL_KINDS=new Set(["openmp","factorio","cs2","csgo-legacy","garrys-mod","ark-se","ark-survival-ascended","conan-exiles","palworld","v-rising","seven-days-to-die","rust","soulmask"]);
const LIST_COMMANDS:Record<string,string>={
  openmp:"players",factorio:"/players online",cs2:"status","csgo-legacy":"status","garrys-mod":"status",
  "ark-se":"ListPlayers","ark-survival-ascended":"ListPlayers","conan-exiles":"listplayers",palworld:"ShowPlayers",
  "seven-days-to-die":"listplayers",rust:"playerlist",soulmask:"List_OnlinePlayers"
};

function runDocker(args:string[],input:string,timeoutMs=20000,collectStderr=false):Promise<string>{
  return new Promise((resolve,reject)=>{
    const child=spawn("docker",args,{windowsHide:true,stdio:["pipe","pipe","pipe"]});
    let stdout="",stderr="";
    const timer=setTimeout(()=>{child.kill();reject(Error("Konsolenbefehl: Zeitüberschreitung."));},timeoutMs);
    child.stdout.on("data",chunk=>{if(stdout.length<262144)stdout+=chunk.toString();});
    child.stderr.on("data",chunk=>{if(stderr.length<65536)stderr+=chunk.toString();});
    child.once("error",error=>{clearTimeout(timer);reject(error);});
    child.once("close",code=>{
      clearTimeout(timer);
      if(code===0)return resolve(collectStderr?[stdout,stderr].filter(Boolean).join("\n"):stdout);
      const lines=stderr.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
      reject(Error(lines.at(-1)?.slice(0,400)||"Konsolenbefehl konnte nicht gesendet werden."));
    });
    child.stdin.on("error",()=>{});
    child.stdin.end(input);
  });
}

async function sendFifo(container:string,fifo:string,text:string){
  const line=consoleLine(text);
  await runDocker(["exec","-i",container,"timeout","3","tee",fifo],line,12000);
}

async function requireRunning(target:ManagedServer){
  const state=await managedRunningState(target);
  if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
}

function validCommand(text:string,keepSlash:boolean){
  if(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text))throw Error("Nur ein einzeiliger Befehl ist erlaubt.");
  let line=text.trim();
  line=keepSlash?(line.startsWith("/")?line:"/"+line):line.replace(/^\//,"").trim();
  if(!line||Buffer.byteLength(line)>2048)throw Error("Bitte einen Befehl mit höchstens 2048 Bytes eingeben.");
  return line;
}

/**
 * Docker-Argumente für den kurzlebigen Konsolen-Helfer. "-i" ist Pflicht, weil der Befehl
 * über stdin übertragen wird; "--user 1000:1000" ist Pflicht, weil Konfigurations- und
 * Schlüsseldateien im Servervolume absichtlich nur für UID 1000 lesbar sind (0600).
 */
export function consoleHelperDockerArgs(container:string,volume:string,kind:string){
  return ["run","-i","--rm","--network",`container:${container}`,"--read-only","--user","1000:1000","--cap-drop","ALL","--security-opt","no-new-privileges",
    "--pids-limit","32","--memory","128m","--cpus","1","-v",`${volume}:/data:ro`,CONSOLE_HELPER_IMAGE,"node","-e",CONSOLE_HELPER_SCRIPT,kind];
}

async function runProtocol(target:ManagedServer,kind:string,command:string){
  const s=managedVolume(target.kind,target.server.owner);
  const args=consoleHelperDockerArgs(target.server.container,s.volume,kind);
  const timeout=kind==="seven-days-to-die"?28000:25000;
  const output=await runDocker(args,command,timeout).catch(error=>{
    const message=error instanceof Error?error.message:"Konsolenbefehl fehlgeschlagen.";
    throw Error(message);
  });
  return output.replace(/\x00/g,"").replace(/\r/g,"").trim().slice(0,16000);
}

/** Sendet einen einzeiligen Befehl an die laufende Spielkonsole. Wirft bei nicht unterstützten Spielen oder gestopptem Server. */
export async function sendManagedCommand(target:ManagedServer,text:string):Promise<{ok:true;output:string}>{
  const kind=target.kind;
  if(kind==="minecraft"){
    await sendConsole(target.server as Instance,text);
    return {ok:true,output:""};
  }
  const support=consoleSupport(kind);
  if(!support.supported)throw Error(support.reason??"Für dieses Spiel ist keine Konsoleneingabe verfügbar.");
  if(kind==="terraria"){
    const state=await terrariaStatus(target.server as TerrariaWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    await sendFifo(target.server.container,fifoFor(target),text);
    return {ok:true,output:""};
  }
  if(kind==="bedrock"){
    const state=await directAdapter("bedrock")!.status(target.server as DirectWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    await sendFifo(target.server.container,FIFO_CONSOLE.bedrock,text);
    return {ok:true,output:""};
  }
  if(isCodProfileId(kind)){
    const state=await directAdapter(kind)!.status(target.server as DirectWorld);
    if(state!=="running")throw Error("Server muss laufen, um Konsolenbefehle zu empfangen.");
    await sendFifo(target.server.container,COD_CONSOLE_FIFO,text);
    return {ok:true,output:""};
  }
  if(PROTOCOL_KINDS.has(kind)){
    await requireRunning(target);
    const command=validCommand(text,kind==="factorio");
    return {ok:true,output:await runProtocol(target,kind,command)};
  }
  throw Error(support.reason??"Für dieses Spiel ist keine Konsoleneingabe verfügbar.");
}

async function recentContainerLogs(container:string,seconds=3){
  const log=await runDocker(["logs","--since",`${seconds}s`,"--tail","120",container],"",12000,true);
  return log.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,"").slice(-24000);
}

function parsePlayerList(kind:string,output:string):ConsolePlayer[]{
  if(isCodProfileId(kind))return parseCodStatus(output);
  switch(kind){
    case "openmp":return parseOpenMpPlayers(output);
    case "terraria":return parseTerrariaPlayers(output);
    case "bedrock":return parseBedrockPlayers(output);
    case "factorio":return parseFactorioPlayers(output);
    case "cs2":case "csgo-legacy":case "garrys-mod":return parseSourceStatus(output);
    case "ark-se":case "ark-survival-ascended":return parseArkPlayers(output);
    case "conan-exiles":return parseConanPlayers(output);
    case "palworld":return parsePalworldPlayers(output);
    case "seven-days-to-die":return parse7dtdPlayers(output);
    case "rust":return parseRustPlayers(output);
    case "soulmask":return parseSoulmaskPlayers(output);
    default:return [];
  }
}

function cleanPlayers(players:ConsolePlayer[]){
  const seen=new Set<string>();
  const result:ConsolePlayer[]=[];
  for(const player of players){
    const id=String(player.id??"").trim(),name=String(player.name??"").trim();
    if(!id||!name||id.length>100||name.length>100||/[\x00-\x1f\x7f]/.test(id+name)||seen.has(id))continue;
    seen.add(id);
    result.push({...player,id,name,ip:player.ip?.slice(0,80),detail:player.detail?.slice(0,220)});
    if(result.length>=200)break;
  }
  return result;
}

/** Liest die aktuelle Spielerliste über die jeweilige lokale Konsole/RCON-Schnittstelle. */
export async function listManagedPlayers(target:ManagedServer):Promise<ConsolePlayer[]>{
  const kind=target.kind,support=consoleSupport(kind);
  const actions=support.players;
  if(!actions?.list)throw Error(actions?.note??support.reason??"Für dieses Spiel ist keine Spielerliste über das Panel verfügbar.");
  if(kind==="minecraft"){
    const names=await playerList(target.server as Instance);
    if(!names)throw Error("Spielerliste konnte nicht gelesen werden. Läuft der Server und antwortet die Konsole?");
    return cleanPlayers(names.map(name=>({id:name,name})));
  }
  if(kind==="terraria"||kind==="bedrock"||isCodProfileId(kind)){
    const fifo=fifoFor(target);
    const state=kind==="terraria"?await terrariaStatus(target.server as TerrariaWorld):await directAdapter(kind)!.status(target.server as DirectWorld);
    if(state!=="running")throw Error("Server muss laufen, um Spieler anzuzeigen.");
    const command=kind==="terraria"?"playing":kind==="bedrock"?"list":"status";
    await sendFifo(target.server.container,fifo,command);
    await new Promise(resolve=>setTimeout(resolve,350));
    return cleanPlayers(parsePlayerList(kind,await recentContainerLogs(target.server.container,3)));
  }
  if(PROTOCOL_KINDS.has(kind)){
    await requireRunning(target);
    const command=LIST_COMMANDS[kind];
    if(!command)throw Error("Spielerliste wird für dieses Spiel nicht unterstützt.");
    const output=await runProtocol(target,kind,command);
    return cleanPlayers(parsePlayerList(kind,output));
  }
  throw Error(support.reason??"Für dieses Spiel ist keine Spielerliste über das Panel verfügbar.");
}

/** Führt Kick oder Bann für einen aktuell online gefundenen Spieler aus. */
export async function manageManagedPlayer(target:ManagedServer,action:PlayerAction,id:string,reason?:string):Promise<{ok:true;output:string}>{
  const kind=target.kind,support=consoleSupport(kind),actions=support.players;
  if(!support.supported||!actions?.list)throw Error(support.reason??"Für dieses Spiel ist keine Spielerverwaltung verfügbar.");
  if(action==="kick"&&!actions.kick)throw Error("Kicken ist für dieses Spiel über die Remote-Konsole nicht verfügbar.");
  if(action==="ban"&&!actions.ban)throw Error("Bannen ist für dieses Spiel über die Remote-Konsole nicht verfügbar.");
  const players=await listManagedPlayers(target);
  const player=players.find(entry=>entry.id===id);
  if(!player)throw Error("Spieler ist nicht mehr online. Bitte die aktualisierte Liste prüfen.");
  if(kind==="minecraft"){
    await minecraftCommand(target.server as Instance,action,player.name);
    return {ok:true,output:""};
  }
  const commands=buildPlayerCommands(kind,player,action,reason);
  let output="";
  for(const command of commands){
    const result=await sendManagedCommand(target,command);
    if(result.output)output=[output,result.output].filter(Boolean).join("\n");
  }
  return {ok:true,output:output.slice(0,16000)};
}
