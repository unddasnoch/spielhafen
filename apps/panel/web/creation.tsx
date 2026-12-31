import {Switch,OptionField} from "./ui.tsx";
import {GamePassword,useGameDraft} from "./creation-tools.tsx";
import {validateGameAccess} from "../../../packages/config/access.ts";
import type {CreationDraft} from "../../../packages/config/creation-draft.ts";
import {useEffect,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import {english,translate} from "./language.ts";
import {fields} from "../../../packages/config/properties.ts";
import {optionId,validateOptionValue,worldConflict,palworldConflict,type ConfigOption} from "../../../packages/config/managed.ts";

const mc=Object.entries(fields).map(([key,f])=>({...f,key:[key],label:{de:f.label},type:f.type==="int"?"integer":f.type,values:f.choices&&Object.keys(f.choices),maxLength:128} as ConfigOption));
const t=(de:string,en:string)=>english?en:de;
function optionLabel(o:ConfigOption){
  if(optionId(o)==="enforce-whitelist")return t("Entfernte Spieler beim Neuladen trennen","Disconnect removed players on reload");
  return english&&o.label.en?o.label.en:translate(o.label.de);
}
export function importantOption(key:string){
  return /^(name|sessionname|server[-_]?name|(?:sv_)?hostname|worldname|level-name|cluster|spieler|slotcount|max[-_]?players(?:total)?|maxnumberplayers|maxconnectedusers|servermaxplayercount|serverplayermaxnum|sv_maxclients|white-list|enforce-whitelist|allow-list|publicname)$/i.test(key.split(".").at(-1)!);
}
export function GameExtras({children,count}:{children:ReactNode;count:number}){
  if(!count)return null;
  return <details className="setup-block game-extras">
    <summary><strong>{t("Weitere Spieleinstellungen","More game settings")}</strong>
      <small>{t("Optional","Optional")} · {count}</small></summary>
    {children}
  </details>;
}
export function useCreation(id:string,kit=false,draft?:{variant?:string;input:Omit<CreationDraft,"values"|"enabled">;restore:(d:CreationDraft)=>void;kitValues?:Record<string,string>;kitDefaults?:Record<string,string>}){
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
    }catch{reason=optionLabel(o)+t(": Bitte gültigen Wert eingeben.",": Enter a valid value.");break;}
  }
  if(worldConflict(id,values))reason=t("Für Weltseed oder Kartengröße die Spielwelt RWG wählen.","Select RWG to use a custom seed or map size.");
  const conflict=id==="palworld"&&palworldConflict(values);
  if(conflict)reason=t(conflict[0],conflict[1]);
  function field(o:ConfigOption){
    const key=optionId(o),label=optionLabel(o),value=values[key],required=id==="valheim"&&key==="password";
    if(id==="minecraft"&&key==="enforce-whitelist"&&values["white-list"]!=="true")return null;
    function update(v?:string){
      const next={...values};
      if(id==="minecraft"&&key==="white-list"&&v!=="true")delete next["enforce-whitelist"];
      if(v===undefined)delete next[key];else next[key]=v;
      edit(next);
    }
    if(o.type==="password")return <div className="setup-option" key={key}>
      <label className="check-option">{required?null:<Switch help={/token/i.test(key)?["Anbieter-Token eingeben. Kein Beitrittspasswort.","Enter a provider token. This is separate from the join password."]:
        key==="ServerDescription_Persistent.InviteCode"?["Eigenen Einladungscode festlegen. Sonst erzeugt der Server einen Code, den du unter Konfiguration anzeigen kannst.","Set a custom invite code. Otherwise the server generates one that you can reveal under Configuration."]:
        /admin|rcon|name=friend/i.test(key)?["Eigenes Rollenpasswort setzen. Automatisch erzeugte Rollenpasswörter findest du unter Konfiguration.","Set a role password. Generated role passwords are available under Configuration."]:
        /privatepassword/i.test(key)?["Passwort für reservierte Plätze.","Password for reserved slots."]:
        ["Spieler benötigen dieses Passwort zum Beitritt.","Players need this password to join."]} checked={value!==undefined} onChange={e=>update(e.target.checked?"":undefined)}/>}
        {label}{required?t(" · Pflicht"," · Required"):null}</label>
      {key==="JoinPassword"&&<small>{t("Erlaubt: Buchstaben, Zahlen und _.@!-","Allowed: letters, numbers and _.@!-")}</small>}
      {required&&<small>{t("Mindestens fünf Zeichen, kein change-me.","At least five characters, not change-me.")}</small>}
      {(required||value!==undefined)&&<GamePassword label={label} required maxLength={o.maxLength} value={value??""} update={update} token={/token/i.test(key)}/>}
    </div>;
    return <OptionField key={key} label={label} type={o.type} value={value} onChange={update}
      initial={id==="minecraft"&&key==="white-list"?"false":undefined}
      help={id==="minecraft"?translate(fields[key].help):undefined}
      choices={o.type==="choice"?o.values:undefined} maxLength={o.type==="text"?o.maxLength:undefined}
      min={"min" in o?o.min:undefined} max={"max" in o?o.max:undefined}/>;
  }
  const normal=(list??[]).filter(o=>o.type!=="password"&&!["ServerDescription_Persistent.IsPasswordProtected","HeapMiB","HeapGiB"].includes(optionId(o)));
  const basics=normal.filter(o=>importantOption(optionId(o)));
  const extra=normal.filter(o=>!importantOption(optionId(o)));
  const form=!id||kit&&list?.length===0?null:<div className="setup-block game-access">
    {id!=="minecraft"&&<h3>{t("Server & Zugang","Server & access")}</h3>}
    {!!passwords.length&&<><p className="setting-note">{id==="enshrouded"
      ?t("Ohne Gastpasswort ist der Beitritt offen. Für Admin und Freunde erzeugt das Panel zufällige Passwörter, wenn du keine eigenen setzt.","Guests can join freely without a guest password. Admin and friend passwords are randomized unless you set your own.")
      :t("Verwende ein eigenes Passwort je Rolle. Ausschalten löscht die Eingabe.","Use a separate password for each role. Switching off clears the entry.")}</p>
      <div className="setup-fields">{passwords.map(field)}</div></>}
    {id!=="minecraft"&&!!basics.length&&<div className="setup-fields game-options">{basics.map(field)}</div>}
    {reason&&<p role="status">{reason}</p>}
    <GameExtras key={id} count={extra.length}>
    {id==="palworld"&&<p className="setting-note">{t("Der Seed steuert die zufällige Pal-Verteilung bei Region oder All. Hardcore verhindert den normalen Wiedereinstieg nach dem Tod. RCON bleibt intern und verwendet das Administratorpasswort.","The seed controls random Pal spawns in Region or All mode. Hardcore disables normal respawning after death. RCON stays internal and uses the administrator password.")}</p>}
    {id==="seven-days-to-die"&&<p className="setting-note">{t("RWG erzeugt eine Zufallskarte aus Seed und Größe. Navezgane verwendet eine feste Karte.","RWG generates a map using the seed and size. Navezgane uses a fixed map.")}</p>}
    {id==="factorio"&&<details className="game-option-group">
      <summary>{t("Erzfelder und Rohstoffe der neuen Karte","Ore patches and resources on the new map")}</summary>
      <p className="setting-note">{t("Panelbereich 0–6. 1 entspricht dem normalen Faktor. Häufigkeit steuert die Anzahl der Felder, Größe ihre Fläche und Ergiebigkeit die Menge pro Feld. Nur bei der Kartenerstellung.","Panel range 0–6. 1 is the normal multiplier. Frequency controls how often patches occur, size their area and richness the amount of resources. Only applied during map creation.")}</p>
      <div className="setup-fields game-options">{list?.filter(o=>o.key[0]==="autoplace_controls").map(field)}</div>
    </details>}
    {["world","fields","switches"].map(group=>{
      const options=extra.filter(o=>{
        const key=optionId(o);
        if(o.type==="password"||id==="factorio"&&o.key[0]==="autoplace_controls"||["ServerDescription_Persistent.IsPasswordProtected","HeapMiB","HeapGiB"].includes(key))return false;
        const world=/seed|^level-name$|^worldname$|^autocreate$|^GameWorld$|^WorldGen|^generate-structures$|^hardcore$/i.test(key)||
          id==="factorio"&&/^(width|height|starting_area|peaceful_mode|cliff_settings\.)/.test(key)||id==="terraria"&&key==="difficulty";
        return group===(world?"world":o.type==="boolean"?"switches":"fields");
      });
      return options?.length?<div key={group} className="game-option-group">
        {group==="world"&&<><h4>{t("Weltgenerierung","World generation")}</h4>
          <p className="setting-note">{t("Vor dem ersten Start festlegen. Ein neuer Seed erzeugt bestehende Gebiete nicht neu.","Set before first start. Changing the seed does not regenerate existing terrain.")}</p></>}
        {group==="fields"&&<h4>{t("Spielregeln und Werte","Game rules and values")}</h4>}
        {group==="switches"&&<p className="setting-note">{t("„Spielstandard“ lässt die Vorgabe unverändert. Wähle „Ein“ oder „Aus“, um den Wert beim ersten Start festzulegen.","Game default keeps the original setting. Choose On or Off to set it for the first start.")}</p>}
        <div className="setup-fields game-options">{options.map(field)}</div>
      </div>:null;
    })}
    </GameExtras>
  </div>;
  const selected=kitValues??ordinary;
  const review=(kit?options:list)?.filter(o=>o.type==="password"?enabled.includes(optionId(o)):Object.hasOwn(selected,optionId(o))&&(!kit||importantOption(optionId(o))||draft?.kitDefaults?.[optionId(o)]!==selected[optionId(o)]))??[];
  return {basicFields:id==="minecraft"?basics.map(field):null,draftForm:id==="minecraft"?settings.form:null,form:<>{form}{id!=="minecraft"&&settings.form}
    {!!id&&!!review.length&&<div className="setup-review" data-game-review="">
      <h3>{t("Ausgewählte Spieleinstellungen","Selected game settings")}</h3>
      <dl>{review.map(o=>{
        const key=optionId(o),value=selected[key];
        const display=o.type==="password"?t("Eigene Eingabe erforderlich","Custom entry required"):
          o.type==="boolean"?(value==="true"?t("Ein","On"):t("Aus","Off")):value;
        return <div key={key}><dt>{optionLabel(o)}</dt><dd translate="no">{o.type==="password"&&values[key]?t("Eingegeben","Entered"):display}</dd></div>;
      })}</dl>
    </div>}
  </>,reason,values,clear:async()=>{edit({});await settings.clear();}};
}
