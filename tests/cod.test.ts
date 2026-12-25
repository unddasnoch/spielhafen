import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {parseTemplate} from "../packages/templates/index.ts";
import {applyConfigChanges,configValues,type ConfigOption} from "../packages/config/managed.ts";
import {COD_PROFILE_IDS,COD_PROFILES,COD_VERSION_ID,codImages,codVersion} from "../packages/docker/cod.ts";
import {DIRECT_IDS,DIRECT_GAMES,directAdapter,isDirectGameId} from "../packages/docker/direct-games.ts";
import {managedConfigSpecs} from "../packages/docker/management.ts";
import {compareVersions} from "../packages/docker/versions.ts";
import {consoleSupport} from "../packages/docker/console.ts";

const template=(id:string)=>parseTemplate(readFileSync(`templates/${id}.yaml`,"utf8"));
function defaultConfig(id:string){
  const script=readFileSync(`images/${id}/run.sh`,"utf8");
  const match=/cat > "\$cfg" <<'EOF'\r?\n([\s\S]*?)\r?\nEOF/.exec(script);
  assert.ok(match,`Standardkonfiguration in images/${id}/run.sh fehlt`);
  return match[1]+"\n";
}

test("Call of Duty: fünf klassische Profile und Black Ops III als ein Direct-Paket registriert",()=>{
  assert.deepEqual([...COD_PROFILE_IDS],["cod","cod-uo","cod2","cod4x","cod-waw"]);
  assert.deepEqual([...DIRECT_IDS],["bedrock","factorio","windrose","cod","cod-uo","cod2","cod4x","cod-waw","cod-bo3"]);
  assert.equal(DIRECT_GAMES.length,9);
  for(const id of COD_PROFILE_IDS){
    assert.equal(isDirectGameId(id),true,id);
    const adapter=directAdapter(id)!;
    assert.equal(adapter.id,id);
    assert.equal(adapter.label,COD_PROFILES[id].label);
    assert.equal(adapter.brand,COD_PROFILES[id].brand);
    assert.equal(adapter.image,codImages[id]);
    assert.equal(adapter.template.source.kind,"cod");
    assert.equal(adapter.template.source.kind==="cod"&&adapter.template.source.profile,id);
    assert.ok(managedConfigSpecs(id).length===1,id);
    assert.equal(consoleSupport(id).supported,true,id);
  }
  assert.equal(isDirectGameId("cod-bo3"),true);
  const bo3=directAdapter("cod-bo3")!;
  assert.equal(bo3.label,"Call of Duty: Black Ops III");
  assert.equal(bo3.brand,"cod-bo3");
  assert.equal(bo3.image,"spielhafen-cod-bo3:1");
  assert.equal(bo3.template.experimental,true);
  assert.equal(bo3.template.runtime,"wine");
  assert.equal(bo3.template.source.kind==="cod"&&bo3.template.source.profile,"cod-bo3");
  assert.ok(managedConfigSpecs("cod-bo3").length===1);
  assert.equal(consoleSupport("cod-bo3").supported,false);
});

test("Call of Duty: Black Ops III als experimentelles SteamCMD-/Wine-Profil",()=>{
  const t=template("cod-bo3");
  assert.equal(t.id,"cod-bo3");
  assert.equal(t.name,"Call of Duty: Black Ops III");
  assert.equal(t.experimental,true);
  assert.equal(t.runtime,"wine");
  assert.equal(t.start,"cod");
  assert.deepEqual(t.ports.map(p=>`${p.container}/${p.protocol}`),["27017/udp"]);
  assert.equal(t.configs.length,1);
  assert.equal(t.configs[0].path,"panel/server.conf");
  assert.equal(t.configs[0].format,"properties");
  assert.deepEqual(t.configs[0].options.map(o=>o.key[0]),["name","description","password","rcon_password","playlist","fs_game","logfile"]);
  assert.equal(t.requirements.length,1);
  assert.equal(t.requirements[0].type,"eula");
  assert.equal(t.requirements[0].id,"steam");
  assert.equal(t.requirements[0].url,"https://store.steampowered.com/subscriber_agreement/?l=german");
  assert.ok(t.protected.includes("UnrankedServer/machinecfg/playlists.info"));
  assert.ok(typeof t.diskMiB==="number"&&t.diskMiB>=8192);
  const raw="name=Mein Server\ndescription=Test\npassword=\nrcon_password=geheim\nplaylist=1\nfs_game=usermaps\nlogfile=2\n";
  const values=configValues("properties",raw,t.configs[0].options);
  assert.equal(values.name,"Mein Server");
  assert.equal(values.fs_game,"usermaps");
  const next=configValues("properties",applyConfigChanges("properties",raw,t.configs[0].options,{name:"Black Ops Test",playlist:"2"}),t.configs[0].options);
  assert.equal(next.name,"Black Ops Test");
  assert.equal(next.playlist,"2");
  assert.equal(next.rcon_password,"geheim");
});

