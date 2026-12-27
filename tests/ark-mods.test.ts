import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseTemplate} from "../packages/templates/index.ts";
import {applyConfigChanges,configValues} from "../packages/config/managed.ts";
import {kitSettings} from "../packages/docker/kit-install.ts";
import {
  ARK_MAX_MODS,addModId,isValidModId,modsSupported,parseModIds,readIniValue,readPropertiesValue,removeModId,setIniValue,setPropertiesValue,
} from "../packages/docker/mods.ts";
import {fetchCurseForgeMods,fetchSteamWorkshopDetails} from "../packages/sources/mod-metadata.ts";

test("ARK: Mod-IDs prüfen, hinzufügen und entfernen",()=>{
  assert.equal(isValidModId("929420"),true);
  assert.equal(isValidModId("0"),false);
  assert.equal(isValidModId("0123"),false);
  assert.equal(isValidModId("12,34"),false);
  assert.equal(isValidModId(""),false);
  assert.equal(isValidModId("1".repeat(13)),false);
  assert.deepEqual(parseModIds(" 11, 22 ,11"),["11","22"]);
  assert.deepEqual(parseModIds(""),[]);
  assert.deepEqual(parseModIds(undefined),[]);
  assert.throws(()=>parseModIds("11,abc"),/ungültigen Eintrag/);
  assert.throws(()=>parseModIds("11;22"),/ungültigen Eintrag/);
  assert.throws(()=>parseModIds("11,,22"),/ungültigen Eintrag/);
  assert.throws(()=>parseModIds("11,"),/ungültigen Eintrag/);
  assert.equal(addModId("11,22","33"),"11,22,33");
  assert.equal(addModId("","33"),"33");
  assert.equal(addModId(undefined,"33"),"33");
  assert.throws(()=>addModId("11","11"),/bereits eingetragen/);
  assert.throws(()=>addModId("11","x1"),/Ungültige Mod-ID/);
  assert.equal(removeModId("11,22,33","22"),"11,33");
  assert.equal(removeModId("11","11"),"");
  assert.throws(()=>removeModId("11","99"),/nicht eingetragen/);
  const many=Array.from({length:ARK_MAX_MODS},(_,i)=>String(100+i)).join(",");
  assert.throws(()=>addModId(many,"999999"),/Maximal 100/);
});

