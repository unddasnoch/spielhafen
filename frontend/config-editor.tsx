/** @jsxImportSource react */
import {useState} from "react";
import type {Entry} from "../packages/config/registry.ts";
import {formValue,generatePassword} from "./config-fields.ts";
import {StatusBox,Switch} from "../apps/panel/web/ui.tsx";

type Props={game:string;field:Entry&{help:{de:string;en:string}};en:boolean;value?:string;missing?:boolean;onEdit:(v:string|undefined)=>void};
export function ConfigEditor(p:Props){
  return <Editor key={JSON.stringify([p.game,p.field.path,p.field.id])} {...p}/>;
}
function Editor({game,field:f,en,value,missing,onEdit}:Props){
  const [enabled,set]=useState(f.required||!!missing);
  const [input,update]=useState(f.secret?"":value??"");
  const [invalid,fail]=useState(false);
  const t=(de:string,eng:string)=>en?eng:de;
  const label=en?f.label.en??f.id:f.label.de;
  function change(v:string){
    update(v);
    try{formValue(game,f,v);fail(false)}
    catch{fail(true);onEdit(undefined);return}
    onEdit(v);
  }
  return <div className="setup-block">
    {f.secret&&!f.required&&<label className="check-option"><Switch checked={enabled} help={["Aus deaktiviert diesen Zugang.","Off disables this credential."]} onChange={e=>{
      set(e.target.checked);update("");fail(false);onEdit(e.target.checked?undefined:"");
    }}/>{label}</label>}
    {(!f.secret||enabled)&&<label>{label}
      {f.type==="boolean"||f.type==="choice"?<select aria-label={label} value={input} onChange={e=>change(e.target.value)}>
        <option value="" disabled>{t("Wert wählen","Choose value")}</option>
        {(f.type==="boolean"?["true","false"]:f.values).map(v=><option key={v} value={v}>{f.type==="boolean"?v==="true"?t("Ein","On"):t("Aus","Off"):v}</option>)}
      </select>:<input aria-label={label} type={f.secret?"password":"text"} autoComplete={f.secret?"new-password":"off"} value={input} onChange={e=>change(e.target.value)}/>}
    </label>}
    {f.generate&&enabled&&<button type="button" className="quiet" onClick={()=>change(generatePassword(f))}>{t("Passwort erzeugen","Generate password")}</button>}
    <small>{en?f.help.en:f.help.de}</small>
    {enabled&&!input&&<StatusBox tone="warning" title={t("Zugangsdaten erneut eingeben","Re-enter credentials")}/>}
    {invalid&&<StatusBox tone="bad" title={t("Eingabe prüfen","Check value")}/>}
  </div>
}
