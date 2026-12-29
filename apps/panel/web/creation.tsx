import {Switch} from "./ui.tsx";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english,translate} from "./language.ts";
import {fields} from "../../../packages/config/properties.ts";
import {optionId,validateOptionValue,type ConfigOption} from "../../../packages/config/managed.ts";

const mc=Object.entries(fields).map(([key,f])=>({...f,key:[key],label:{de:f.label},type:f.type==="int"?"integer":f.type,values:f.choices&&Object.keys(f.choices),maxLength:128} as ConfigOption));
const t=(de:string,en:string)=>english?en:de;
export function useCreation(id:string,kit=false){
  const [options,set]=useState<ConfigOption[]>(),[values,edit]=useState<Record<string,string>>({}),[error,fail]=useState(false);
  useEffect(()=>{
    let active=true;
    set(undefined);edit({});fail(false);
    if(id&&id!=="minecraft")void api("creation/"+id).then(data=>{if(active)set(data.options);}).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[id]);
  const list=id==="minecraft"?mc:kit?options?.filter(o=>o.type==="password"):options;
  const passwords=list?.filter(o=>o.type==="password")??[];
  let reason=!id||list?"":error?t("Einstellungen fehlen. Seite neu laden.","Settings unavailable. Reload the page."):t("Lade Einstellungen …","Loading settings …");
  for(const o of list??[]){
    const key=optionId(o),value=values[key];
    if(value===undefined&&!(id==="valheim"&&key==="password"))continue;
    try{
      validateOptionValue(o,value);
      if(key==="JoinPassword"&&!/^[a-zA-Z0-9_.@!-]+$/.test(value))throw Error();
      if(o.type==="password"&&(!value.trim()||id==="valheim"&&(value.length<5||value==="change-me")))throw Error();
    }catch{reason=translate(o.label.de)+t(": Bitte gültigen Wert eingeben.",": Enter a valid value.");break;}
  }
  function field(o:ConfigOption){
    const key=optionId(o),label=translate(o.label.de),value=values[key],required=id==="valheim"&&key==="password";
    function update(v?:string){
      const next={...values};
      if(v===undefined)delete next[key];else next[key]=v;
      edit(next);
    }
    if(o.type==="password")return <div className="setup-option" key={key}>
      <label className="check-option">{required?null:<Switch help={["Aktiviert ein eigenes Passwort für diesen Zugang.","Sets a custom password for this access level."]} checked={value!==undefined} onChange={e=>update(e.target.checked?"":undefined)}/>}
        {label}{required?t(" · Pflicht"," · Required"):null}</label>
      {key==="JoinPassword"&&<small>{t("Erlaubt: Buchstaben, Zahlen und _.@!-","Allowed: letters, numbers and _.@!-")}</small>}
      <input aria-label={label} type="password" autoComplete="new-password" maxLength={o.maxLength} disabled={!required&&value===undefined} value={value??""} onChange={e=>update(e.target.value)}/>
    </div>;
    const hint=t("Spielstandard","Game default");
    if(o.type==="boolean")return <div key={key} className="game-switch">
      <label><span>{label}</span><Switch data-default={value===undefined?"true":undefined} help={["Mitte: Spielstandard. Rechts: ein. Links: aus.","Middle: game default. Right: on. Left: off."]} checked={value==="true"} onChange={e=>update(String(e.target.checked))}/></label>
      <div className="switch-state">
        <small aria-live="polite">{value===undefined?hint:value==="true"?t("Ein beim Start","On at startup"):t("Aus beim Start","Off at startup")}</small>
        {value===undefined?<button type="button" className="quiet" aria-label={`${label}: ${t("Ausschalten","Turn off")}`} onClick={()=>update("false")}>{t("Ausschalten","Turn off")}</button>:
          <button type="button" className="quiet" aria-label={`${label}: ${hint}`} onClick={()=>update()}>{t("Zurücksetzen","Reset")}</button>}
      </div>
    </div>;
    const choices=o.type==="choice"?o.values:null;
    return <label key={key}>{label}{choices?<select value={value??""} onChange={e=>update(e.target.value||undefined)}>
      <option value="">{hint}</option>{choices.map(v=><option key={v} value={v}>{v}</option>)}</select>:
      <input type={o.type==="text"?"text":"number"} placeholder={hint} maxLength={o.type==="text"?o.maxLength:undefined} step={o.type==="number"?"any":1}
        min={"min" in o?o.min:undefined} max={"max" in o?o.max:undefined} value={value??""} onChange={e=>update(e.target.value||undefined)}/>}</label>;
  }
  const form=!id||kit&&list?.length===0?null:<div className="setup-block">
    <h3>{t("Zugang & Spieleinstellungen","Access & game settings")}</h3>
    <p className="setting-note">{t("Diese Einstellungen gelten für die Installation. Nach einem Neuladen bitte erneut auswählen.","These settings apply to installation. Select them again after reloading.")}</p>
    {!!passwords.length&&<><p className="setting-note">{id==="enshrouded"
      ?t("Ohne Gastpasswort ist der Beitritt offen. Für Admin und Freunde erzeugt das Panel zufällige Passwörter, wenn du keine eigenen setzt.","Guests can join freely without a guest password. Admin and friend passwords are randomized unless you set your own.")
      :t("Schalte den gewünschten Zugang ein, um ein eigenes Passwort zu vergeben. Admin- und RCON-Platzhalter werden durch Zufallswerte ersetzt.","Turn on a switch to set a custom password. Admin and RCON placeholders are replaced with random values.")}</p>
      <div className="setup-fields">{passwords.map(field)}</div></>}
    {id==="minecraft"&&<p>{t("Zutritt über die Whitelist regeln. Minecraft Java hat kein Beitrittspasswort.","Use the whitelist to control access. Minecraft Java has no join password.")}</p>}
    {reason&&<p role="status">{reason}</p>}
    {["fields","switches"].map(group=>{
      const options=list?.filter(o=>(o.type==="boolean")===(group==="switches")&&o.type!=="password"&&optionId(o)!=="ServerDescription_Persistent.IsPasswordProtected"&&!["HeapMiB","HeapGiB"].includes(optionId(o)));
      return options?.length?<div key={group} className="game-option-group">
        {group==="switches"&&<p className="setting-note">{t("Mitte: Spielstandard. Rechts: ein. Links: aus. Mit „Zurücksetzen“ übernimmt das Spiel wieder die Vorgabe.","Middle: game default. Right: on. Left: off. Reset restores the game default.")}</p>}
        <div className="setup-fields game-options">{options.map(field)}</div>
      </div>:null;
    })}
  </div>;
  return {form,reason,values};
}
