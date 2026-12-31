import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {edit,type Entry} from "../packages/config/registry.ts";
import {formValue,generatePassword} from "../frontend/config-fields.ts";
import {configValues} from "../packages/config/managed.ts";
import {properties} from "../packages/config/properties.ts";

type Game={id:string;options:Entry[]};
const {games}=JSON.parse(readFileSync("backend/internal/registry/catalog.json","utf8")) as {games:Game[]};
function fixture(id:string,fields:Entry[]){
  if(id==="enshrouded")return readFileSync("images/enshrouded/run.sh","utf8").split("<<'JSON'")[1].split("\nJSON")[0].trim();
  switch(fields[0].format){
    case "json":return '{"extra":[{"unknown":"  Ä море  "},[1,2]]}';
    case "ini":return "[Other]\nExtra=Grüße 世界\n";
    case "propertyxml":return `<ServerSettings>\n${fields.map(f=>`<property name="${f.id}" value="0" />`).join("\n")}\n</ServerSettings>`;
    case "palworld":return "[/Script/Pal.PalGameWorldSettings]\nOptionSettings=(Unknown=True)\n";
    default:return "";
  }
}
function samples(f:Entry){
  switch(f.type){
    case "boolean":return ["true","false"];
    case "choice":return f.values;
    case "integer":case "number":return [String(f.min??0),String(f.max??1)];
    case "password":return [f.generate?generatePassword(f):"DemoToken", "A".repeat(f.maxLength),...f.required?[]:[""]];
    case "text":return ["A","B".repeat(f.maxLength)];
  }
}
test("v2: Formularwerte und Dateiformate aller Registerfelder",()=>{
  const dir=mkdtempSync(join(tmpdir(),"sh-registry-"));
  const vectors=[];
  try{
    assert.equal(games.length,40);
    for(const g of games){
      for(const path of new Set(g.options.map(f=>f.path))){
        const fields=g.options.filter(f=>f.path===path);
        const raw=fixture(g.id,fields);
        assert.equal(edit(g.id,fields,raw,{}),raw);
        for(const f of fields)for(const sample of samples(f)){
          try{
            const v=formValue(g.id,f,sample);
            const changes={[f.id]:v};
            const next=edit(g.id,fields,raw,changes);
            const file=join(dir,"test");
            writeFileSync(file,next,{mode:0o600});
            const saved=readFileSync(file,"utf8");
            const actual=g.id==="minecraft"?properties(saved).values:configValues(f.format,saved,fields);
            assert.equal(actual[f.id],v);
            if(f.format==="ini")assert(saved.includes("Extra=Grüße 世界"));
            if(raw.includes('"extra":'))assert.deepEqual(JSON.parse(saved).extra,JSON.parse(raw).extra);
            vectors.push({game:g.id,changes});
          }catch(e){throw Error(`${g.id}/${path}/${f.id} (${sample.length})`,{cause:e})}
        }
      }
    }
    if(process.env.SH_REGISTRY_VECTORS)writeFileSync(process.env.SH_REGISTRY_VECTORS,JSON.stringify(vectors),{mode:0o600});
    console.log("Register:",vectors.length,"Rückleseprüfungen");
  }finally{rmSync(dir,{recursive:true,force:true})}
});
test("v2: beschädigte und mehrdeutige Dateien ablehnen",()=>{
  for(const fmt of ["json","ini"]){
    const g=games.find(g=>g.options.some(f=>f.format===fmt))!;
    const first=g.options.find(f=>f.format===fmt)!;
    const fields=g.options.filter(f=>f.path===first.path);
    for(const raw of fmt==="ini"?["[broken\nx=2","[same]\nx=1\nX=2"]:['{"x":1,"x":2}',"{","[]"]){
      assert.throws(()=>edit(g.id,fields,raw,{[first.id]:samples(first)[0]}));
    }
  }
  for(const g of games)for(const f of g.options){
    if(f.type==="boolean")assert.throws(()=>formValue(g.id,f,"unknown"));
    if(f.secret&&f.required)assert.throws(()=>formValue(g.id,f,""));
    if(!f.generate)assert.throws(()=>generatePassword(f));
  }
});
