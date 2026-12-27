import {useEffect,useState} from "react";

export type ResourceChoice={cpuCores:number|null;memoryMiB:number|null};
const FALLBACK:ResourceChoice={cpuCores:2,memoryMiB:4096};
let cache:Promise<Record<string,ResourceChoice>>|undefined;
// Bewusst ohne api(): Die Abfrage läuft auch auf der Anmeldeseite an (App-Hook). Ein 401 darf dort
// nicht den Reload-Mechanismus von api() auslösen; die Komponenten zeigen stattdessen ihren Fehlerhinweis.
function loadDefaults(){
  cache??=fetch("/api/resources").then(response=>{
    if(!response.ok)throw Error(response.status===401?"Bitte anmelden.":"Empfohlene Ressourcenwerte konnten nicht geladen werden.");
    return response.json() as Promise<{defaults?:Record<string,ResourceChoice>}>;
  }).then(data=>data.defaults??{}).catch(error=>{cache=undefined;throw error;});
  return cache;
}
/** Lädt die empfohlenen CPU-/RAM-Startwerte je Spielart (einmalig, danach gecacht). */
export function useResourceDefaults(kind:string,enabled=true){
  const [state,setState]=useState<{defaults?:ResourceChoice;error?:string}>({});
  useEffect(()=>{
    if(!enabled)return;
    let active=true;
    loadDefaults().then(all=>{if(active)setState({defaults:all[kind]??FALLBACK});})
      .catch(error=>{if(active)setState({error:error instanceof Error?error.message:"Empfohlene Ressourcenwerte konnten nicht geladen werden."});});
    return ()=>{active=false;};
  },[kind,enabled]);
  return state;
}
export function validResourceChoice(value:ResourceChoice|undefined):value is ResourceChoice{
  if(!value)return false;
  const cpu=value.cpuCores===null||(Number.isFinite(value.cpuCores)&&value.cpuCores>=0.1&&value.cpuCores<=256);
  const mem=value.memoryMiB===null||(Number.isInteger(value.memoryMiB)&&value.memoryMiB>=128&&value.memoryMiB<=1048576);
  return cpu&&mem;
}
import {locale} from "./language.ts";
export const formatGiB=(mib:number)=>`${(mib/1024).toLocaleString(locale,{maximumFractionDigits:2})} GiB`;

/** Eingabefelder für CPU-Kerne und Arbeitsspeicher mit „Unbegrenzt“-Schaltern; empfohlene Werte dienen als Startwert. */
export function ResourceFields({defaults,value,onChange,disabled=false,cpuOnly=false}:{defaults:ResourceChoice;value:ResourceChoice;onChange:(value:ResourceChoice)=>void;disabled?:boolean;cpuOnly?:boolean}){
  const cpuUnlimited=value.cpuCores===null,memUnlimited=value.memoryMiB===null;
  const cpuRecommended=defaults.cpuCores??2,memRecommended=defaults.memoryMiB??4096;
  return <div className="resource-fields">
    <fieldset className="resource-field" disabled={disabled}>
      <legend>CPU</legend>
      <div className="resource-row">
        <label>CPU-Kerne<input type="number" min={0.1} max={256} step={0.25} value={cpuUnlimited?"":value.cpuCores??""} disabled={disabled||cpuUnlimited}
          onChange={e=>{const n=Number(e.target.value);onChange({...value,cpuCores:Number.isFinite(n)&&e.target.value!==""?Math.max(0.1,Math.min(256,n)):0.1});}}/></label>
        <label className="resource-check"><input type="checkbox" checked={cpuUnlimited} disabled={disabled}
          onChange={e=>onChange({...value,cpuCores:e.target.checked?null:cpuRecommended})}/>Unbegrenzt</label>
      </div>
      <p className="setting-note">Empfohlen: {defaults.cpuCores===null?"unbegrenzt":`${defaults.cpuCores} ${defaults.cpuCores===1?"Kern":"Kerne"}`}. Das CPU-Limit wird als hartes Kontingent gesetzt (Docker <code>--cpus</code>).</p>
    </fieldset>
    {!cpuOnly&&<fieldset className="resource-field" disabled={disabled}>
      <legend>Arbeitsspeicher</legend>
      <div className="resource-row">
        <label>RAM in MiB<input type="number" min={128} max={1048576} step={128} value={memUnlimited?"":value.memoryMiB??""} disabled={disabled||memUnlimited}
          onChange={e=>{const n=Math.round(Number(e.target.value));onChange({...value,memoryMiB:Number.isFinite(n)&&e.target.value!==""?Math.max(128,Math.min(1048576,n)):128});}}/></label>
        <label className="resource-check"><input type="checkbox" checked={memUnlimited} disabled={disabled}
          onChange={e=>onChange({...value,memoryMiB:e.target.checked?null:memRecommended})}/>Unbegrenzt</label>
      </div>
      <p className="setting-note">Empfohlen: {defaults.memoryMiB===null?"unbegrenzt":`${defaults.memoryMiB} MiB (${formatGiB(defaults.memoryMiB)})`}{memUnlimited?" · aktuell unbegrenzt (nur durch den Host begrenzt).":value.memoryMiB!==null?` · gewählt: ${value.memoryMiB} MiB (${formatGiB(value.memoryMiB)})`:""}</p>
    </fieldset>}
  </div>;
}
