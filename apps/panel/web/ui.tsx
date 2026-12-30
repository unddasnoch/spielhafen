import {type ReactNode,type InputHTMLAttributes} from "react";
import {english} from "./language.ts";
export {deleteConfirmName} from "../../../packages/templates/delete-name.ts";

export function Switch({help,...props}:Omit<InputHTMLAttributes<HTMLInputElement>,"type"|"role">&{help:[string,string]}){
  const description=help[english?1:0];
  return <><input {...props} type="checkbox" role="switch" className="panel-switch" aria-description={description}/>
    <small className="switch-help" aria-hidden="true">{description}</small></>;
}

export function BooleanSetting({value,onChange}:{value?:string;onChange:(value:string)=>void}){
  if(value!=="true"&&value!=="false")return <select value="" onChange={event=>onChange(event.target.value)}>
    <option value="" disabled>{english?"Choose a value":"Wert wählen"}</option>
    <option value="true">{english?"On":"Ein"}</option><option value="false">{english?"Off":"Aus"}</option>
  </select>;
  return <Switch help={["Übernimmt die Änderung beim Speichern.","Applies the change on save."]} checked={value==="true"} onChange={e=>onChange(String(e.target.checked))}/>;
}

export function OptionField({label,type,value,initial,choices,min,max,maxLength,onChange,help}:{
  help?:string;
  label:string;type:string;value?:string;initial?:string;choices?:readonly string[];
  min?:number;max?:number;maxLength?:number;onChange:(value?:string)=>void;
}){
  const flag=type==="boolean",numeric=type==="integer"||type==="number";
  const hint=english?"Game default":"Spielstandard";
  const reset=english?"Reset":"Zurücksetzen";
  const known=flag&&(initial==="true"||initial==="false");
  const selected=flag?[["true",english?"On":"Ein"],["false",english?"Off":"Aus"]]:choices?.map(v=>[v,v]);
  return <div className="setup-option option-field">
    {known?<label><span>{label}</span><Switch help={["Gilt ab dem ersten Start.","Applies from the first start."]} checked={(value??initial)==="true"} onChange={e=>onChange(String(e.target.checked))}/></label>:
      <label><span>{label}</span>{selected?<select value={value??""} onChange={e=>onChange(e.target.value||undefined)}>
        <option value="">{hint}</option>{selected.map(([key,text])=><option key={key} value={key}>{text}</option>)}</select>:
        <input type={numeric?"number":"text"} min={min} max={max} maxLength={maxLength} step={numeric?type==="integer"?1:"any":undefined}
          placeholder={hint} value={value??""} onChange={e=>onChange(e.target.value||undefined)}/>}</label>}
    {help&&<small className="setting-note">{help}</small>}
    {value!==initial&&<button type="button" className="quiet field-reset" aria-label={`${label}: ${reset}`} onClick={()=>onChange(initial)}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg>
    </button>}
  </div>;
}

type Tone="good"|"bad"|"warning"|"neutral";
const marks={good:"✓",bad:"×",warning:"!",neutral:"i"};
export function StatusBox({tone,title,children,action}:{tone:Tone;title:ReactNode;children?:ReactNode;action?:ReactNode}){
  return <div className={`status-box state-${tone}`}>
    <span className="state-mark" aria-hidden="true">{marks[tone]}</span>
    <div className="status-copy" role="status"><strong>{title}</strong>{children&&<div>{children}</div>}</div>
    {action&&<div className="status-action">{action}</div>}
  </div>;
}
export function SetupFlow({disabled,children}:{disabled?:boolean;children:ReactNode}){
  return <fieldset className="setup-flow" disabled={disabled}>{children}</fieldset>;
}
export function CheckList({items}:{items:{label:string;ok:boolean|null;detail:string}[]}){
  return <ul className="check-list">{items.map(({label,ok,detail})=>{
    const tone=ok===null?"neutral":ok?"good":"bad";
    const state=ok===null?(english?"Not checked":"Ungeprüft"):ok?(english?"Passed":"Erfüllt"):(english?"Missing":"Fehlt");
    return <li key={label} className={`state-${tone}`}>
      <span className="state-mark" aria-hidden="true">{marks[tone]}</span>
      <div><strong>{label}</strong><span>{detail}</span></div><b>{state}</b>
    </li>;
  })}</ul>;
}

export function TabHeader({title,description,aside}:{title:string;description?:string;aside?:ReactNode}){
  return <header className="tab-header">
    <div><h2>{title}</h2>{description&&<p>{description}</p>}</div>
    {aside&&<div className="tab-header-action">{aside}</div>}
  </header>;
}

export function InfoTile({label,value,hint,tone}:{label:string;value:ReactNode;hint?:string;tone?:"ok"|"warn"|"muted"}){
  return <div className={`info-tile${tone?` tone-${tone}`:""}`}>
    <span className="info-tile-label">{label}</span>
    <strong>{value}</strong>
    {hint&&<small>{hint}</small>}
  </div>;
}

export function SettingCard({title,description,children,disabled=false}:{title:string;description?:string;children:ReactNode;disabled?:boolean}){
  return <article className={`setting-card${disabled?" is-disabled":""}`}>
    <header><h3>{title}</h3>{description&&<p>{description}</p>}</header>
    <div className="setting-card-body">{children}</div>
  </article>;
}

export function EmptyState({icon,title,text}:{icon:string;title:string;text:string}){
  return <div className="empty-state">
    <div className="empty-state-icon" aria-hidden="true">{icon}</div>
    <strong>{title}</strong>
    <p>{text}</p>
  </div>;
}

export function ActionBar({children,align="start"}:{children:ReactNode;align?:"start"|"center"|"between"}){
  return <div className={`section-actions align-${align}`}>{children}</div>;
}