test("ARK: Properties (ASA) und INI (ASE) ändern nur den Mod-Schlüssel",()=>{
  const props="# Server\nKarte=TheIsland_WP\nMods=929420\nSitzung=Test\n";
  assert.equal(readPropertiesValue(props,"Mods"),"929420");
  const next=setPropertiesValue(props,"Mods","929420,927131");
  assert.match(next,/^# Server$/m);
  assert.match(next,/^Karte=TheIsland_WP$/m);
  assert.match(next,/^Mods=929420,927131$/m);
  assert.match(next,/^Sitzung=Test$/m);
  assert.equal(readPropertiesValue(next,"Mods"),"929420,927131");
  const empty=setPropertiesValue(next,"Mods","");
  assert.match(empty,/^Mods=$/m);
  assert.equal(readPropertiesValue(empty,"Mods"),"");
  assert.match(setPropertiesValue("Karte=TheIsland_WP\n","Mods","17"),/^Karte=TheIsland_WP\nMods=17\n$/);

  const ini="[ServerSettings]\r\nServerName=Alt\r\n; Kommentar\r\n[Other]\r\nActiveMods=999\r\n";
  assert.equal(readIniValue(ini,"ServerSettings","ActiveMods"),undefined,"andere Sektion zählt nicht");
  assert.equal(readIniValue(ini,"Other","ActiveMods"),"999");
  const updated=setIniValue(ini,"ServerSettings","ActiveMods","731604991,1404697612");
  assert.equal(updated,"[ServerSettings]\nActiveMods=731604991,1404697612\nServerName=Alt\n; Kommentar\n[Other]\nActiveMods=999\n");
  const replaced=setIniValue(updated,"ServerSettings","ActiveMods","42");
  assert.equal(readIniValue(replaced,"ServerSettings","ActiveMods"),"42");
  assert.match(replaced,/^ServerName=Alt$/m);
  assert.match(replaced,/^\[Other\]\nActiveMods=999$/m);
  assert.equal(readIniValue(setIniValue(replaced,"ServerSettings","ActiveMods",""),"ServerSettings","ActiveMods"),"");
  const noSection=setIniValue("[Misc]\nA=1\n","ServerSettings","ActiveMods","7");
  assert.equal(noSection,"[Misc]\nA=1\n[ServerSettings]\nActiveMods=7\n");
});

test("ARK: Vorlagen, Kit-Prüfung und Config-Editor für Mod-IDs",()=>{
  const asa=parseTemplate(readFileSync("templates/ark-survival-ascended.yaml","utf8"));
  const se=parseTemplate(readFileSync("templates/ark-se.yaml","utf8"));
  assert.equal(modsSupported("ark-survival-ascended",{}),true);
  assert.equal(modsSupported("ark-se",{}),true);
  const modsOption=asa.configs[0].options.find(o=>o.key[0]==="Mods");
  assert.ok(modsOption&&modsOption.type==="text"&&modsOption.maxLength===256);
  const valid=kitSettings(asa,{Karte:"TheIsland_WP",Sitzung:"Test",Spieler:"16",Mods:"929420,927131"});
  assert.equal(valid.Mods,"929420,927131");
  assert.equal(kitSettings(asa,{Karte:"TheIsland_WP",Sitzung:"Test",Spieler:"16",Mods:""}).Mods,"");
  assert.throws(()=>kitSettings(asa,{Karte:"TheIsland_WP",Sitzung:"Test",Spieler:"16",Mods:"929420, 927131"}),/Mods/);
  assert.throws(()=>kitSettings(asa,{Karte:"TheIsland_WP",Sitzung:"Test",Spieler:"16",Mods:"abc"}),/Mods/);

  const asaSpec=asa.configs[0];
  assert.deepEqual(configValues("properties","Karte=TheIsland_WP\nMods=1,2\n",asaSpec.options),{Karte:"TheIsland_WP",Mods:"1,2"});
  const emptied=applyConfigChanges("properties","Karte=TheIsland_WP\nMods=1,2\n",asaSpec.options,{Mods:""});
  assert.match(emptied,/^Mods=$/m);
  const setMods=applyConfigChanges("properties","Karte=TheIsland_WP\nMods=\n",asaSpec.options,{Mods:"929420"});
  assert.equal(configValues("properties",setMods,asaSpec.options).Mods,"929420");

  const seSpec=se.configs[0];
  assert.ok(seSpec.options.some(o=>o.key.join(".")==="ServerSettings.ActiveMods"&&o.type==="text"&&o.maxLength===256));
  const seCleared=applyConfigChanges("ini","[ServerSettings]\nServerName=Alt\nActiveMods=11,22\n",seSpec.options,{"ServerSettings.ActiveMods":""});
  assert.match(seCleared,/^ActiveMods=$/m);
  assert.equal(configValues("ini",seCleared,seSpec.options)["ServerSettings.ActiveMods"],"");
  const seSet=applyConfigChanges("ini","[ServerSettings]\nServerName=Alt\n",seSpec.options,{"ServerSettings.ActiveMods":"11,22"});
  assert.equal(configValues("ini",seSet,seSpec.options)["ServerSettings.ActiveMods"],"11,22");
});

test("ARK-Metadaten: Steam- und CurseForge-Antworten robust lesen",async()=>{
  const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json"}});

  let calledUrl="",calledBody="";
  const steamFetch=(async (url:RequestInfo|URL,init?:RequestInit)=>{
    calledUrl=String(url);calledBody=String(init?.body??"");
    return json({response:{publishedfiledetails:[
      {publishedfileid:"731604991",result:1,title:"Structures Plus (S+)"},
      {publishedfileid:"999",result:9,title:"Entfernt"},
    ]}});
  }) as typeof fetch;
  const steam=await fetchSteamWorkshopDetails(["731604991","999","731604991","ungültig"],steamFetch);
  assert.match(calledUrl,/GetPublishedFileDetails/);
  assert.match(calledBody,/itemcount=2/);
  assert.match(calledBody,/publishedfileids%5B0%5D=731604991/);
  assert.equal(steam["731604991"].title,"Structures Plus (S+)");
  assert.equal(steam["731604991"].url,"https://steamcommunity.com/sharedfiles/filedetails/?id=731604991");
  assert.equal(steam["999"],undefined,"fehlgeschlagene Einträge werden übersprungen");
  assert.deepEqual(await fetchSteamWorkshopDetails([],steamFetch),{});
  assert.deepEqual(await fetchSteamWorkshopDetails(["731604991"],(async()=>{throw Error("offline");}) as typeof fetch),{});
  assert.deepEqual(await fetchSteamWorkshopDetails(["731604991"],(async()=>json({},500)) as typeof fetch),{});
  assert.deepEqual(await fetchSteamWorkshopDetails(["731604991"],(async()=>new Response("kein json")) as typeof fetch),{});

  let cfInit:RequestInit|undefined;
  const curseFetch=(async (_url:RequestInfo|URL,init?:RequestInit)=>{
    cfInit=init;
    return json({data:[
      {id:929420,name:"Super Spyglass Plus",summary:"Zeigt Dino-Infos beim Zielen.",links:{websiteUrl:"https://www.curseforge.com/ark-survival-ascended/mods/super-spyglass-plus"}},
      {id:927131,name:"Ohne Link",summary:"",links:{websiteUrl:"javascript:alert(1)"}},
    ]});
  }) as typeof fetch;
  const mods=await fetchCurseForgeMods(["929420","927131"],"test-key",curseFetch);
  assert.equal(cfInit?.body,JSON.stringify({modIds:[929420,927131]}));
  assert.equal((cfInit?.headers as Record<string,string>)["x-api-key"],"test-key");
  assert.equal(mods["929420"].title,"Super Spyglass Plus");
  assert.equal(mods["929420"].summary,"Zeigt Dino-Infos beim Zielen.");
  assert.match(mods["929420"].url??"",/^https:\/\/www\.curseforge\.com\//);
  assert.equal(mods["927131"].url,undefined,"nur HTTPS-Links werden übernommen");
  assert.equal(mods["927131"].summary,undefined);
  let called=false;
  assert.deepEqual(await fetchCurseForgeMods(["929420"],"",(async()=>{called=true;return json({});}) as typeof fetch),{});
  assert.equal(called,false,"ohne API-Key keine Anfrage");
  assert.deepEqual(await fetchCurseForgeMods(["929420"],"test-key",(async()=>json({},403)) as typeof fetch),{});
  assert.deepEqual(await fetchCurseForgeMods(["929420"],"test-key",(async()=>{throw Error("offline");}) as typeof fetch),{});
});
