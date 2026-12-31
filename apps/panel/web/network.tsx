import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {toast} from "./toast.tsx";
import {english} from "./language.ts";
export type Exposure="local"|"network";
function copyTextFallback(text:string){
  const area=document.createElement("textarea");
  area.value=text;area.setAttribute("readonly","");
  area.style.position="fixed";area.style.left="-9999px";area.style.top="0";area.style.opacity="0";
  document.body.appendChild(area);
  try{
    area.focus();area.select();area.setSelectionRange(0,text.length);
    return document.execCommand("copy");
  }catch{return false;}
  finally{area.remove();}
}
async function copyText(text:string){
  // Zuerst synchron im Klick-Kontext kopieren: dadurch bleibt die User-Geste erhalten.
  if(copyTextFallback(text))return true;
  if(navigator.clipboard?.writeText){
    try{await navigator.clipboard.writeText(text);return true;}catch{}
  }
  return false;
}
export function AddressBox({address,compact=false}:{address:string;compact?:boolean}){
  const [copied,setCopied]=useState(false);
  const timer=useRef<number|undefined>(undefined);
  useEffect(()=>()=>{if(timer.current)window.clearTimeout(timer.current);},[]);
  async function copy(){
    if(!await copyText(address)){toast(`Kopieren fehlgeschlagen: ${address}`,"error");return;}
    setCopied(true);
    toast(`${address} in die Zwischenablage kopiert`);
    if(timer.current)window.clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>setCopied(false),2200);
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
  const [info,set]=useState<{addresses:string[];playit:boolean}>();
  useEffect(()=>{if(value==="network")api("network").then(set).catch(()=>set(undefined));},[value]);
  return <>
    <label>{label}<select value={value} disabled={disabled} onChange={e=>onChange(e.target.value as Exposure)}>
      <option value="network" translate="no">{english?"Home network (LAN)":"Heimnetz (LAN)"}</option>
      <option value="local" translate="no">{english?"This PC only":"Nur dieser PC"}</option>
    </select></label>
    {value==="network"&&<div className="network-warning" role="status">
      <b translate="no">{info?.playit?(english?"Home network + playit.gg tunnel setup":"Heimnetz + playit.gg-Tunneleinrichtung"):(english?"Play over Wi-Fi or Ethernet":"Über WLAN oder LAN spielen")}</b>
      <p translate="no">{english?"Use the host’s LAN address and game port: ":"Nutze die Heimnetzadresse des Hosts mit dem Spielport: "}{info?.addresses.length?info.addresses.map(ip=><AddressBox key={ip} address={ip}/>):(english?"Find the host IP in your router.":"Die Host-IP findest du im Router.")}</p>
      {info?.playit&&<p translate="no">{english?"For friends outside your network, set up the game tunnel under My Servers after installation.":"Für Freunde außerhalb des Heimnetzes richtest du nach der Installation unter „Meine Server“ den Spieltunnel ein."}</p>}
      <p translate="no">{english?"Docker listens on all IPv4 interfaces. Check your firewall and existing port forwarding.":"Docker lauscht an allen IPv4-Schnittstellen. Prüfe Firewall und bestehende Portweiterleitungen."}</p>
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
