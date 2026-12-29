import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(path:string)=>readFileSync(path,"utf8");

test("Startseite: Karten haben dezente Hintergrunddiagramme passend zu ihren Daten",()=>{
  const dashboard=source("apps/panel/web/dashboard.tsx");
  for(const className of ["dash-chart--cpu","dash-chart--memory","dash-chart--network","dash-chart--servers","dash-chart--nodes"])
    assert.match(dashboard,new RegExp(className),className);
  assert.match(dashboard,/DASH_HISTORY=24/);
  assert.match(dashboard,/setSamples\(previous=>/);
  assert.match(dashboard,/aria-hidden="true"/);
  assert.match(dashboard,/className="area"/);
  assert.match(dashboard,/className="line"/);
  assert.match(dashboard,/className="ring-seg"/);
  assert.match(dashboard,/Math\.max\(0,Math\.min\(1,\(\(Number\.isFinite\(value\)\?value:min\)-min\)\/span\)\)\*height/);
  const css=source("apps/panel/web/style.css");
  assert.match(css,/\.dash-tile\{position:relative;[^}]*overflow:hidden/);
  assert.match(css,/\.dash-tile>:not\(\.dash-chart\)\{position:relative;z-index:1\}/);
  assert.match(css,/\.dash-chart\{position:absolute;inset:0;[^}]*pointer-events:none;[^}]*opacity:\.46\}/);
  assert.match(css,/\.dash-chart--servers\{color:#f3a33c;opacity:\.3\}/);
  assert.match(css,/\.dash-chart .ring-seg\{fill:none;stroke-width:7\}/);
});