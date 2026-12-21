import {test} from "node:test";
import assert from "node:assert/strict";
import {mergeConfig} from "../packages/config/merge.ts";

test("properties: Nutzerwerte, Kommentare, neue Schlüssel und entfernte Optionen",()=>{
  const args=["properties","a=1\nb=2\nc=3\n","! Hinweis\r\na=4\r\nb=2\r\nc=3\r\nx=extra\r\n","a=1\nb=3\nd=4\n"] as const;
  const {text,conflicts}=mergeConfig(...args);
  assert.equal(text,args[2]);assert.equal(conflicts.length,1);
  assert.equal(conflicts[0].key,"c");assert.equal(conflicts[0].removed,true);
  assert.equal(mergeConfig(...args,{[conflicts[0].id]:"new"}).text,"! Hinweis\r\na=4\r\nb=3\r\nx=extra\r\nd=4\r\n");
});
test("INI: Abschnitt, Inline-Kommentar und gleicher Schlüssel in anderem Abschnitt",()=>{
  const out=mergeConfig("ini","[A]\nx=1\n[B]\nx=2","[A]\nx=1 ; Hinweis\n[B]\nx=5","[A]\nx=4\n[B]\nx=2\n[C]\ny=3");
  assert.equal(out.text,"[A]\nx=4 ; Hinweis\n[B]\nx=5\n[C]\ny=3");
});
test("JSON: Listen atomar, null von fehlendem Wert unterschieden",()=>{
  const args=["json",'{"net":{"a":[1],"b":null,"c":1}}','{"net":{"a":[2],"b":null}}','{"net":{"a":[3],"b":true,"c":1}}'] as const;
  const {conflicts}=mergeConfig(...args);
  assert.equal(conflicts[0].key,"net.a");
  assert.deepEqual(JSON.parse(mergeConfig(...args,{[conflicts[0].id]:"mine"}).text),{net:{a:[2],b:true}});
});
test("YAML: Nutzerkommentar und verschachtelte Werte",()=>{
  const out=mergeConfig("yaml","net:\n  a: 2\n","net:\n  a: 2 # Info\n","net:\n  a: 3\n  b: true\n");
  assert.match(out.text,/a: 3 # Info/);assert.match(out.text,/b: true/);
});
test("Unbekanntes Format, doppelte Schlüssel und Aliase brechen ab",()=>{
  for(const [format,text] of [["xml","<a/>"],["ini","a=1\na=2"],["json",'{"a":1,"a":2}'],["yaml","x: &s 7\ny: *s"]])
    assert.throws(()=>mergeConfig(format,text,text,text));
});
test("Nutzerlöschung, gleichzeitige Änderung und geheime Werte",()=>{
  const out=mergeConfig("properties","a=1\nb=2\npassword=old","a=3\npassword=secret","a=3\nb=4\npassword=next");
  assert.equal(out.conflicts.length,3);
  assert.ok(!JSON.stringify(out.conflicts).includes("secret"));
});
test("Entfernen des letzten Schlüssels und neue Optionen in einer leeren Datei",()=>{
  const {conflicts}=mergeConfig("properties","old=a","old=b","");
  assert.equal(conflicts[0].key,"old");
  assert.equal(mergeConfig("properties","old=a","old=b","",{[conflicts[0].id]:"new"}).text,"");
  assert.equal(mergeConfig("properties","","# mein Kommentar","b=2").text,"# mein Kommentar\nb=2");
});
