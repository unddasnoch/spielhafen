import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(file:string)=>readFileSync(`apps/panel/web/${file}`,"utf8");
test("Einrichtung: einheitliche Gruppen, Status und Aktionsleiste",()=>{
  for(const name of ["dune","software","hytale"]){
    const component=source(`${name}.tsx`);
    for(const element of ["SetupFlow","StatusBox","ActionBar"])
      assert.ok(component.includes(`<${element}`),`${name}: ${element}`);
  }
  const css=source("style.css");
  for(const tone of ["good","bad","warning","neutral"])assert.ok(css.includes(`.state-${tone}{`));
  assert.match(css,/@container \(max-width:620px\)[^}]*\.check-list\{grid-template-columns:minmax\(0,1fr\)/);
});
test("Dune: ungeprüfte Linux-Werte bleiben neutral und die Installation bleibt gesperrt",()=>{
  const dune=source("dune.tsx");
  assert.match(dune,/host\.linux\?host\.avx2:null/);
  assert.doesNotMatch(dune,/PANEL_DUNE_DEDICATED|inotify|privileged/);
  assert.match(dune,/host\.free===null\?null/);
  assert.match(dune,/disabled=\{!ready\|\|!token/);
});
