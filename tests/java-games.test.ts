import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isJavaGame,javaHeapDefault,parseJavaHeap,MIN_JAVA_HEAP_MIB,MAX_JAVA_HEAP_MIB} from "../packages/templates/java-games.ts";
import {parseTemplate} from "../packages/templates/index.ts";
import {kitSettings} from "../packages/docker/kit-install.ts";
import {makeKit} from "../packages/templates/server-kits.ts";

const source=(path:string)=>readFileSync(path,"utf8");

test("Java-Spiele: Heap-Auswahl mit automatischem Docker-Puffer",()=>{
  assert.equal(isJavaGame("minecraft"),true);
  assert.equal(isJavaGame("hytale"),true);
  assert.equal(isJavaGame("project-zomboid"),true);
  assert.equal(isJavaGame("palworld"),false);
  assert.equal(isJavaGame("fivem"),false);
  assert.equal(javaHeapDefault("hytale"),6144);
  assert.equal(javaHeapDefault("project-zomboid"),6144);
  assert.equal(parseJavaHeap("hytale",undefined),6144);
  assert.equal(parseJavaHeap("hytale",4096),4096);
  assert.equal(parseJavaHeap("hytale",undefined,8192),8192);
  assert.throws(()=>parseJavaHeap("hytale",MIN_JAVA_HEAP_MIB-1),/Arbeitsspeicher/);
  assert.throws(()=>parseJavaHeap("hytale",MAX_JAVA_HEAP_MIB+1),/Arbeitsspeicher/);
  assert.throws(()=>parseJavaHeap("hytale",2048.5),/Arbeitsspeicher/);
});

test("Hytale: Heap in MiB und Migration alter HeapGiB-Werte",()=>{
  const template=parseTemplate(source("templates/hytale.yaml"));
  assert.deepEqual(kitSettings(template,{}),{HeapMiB:"6144",BackupMinuten:"30"});
  assert.deepEqual(kitSettings(template,{HeapMiB:"8192",BackupMinuten:"45"}),{HeapMiB:"8192",BackupMinuten:"45"});
  assert.deepEqual(kitSettings(template,{HeapGiB:"9"}),{HeapMiB:"9216",BackupMinuten:"30"});
  assert.match(makeKit("hytale",{}).script,/Xmx\$\{HeapMiB\}M/);
  assert.throws(()=>kitSettings(template,{HeapMiB:"512"}));
});

test("Java-Spiele: Einrichtung und Einstellungen nutzen HeapField statt Java-Speicher-Eingabe",()=>{
  assert.match(source("apps/panel/web/blueprints.tsx"),/<HeapField\b/);
  const setup=source("apps/panel/web/steam-game.tsx");
  assert.match(setup,/<HeapField\b/);
  assert.match(setup,/cpuOnly=\{java\}/);
  assert.match(setup,/o\.key\[0\]==="HeapGiB"/);
  assert.match(setup,/heap\}/);
  const settings=source("apps/panel/web/my-servers.tsx");
  assert.match(settings,/<HeapField\b/);
  assert.match(settings,/cpuOnly=\{java\}/);
  assert.match(settings,/heap:javaHeap/);
  assert.match(setup,/leading=\{java\?\(host=><HeapField/);
  assert.match(settings,/leading=\{java\?\(host=><HeapField/);
  assert.doesNotMatch(setup,/resource-fields heap-fields/);
  assert.match(source("apps/panel/web/main.tsx"),/leading=\{<HeapField/);
  const fieldSource=source("apps/panel/web/resources.tsx");
  assert.match(fieldSource,/leading\?:ReactNode\|\(\(host\?:HostResources\)=>ReactNode\)/);
  assert.match(fieldSource,/\{typeof leading==="function"\?leading\(host\):leading\}/);
  assert.match(fieldSource,/<div className="resource-fields">\n    \{typeof leading/);
  const api=source("apps/panel/api/server.ts");
  assert.match(api,/isJavaHeapOption/);
  assert.match(api,/SPIELHAFEN_JAVA_HEAP_MIB/);
  assert.match(api,/persistJavaHeap/);
  const helper=source("packages/docker/resources.ts");
  assert.match(helper,/reconcileJavaResourceSettings/);
  assert.match(helper,/envUpdates\?:Record<string,string>/);
  assert.match(source("packages/docker/steam-games.ts"),/SPIELHAFEN_JAVA_HEAP_MIB/);
  assert.match(source("images/managed-kit/run.sh"),/SPIELHAFEN_JAVA_HEAP_MIB/);
  assert.match(source("images/project-zomboid/run.sh"),/SPIELHAFEN_JAVA_HEAP_MIB/);
  assert.match(source("apps/panel/web/resources.tsx"),/Memory \(RAM \+ JVM buffer\)":"Arbeitsspeicher \(RAM \+ JVM-Puffer\)"/);
  assert.match(source("apps/panel/web/resources.tsx"),/Arbeitsspeicher für das Spiel\. Docker ergänzt automatisch 1024 MiB JVM-Puffer\./);
});