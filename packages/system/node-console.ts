import {z} from "zod";

export const consoleAction=z.enum(["players","save","time"]);
export type ConsoleAction=z.infer<typeof consoleAction>;
const commands:Record<string,Partial<Record<ConsoleAction,string>>>={
  minecraft:{players:"list",save:"save-all",time:"time query daytime"},
  bedrock:{players:"list",time:"time query daytime"},
  terraria:{players:"playing",save:"save",time:"time"},
  openmp:{players:"players"},
  factorio:{players:"/players online"},
  cs2:{players:"status"},
  "csgo-legacy":{players:"status"},
  "garrys-mod":{players:"status"},
  rust:{players:"playerlist"}
};
export function nodeCommands(kind:string){
  return commands[kind]??{};
}

// Keep the most recent complete lines. Never truncate a sensitive line before filtering.
export function remoteLog(text:string){
  const lines=text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"").replace(/[\x00-\x08\x0b-\x1f\x7f]/g,"").split("\n");
  const safe=lines.slice(-100).map(line=>
    /setup|auth|code\b|passw|secret|token|key\b|rcon|bearer|license|connection.string|:\/\/|[a-f0-9]{32}|otp\b|pin\b|\b\d{6,8}\b/i.test(line)
      ?"[redacted]":line.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,"[IP]"));
  return safe.join("\n").slice(-5000);
}
