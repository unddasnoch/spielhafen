import type {Entry} from "../packages/config/registry.ts";
import {validateOptionValue} from "../packages/config/managed.ts";
import {validateGameAccess} from "../packages/config/access.ts";

export function formValue(game:string,field:Entry,input:string){
  if(typeof input!=="string"||/[\uD800-\uDFFF]/u.test(input)||input.length>4096)throw Error("invalid_value");
  validateOptionValue(field,input);
  if(field.secret&&(field.required||input!==""))validateGameAccess(game,field.id,input);
  return input;
}
export function generatePassword(field:Entry){
  if(!field.generate||field.type!=="password"||field.maxLength<12)throw Error("generator_disabled");
  const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const max=256-256%chars.length;
  let result="";
  while(result.length<Math.min(24,field.maxLength)){
    const n=crypto.getRandomValues(new Uint8Array(1))[0];
    if(n<max)result+=chars[n%chars.length];
  }
  return result;
}
