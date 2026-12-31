import {readFileSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {kits} from "../packages/templates/server-kits.ts";
import {MANAGED_KINDS} from "../packages/docker/management.ts";
import inventory from "../tests/inventory-v1.json" with {type:"json"};
import registry from "../backend/internal/registry/catalog.json" with {type:"json"};

const read=(p:string)=>readFileSync(p,"utf8").replaceAll("\r\n","\n");
const website=process.argv.includes("--site");
const target="tests/g14-matrix.json";
const site=website?{
  revision:execFileSync("git",["-C","../spielhafen-site","rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  ids:[...read("../spielhafen-site/games.js").matchAll(/"id":\s*"([\w-]+)"/g)].map(m=>m[1]).sort()
}:JSON.parse(read(target)).site as {revision:string;ids:string[]};
const cards=read("apps/panel/web/catalog.tsx").split("export const games:GameCard[]=[")[1].split("];")[0];
const panel=[...[...cards.matchAll(/\{id:"([\w-]+)",title/g)].map(m=>m[1]),...Object.keys(kits)].sort();
const aliases:Record<string,string>={vanilla:"minecraft",gtav:"fivem",bf3:"venice-unleashed",csgo:"csgo-legacy","7-days-to-die":"seven-days-to-die","ark-survival-evolved":"ark-se","minecraft-bedrock":"bedrock","terraria-tmodloader":"terraria","terraria-tshock":"terraria"};
const all=new Map<string,Set<string>>();
function add(game:string,v="standard"){
  if(!all.has(game))all.set(game,new Set());
  all.get(game)!.add(v);
}
for(const g of registry.games){
 for(const v of g.variants){
  const id=typeof v==="string"?v:v.id;
  if(g.id==="paper")add("minecraft","paper");
  else add(g.id,id===g.id?"standard":id);
 }
}
const normalized=[...new Set(panel.flatMap(id=>id==="call-of-duty"?[...all.keys()].filter(k=>/^cod(?:-|2|4x|$)/.test(k)):[aliases[id]??id]))].sort();
for(const id of [...inventory.games.map(x=>x.kind),...MANAGED_KINDS,...site.ids,...normalized])if(!all.has(id))add(id);
for(const v of ["modrinth","curseforge","local-pack"])add("minecraft",v);
for(const v of ["blueprint","node","python","dotnet","java","rails"])add("custom",v);
const compare=(a:string[],b:string[])=>a.filter(k=>!b.includes(k));
const legacy=inventory.games.map(x=>x.kind).sort();
const templates=inventory.templates.map(x=>x.name.replace(/\.yaml$/,"")).sort();
const currentTemplates=registry.games.map(x=>x.id).sort();
const current=[...MANAGED_KINDS].sort();
const diff={panelOnly:compare(normalized,site.ids),siteOnly:compare(site.ids,normalized),newManaged:compare(current,legacy),removedManaged:compare(legacy,current),siteWithoutManaged:compare(site.ids,current),templatesAdded:compare(currentTemplates,templates),templatesRemoved:compare(templates,currentTemplates)};
const cases=["source","requirements","install","settings","credentials","world-input","world-effect","local","external","client","restart","restore","update","rollback","extensions","cleanup"];
const sources:Record<string,[string,string,number,string]>={
 "minecraft.vanilla":["26.4.1","https://piston-meta.mojang.com/mc/game/version_manifest_v2.json",64187408,"EULA"],
 "minecraft.paper":["26.3 #278 STABLE","https://fill.papermc.io/v3/projects/paper/versions/26.3/builds",55330203,"EULA"],
 "minecraft.fabric":["26.4.1 / loader 0.20.1","https://meta.fabricmc.net/v2/versions/loader/26.4.1",64187408,"EULA; Vanilla bytes only"],
 "bedrock.release":["1.26.71.1","https://net-secondary.web.minecraft-services.net/api/v1.0/download/links?platform=serverBedrockLinux",102077898,"EULA"],
 "bedrock.preview":["1.27.0.22","https://net-secondary.web.minecraft-services.net/api/v1.0/download/links?platform=serverBedrockLinux",101967456,"EULA"],
 "factorio.stable":["2.1.28","https://factorio.com/api/latest-releases",62999124,"terms"],
 "factorio.experimental":["2.1.28","https://factorio.com/api/latest-releases",62999124,"terms"],
 "openmp.standard":["1.6.7.3218","https://github.com/openmultiplayer/open.mp/releases/tag/v1.6.7.3218",32109734,""],
 "terraria.vanilla":["1.4.6.2","https://terraria.org/api/get/dedicated-servers-names/",57392259,""],
 "terraria.tmodloader":["2026.10.3.1","https://github.com/tModLoader/tModLoader/releases/tag/v2026.10.3.1",61168136,""],
 "terraria.tshock":["6.2.1 / Terraria 1.4.5.8","https://github.com/Pryaxis/TShock/releases/tag/v6.2.1",34419595,""],
 "core-keeper.standard":["27381648","https://api.steamcmd.net/v1/info/1963720",192830624,"Steam manifest; size estimate for earlier build"],
 "valheim.standard":["27032955","https://api.steamcmd.net/v1/info/896660",1912381408,"Linux depot estimate"]
};
const rows=[...all].flatMap(([game,variants])=>[...variants].map(variant=>{
 const id=game+"."+variant;
 const src=sources[id];
 if(!src)return {id,scope:"optional"};
 const [build,url,bytes,note]=src;
 const tested=["minecraft","bedrock","factorio","core-keeper","valheim"].includes(game);
 const blocker=tested?"":note;
 const scope="required";
 const results=cases.map((name,i)=>{
   let state=blocker?"blocked":"open",evidence=blocker;
   if(i===0){state=blocker?"metadata":"live";evidence=url}
   else if(i===8||i===9){state="deferred";evidence="external network / player test"}
   else if(tested){
     const core=game==="core-keeper",fac=game==="factorio";
     const run="scripts/g14-live.mjs "+(core?"core":variant);
     state="open";evidence="No live evidence in this run";
     if([1,2,15].includes(i)){state="live";evidence=run}
     if(i===3||i===7){state="partial";evidence=run+"; "+(core?"UDP 7777 only":fac?"UDP 34197 and local RCON":game==="bedrock"?"TCP6 19132 offline, no UDP evidence":"TCP 25565 and Done")}
     if(!core&&[5,6,10,11].includes(i)){
       state="live";evidence=run+"; seed 147258369 before and after byte-compared world restore; "+(fac?"RCON surface query, build 88205":game==="bedrock"?"worlds/world/level.dat, offline mode":"world .dat bytes, SIGTERM 143")
     }
     if(core||game==="valheim"){
       evidence="Manual Docker test: images/"+game+"/run.sh; "+(core?"UDP 7777, GameInfo, TERM exit 0, data/worlds/0.world.gzip (44486 bytes)":"UDP 2457, SIGINT exit 0, Hafen14/_main.1.db2 → _main.2.db2");
       if([5,10,11,13].includes(i))state="live";
       if(i===6)state=core?"partial":"live";
       if(i===4)state="partial";
       if(i===13)evidence+=core?"; missing config exit 42, restored byte-identical data":"; empty password exit 44 on isolated copy, valid password starts";
        if(state==="open")evidence="No current live evidence";
        if(i===12){state="partial";evidence=`scripts/g14-steam.mjs ${game}; SteamCMD validate ${build}, byte comparison and ${core?"matching world backup":"DB generation 2"}; no different release`}
        if(i===14){state="blocked";evidence=core?"No compatible test mod supplied; native modloader config generated":"No native mod loader; no external executable loader approved"}
     }
     if(!core&&game!=="valheim"){
       if(i===7){state="live";evidence=run+"; "+(fac?"RCON seed reply":game==="bedrock"?"TCP loopback 19132 offline":"status ping 25565 on target build")}
       if(i===12){state=game==="bedrock"?"partial":"live";evidence=run+"; snapshot diff, restart and seed check; from "+(fac?"2.1.27 build 88162":game==="bedrock"?"same build (previous package unavailable)":variant==="paper"?"26.2 #135":"26.4")}
       if(i===13){state="live";evidence=run+"; missing "+(game==="minecraft"?"jar":"config")+", failed start, restore and byte comparison"}
       if(i===14){state="live";evidence=run+"; "+(fac?"HafenMod14 loaded before and after upgrade":game==="bedrock"?"HafenExtension14 in active pack stack":"HafenExtension14 startup marker before and after upgrade")}
     }
     if(game==="minecraft"){
       if(i===3){state="live";evidence=run+"; status JSON Hafen14, limit 6, TCP 25565; Fabric reply only on 26.4.1"}
       if(i===4){state="partial";evidence=run+"; no native join password, "+(variant==="vanilla"?"RCON listener off then on":"RCON off verified")}
       if(variant==="vanilla"&&i===14){state="n/a";evidence="Vanilla has no native plugin or mod loader"}
     }
     if(game==="bedrock"&&i===4){state="n/a";evidence="No native join or role password; identities and permissions are separate"}
     if(fac&&i===4){state="partial";evidence=run+"; generated RCON secret worked locally"}
   }
   else if(!blocker){
     const omp=game==="openmp";
     evidence=omp?"scripts/g14-openmp.ts":"scripts/g14-terraria.ts "+variant;
     if([1,2,7,10,15].includes(i))state="live";
     if(omp){
       if(i===3){state="live";evidence+="; UDP 7777, names and limits 12/13/14"}
        if(i===4){state="live";evidence+="; query lock and in-process GetConsoleVarAsBool(rcon.enable) both 0/1/0"}
       if(i===5||i===6){state="n/a";evidence="Bundled modes do not generate a persistent world"}
       if(i===11||i===12){state="live";evidence+="; 1.5.8.3079 → 1.6.7.3218, config, scriptfiles marker and restored UDP response"}
        if(i===14){state="live";evidence+="; compiled Pawn filterscripts/probe.amx ran on three starts and wrote the expected state"}
        if(i===13){state="live";evidence+="; replaced test executable, nonzero exit, restored binary and UDP response"}
     }else{
        if(i===3){state="partial";evidence+="; TCP 7777, maxplayers=6 file only"}
        if(i===4){state="partial";evidence+="; password off/on/off, port reachable; no verified password enforcement"}
        if(variant!=="vanilla"&&(i===3||i===4)){state="live";evidence+="; G14_PROBE from g14-terraria-probe.cs: public runtime limit 6 and join password set false/true/false; TCP 7777 and Hafen14 world; client authentication deferred"}
        if(i===14){
          state=variant==="vanilla"?"n/a":"partial";
          evidence=variant==="vanilla"?"No native plugin loader":variant==="tshock"?"Bundled TShockAPI only, no third-party plugin":"tModLoader started with empty mod list";
        }
       if([5,6,11,13].includes(i)){state="live";evidence+="; seed 147258369, world copy and failed start exit 42"}
       if(i===12){state="live";evidence+="; from "+(variant==="vanilla"?"1.4.6.1":variant==="tshock"?"6.1.0":"2026.10.3.0")+"; world and config byte comparison, seed after restart"}
     }
     if(state==="open")evidence="No current live evidence";
   }
   return {test:`T14.${id}.${String(i+1).padStart(2,"0")}`,name,state,evidence};
 });
 return {id,scope,build,url,bytes,blocker,results};
})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
assert.equal(rows.filter(r=>r.results).length,Object.keys(sources).length);
const tests=rows.flatMap(row=>row.results??[]);
assert.equal(tests.length,208);
assert.equal(new Set(tests.map(t=>t.test)).size,tests.length);
for(const t of tests){
 assert(t.evidence.trim().length>0,t.test);
 if(t.name==="external"||t.name==="client")assert.equal(t.state,"deferred",t.test);
}
console.log(Object.fromEntries([...new Set(tests.map(t=>t.state))].map(state=>[state,tests.filter(t=>t.state===state).length])));
const data=JSON.stringify({date:"2026-12-31",site,panel,normalized,diff,rows},null,2)+"\n";
if(process.argv.includes("--check"))assert.equal(read(target)===data,true,"Reconcile the current catalog and site");
else writeFileSync(target,data);
console.log(panel.length,normalized.length,site.ids.length,diff,rows.length);
