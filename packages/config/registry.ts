import {applyConfigChanges,configValues,optionId,verifyConfig,type ConfigOption,type ConfigSpec} from "./managed.ts";
import {formValue} from "../../frontend/config-fields.ts";
import {initialProperties,properties} from "./properties.ts";
import {parseDocument} from "yaml";
import {isDeepStrictEqual} from "node:util";

export type Entry=ConfigOption&{id:string;secret:boolean;required:boolean;generate:boolean;format:ConfigSpec["format"];path:string};
function structured(raw:string){
  try{
    const obj=JSON.parse(raw);
    const doc=parseDocument(raw,{uniqueKeys:true,stringKeys:true});
    if(doc.errors.length||doc.warnings.length||!isDeepStrictEqual(obj,doc.toJS({maxAliasCount:0})))throw Error();
    JSON.stringify(obj,(key,v)=>{
      if(["__proto__","prototype","constructor"].includes(key)||Number.isInteger(v)&&!Number.isSafeInteger(v)||typeof v==="number"&&!Number.isFinite(v))throw Error();
      return v;
    });
  }catch{throw Error("JSON beschädigt oder mehrdeutig. Original bleibt erhalten.");}
}
// Only explicitly submitted keys are written; callers keep the original until
// verification succeeds and must use the storage version guard on replacement.
export function edit(game:string,fields:Entry[],raw:string,changes:Record<string,string>){
  if(!Object.keys(changes).length)return raw;
  const first=fields[0];
  if(!first||fields.some(f=>f.format!==first.format||f.path!==first.path||optionId(f)!==f.id))throw Error("Dateizuordnung prüfen.");
  const spec={path:first.path,format:first.format,options:fields};
  for(const [key,value] of Object.entries(changes)){
    const f=fields.find(o=>o.id===key);
    if(!f)throw Error("Unbekannte Einstellung.");
    formValue(game,f,value);
  }
  if(game==="minecraft"){
    const next=initialProperties(raw,changes);
    const actual=properties(next).values;
    if(Object.entries(changes).some(([k,v])=>actual[k]!==v))throw Error("Rücklesen fehlgeschlagen.");
    return next;
  }
  if(first.format==="json")structured(raw);
  if(first.format==="ini"||first.format==="properties"){
    const seen=new Set<string>();
    let section="";
    for(const line of raw.split(/\r?\n/)){
      const text=line.trim();
      if(!text||/^[;#!]/.test(text))continue;
      if(first.format==="ini"&&text.startsWith("[")){
        const head=/^\[([^\]]+)\]\s*(?:[;#].*)?$/.exec(text);
        if(!head)throw Error("Ungültige INI-Sektion.");
        section=head[1].trim()+".";
        continue;
      }
      const m=/^([\w.-]+)\s*[:=]/.exec(text);
      if(!m)continue;
      const key=(section+m[1]).toLowerCase();
      if(seen.has(key))throw Error("Doppelter Schlüssel.");
      seen.add(key);
    }
  }
  const before=configValues(first.format,raw,fields);
  const delta=Object.fromEntries(Object.entries(changes).filter(([k,v])=>before[k]!==v));
  if(!Object.keys(delta).length)return raw;
  const next=applyConfigChanges(first.format,raw,fields,delta);
  verifyConfig(spec,next,changes);
  return next;
}
