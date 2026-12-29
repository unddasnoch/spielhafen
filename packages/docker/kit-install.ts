import {lstatSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {kits} from "../templates/server-kits.ts";
import type {Template} from "../templates/index.ts";

export const kitIds=["tf2","garrys-mod","dont-starve-together","hytale","ark-survival-ascended","dayz","arma-3","space-engineers"] as const;
export const isKit=(id:string)=>Object.hasOwn(kits,id);
const files:Record<string,string[]>={
  dayz:["DayZServer","serverDZ.cfg"],"arma-3":["arma3server_x64"],
  hytale:["Server/HytaleServer.jar","Assets.zip"],
  "space-engineers":["Instance/SpaceEngineers-Dedicated.cfg","wine/system.reg","wine/user.reg"]
};
export function kitImport(id:string,data:string,deep=false){
  if(!Object.hasOwn(files,id))return;
  const folder=resolve(data,"imports",id);
  const missing=files[id].filter(file=>{
    try{const s=lstatSync(join(folder,file));return !s.isFile()||!s.size;}catch{return true;}
  });
  if(deep){
    if(missing.length)throw Error(`Serverdateien fehlen. Bitte ${missing.join(", ")} in ${folder} bereitstellen.`);
    const visit=(dir:string)=>{
      if(!lstatSync(dir).isDirectory())throw Error("Importordner darf keine Verknüpfung sein.");
      for(const entry of readdirSync(dir,{withFileTypes:true})){
        if(entry.isDirectory())visit(join(dir,entry.name));
        else if(!entry.isFile())throw Error(`Verknüpfungen und Sonderdateien aus ${folder} entfernen.`);
      }
    };
    if(!lstatSync(resolve(data,"imports")).isDirectory())throw Error("Der Importpfad darf keine Verknüpfung sein.");
    visit(folder);
  }
  return {folder,missing,files:files[id]};
}

export function kitSettings(t:Template,values:Record<string,string>={}){
  if(!isKit(t.id))return {};
  const defaults=kits[t.id].options,normalized:Record<string,string>={...values};
  if(t.id==="hytale"){
    if(normalized.HeapMiB===undefined&&normalized.HeapGiB!==undefined){
      const gib=Number(normalized.HeapGiB);
      if(Number.isInteger(gib)&&gib>=1)normalized.HeapMiB=String(gib*1024);
    }
    delete normalized.HeapGiB;
  }
  const settings:Record<string,string>={};
  for(const key of Object.keys(normalized))if(!Object.hasOwn(defaults,key))throw Error("Unbekannte Spieloption. Formular neu laden.");
  for(const option of t.configs[0].options){
    if(option.type==="password")continue;
    const key=option.key[0],value=normalized[key]??defaults[key];
    if(typeof value!=="string"||!value&&defaults[key]||value.includes("..")||
      !/^[a-zA-Z0-9_@.,; -]*$/.test(value)||value.startsWith("-")||
      option.type==="choice"&&!option.values.includes(value)||
      option.type==="integer"&&(!/^(0|[1-9]\d*)$/.test(value)||+value<option.min||+value>option.max)||
      option.type==="text"&&value.length>option.maxLength||
      key==="Workshop"&&value&&!/^\d+$/.test(value)||
      (key==="Karte"||key==="Spielmodus"||key==="Mission")&&!/^[\w.-]+$/.test(value)||
      t.id==="ark-survival-ascended"&&key==="Mods"&&value&&!/^[1-9]\d{0,11}(,[1-9]\d{0,11})*$/.test(value))
      throw Error(`${key}: Ungültiger Wert. Bitte den Vorschlag oder die angegebenen Grenzen verwenden.`);
    settings[key]=value;
  }
  return settings;
}
