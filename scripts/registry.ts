import {readFileSync,readdirSync,writeFileSync} from "node:fs";
import {parse} from "yaml";
import assert from "node:assert/strict";
import {fields} from "../packages/config/properties.ts";
import {privileged} from "../packages/config/access.ts";
import {joinGuide} from "../packages/config/join.ts";
import {optionId,type ConfigSpec} from "../packages/config/managed.ts";
import dictionary from "../apps/panel/web/english.json" with {type:"json"};

const load=(name:string)=>parse(readFileSync(`templates/${name}.yaml`,"utf8"));
const portRules=JSON.parse(readFileSync("backend/internal/network/catalog.json","utf8"));
const profiles=load("minecraft").profiles;
const variants:Record<string,string[]>={bedrock:["release","preview"],factorio:["stable","experimental"],terraria:["vanilla","tmodloader","tshock"],fivem:["legacy","enhanced"]};
const java:ConfigSpec={path:"server.properties",format:"properties",options:Object.entries(fields).map(([k,f])=>{
  const base={key:[k],label:{de:f.label}};
  switch(f.type){
    case "int":return {...base,type:"integer",min:f.min!,max:f.max!};
    case "choice":return {...base,type:"choice",values:Object.keys(f.choices!)};
    case "text":return {...base,type:"text",maxLength:256};
    case "boolean":return {...base,type:"boolean"};
  }
})};
const translated:Record<string,string>=dictionary;
const games=readdirSync("templates").filter(x=>x.endsWith(".yaml")).sort().map(file=>{
  const id=file.slice(0,-5),mc=id==="minecraft",t=load(mc?"paper":id);
  assert.equal(t.id,mc?"paper":id);
  const configs:ConfigSpec[]=mc?[java]:t.configs??[];
  const sourceURL=`https://github.com/unddasnoch/spielhafen/blob/7272a7d/${mc?"packages/config/properties.ts":"templates/"+file}`;
  const options=configs.flatMap(c=>c.options.map(o=>{
    const key=optionId(o),secret=o.type==="password",token=secret&&/token/i.test(key);
    const role=!secret?null:token?"token":/rcon/i.test(key)?"rcon":/invite/i.test(key)?"invite":/admin/i.test(key)?"admin":/name=Friend/i.test(key)?"friend":/debugger/i.test(key)?"debugger":/private/i.test(key)?"private":"join";
    const required=secret&&(privileged(key)||id==="valheim");
    const de=mc?fields[key].help:o.label.de;
    const en=o.label.en??translated[de]??translated[o.label.de]??key;
    const dependency=id==="seven-days-to-die"&&["WorldGenSize","WorldGenSeed"].includes(key)?"GameWorld=RWG":null;
    return {...o,id:key,path:c.path,format:c.format,unit:mc?({"max-tick-time":"ms","player-idle-timeout":"min","pause-when-empty-seconds":"s"} as Record<string,string>)[key]??null:null,
      category:mc?fields[key].group:secret?"access":c.path,secret,role,required,generate:secret&&!token,
      help:{de:`${de} · ${c.path} · Nur bei Änderung schreiben.`,en:`${en} · ${c.path} · Write only when changed.`},
      dependency,precedence:null,effective:mc&&key==="level-seed"?"new-world":null,versions:null,manufacturerDefault:null,
      sourceURL,checked:"2026-12-31",evidence:"legacy-definition",verifiedInGame:false};
  }));
  assert.equal(new Set(options.map(o=>o.id)).size,options.length,id);
  const guide=id==="paper"?"minecraft":id;
  return {id,name:mc?"Minecraft Java":t.name,variants:mc?profiles:variants[id]??[id],source:mc?profiles:t.source,
    requirements:t.requirements??[],license:t.requirements?.filter((x:{type:string})=>x.type==="eula")??[],
    platform:t.runtime,resources:{heapMiB:t.heapMiB??null,diskMiB:t.diskMiB??null},ports:portRules[id],
    install:{source:mc?"profile":t.source.kind,start:mc?null:t.start},protected:t.protected??[],mods:mc?profiles:null,
    backup:null,update:null,readiness:null,join:{de:joinGuide(guide,false),en:joinGuide(guide,true)},sourceURL,options};
});
assert.equal(games.length,40);
const path="backend/internal/registry/catalog.json";
const data=JSON.stringify({version:1,games}).replaceAll('},{"key":', '},\n{"key":').replaceAll('},{"id":','},\n{"id":')+"\n";
if(process.argv.includes("--check"))assert.equal(readFileSync(path,"utf8").replaceAll("\r\n","\n")===data,true,"Rebuild with node scripts/registry.ts");
else writeFileSync(path,data);
console.log(games.length,"templates",games.flatMap(g=>g.options).length,"fields");
