import {type ReactNode,type InputHTMLAttributes} from "react";
import {english} from "./language.ts";
export {deleteConfirmName} from "../../../packages/templates/delete-name.ts";

export function Switch({help,...props}:Omit<InputHTMLAttributes<HTMLInputElement>,"type"|"role">&{help:[string,string]}){
  const description=help[english?1:0];
  return <input {...props} type="checkbox" role="switch" className="panel-switch" aria-description={description} title={description}/>;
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
