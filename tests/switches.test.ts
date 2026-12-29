import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

test("Panel: Checkboxen verwenden den gemeinsamen Schalter mit Hilfetext",()=>{
  const root="apps/panel/web/";
  for(const name of readdirSync(root).filter(name=>name.endsWith(".tsx"))){
    const source=readFileSync(root+name,"utf8");
    if(name==="ui.tsx"){
      assert.match(source,/type="checkbox" role="switch"/);
      assert.match(source,/aria-description=\{description\}/);
    }else assert.doesNotMatch(source,/type\s*=\s*["']checkbox["']/,name);
  }
});
