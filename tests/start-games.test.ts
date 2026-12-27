import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {START_GAMES,pickStartGame} from "../apps/panel/web/start-games.ts";

test("Startseite: jedes Katalogspiel hat ein vorhandenes Banner",()=>{
  assert.ok(START_GAMES.length>=30);
  assert.equal(new Set(START_GAMES.map(game=>game.image)).size,START_GAMES.length,"Banner dürfen sich nicht doppeln");
  assert.equal(new Set(START_GAMES.map(game=>game.id)).size,START_GAMES.length,"Spiel-IDs dürfen sich nicht doppeln");
  for(const game of START_GAMES){
    const base=`apps/panel/web/brands/${game.image}`;
    assert.ok(existsSync(base+".jpeg")||existsSync(base+".png"),`Banner fehlt: ${game.image}`);
    assert.ok(game.title.trim().length>0,`Titel fehlt: ${game.image}`);
  }
});

test("Startseite: Zufallsauswahl meidet das letzte Spiel und bleibt im gültigen Bereich",()=>{
  const first=pickStartGame(()=>0,null);
  assert.equal(first.image,START_GAMES[0].image);
  const second=pickStartGame(()=>0,first.image);
  assert.notEqual(second.image,first.image);
  assert.equal(second.image,START_GAMES[1].image);
  const last=pickStartGame(()=>0.999999,second.image);
  assert.notEqual(last.image,second.image);
  assert.equal(pickStartGame(()=>0,"unbekannt").image,START_GAMES[0].image);
  assert.equal(pickStartGame(()=>Number.NaN,null).image,START_GAMES[0].image);
  assert.equal(pickStartGame(()=>1,null).image,START_GAMES.at(-1)!.image);
});
