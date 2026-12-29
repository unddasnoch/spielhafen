import {test} from "node:test";
import assert from "node:assert/strict";
import {consoleAction,nodeCommands,remoteLog} from "../packages/system/node-console.ts";

test("Node-Konsole: nur feste, spielabhängige Befehle",()=>{
  assert.equal(nodeCommands("terraria").save,"save");
  assert.equal(nodeCommands("minecraft").save,"save-all");
  assert.equal(nodeCommands("openmp").save,undefined);
  assert.deepEqual(nodeCommands("fivem"),{});
  for(const input of ["exit","save\nexit","players;quit","op",""])assert.ok(!consoleAction.safeParse(input).success);
});

test("Node-Konsole: sensible Zeilen filtern, Größe und Zeilen begrenzen",()=>{
  const text=remoteLog("Server started\n/setup 123456\nToken: example\npassword abc\nIP 192.168.10.2\n\x1b[31mready\x1b[0m");
  assert.equal(text,"Server started\n[redacted]\n[redacted]\n[redacted]\nIP [IP]\nready");
  assert.equal(remoteLog("password="+"x".repeat(9000)),"[redacted]");
  assert.equal(remoteLog("x".repeat(9000)).length,5000);
  assert.equal(remoteLog("a\n".repeat(300)).split("\n").length,100);
});
