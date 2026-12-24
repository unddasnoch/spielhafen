import {useEffect,useState} from "react";
import {api} from "./main.tsx";
export type Exposure="local"|"network";
async function copyText(text:string){
  try{await navigator.clipboard.writeText(text);return true;}
  catch{
    const area=document.createElement("textarea");
    area.value=text;area.style.position="fixed";area.style.opacity="0";
    document.body.appendChild(area);area.select();
    const ok=document.execCommand("copy");area.remove();return ok;
  }
}
export function AddressBox({address,compact=false}:{address:string;compact?:boolean}){
  const [copied,setCopied]=useState(false);
  async function copy(){
    if(await copyText(address)){setCopied(true);setTimeout(()=>setCopied(false),1500);}
  }
  return <span className={`address-box${compact?" address-box-compact":""}`}>
    <code>{address}</code>
    <button type="button" className="quiet address-copy" onClick={()=>void copy()}
      aria-label={copied?`${address} in Zwischenablage kopiert`:`${address} kopieren`}
      title={copied?"In Zwischenablage kopiert":"Adresse kopieren"}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="copy-icon">
        {copied?<path d="m4 10 4 4 8-8"/>:<><rect x="6.5" y="6.5" width="10" height="11" rx="2"/><path d="M13.5 6V4.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2H6"/></>}
      </svg>
    </button>
  </span>;
}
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
      {info?.addresses.length?<p>Hostadressen: {info.addresses.map(ip=><AddressBox key={ip} address={ip}/>)} · den Spielport aus der Serverkarte verwenden.</p>:<p>Keine private IPv4-Adresse gefunden. Host-IP später mit ipconfig bzw. ip addr ermitteln.</p>}
      <p>{info?.warning??"Firewall prüfen. Keine Router-Portweiterleitung einrichten."}</p>
    </div>}
  </>;
}
export function NetworkAddress({value,port,protocol}:{value:Exposure;port:number;protocol:"TCP"|"UDP"}){
  const [addresses,set]=useState<string[]>([]);
  useEffect(()=>{if(value==="network")api("network").then(info=>set(info.addresses)).catch(()=>set([]));},[value]);
  const hosts=value==="network"?(addresses.length?addresses:["<Host-IP>"]):["127.0.0.1"];
  return <p>Verbinden ({protocol}): {hosts.map(ip=><AddressBox key={ip} address={`${ip}:${port}`}/>)}
    {value==="network"&&<small> Alle IPv4-Schnittstellen gebunden; Firewall prüfen.</small>}</p>;
}
