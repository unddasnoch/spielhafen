import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {toast} from "./toast.tsx";
import {english} from "./language.ts";
export type Exposure="local"|"network"|"playit";
type RelayAddress={id:string;selected:boolean;address:string;detected:string[];port:number;protocol:string;synced:boolean;pending:boolean;automatic?:string};
export function useRelayAddresses(key:string){
  const [ports,set]=useState<RelayAddress[]>([]);
  useEffect(()=>{
    set([]);
    if(!key)return;
    let active=true,loading=false,timer:number;
    async function refresh(){
      if(!active||loading||document.hidden)return;
      window.clearTimeout(timer);
      loading=true;
      const result=await api("relay/targets").catch(()=>null);
      loading=false;
      if(!active)return;
      const next:RelayAddress[]=result?.enabled?result.ports.filter((p:RelayAddress)=>p.selected).map((p:RelayAddress)=>({...p,synced:result.synced,pending:result.pending})):[];
      if(result)set(next);
      const waiting=result?.synced&&next.some(p=>!p.detected.length&&!p.address);
      timer=window.setTimeout(refresh,waiting?3000:16000);
    }
    void refresh();
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("focus",refresh);
    window.addEventListener("relay-change",refresh);
    return ()=>{active=false;clearTimeout(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("focus",refresh);window.removeEventListener("relay-change",refresh);};
  },[key]);
  return ports;
}
export function RelayAddresses({ports,owner,port,protocol}:{ports:RelayAddress[];owner:string;port?:number;protocol?:string}){
  const targets=ports.filter(p=>p.id.startsWith(owner+":")&&(port===undefined||p.port===port&&p.protocol===protocol));
  return <>{targets.map(p=><div key={p.id} translate="no" className="relay-public" aria-live="polite">
    <span className="server-overline">playit.gg{targets.length>1?` · ${p.port}/${p.protocol.toUpperCase()}`:""}</span>
    {p.detected.length?p.detected.map(a=><AddressBox compact address={a} key={a}/>):p.address?<><AddressBox compact address={p.address}/><small>{english?"Manual":"Manuell"}</small></>:!p.synced?<small>ⓘ {english?"Check agent in System":"Agent unter System prüfen"}</small>:p.pending?<small>◷ {english?"Allocation pending":"Zuweisung ausstehend"}</small>:<>
      {p.automatic==="waiting"||p.automatic==="requested"?<small>◷ {english?"Automatic allocation after server start":"Automatische Zuweisung nach Serverstart"}</small>:<a href="https://playit.gg/account/tunnels" target="_blank" rel="noreferrer">{p.automatic?(english?"Check tunnel ↗":"Tunnel prüfen ↗"):(english?"Create tunnel at playit.gg ↗":"Tunnel bei playit.gg anlegen ↗")}</a>}
      <small>{english?"Target":"Ziel"}: 127.0.0.1:{p.port}/{p.protocol.toUpperCase()}</small>
    </>}
  </div>)}</>;
}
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
  useEffect(()=>{api("network").then(set).catch(()=>set(undefined));},[]);
  return <>
    <label>{label}<select value={value} disabled={disabled} onChange={e=>onChange(e.target.value as Exposure)}>
      {value==="local"&&<option value="local" disabled translate="no">{english?"Existing loopback binding":"Bestehende Loopback-Bindung"}</option>}
      <option value="network" translate="no">{english?"Standard · LAN + optional port forwarding":"Standard · Heimnetz + optionale Portfreigabe"}</option>
      <option value="playit" disabled={!info?.playit} translate="no">{english?"Home network + playit.gg":"Heimnetz + playit.gg"}</option>
    </select></label>
    {value!=="local"&&<div className="network-warning" role="status">
      <p translate="no">{english?"Use the host’s LAN address and game port: ":"Nutze die Heimnetzadresse des Hosts mit dem Spielport: "}{info?.addresses.length?info.addresses.map(ip=><AddressBox key={ip} address={ip}/>):(english?"Find the host IP in your router.":"Die Host-IP findest du im Router.")}</p>
      {value==="playit"&&<p translate="no">{english?"With automatic linking, starting this server publishes game ports at playit.gg. Tunnels persist after deletion. Manual Docker keys require manual tunnel setup.":"Bei automatischer Verknüpfung veröffentlicht der Start die Spielports über playit.gg. Tunnel bleiben nach dem Löschen bestehen. Bei manuellem Docker-Schlüssel den Tunnel selbst anlegen."}</p>}
      {info?.playit&&value==="network"&&<small translate="no">{english?"Existing tunnels remain active until you disable them at playit.gg.":"Bestehende Tunnel bleiben aktiv, bis du sie bei playit.gg deaktivierst."}</small>}
      {info&&!info.playit&&<small translate="no">{english?"Enable playit.gg under System to use tunnels.":"Aktiviere playit.gg unter System, um Tunnel zu nutzen."}</small>}
      {value==="network"&&<p translate="no">{english?"For internet players, forward the game ports listed under Ports to the host’s LAN IP. Leave panel and administration ports private.":"Für Internetspieler leite die unter Ports angegebenen Spielports an die Heimnetz-IP des Hosts weiter. Panel und Verwaltungsports bleiben privat."}</p>}
      <p translate="no">{english?"Docker listens on all IPv4 interfaces. Check your firewall and existing port forwarding.":"Docker lauscht an allen IPv4-Schnittstellen. Prüfe Firewall und bestehende Portweiterleitungen."}</p>
    </div>}
  </>;
}
export function NetworkAddress({value,port,protocol}:{value:Exposure;port:number;protocol:"TCP"|"UDP"}){
  const [addresses,set]=useState<string[]>([]);
  useEffect(()=>{if(value!=="local")api("network").then(info=>set(info.addresses)).catch(()=>set([]));},[value]);
  const hosts=value!=="local"?(addresses.length?addresses:["<Host-IP>"]):["127.0.0.1"];
  return <p>Verbinden ({protocol}): {hosts.map(ip=><AddressBox key={ip} address={`${ip}:${port}`}/>)}
    {value==="network"&&<small> Alle IPv4-Schnittstellen gebunden; Firewall prüfen.</small>}</p>;
}
