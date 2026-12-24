import {useId,type ReactNode} from "react";
export function deleteConfirmName(name:string){
  const slug=name.trim().toLowerCase()
    .replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,64).replace(/-+$/g,"");
  return slug||"server";
}
const RAM_PRESETS=[1024,2048,3072,4096,6144,8192,10240,12288,14336,16384];
export function RamInput({label,value,min,max,onChange,disabled=false}:{label:ReactNode;value:number;min:number;max:number;onChange:(value:number)=>void;disabled?:boolean}){
  const listId=useId();
  return <label className="ram-input">{label}
    <input type="number" inputMode="numeric" list={listId} min={min} max={max} step={1024} value={value||""} disabled={disabled}
      placeholder="z. B. 4096" onChange={event=>onChange(Number(event.target.value))}/>
    <datalist id={listId}>
      {RAM_PRESETS.filter(preset=>preset>=min&&preset<=max).map(preset=>
        <option key={preset} value={preset}>{preset} MiB · {preset/1024} GiB</option>)}
    </datalist>
    <small className="ram-input-hint">Presets von 1 bis 16 GiB – freie Eingabe bleibt möglich.</small>
  </label>;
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
