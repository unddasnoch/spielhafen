import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {EmptyState,InfoTile,TabHeader} from "./ui.tsx";
import {english,locale} from "./language.ts";
import {RelayAddresses,useRelayAddresses,AddressBox,type Exposure} from "./network.tsx";

type PortEntry={management:boolean;port:number;protocol:"tcp"|"udp";container?:number;label?:string;listeners:string[];free?:boolean|null;conflict?:string};
type PortRow={owner:string;kind:string;game:string;name:string;basePort:number;exposure:Exposure;state:"running"|"stopped"|"unknown";ports:PortEntry[];warning?:string};
type Data={at:number;panel:{port:number;bind:string;exposure:"local"|"network"};summary:{servers:number;ports:number;published:number;conflicts:number;warnings:number};servers:PortRow[]};

const isWildcard=(ip:string)=>ip==="0.0.0.0"||ip==="::"||ip===":::";
const stateText=(state:PortRow["state"])=>state==="running"?(english?"Running":"Läuft"):state==="stopped"?(english?"Stopped":"Gestoppt"):(english?"Unknown":"Unbekannt");
const exposureText=(exposure:Exposure)=>exposure==="playit"?"LAN + playit.gg":exposure==="network"?"LAN":(english?"This PC only":"Nur dieser PC");
const errorText=(error:unknown)=>error instanceof Error&&error.message?error.message:(english?"Port overview could not be loaded.":"Port-Übersicht konnte nicht geladen werden.");

