import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(path:string)=>readFileSync(path,"utf8");

test("Servername ist in allen Einrichtungsassistenten vorhanden",()=>{
  for(const file of ["steam-game.tsx","enshrouded.tsx","fivem.tsx","openmp.tsx","terraria.tsx","venice.tsx","direct-game.tsx","main.tsx"])
    assert.match(source(`apps/panel/web/${file}`),/<SetupNameField\b/,file);
  const server=source("apps/panel/api/server.ts");
  assert.match(server,/z\.strictObject\(\{action:z\.literal\("prepare"\),name:serverName\.optional\(\),port/,"Keyless-Steam-Entwurf nimmt den Servernamen auf");
  assert.match(server,/created=await createGame\(id,[^\n]+pending\.name\?\?name,heap\)/,"Keyless-Steam-Server speichert den Namen");
  assert.match(server,/created=await createWorld\(body\.port,[^\n]+pending\.name\?\?fallbackWorldName\(\)\)/,"CS2/Enshrouded speichert den Namen");
  assert.match(source("packages/docker/steam-games.ts"),/name: name\?\.trim\(\) \|\| t\.name/);
  assert.match(source("packages/docker/enshrouded.ts"),/name:name\?\.trim\(\)\|\|t\.name/);
});