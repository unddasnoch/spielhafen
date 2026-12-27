import {jsx as single,jsxs as many,Fragment} from "react/jsx-runtime";
import {english,translate} from "./language.ts";
export {Fragment};
export type {JSX} from "react/jsx-runtime";

// Localize at the presentation boundary. Component props still carry the original
// identifiers used by navigation, form state and API requests.
function content(value:unknown):unknown{
  if(typeof value==="string")return translate(value);
  return Array.isArray(value)?value.map(content):value;
}
function localized(render:typeof single):typeof single{
  return (type,props,key)=>{
    if(!english||!props||typeof type!=="string"&&type!==Fragment)return render(type,props,key);
    const p=props as Record<string,unknown>;
    if(p.translate==="no"||p.lang)return render(type,props,key);
    const next={...p};
    for(const attr of ["title","aria-label","aria-description","placeholder","alt"]){
      if(typeof p[attr]==="string")next[attr]=translate(p[attr]);
    }
    if(type==="option"&&p.value===undefined&&typeof p.children==="string")next.value=p.children;
    if(type!=="textarea"&&type!=="code"&&type!=="pre"&&p.role!=="log"&&p.children!==undefined)
      next.children=content(p.children);
    return render(type,next,key);
  };
}
export const jsx=localized(single);
export const jsxs=localized(many);
