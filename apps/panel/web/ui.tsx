import {type ReactNode} from "react";
export {deleteConfirmName} from "../../../packages/templates/delete-name.ts";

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
