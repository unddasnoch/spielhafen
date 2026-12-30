import {optionId,validateOptionValue,worldConflict,palworldConflict,type ConfigSpec} from "./managed.ts";
import {randomBytes} from "node:crypto";
import {validateGameAccess} from "./access.ts";

export function creationChanges(kind:string,specs:ConfigSpec[],values:Record<string,string>){
  const conflict=kind==="palworld"&&palworldConflict(values);
  if(conflict)throw Error(conflict[0]);
  if(worldConflict(kind,values))throw Error("Für Weltseed oder Kartengröße die Spielwelt RWG wählen.");
  const remaining=new Set(Object.keys(values));
  const files=new Map<string,Record<string,string>>();
  for(const spec of specs){
    const changes:Record<string,string>={};
    for(const option of spec.options){
      const key=optionId(option);
      // Replace fixed installer credentials, even when no custom credential was requested.
      if(option.type==="password"&&!remaining.has(key)&&(
        kind==="enshrouded"&&key!=="userGroups.name=Guest.password"||
        kind.startsWith("cod")&&/^rcon_?password$/i.test(key)||
        ["ark-se","soulmask","arma-reforger"].includes(kind)&&/admin/i.test(key)
      ))changes[key]=randomBytes(16).toString("hex");
      if(key==="JoinPassword"&&!remaining.has(key))changes[key]="";
      if(!remaining.delete(key))continue;
      const value=values[key];
      validateOptionValue(option,value);
      if(option.type==="password")validateGameAccess(kind,key,value);
      changes[key]=value;
    }
    if(kind==="windrose"){
      const password="ServerDescription_Persistent.Password";
      changes["ServerDescription_Persistent.IsPasswordProtected"]=String(!!changes[password]);
      changes[password]??="";
    }
    if(Object.keys(changes).length)files.set(spec.path,changes);
  }
  if(remaining.size)throw Error("Unbekannte Spieloption. Formular neu laden.");
  if(kind==="valheim"&&(!values.password||values.password.length<5||values.password==="change-me"))
    throw Error("Valheim benötigt ein eigenes Passwort mit mindestens fünf Zeichen.");
  return files;
}
