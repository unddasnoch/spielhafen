import {useEffect,useState} from "react";
import {api} from "./main.tsx";
export type Exposure="local"|"network";
type Props={value:Exposure;onChange:(value:Exposure)=>void;disabled?:boolean;label?:string};
export function NetworkChoice({value,onChange,disabled,label="Spielzugriff"}:Props){
  const [info,set]=useState<{addresses:string[];warning:string}>();
  useEffect(()=>{if(value==="network")api("network").then(set).catch(()=>set(undefined));},[value]);
  return <>
    <label>{label}<select value={value} disabled={disabled} onChange={e=>onChange(e.target.value as Exposure)}>
      <option value="local">Nur dieser PC (empfohlen)</option>
      <option value="network">Netzwerkgeräte zulassen</option>
    </select></label>
    {value==="network"&&<div className="network-warning" role="status">
      <b>An allen IPv4-Netzwerkschnittstellen erreichbar</b>
      {info?.addresses.length?<p>Hostadressen: {info.addresses.map(ip=><code key={ip}>{ip}</code>)} · den Spielport aus der Serverkarte verwenden.</p>:<p>Keine private IPv4-Adresse gefunden. Host-IP später mit ipconfig bzw. ip addr ermitteln.</p>}
      <p>{info?.warning??"Firewall prüfen. Keine Router-Portweiterleitung einrichten."}</p>
    </div>}
  </>;
}
export function NetworkAddress({value,port,protocol}:{value:Exposure;port:number;protocol:"TCP"|"UDP"}){
  const [addresses,set]=useState<string[]>([]);
  useEffect(()=>{if(value==="network")api("network").then(info=>set(info.addresses)).catch(()=>set([]));},[value]);
  const hosts=value==="network"?(addresses.length?addresses:["<Host-IP>"]):["127.0.0.1"];
  return <p>Verbinden ({protocol}): {hosts.map(ip=><code key={ip}>{ip}:{port}</code>)}
    {value==="network"&&<small> Alle IPv4-Schnittstellen gebunden; Firewall prüfen.</small>}</p>;
}
