import {useEffect,useRef,useState,type ReactNode} from "react";
import {api} from "./main.tsx";

type Overview={
  host:{
    cpu:{percent:number;cores:number;load1:number|null};
    memory:{totalBytes:number;usedBytes:number;freeBytes:number;percent:number};
    network:{available:boolean;rxBytesPerSec:number;txBytesPerSec:number};
    uptimeSeconds:number;
    platform:string;
  };
  servers:{total:number;online:number;stopped:number;unknown:number};
  nodes:{count:number;online:number}|null;
  updatedAt:number;
};
type MetricName="cpu"|"memory"|"network"|"servers"|"nodes";

const METRIC_ICONS:Record<MetricName,ReactNode>={
  cpu:<><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/></>,
  memory:<><rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 17v3M17 17v3M7 11v2M11 11v2M15 11v2"/></>,
  network:<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>,
  servers:<><rect x="3" y="3.5" width="18" height="7.5" rx="2"/><rect x="3" y="13" width="18" height="7.5" rx="2"/><path d="M7 7.25h.01M7 16.75h.01M11 7.25h6M11 16.75h6"/></>,
  nodes:<><rect x="9" y="3" width="6" height="4.5" rx="1.5"/><rect x="3" y="16.5" width="6" height="4.5" rx="1.5"/><rect x="15" y="16.5" width="6" height="4.5" rx="1.5"/><path d="M12 7.5v4.5M6 16.5v-4.5h12v4.5"/></>,
};

function MetricIcon({name}:{name:MetricName}){
  return <svg className="dash-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{METRIC_ICONS[name]}</svg>;
}

const nf=(value:number,digits=1)=>value.toLocaleString("de-DE",{maximumFractionDigits:digits,minimumFractionDigits:0});
function formatPercent(value:number){ return `${nf(Math.max(0,Math.min(100,value)),1)} %`; }
function formatBytes(bytes:number){
  if(!Number.isFinite(bytes)||bytes<=0) return "0 B";
  if(bytes<1024) return `${Math.round(bytes)} B`;
  const units=["KB","MB","GB","TB"];
  let value=bytes/1024, index=0;
  while(value>=1024&&index<units.length-1){ value/=1024; index++; }
  return `${nf(value,value>=100?0:value>=10?1:2)} ${units[index]}`;
}
function formatRate(bytesPerSecond:number){ return bytesPerSecond<=0?"0 B/s":`${formatBytes(bytesPerSecond)}/s`; }
function formatTime(timestamp:number){
  try{ return new Date(timestamp).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit",second:"2-digit"}); }catch{ return ""; }
}

/**
 * Fetter Live-Block auf der Startseite: CPU-, RAM- und Netzwerk-Auslastung, Server-Anzahl und
 * (nur bei nodebasierter Installation bzw. vorhandenen Nodes) die Node-Anzahl. Patch Notes liegen im eigenen Reiter.
 */
export function HomeDashboard({go}:{go:(page:string)=>void}){
  const [data,setData]=useState<Overview>();
  const [error,setError]=useState("");
  const hasData=useRef(false);

  useEffect(()=>{
    let active=true,inFlight=false;
    async function load(){
      if(inFlight) return;
      inFlight=true;
      try{
        const next=await api("overview") as Overview;
        if(!active) return;
        hasData.current=true;
        setData(next);
        setError("");
      }catch(e){
        // Laufende Anzeige nicht bei einem einzelnen Abruffehler wegwerfen; nur den ersten Fehler deutlich zeigen.
        if(active&&!hasData.current) setError(e instanceof Error?e.message:"Die Live-Übersicht konnte nicht geladen werden.");
      }finally{ inFlight=false; }
    }
    void load();
    const timer=window.setInterval(()=>void load(),4000);
    return ()=>{ active=false; window.clearInterval(timer); };
  },[]);

  return <section className="live-dash" aria-label="Live-Auslastung und Serverübersicht">
    <header className="live-dash-head">
      <div>
        <small>LIVE-ÜBERSICHT</small>
        <h2>System &amp; Server auf einen Blick</h2>
        <p>CPU, Arbeitsspeicher, Netzwerk und Server-Anzahl – die Werte aktualisieren sich automatisch.</p>
      </div>
      <span className={`live-pill${data?" is-live":""}`}><span className="status-dot" aria-hidden="true"/>{data?"Live":"Lädt …"}</span>
    </header>
    {error&&!data&&<p role="alert">{error}</p>}
    {!data&&!error&&<p className="setting-note">Messwerte werden geladen …</p>}
    {data&&<>
      <div className="dash-grid">
        <div className="dash-tile">
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="cpu"/></span>CPU</span>
          <strong>{formatPercent(data.host.cpu.percent)}</strong>
          <progress className={`dash-progress${data.host.cpu.percent>=85?" is-high":""}`} value={Math.max(0,Math.min(100,data.host.cpu.percent))} max={100} aria-label="CPU-Auslastung"/>
          <span className="dash-sub">{data.host.cpu.cores} Kerne{data.host.cpu.load1!==null?` · Last ${nf(data.host.cpu.load1,2)}`:""}</span>
        </div>
        <div className="dash-tile">
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="memory"/></span>ARBEITSSPEICHER</span>
          <strong>{formatPercent(data.host.memory.percent)}</strong>
          <progress className={`dash-progress${data.host.memory.percent>=85?" is-high":""}`} value={Math.max(0,Math.min(100,data.host.memory.percent))} max={100} aria-label="RAM-Auslastung"/>
          <span className="dash-sub">{formatBytes(data.host.memory.usedBytes)} von {formatBytes(data.host.memory.totalBytes)} belegt</span>
        </div>
        <div className="dash-tile">
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="network"/></span>NETZWERK / INTERNET</span>
          {data.host.network.available
            ? <><strong>↓ {formatRate(data.host.network.rxBytesPerSec)}</strong>
                <span className="dash-sub">↑ {formatRate(data.host.network.txBytesPerSec)} gesendet · aktueller Durchsatz</span></>
            : <><strong>n. v.</strong>
                <span className="dash-sub">Netzwerkwerte werden auf diesem System nicht gemessen.</span></>}
        </div>
        <div className="dash-tile dash-tile-action">
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="servers"/></span>SERVER</span>
          <strong>{data.servers.total}</strong>
          <span className="dash-sub">{data.servers.total===0?"Noch keine Server eingerichtet":`${data.servers.online} online · ${data.servers.stopped} gestoppt${data.servers.unknown?` · ${data.servers.unknown} unbekannt`:""}`}</span>
          <button type="button" className="quiet dash-link" onClick={()=>go(data.servers.total===0?"Katalog":"Meine Server")}>{data.servers.total===0?"Server anlegen →":"Meine Server →"}</button>
        </div>
        {data.nodes&&<div className="dash-tile">
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="nodes"/></span>NODES</span>
          <strong>{data.nodes.count}</strong>
          <span className="dash-sub">{data.nodes.count===0?"Noch keine Nodes verbunden – Node-Agent in Vorbereitung (Etappe 3).":`${data.nodes.online} online · ${data.nodes.count-data.nodes.online} offline`}</span>
        </div>}
      </div>
      <footer className="live-dash-foot">
        <span>Stand {formatTime(data.updatedAt)}</span>
        <span>aktualisiert alle 4 s</span>
      </footer>
    </>}
  </section>;
}