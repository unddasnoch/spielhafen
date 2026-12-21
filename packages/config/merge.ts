import {isDeepStrictEqual as same} from "node:util";
import {parseDocument} from "yaml";

type Json=null|string|boolean|number|Json[]|{[k:string]:Json};
type Group={[k:string]:Json};
type Value=Json|undefined;
export type Choice="mine"|"new";
export type Conflict={id:string;key:string;old:string;mine:string;next:string;removed:boolean};
const group=(v:Value):v is Group=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const empty=():Group=>Object.create(null);
const unsupported=()=>{throw Error("Datei nicht eindeutig lesbar. Original bleibt erhalten. Bitte manuell prüfen.");};
const badKey=(key:string)=>["__proto__","constructor","prototype","<<"].includes(key);
function validate(v:Json):void{
  if(typeof v==="number"&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))unsupported();
  if(Array.isArray(v))v.forEach(validate);
  if(group(v))for(const [key,val] of Object.entries(v)){
    if(badKey(key))unsupported();
    validate(val);
  }
}
function structured(source:string,json:boolean){
  const doc=parseDocument(source,{uniqueKeys:true,stringKeys:true});
  if(doc.errors.length||doc.warnings.length)unsupported();
  const value=doc.toJS({maxAliasCount:0});
  if(json&&!same(JSON.parse(source),value))unsupported();
  if(!group(value))unsupported();
  validate(value);
  return {value,render(next:Group){
    if(same(value,next))return source;
    if(json)return JSON.stringify(next,null,2)+"\n";
    function sync(path:string[],old:Group,result:Group){
      for(const k of Object.keys(old))if(!Object.hasOwn(result,k))doc.deleteIn([...path,k]);
      for(const [k,v] of Object.entries(result)){
        const prev=old[k];
        if(same(prev,v))continue;
        if(group(prev)&&group(v))sync([...path,k],prev,v);
        else {
          const target=[...path,k];
          const previous=doc.getIn(target,true);
          const node=doc.createNode(v);
          if(previous&&typeof previous==="object"&&"comment" in previous){
            node.comment=previous.comment as string;
            if("commentBefore" in previous)node.commentBefore=previous.commentBefore as string;
          }
          doc.setIn(target,node);
        }
      }
    }
    sync([],value,next);
    return doc.toString({lineWidth:0});
  }};
}
const decode=(s:string)=>s.replace(/\\(u[0-9a-fA-F]{4}|.)/g,(_,v:string)=>
  v.length===5?String.fromCharCode(parseInt(v.slice(1),16)):({n:"\n",t:"\t",r:"\r",f:"\f"} as Record<string,string>)[v]??v);

// Keep the user's original tokens; compare options by section and key.
function flat(source:string,ini:boolean){
  const eol=source.includes("\r\n")?"\r\n":"\n";
  const value=empty();
  if(!ini)value[""]=empty();
  const tokens:{section:string;key?:string;line:string;prefix?:string;suffix?:string}[]=[];
  let section="";
  const lines=source.split(/\r?\n/);
  if(lines.at(-1)==="")lines.pop();
  for(const line of lines){
    if(!line.trim()||(ini?/^\s*[;#]/:/^\s*[!#]/).test(line)){
      tokens.push({section,line});continue;
    }
    const header=ini&&/^\s*\[([^\]]+)\]\s*(?:[;#].*)?$/.exec(line);
    if(header){
      section=header[1].trim();
      if(!section||badKey(section)||Object.hasOwn(value,section))unsupported();
      value[section]=empty();
      tokens.push({section,line});continue;
    }
    const m=/^(\s*([\w.-]+)(?:\s*[:=]\s*|\s+))(.*)$/.exec(line);
    if(!m||(!ini&&(((line.match(/\\+$/)?.[0].length??0)%2===1)||/\\u(?![\da-fA-F]{4})/.test(line))))return unsupported();
    const key=m[2],bucket=(value[section]??=empty()) as Group;
    if(badKey(key)||Object.hasOwn(bucket,key))unsupported();
    const suffix=ini?m[3].match(/\s+[;#].*$/)?.[0]??"":"";
    bucket[key]=ini?m[3].slice(0,m[3].length-suffix.length):decode(m[3]);
    tokens.push({section,key,line,prefix:m[1],suffix});
  }
  return {value,render(next:Group){
    if(same(value,next))return source;
    const lines:string[]=[];
    const encode=(v:Json)=>ini?String(v):String(v).replace(/[\\\r\n\t\f]|^ /g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
    for(const s of new Set(["",...Object.keys(value),...Object.keys(next)])){
      const prev=(value[s]??empty()) as Group,result=(next[s]??empty()) as Group;
      if(s&&!Object.hasOwn(next,s))continue;
      if(s&&!Object.hasOwn(value,s))lines.push(`[${s}]`);
      for(const t of tokens.filter(t=>t.section===s)){
        if(!t.key){lines.push(t.line);continue;}
        if(Object.hasOwn(result,t.key))lines.push(prev[t.key]===result[t.key]?t.line:t.prefix!+encode(result[t.key])+t.suffix);
      }
      for(const [k,v] of Object.entries(result))if(!Object.hasOwn(prev,k))lines.push(`${k}=${encode(v)}`);
    }
    return lines.join(eol)+(source.endsWith("\n")?eol:"");
  }};
}
export function mergeConfig(format:string,old:string,mine:string,next:string,choices:Record<string,Choice>={}){
  const parse=(text:string)=>{
    if(Buffer.byteLength(text)>262144)return unsupported();
    switch(format){
      case "properties":case "ini":return flat(text,format==="ini");
      case "json":case "yaml":return structured(text,format==="json");
      default:return unsupported();
    }
  };
  const a=parse(old),u=parse(mine),n=parse(next);
  const conflicts:Conflict[]=[];
  function walk(path:string[],base:Value,user:Value,fresh:Value):Value{
    const key=path.filter(Boolean).join(".");
    if(key==="management-server-secret"&&fresh!==undefined)return user;
    if(group(user)&&group(fresh)&&(base===undefined||group(base))){
      const out=empty();
      for(const k of new Set([...Object.keys(base??{}),...Object.keys(user),...Object.keys(fresh)])){
        const pick=(o:Group|undefined)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
        const v=walk([...path,k],pick(base),pick(user),pick(fresh));
        if(v!==undefined)out[k]=v;
      }
      return out;
    }
    const removed=base!==undefined&&fresh===undefined;
    if(removed||(!same(base,user)&&!same(base,fresh))){
      const id=JSON.stringify(path);
      const show=(v:Value)=>v===undefined?"(fehlt)":/password|secret|token|key-store/i.test(key)?"••••":JSON.stringify(v);
      if(!Object.hasOwn(choices,id))conflicts.push({id,key,removed,old:show(base),mine:show(user),next:show(fresh)});
      return choices[id]==="new"?fresh:user;
    }
    return same(base,user)?fresh:user;
  }
  const merged=walk([],a.value,u.value,n.value);
  if(!group(merged))return unsupported();
  if(conflicts.length)return {text:mine,conflicts};
  const text=u.render(merged);
  if(!same(JSON.parse(JSON.stringify(parse(text).value)),JSON.parse(JSON.stringify(merged))))unsupported();
  return {text,conflicts};
}
