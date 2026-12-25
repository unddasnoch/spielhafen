import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseChangelog} from "../packages/changelog.ts";

test("Changelog-Parser: Versionen, Abschnitte und Punkte",()=>{
  const md=["# Changelog","","Intro","","## [1.2.0] – 2026-01-02","","### Added","- **Neu:** erster Punkt","  - Unterpunkt","- zweiter Punkt","","### Fixed","- Fehler behoben","","## [1.1.1] - 2026-01-01","","### Changed","- etwas",""].join("\r\n");
  const all=parseChangelog(md);
  assert.equal(all.length,2);
  assert.equal(all[0].version,"1.2.0");
  assert.equal(all[0].date,"2026-01-02");
  assert.deepEqual(all[0].sections.map(s=>s.title),["Added","Fixed"]);
  assert.deepEqual(all[0].sections[0].items,["**Neu:** erster Punkt","Unterpunkt","zweiter Punkt"]);
  assert.equal(all[1].version,"1.1.1");
  assert.equal(all[1].date,"2026-01-01");
  assert.equal(parseChangelog(md,1).length,1);
  assert.deepEqual(parseChangelog("# leer\n\nkein release"),[]);
});

test("Changelog: aktuelle Panelversion ist dokumentiert",()=>{
  const pkg=JSON.parse(readFileSync("package.json","utf8")) as {version:string};
  const releases=parseChangelog(readFileSync("CHANGELOG.md","utf8"),6);
  assert.ok(releases.length>=3);
  assert.equal(releases[0].version,pkg.version);
  for(const title of ["Added","Changed","Fixed","Known issues"])
    assert.ok(releases[0].sections.some(section=>section.title===title&&section.items.length>0),`Abschnitt ${title} fehlt in ${releases[0].version}`);
  for(const release of releases){
    assert.match(release.version,/^\d+\.\d+\.\d+$/);
    assert.match(release.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(release.sections.every(section=>section.items.length>0),release.version);
  }
});
