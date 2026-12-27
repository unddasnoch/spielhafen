import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {parse} from "yaml";
import {translate} from "../apps/panel/web/language.ts";
import {jsx} from "../apps/panel/web/jsx-runtime.ts";
import messages from "../apps/panel/web/english.json" with {type:"json"};

test("English navigation, status and dynamic port messages",()=>{
  assert.deepEqual(["Start","Meine Server","Katalog","Tresor","System","Anmelden"].map(translate),
    ["Home","My servers","Catalog","Vault","System","Sign in"]);
  assert.equal(translate("30120 ist frei (TCP/UDP)."),"30120 is available (TCP/UDP).");
  assert.equal(translate("7777 ist frei – TCP 7777 und UDP 7778 sind verfügbar."),"7777 is available – TCP 7777 and UDP 7778 are available.");
});
test("Localized labels preserve option values, user content and logs",()=>{
  const props=(tag:Parameters<typeof jsx>[0],extra:object={})=>jsx(tag,{children:"Start",...extra}).props as Record<string,unknown>;
  assert.equal(props("option").value,"Start");
  assert.equal(props("option").children,"Home");
  for(const tag of ["textarea","pre","code"] as const)assert.equal(props(tag).children,"Start");
  assert.equal(props("h3",{translate:"no"}).children,"Start");
  assert.equal(props("input",{value:"Start"}).value,"Start");
});
test("Every template configuration label has an English entry",()=>{
  for(const file of readdirSync("templates").filter(name=>name.endsWith(".yaml"))){
    const template=parse(readFileSync(`templates/${file}`,"utf8"));
    for(const config of template.configs??[])for(const field of config.options??[])
      assert.ok(Object.hasOwn(messages,field.label.de),`${file}: ${field.label.de}`);
  }
});