/** Reiter „Ports“ im Systembereich: reservierte Ports, Docker-Listener, Freigaben und Konflikte. */
export function PortsOverview(){
  const [data,setData]=useState<Data|null>(null);
  const relay=useRelayAddresses(data?.servers.filter(r=>r.exposure==="playit").map(r=>`${r.owner}:${r.basePort}`).join(",")??"");
  const [lan,setLan]=useState<string[]>([]);
  useEffect(()=>{void api("network").then(r=>setLan(r.addresses??[])).catch(()=>{});},[]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const inFlight=useRef(false);
  async function load(manual=false){
    if(inFlight.current)return;
    inFlight.current=true;
    if(manual)setLoading(true);
    try{
      setData(await api("ports") as Data);
      setError("");
    }catch(e){setError(errorText(e));}
    finally{
      inFlight.current=false;
      if(manual)setLoading(false);
    }
  }
  useEffect(()=>{
    void load();
    const timer=setInterval(()=>{if(!document.hidden)void load();},7000);
    return ()=>clearInterval(timer);
  },[]);
  const updated=data?new Date(data.at).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",second:"2-digit"}):null;
  return <section className="system-section ports-overview">
    <TabHeader title="Ports" description="Alle reservierten Serverports mit tatsächlichem Docker-Listener, Netzwerkfreigabe und Konflikten. „LAN / Netzwerk“ veröffentlicht über Docker an alle IPv4-Schnittstellen – die Host-Firewall bleibt separat zu verwalten." aside={
      <button type="button" className="quiet" disabled={loading} onClick={()=>void load(true)}>{loading?(english?"Refreshing …":"Wird aktualisiert …"):(english?"Refresh":"Aktualisieren")}</button>
    }/>
    {error&&<p role="alert">{error}</p>}
    {!data?<p className="setting-note" role="status">{english?"Port overview is loading …":"Port-Übersicht wird geladen …"}</p>:<>
      <div className="info-grid">
        <InfoTile label={english?"Server ports":"Serverports"} value={data.summary.ports} hint={english?`${data.summary.servers} ${data.summary.servers===1?"server":"servers"}`:`${data.summary.servers} ${data.summary.servers===1?"Server":"Server"}`}/>
        <InfoTile label={english?"Published":"Veröffentlicht"} value={data.summary.published} hint={english?"Active Docker listeners (TCP/UDP)":"Aktive Docker-Listener (TCP/UDP)"} tone={data.summary.published>0?"ok":"muted"}/>
        <InfoTile label={english?"Conflicts":"Konflikte"} value={data.summary.conflicts} hint={english?"Duplicate reservations or panel port":"Doppelbelegungen oder Panel-Port"} tone={data.summary.conflicts>0?"warn":"ok"}/>
        <InfoTile label={english?"Panel":"Panel"} value={`TCP ${data.panel.port}`} hint={`${data.panel.bind} · ${exposureText(data.panel.exposure)}`}/>
      </div>
      {updated&&<p className="setting-note">{english?`Updated at ${updated} · refreshes automatically`:`Stand ${updated} · aktualisiert sich automatisch`}</p>}
      {!data.servers.length?<EmptyState icon="🔌" title={english?"No server ports reserved yet":"Noch keine Serverports reserviert"} text={english?"As soon as a server is created, its ports and Docker listeners appear here.":"Sobald ein Server angelegt ist, erscheinen hier seine Ports und Docker-Listener."}/>:
        <div className="port-list">{data.servers.map(row=><article key={`${row.kind}:${row.owner}`} className={`port-card${row.warning?" has-warning":""}`}>
          <header className="port-card-head">
            <div>
              <h3 translate="no">{row.name}</h3>
              <p className="port-meta"><span translate="no">{row.game}</span><span aria-hidden="true">·</span><span>{row.basePort}</span></p>
              {row.exposure!=="local"&&lan.map(ip=><AddressBox compact key={ip} address={`${ip}:${row.basePort}`}/>)}
              {row.exposure==="playit"&&<RelayAddresses ports={relay} owner={row.owner}/>}
            </div>
            <div className="port-badges">
              <span className={`port-state ${row.state}`}>{stateText(row.state)}</span>
              <span className={`port-exposure ${row.exposure}`}>{exposureText(row.exposure)}</span>
            </div>
          </header>
          {row.exposure==="network"&&<div translate="no">
            <strong>{english?"Router · optional internet access":"Router · optionaler Internetzugriff"}</strong>
            <p>{english?"Forward each external port to the same host port using the protocol shown.":"Jeden externen Port mit dem angegebenen Protokoll an denselben Hostport weiterleiten."}</p>
            {row.ports.filter(p=>!p.management&&!p.conflict&&p.free!==false&&row.state!=="unknown"&&(row.state==="stopped"||p.listeners.includes("0.0.0.0"))).map(p=>
              <div key={p.protocol+p.port}><code>{p.protocol.toUpperCase()} {p.port} → {lan[0]||(english?"Host LAN IP":"Host-IP")}:{p.port}</code></div>)}
          </div>}
          <ul className="port-rows">{row.ports.map(port=><li key={`${port.port}/${port.protocol}`} className={port.conflict||port.free===false?"is-bad":""}>
            <span className={`protocol-badge ${port.protocol}`} translate="no">{port.protocol.toUpperCase()}</span>
            <strong className="port-number" translate="no">:{port.port}</strong>
            <span className="port-target">{port.label&&<span translate="no">{port.label}</span>}{port.container!==undefined&&<span className="port-container">→ Container :{port.container}</span>}</span>
            <span className="port-listeners">
              {port.conflict&&<span className="port-flag bad">{english?"Conflict with":"Konflikt mit"} <span translate="no">{port.conflict}</span></span>}
              {port.listeners.map(ip=><code key={ip} className={isWildcard(ip)&&row.exposure==="local"?"bad":""}>{ip}</code>)}
              {row.state==="running"&&!port.listeners.length&&<span className="port-flag warn">{english?"No listener reported":"Kein Listener gemeldet"}</span>}
              {row.state==="stopped"&&port.free===true&&<span className="port-flag ok">{english?"Free":"Frei"}</span>}
              {row.state==="stopped"&&port.free===false&&<span className="port-flag bad">{english?"Occupied externally":"Fremd belegt"}</span>}
              {row.state==="unknown"&&<span className="port-flag muted">–</span>}
            </span>
          </li>)}</ul>
          {row.warning&&<p className="port-warning" role="status">{row.warning}</p>}
        </article>)}</div>}
    </>}
  </section>;
}