test("Call of Duty: Vorlagen, Ports und Konfigurationspfade je Titel",()=>{
  const expected:Record<string,{config:string;port:number;gametype:string;map:string}> = {
    cod:{config:"main/server.cfg",port:28960,gametype:"tdm",map:"mp_neuville"},
    "cod-uo":{config:"uo/server.cfg",port:28960,gametype:"tdm",map:"mp_cassino"},
    cod2:{config:"main/server.cfg",port:28960,gametype:"tdm",map:"mp_leningrad"},
    cod4x:{config:"main/server.cfg",port:28960,gametype:"war",map:"mp_crossfire"},
    "cod-waw":{config:"main/server.cfg",port:28960,gametype:"war",map:"mp_castle"}
  };
  for(const id of COD_PROFILE_IDS){
    const t=template(id);
    assert.equal(t.id,id);
    assert.equal(t.runtime,"linux");
    assert.equal(t.start,"cod");
    assert.equal(t.experimental,false);
    assert.deepEqual(t.ports.map(p=>`${p.container}/${p.protocol}`),[`${expected[id].port}/udp`]);
    assert.equal(t.requirements.length,1);
    assert.equal(t.requirements[0].type,"eula");
    assert.equal(t.requirements[0].id,"activision");
    assert.equal(t.requirements[0].url,"https://www.activision.com/legal/terms-of-use");
    assert.equal(t.configs.length,1);
    assert.equal(t.configs[0].path,expected[id].config);
    assert.equal(t.configs[0].format,"cod");
    assert.ok(typeof t.diskMiB==="number"&&t.diskMiB>0,id);
    const keys=t.configs[0].options.map(o=>o.key[0]);
    assert.ok(keys.includes("sv_startmap")&&keys.includes("sv_hostname")&&keys.includes("g_gametype"),id);
    assert.ok(keys.includes("sv_maprotation")&&keys.includes("logfile")&&keys.includes("sv_maxclients"),id);
    const gametype=t.configs[0].options.find(o=>o.key[0]==="g_gametype");
    assert.equal(gametype?.type,"choice");
    assert.ok(gametype?.type==="choice"&&gametype.values.includes(expected[id].gametype),id);
    const map=t.configs[0].options.find(o=>o.key[0]==="sv_startmap");
    assert.equal(map?.type,"choice");
    assert.ok(map?.type==="choice"&&map.values[0]===expected[id].map,id);
    const rotation=t.configs[0].options.find(o=>o.key[0]==="sv_maprotation");
    assert.equal(rotation?.type,"text");
  }
  assert.ok(template("cod-uo").configs[0].options.some(o=>o.key[0]==="scr_allow_flak88"));
  assert.ok(template("cod4x").configs[0].options.some(o=>o.key[0]==="sv_authtoken"&&o.type==="password"));
  assert.equal(template("cod").configs[0].options.some(o=>o.key[0]==="rcon_password"),false);
  assert.ok(template("cod").configs[0].options.some(o=>o.key[0]==="rconpassword"));
  assert.ok(template("cod2").configs[0].options.some(o=>o.key[0]==="rcon_password"));
});

test("Call of Duty: Startkarte und Spielmodus stehen in der Standardkonfiguration",()=>{
  const expected:Record<string,{gametype:string;map:string}> = {
    cod:{gametype:"tdm",map:"mp_neuville"},
    "cod-uo":{gametype:"tdm",map:"mp_cassino"},
    cod2:{gametype:"tdm",map:"mp_leningrad"},
    cod4x:{gametype:"war",map:"mp_crossfire"},
    "cod-waw":{gametype:"war",map:"mp_castle"}
  };
  for(const id of COD_PROFILE_IDS){
    const t=template(id),spec=t.configs[0],raw=defaultConfig(id);
    const values=configValues("cod",raw,spec.options);
    assert.equal(values.sv_startmap,expected[id].map,id);
    assert.equal(values.g_gametype,expected[id].gametype,id);
    assert.ok(values.sv_maprotation?.includes(`map ${expected[id].map}`),id);
    assert.ok(values.sv_maprotation?.startsWith(`gametype ${expected[id].gametype}`),id);
    assert.equal(values.sv_pure,"true",id);
    assert.equal(values.sv_startmap?.length&&typeof values.sv_hostname,"string");
    // Jede Option mit Schlüssel im Standard darf nicht doppelt vorkommen und bleibt lesbar.
    const next=applyConfigChanges("cod",raw,spec.options,{sv_hostname:"Testserver",sv_maxclients:"12",g_allowvote:"false"});
    const after=configValues("cod",next,spec.options);
    assert.equal(after.sv_hostname,"Testserver",id);
    assert.equal(after.sv_maxclients,"12",id);
    assert.equal(after.g_allowvote,"false",id);
    assert.equal(after.sv_startmap,expected[id].map,id);
    assert.ok(next.includes("// Spielhafen"),id);
  }
});

