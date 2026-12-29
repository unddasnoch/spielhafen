import {optionId,validateOptionValue,type ConfigSpec} from "./managed.ts";
import {randomBytes} from "node:crypto";

export function creationChanges(kind:string,specs:ConfigSpec[],values:Record<string,string>){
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
      if(!remaining.delete(key))continue;
      const value=values[key];
      validateOptionValue(option,value);
      if(key==="JoinPassword"&&!/^[a-zA-Z0-9_.@!-]+$/.test(value))throw Error("Ungültiges Beitrittspasswort.");
      if(option.type==="password"&&!value.trim())throw Error("Passwort eingeben oder Auswahl entfernen.");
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
