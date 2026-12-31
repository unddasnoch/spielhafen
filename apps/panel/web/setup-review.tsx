
import {useId,type ReactNode} from "react";
import {formatCpuLimit,formatMemoryLimit,type ResourceChoice} from "./resources.tsx";
import {portFeedback,type usePortCheck} from "./port-check.tsx";
import type {Exposure} from "./network.tsx";
import {english} from "./language.ts";

export function SetupReview({version,exposure,ports,resources,children}:{version?:string;exposure:Exposure;ports:string;resources?:ResourceChoice;children?:ReactNode}){
  return <div className="setup-review">
    <h3>Vor der Installation prüfen</h3>
    <dl>
      <div><dt>Version</dt><dd>{version||"Wird bei der Installation ermittelt"}</dd></div>
      <div><dt>Zugriff</dt><dd>{exposure==="playit"?"LAN + playit.gg":exposure==="network"?"LAN":"Loopback"}</dd></div>
      <div><dt>Ports</dt><dd>{ports}</dd></div>
      <div translate="no"><dt>{english?"After setup":"Nach der Einrichtung"}</dt><dd>{english?"Stops automatically after first start":"Automatischer Stopp nach dem Erststart"}</dd></div>
      <div><dt>CPU</dt><dd>{resources?formatCpuLimit(resources.cpuCores):"Wird geladen"}</dd></div>
      <div><dt>RAM</dt><dd>{resources?formatMemoryLimit(resources.memoryMiB):"Wird geladen"}</dd></div>
      {children}
    </dl>
  </div>;
}

export function portSummary(check:ReturnType<typeof usePortCheck>,fallback:string,base=check.port){
  if(!base)return "Bitte einen Port eingeben";
  return check.definitions?.map(port=>(base+(port.hostOffset??0))+" "+port.protocol.toUpperCase()).join(", ")||fallback;
}

export function SetupNameField({value,onChange,disabled}:{value:string;onChange:(name:string)=>void;disabled?:boolean}){
  const hint=useId();
  return <label>Servername (Pflichtfeld)
    <input required disabled={disabled} value={value} maxLength={48} aria-invalid={!value.trim()||undefined} aria-describedby={!value.trim()?hint:undefined}
      onChange={event=>onChange(event.target.value)}/>
    {!value.trim()&&<span className="field-error" id={hint}>Gib einen Namen für den Server ein.</span>}
  </label>;
}

export function setupPortBlocker(check:ReturnType<typeof usePortCheck>){
  return check.state==="ok"?"":portFeedback(check);
}

export function SetupAction({reason,onClick,children}:{reason?:string;onClick:()=>void;children:ReactNode}){
  const hint=useId();
  return <>
    <p id={hint} className="setup-blocker" role="status">{reason}</p>
    <div className="form-actions"><button type="button" disabled={!!reason} aria-describedby={reason?hint:undefined} onClick={onClick}>{children}</button></div>
  </>;
}
