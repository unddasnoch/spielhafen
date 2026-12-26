import test from "node:test";
import assert from "node:assert/strict";
import {catalogIndex} from "../apps/panel/web/catalog-search.ts";

const games=[
  {id:"openmp",title:"open.mp",description:"GTA San Andreas"},
  {id:"gtav",title:"GTA V",description:"FiveM"},
  {id:"call-of-duty",title:"Call of Duty",description:""},
  {id:"cs2",title:"Counter-Strike 2",description:"SteamCMD"},
  {id:"vanilla",title:"Minecraft Java",description:"Modpacks"},
  {id:"minecraft-bedrock",title:"Minecraft Bedrock",description:"Linux"}
];
const search=catalogIndex(games);
const ids=(q:string)=>search(q).map(g=>g.id);
test("Katalog: Kürzel, Profile, getrennte Wörter und Schreibweisen",()=>{
  for(const q of ["gta5","GTA 5","five m"])assert.deepEqual(ids(q),["gtav"]);
  for(const q of ["bo3","COD Black Ops III"])assert.deepEqual(ids(q),["call-of-duty"]);
  assert.deepEqual(ids("cs:2"),["cs2"]);
  assert.deepEqual(ids("linux mc"),["minecraft-bedrock"]);
  assert.deepEqual(ids("gta"),["gtav","openmp"]);
});
test("Katalog: Tippfehler, leere Suche und unbekannte Titel",()=>{
  for(const q of ["minecarft","minecrft","minecrafft","minek raft"])assert.equal(ids(q)[0],"vanilla");
  assert.deepEqual(search("  "),games);
  assert.deepEqual(search("unbekannt"),[]);
});
