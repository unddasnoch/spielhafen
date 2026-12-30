import {Switch,OptionField} from "./ui.tsx";
import {GamePassword,useGameDraft} from "./creation-tools.tsx";
import {validateGameAccess} from "../../../packages/config/access.ts";
import type {CreationDraft} from "../../../packages/config/creation-draft.ts";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english,translate} from "./language.ts";
import {fields} from "../../../packages/config/properties.ts";
import {optionId,validateOptionValue,type ConfigOption} from "../../../packages/config/managed.ts";

const mc=Object.entries(fields).map(([key,f])=>({...f,key:[key],label:{de:f.label},type:f.type==="int"?"integer":f.type,values:f.choices&&Object.keys(f.choices),maxLength:128} as ConfigOption));
const t=(de:string,en:string)=>english?en:de;
export function useCreation(id:string,kit=false,draft?:{variant?:string;input:Omit<CreationDraft,"values"|"enabled">;restore:(d:CreationDraft)=>void;kitValues?:Record<string,string>}){
  const [options,set]=useState<ConfigOption[]>(),[values,edit]=useState<Record<string,string>>({}),[error,fail]=useState(false);
  useEffect(()=>{
    let active=true;
    set(undefined);edit({});fail(false);
    if(id&&id!=="minecraft")void api("creation/"+id).then(data=>{if(active)set(data.options);}).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[id]);
  const list=id==="minecraft"?mc:kit?options?.filter(o=>o.type==="password"):options;
  const passwords=list?.filter(o=>o.type==="password")??[];
  const enabled=passwords.map(optionId).filter(key=>Object.hasOwn(values,key));
  const ordinary=Object.fromEntries((list??[]).filter(o=>o.type!=="password"&&Object.hasOwn(values,optionId(o))).map(o=>[optionId(o),values[optionId(o)]]));
  const kitValues=draft?.kitValues&&Object.fromEntries(Object.entries(draft.kitValues).filter(([key])=>options?.some(o=>o.type!=="password"&&optionId(o)===key)));
  const settings=useGameDraft(draft&&list?id:"",draft?.variant??"",{name:"",...draft?.input,enabled,values:kitValues??ordinary},data=>{
    edit({...kit?{}:data.values,...Object.fromEntries(data.enabled.map(key=>[key,""]))});
    draft?.restore(data);
  });
  let reason=!id||list?"":error?t("Einstellungen fehlen. Seite neu laden.","Settings unavailable. Reload the page."):t("Lade Einstellungen …","Loading settings …");
  for(const o of list??[]){
    const key=optionId(o),value=values[key];
    if(value===undefined&&!(id==="valheim"&&key==="password"))continue;
    try{
      validateOptionValue(o,value);
      if(o.type==="password")validateGameAccess(id,key,value);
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
      <label className="check-option">{required?null:<Switch help={/token/i.test(key)?["Anbieter-Token eingeben. Kein Beitrittspasswort.","Enter a provider token. This is separate from the join password."]:
        /admin|rcon|name=friend/i.test(key)?["Eigenes Rollenpasswort setzen. Automatisch erzeugte Rollenpasswörter findest du unter Konfiguration.","Set a role password. Generated role passwords are available under Configuration."]:
        /privatepassword/i.test(key)?["Passwort für reservierte Plätze.","Password for reserved slots."]:
        ["Spieler benötigen dieses Passwort zum Beitritt.","Players need this password to join."]} checked={value!==undefined} onChange={e=>update(e.target.checked?"":undefined)}/>}
        {label}{required?t(" · Pflicht"," · Required"):null}</label>
      {key==="JoinPassword"&&<small>{t("Erlaubt: Buchstaben, Zahlen und _.@!-","Allowed: letters, numbers and _.@!-")}</small>}
      {required&&<small>{t("Mindestens fünf Zeichen, kein change-me.","At least five characters, not change-me.")}</small>}
      {(required||value!==undefined)&&<GamePassword label={label} required maxLength={o.maxLength} value={value??""} update={update} token={/token/i.test(key)}/>}
    </div>;
    return <OptionField key={key} label={label} type={o.type} value={value} onChange={update}
      choices={o.type==="choice"?o.values:undefined} maxLength={o.type==="text"?o.maxLength:undefined}
      min={"min" in o?o.min:undefined} max={"max" in o?o.max:undefined}/>;
  }
  const form=!id||kit&&list?.length===0?null:<div className="setup-block">
    <h3>{t("Zugang & Spieleinstellungen","Access & game settings")}</h3>
    <p className="setting-note">{t("Spielzugänge gelten nur für diesen Server. Verwende ein eigenes Passwort je Rolle. Ausschalten löscht den eingegebenen Wert.","Game access applies to this server only. Use separate passwords for each role. Switching off clears the entry.")}</p>
    {!!passwords.length&&<><p className="setting-note">{id==="enshrouded"
      ?t("Ohne Gastpasswort ist der Beitritt offen. Für Admin und Freunde erzeugt das Panel zufällige Passwörter, wenn du keine eigenen setzt.","Guests can join freely without a guest password. Admin and friend passwords are randomized unless you set your own.")
      :t("Schalte den gewünschten Zugang ein, um ein eigenes Passwort zu vergeben. Admin- und RCON-Platzhalter werden durch Zufallswerte ersetzt.","Turn on a switch to set a custom password. Admin and RCON placeholders are replaced with random values.")}</p>
      <div className="setup-fields">{passwords.map(field)}</div></>}
    {id==="minecraft"&&<p>{t("Zutritt über die Whitelist regeln. Minecraft Java hat kein Beitrittspasswort.","Use the whitelist to control access. Minecraft Java has no join password.")}</p>}
    {reason&&<p role="status">{reason}</p>}
    {["fields","switches"].map(group=>{
      const options=list?.filter(o=>(o.type==="boolean")===(group==="switches")&&o.type!=="password"&&optionId(o)!=="ServerDescription_Persistent.IsPasswordProtected"&&!["HeapMiB","HeapGiB"].includes(optionId(o)));
      return options?.length?<div key={group} className="game-option-group">
        {group==="switches"&&<p className="setting-note">{t("„Spielstandard“ lässt die Vorgabe unverändert. Wähle „Ein“ oder „Aus“, um den Wert beim ersten Start festzulegen.","Game default keeps the original setting. Choose On or Off to set it for the first start.")}</p>}
        <div className="setup-fields game-options">{options.map(field)}</div>
      </div>:null;
    })}
  </div>;
  return {form:<>{form}{settings.form}</>,reason,values,clear:async()=>{edit({});await settings.clear();}};
}