test("Call of Duty: Konfigurationsformat set/Quotes/Kommentare",()=>{
  const list:ConfigOption[]=[{key:["sv_hostname"],type:"text",maxLength:64,label:{de:"Name"}},{key:["sv_maxclients"],type:"integer",min:1,max:64,label:{de:"Spieler"}},
    {key:["g_password"],type:"password",maxLength:64,label:{de:"Passwort"}},{key:["sv_pure"],type:"boolean",label:{de:"Pure"}},
    {key:["g_gametype"],type:"choice",values:["tdm","war"],label:{de:"Modus"}},{key:["logfile"],type:"integer",min:0,max:2,label:{de:"Log"}}];
  const raw=[
    "// Kommentar bleibt",
    "set sv_hostname \"Mein \\\"Server\\\"\" // Kommentar am Ende",
    "seta sv_maxclients 16",
    "set g_password \"\"",
    "set sv_pure 1",
    "set g_gametype \"tdm\"",
    "set custom_unknown \"bleibt erhalten\"",
    "// set sv_maxclients 99",
    ""
  ].join("\n");
  const values=configValues("cod",raw,list);
  assert.deepEqual(values,{sv_hostname:'Mein "Server"',sv_maxclients:"16",g_password:"",sv_pure:"true",g_gametype:"tdm"});
  const next=applyConfigChanges("cod",raw,list,{sv_hostname:"Neu \"A\" \\ B",sv_maxclients:"24",g_password:"geheim",sv_pure:"false",g_gametype:"war",logfile:"2"});
  assert.match(next,/set sv_hostname "Neu \\"A\\" \\\\ B"/);
  assert.match(next,/seta sv_maxclients 24/);
  assert.match(next,/set g_password "geheim"/);
  assert.match(next,/set sv_pure 0/);
  assert.match(next,/set g_gametype war/);
  assert.match(next,/set logfile 2/);
  assert.match(next,/^set custom_unknown "bleibt erhalten"$/m);
  assert.match(next,/^\/\/ Kommentar bleibt$/m);
  assert.match(next,/^\/\/ set sv_maxclients 99$/m);
  assert.equal(configValues("cod",next,list).sv_hostname,'Neu "A" \\ B');
  assert.equal(configValues("cod",applyConfigChanges("cod","",list,{sv_hostname:"Leer",sv_pure:"true",logfile:"0"}),list).sv_pure,"true");
  assert.throws(()=>configValues("cod","set sv_hostname \"offen\n",list),/Nicht geschlossene/);
  assert.throws(()=>configValues("cod","set sv_hostname \"a\" müll\n",list),/Ungültiger Wert/);
  assert.throws(()=>configValues("cod","set sv_hostname \"a\"\nseta sv_hostname \"b\"\n",list),/Mehrdeutige Einstellung/);
});

function jpegSize(file:string){
  const bytes=readFileSync(file);
  if(bytes[0]!==0xff||bytes[1]!==0xd8)return null;
  let offset=2;
  while(offset+9<bytes.length){
    if(bytes[offset]!==0xff)return null;
    const marker=bytes[offset+1],length=bytes.readUInt16BE(offset+2);
    if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker))
      return {height:bytes.readUInt16BE(offset+5),width:bytes.readUInt16BE(offset+7)};
    offset+=2+length;
  }
  return null;
}

test("Call of Duty: originale Spielecover statt Platzhalter",()=>{
  for(const name of ["call-of-duty",...COD_PROFILE_IDS,"cod-bo3"]){
    assert.deepEqual(jpegSize(`apps/panel/web/brands/${name}.jpeg`),{height:215,width:460},name);
    assert.equal(existsSync(`apps/panel/web/brands/${name}.png`),false,`Platzhalter ${name}.png darf nicht mehr existieren`);
  }
});

test("Call of Duty: reine Versionsnamen und Update-Vergleich",()=>{
  for(const id of COD_PROFILE_IDS){
    const version=codVersion(id);
    assert.equal(version,COD_PROFILES[id].release,id);
    assert.equal(/\//.test(version)||/LinuxGSM|Paket/i.test(version),false,id);
    assert.match(COD_PROFILES[id].packageDate,/^\d{4}-\d{2}-\d{2}$/,id);
    assert.equal(compareVersions(version,version),0,id);
    assert.equal(compareVersions(version,"0.1"),1,id);
    assert.equal(compareVersions(version,"99.99"),-1,id);
  }
  assert.equal(COD_VERSION_ID,"linuxgsm");
  assert.equal(COD_PROFILES.cod.label,"Call of Duty");
  assert.equal(COD_PROFILES.cod4x.label,"Call of Duty 4: Modern Warfare");
});
