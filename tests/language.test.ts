import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {parse} from "yaml";
import {translate} from "../apps/panel/web/language.ts";
import {jsx} from "../apps/panel/web/jsx-runtime.ts";
import messages from "../apps/panel/web/english.json" with {type:"json"};
import {consoleSupport} from "../packages/docker/console-catalog.ts";

test("English navigation, status and dynamic port messages",()=>{
  assert.deepEqual(["Start","Meine Server","Katalog","Tresor","System","Anmelden"].map(translate),
    ["Home","My servers","Catalog","Vault","System","Sign in"]);
  assert.equal(translate("30120 ist frei (TCP/UDP)."),"30120 is available (TCP/UDP).");
  assert.equal(translate("7777 ist frei – TCP 7777 und UDP 7778 sind verfügbar."),"7777 is available – TCP 7777 and UDP 7778 are available.");
  assert.equal(translate("7777 ist nicht frei: Der Server „Mein Server“ belegt Port 7777 bereits."),'7777 is unavailable: Server "Mein Server" is already using port 7777.');
  assert.equal(translate("Der Systemcheck läuft live – „Erneut prüfen“ aktualisiert alle Punkte."),"The system check runs live – select “Check again” to refresh all points.");
});
test("Dynamic import and option errors are translated",()=>{
  assert.equal(translate("Serverdateien fehlen. Bitte Instance/SpaceEngineers-Dedicated.cfg in C:\\data\\imports\\space-engineers bereitstellen."),
    "Server files are missing. Place Instance/SpaceEngineers-Dedicated.cfg in C:\\data\\imports\\space-engineers.");
  assert.equal(translate("Verknüpfungen und Sonderdateien aus C:\\data\\imports\\dayz entfernen."),"Remove links and special files from C:\\data\\imports\\dayz.");
  assert.equal(translate("Spieler: Ungültiger Wert. Bitte den Vorschlag oder die angegebenen Grenzen verwenden."),`${translate("Spieler")}: Invalid value. Use the suggested value or stay within the stated limits.`);
});
test("Localized labels preserve option values, user content and logs",()=>{
  const props=(tag:Parameters<typeof jsx>[0],extra:object={})=>jsx(tag,{children:"Start",...extra}).props as Record<string,unknown>;
  assert.equal(props("option").value,"Start");
  assert.equal(props("option").children,"Home");
  for(const tag of ["textarea","pre","code"] as const)assert.equal(props(tag).children,"Start");
  assert.equal(props("h3",{translate:"no"}).children,"Start");
  assert.equal(props("input",{value:"Start"}).value,"Start");
});
test("Console hints, command descriptions and player notes have English entries",()=>{
  const dictionary:Record<string,string>=messages;
  for(const kind of ["minecraft","openmp","terraria","bedrock","factorio","cs2","csgo-legacy","garrys-mod","ark-se","ark-survival-ascended","conan-exiles","palworld","v-rising","seven-days-to-die","rust","soulmask","cod","cod4x"]){
    const support=consoleSupport(kind);
    assert.equal(support.supported,true,kind);
    assert.ok(support.hint&&Object.hasOwn(dictionary,support.hint),`${kind}: hint`);
    if(support.players?.note)assert.ok(Object.hasOwn(dictionary,support.players.note),`${kind}: player note`);
    for(const command of support.commands)assert.ok(Object.hasOwn(dictionary,command.description),`${kind}: ${command.description}`);
  }
  for(const kind of ["fivem","enshrouded","valheim","dayz","cod-bo3"])assert.ok(Object.hasOwn(dictionary,consoleSupport(kind).reason??""),`${kind}: reason`);
});
test("Every template configuration label has an English entry",()=>{
  for(const file of readdirSync("templates").filter(name=>name.endsWith(".yaml"))){
    const template=parse(readFileSync(`templates/${file}`,"utf8"));
    for(const config of template.configs??[])for(const field of config.options??[])
      assert.ok(Object.hasOwn(messages,field.label.de),`${file}: ${field.label.de}`);
  }
});
