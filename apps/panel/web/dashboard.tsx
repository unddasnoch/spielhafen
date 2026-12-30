import {useEffect,useRef,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {setupOutcome,type CheckReport,type SetupPath} from "../../../packages/setup/index.ts";
import "./welcome.css";

type Overview={
  host:{
    cpu:{percent:number;cores:number;load1:number|null};
    memory:{totalBytes:number;usedBytes:number;freeBytes:number;percent:number};
    network:{available:boolean;rxBytesPerSec:number;txBytesPerSec:number};
    uptimeSeconds:number;
    platform:string;
  };
  disk:{freeBytes:number;totalBytes:number}|null;
  servers:{total:number;online:number;stopped:number;unknown:number};
  nodes:{count:number;online:number}|null;
  updatedAt:number;
};
type NetKind="server"|"panel"|"vpn"|"relay"|"other";
type NetContainer={name:string;label:string;kind:NetKind;rxBytesPerSec:number|null;txBytesPerSec:number|null;rxBytes:number;txBytes:number};
type NetResponse={at:number;host:{available:boolean;rxBytesPerSec:number;txBytesPerSec:number};dockerReachable:boolean;first:boolean;containers:NetContainer[];error?:string};
const NET_KIND_LABEL:Record<NetKind,string>={server:"Spielserver",panel:"Panel",vpn:"VPN",relay:"Relay-Host",other:"Container"};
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

import {locale} from "./language.ts";
const nf=(value:number,digits=1)=>value.toLocaleString(locale,{maximumFractionDigits:digits,minimumFractionDigits:0});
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
  try{ return new Date(timestamp).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",second:"2-digit"}); }catch{ return ""; }
}

type DashSample={cpu:number;memory:number;rx:number;tx:number};
const DASH_HISTORY=24;
const sparkSeries=(samples:DashSample[],key:keyof DashSample,fallback:number)=>samples.length?samples.map(sample=>sample[key]):[fallback];

function SparkChart({series,min=0,max,className}:{
  series:{values:number[];className?:string}[];
  min?:number;max:number;className:string;
}){
  const width=240,height=120,span=Math.max(max-min,1);
  const points=(values:number[])=>{
    const list=values.length>1?values:values.length?[values[0],values[0]]:[min];
    return list.map((value,index)=>[
      list.length>1?index/(list.length-1)*width:0,
      height-Math.max(0,Math.min(1,((Number.isFinite(value)?value:min)-min)/span))*height
    ] as const);
  };
  return <div className={`dash-chart ${className}`} aria-hidden="true">
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" focusable="false">
      {[0.25,0.5,0.75].map(level=><line key={level} className="grid" x1="0" x2={width} y1={height*level} y2={height*level}/>)}
      {series.map((row,index)=>{
        const coords=points(row.values);
        const line=coords.map(([x,y],i)=>`${i?"L":"M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
        return <g key={index} className={row.className??""}>
          <path className="area" d={`${line} L${width} ${height} L0 ${height} Z`}/>
          <path className="line" d={line}/>
        </g>;
      })}
    </svg>
  </div>;
}

function RingChart({segments,total,className}:{segments:{value:number;color:string}[];total:number;className:string}){
  const radius=36,circumference=2*Math.PI*radius;
  let offset=0;
  return <div className={`dash-chart ring ${className}`} aria-hidden="true">
    <svg viewBox="0 0 240 160" preserveAspectRatio="xMaxYMid slice" focusable="false">
      <circle className="ring-bg" cx="196" cy="82" r={radius}/>
      {segments.map((segment,index)=>{
        const fraction=total>0?Math.max(0,segment.value)/total:0;
        const dash=fraction*circumference;
        const circle=<circle key={index} className="ring-seg" cx="196" cy="82" r={radius}
          stroke={segment.color} strokeDasharray={`${dash} ${circumference-dash}`} strokeDashoffset={-offset} transform="rotate(-90 196 82)"/>;
        offset+=dash;
        return circle;
      })}
    </svg>
  </div>;
}

/**
 * Fetter Live-Block auf der Startseite: CPU-, RAM- und Netzwerk-Auslastung, Server-Anzahl und
 * (nur bei nodebasierter Installation bzw. vorhandenen Nodes) die Node-Anzahl. Patch Notes liegen im eigenen Reiter.
 */
type Navigate=(page:string)=>void;
function Welcome({data,go}:{data:Overview;go:Navigate}){
  const t=(de:string,en:string)=>english?en:de;
  const [report,set]=useState<CheckReport&{path:SetupPath}>();
  const [error,fail]=useState(false),[revision,retry]=useState(0);
  useEffect(()=>{
    let active=true;
    api("setup/profile").then(({profile})=>api(`setup/check?path=${profile?.path==="fleet"?"fleet":"local"}&access=local`))
      .then(result=>{if(active)set(result);}).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[revision]);
  const outcome=report&&setupOutcome(report.path,report);
  const fleet=report?.path==="fleet",ready=outcome==="ready";
  const status=error?t("Prüfung nicht verfügbar","Check unavailable"):!report?t("System wird geprüft …","Checking system…"):
    ready?t("Lokaler Spielbetrieb bereit","Ready for local hosting"):outcome==="fleet"?t("Fleet verbunden","Fleet connected"):
    outcome==="pair"?t("Standort verbinden","Connect a site"):t("Systemprüfung offen","System check pending");
  return <section className="welcome-panel" translate="no">
    <div><small>SPIELHAFEN</small><h1>{t("Willkommen an Bord","Welcome aboard")}</h1>
      <p role="status">{status}</p>
      {report?.missing[0]&&<p>{report.missing[0].title} · {report.missing[0].hint}</p>}
      {ready&&<p>{t("Wähle ein Spiel im Katalog. Wir prüfen die Anforderungen und führen dich bis zum ersten Beitritt.","Choose a game in the catalog. We’ll check its requirements and guide you through your first connection.")}</p>}
      {fleet&&<p>{t("Verwalte freigegebene Server unter System → Nodes.","Manage shared servers under System → Nodes.")}</p>}
      <div className="welcome-actions">
        {ready&&<button onClick={()=>go("Katalog")}>{t("Spielserver erstellen","Create game server")} →</button>}
        {(error||outcome==="blocked")&&<button onClick={()=>{set(undefined);fail(false);retry(v=>v+1);}}>{t("Erneut prüfen","Retry")}</button>}
        <button className={ready||error||outcome==="blocked"?"quiet":""} onClick={()=>go("System")}>{t("System und Netzwerk","System and network")}</button>
      </div>
    </div>
    <ol>{[t("Konto erstellt","Account created"),status,...fleet?[t("Server freigeben","Share servers")]:
      [t("Spielserver erstellen","Create game server"),t("Im Spiel beitreten","Join in game"),t("Sicherung anlegen · optional","Create backup · optional")]].map((label,i)=>
      <li key={i}><b>{i===0||i===1&&(ready||outcome==="fleet")?"✓":i+1}</b>{label}</li>)}</ol>
    <footer><span>{data.host.cpu.cores} CPU · {formatPercent(data.host.cpu.percent)}</span>
      <span>{formatBytes(data.host.memory.freeBytes)} RAM {t("frei","free")}</span>
      <span>{t("Panel-Speicher","Panel disk")} · {data.disk?`${formatBytes(data.disk.freeBytes)} ${t("frei","free")}`:t("unbekannt","unknown")}</span>
      <span>{formatTime(data.updatedAt)}</span></footer>
  </section>;
}
export function HomeDashboard({go,hero,children}:{go:Navigate;hero:ReactNode;children:ReactNode}){
  const [data,setData]=useState<Overview>();
  const [samples,setSamples]=useState<DashSample[]>([]);
  const [error,setError]=useState("");
  const [networkOpen,setNetworkOpen]=useState(false);
  const disk=data?.disk;
  const diskLow=!!disk&&disk.freeBytes/disk.totalBytes<0.1;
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
        setSamples(previous=>[...previous,{
          cpu:next.host.cpu.percent,memory:next.host.memory.percent,
          rx:next.host.network.available?next.host.network.rxBytesPerSec:0,
          tx:next.host.network.available?next.host.network.txBytesPerSec:0
        }].slice(-DASH_HISTORY));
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

  if(data?.servers.total===0)return <><Welcome data={data} go={go}/><PanelUpdateHint go={go}/></>;
  return <>
  {data&&hero}
  <section className="live-dash" aria-label="Live-Auslastung und Serverübersicht">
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
          <SparkChart className="dash-chart--cpu" max={100} series={[{values:sparkSeries(samples,"cpu",data.host.cpu.percent)}]}/>
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="cpu"/></span>CPU</span>
          <strong>{formatPercent(data.host.cpu.percent)}</strong>
          <progress className={`dash-progress${data.host.cpu.percent>=85?" is-high":""}`} value={Math.max(0,Math.min(100,data.host.cpu.percent))} max={100} aria-label="CPU-Auslastung"/>
          <span className="dash-sub">{data.host.cpu.cores} Kerne{data.host.cpu.load1!==null?` · Last ${nf(data.host.cpu.load1,2)}`:""}</span>
        </div>
        <div className="dash-tile">
          <SparkChart className="dash-chart--memory" max={100} series={[{values:sparkSeries(samples,"memory",data.host.memory.percent)}]}/>
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="memory"/></span>ARBEITSSPEICHER</span>
          <strong>{formatPercent(data.host.memory.percent)}</strong>
          <progress className={`dash-progress${data.host.memory.percent>=85?" is-high":""}`} value={Math.max(0,Math.min(100,data.host.memory.percent))} max={100} aria-label="RAM-Auslastung"/>
          <span className="dash-sub">{formatBytes(data.host.memory.usedBytes)} von {formatBytes(data.host.memory.totalBytes)} belegt</span>
        </div>
        <button type="button" className="dash-tile dash-tile-button" onClick={()=>setNetworkOpen(true)} aria-haspopup="dialog" title="Aufschlüsselung je Server/Container anzeigen">
          {data.host.network.available&&<SparkChart className="dash-chart--network" max={Math.max(1,...samples.map(sample=>Math.max(sample.rx,sample.tx)),data.host.network.rxBytesPerSec,data.host.network.txBytesPerSec)}
            series={[
              {values:sparkSeries(samples,"rx",data.host.network.rxBytesPerSec),className:"series-rx"},
              {values:sparkSeries(samples,"tx",data.host.network.txBytesPerSec),className:"series-tx"}
            ]}/>}
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="network"/></span>NETZWERK / INTERNET</span>
          {data.host.network.available
            ? <><strong>↓ {formatRate(data.host.network.rxBytesPerSec)}</strong>
                <span className="dash-sub">↑ {formatRate(data.host.network.txBytesPerSec)} gesendet · aktueller Durchsatz</span></>
            : <><strong>n. v.</strong>
                <span className="dash-sub">Netzwerkwerte werden auf diesem System nicht gemessen.</span></>}
          <span className="dash-more">Wer nutzt wie viel? Details ansehen →</span>
        </button>
        <div className="dash-tile dash-tile-action">
          <RingChart className="dash-chart--servers" total={data.servers.total} segments={[
            {value:data.servers.online,color:"#70edcd"},{value:data.servers.stopped,color:"#f3a33c"},{value:data.servers.unknown,color:"#ff6078"}
          ]}/>
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="servers"/></span>SERVER</span>
          <strong>{data.servers.total}</strong>
          <span className="dash-sub">{data.servers.total===0?"Noch keine Server eingerichtet":`${data.servers.online} online · ${data.servers.stopped} gestoppt${data.servers.unknown?` · ${data.servers.unknown} unbekannt`:""}`}</span>
          <button type="button" className="quiet dash-link" onClick={()=>go(data.servers.total===0?"Katalog":"Meine Server")}>{data.servers.total===0?"Server anlegen →":"Meine Server →"}</button>
        </div>
        {data.nodes&&<div className="dash-tile">
          <RingChart className="dash-chart--nodes" total={data.nodes.count} segments={[
            {value:data.nodes.online,color:"#b58cff"},{value:data.nodes.count-data.nodes.online,color:"#8fa8b6"}
          ]}/>
          <span className="dash-label"><span className="dash-ico" aria-hidden="true"><MetricIcon name="nodes"/></span>NODES</span>
          <strong>{data.nodes.count}</strong>
          <span className="dash-sub">{data.nodes.count===0?"Hosts unter System → Nodes koppeln.":`${data.nodes.online} online · ${data.nodes.count-data.nodes.online} offline`}</span>
        </div>}
      </div>
      <footer className="live-dash-foot">
        <span>Stand {formatTime(data.updatedAt)}</span>
        <span>aktualisiert alle 4 s</span>
      </footer>
      <div className="disk-strip">
        <strong title="Dateisystem des Panel-Datenordners">Festplattenspeicher</strong>
        {disk?<><span>{formatBytes(disk.freeBytes)} frei von {formatBytes(disk.totalBytes)}{diskLow?" · Wenig Speicherplatz":""}</span>
          <progress className={"dash-progress"+(diskLow?" is-high":"")} value={Math.max(0,disk.totalBytes-disk.freeBytes)} max={disk.totalBytes} aria-label="Belegter Festplattenspeicher"/></>:<span>Nicht verfügbar</span>}
      </div>
    </>}
  </section>
  <PanelUpdateHint go={go}/>
  {data&&children}
  {networkOpen&&<NetworkDialog onClose={()=>setNetworkOpen(false)}/>}
  </>;
}

function PanelUpdateHint({go}:{go:(page:string)=>void}){
  const [supported,setSupported]=useState<boolean>();
  useEffect(()=>{
    let active=true;
    void api("panel-update").then((result:{supported?:boolean})=>{
      if(active)setSupported(result.supported===true);
    }).catch(()=>{if(active)setSupported(false);});
    return ()=>{active=false;};
  },[]);
  return <button type="button" className="panel-update-hint" onClick={()=>go("System")}>
    <span><span className="panel-update-dot" aria-hidden="true"/>Panel aktualisieren</span>
    <small>{supported?"System → Sicherheit · GHCR":"System → Sicherheit · manuell"}</small>
  </button>;
}

/**
 * Detaildialog zur Netzwerk-Kachel: zeigt Host-Gesamtdurchsatz und je laufendem Docker-Container
 * (Spielserver, Panel, Relay-/VPN-Agent, sonstige) die aktuellen ↓/↑-Raten. Poll alle 2 s;
 * die erste Probe liefert nur Basiswerte (Raten erscheinen beim zweiten Abruf).
 */
function NetworkDialog({onClose}:{onClose:()=>void}){
  const [data,setData]=useState<NetResponse>();
  const [error,setError]=useState("");
  const hasData=useRef(false);

  useEffect(()=>{
    let active=true,inFlight=false;
    async function load(){
      if(inFlight) return;
      inFlight=true;
      try{
        const next=await api("overview/network") as NetResponse;
        if(!active) return;
        hasData.current=true;
        setData(next);
        setError("");
      }catch(e){
        if(active&&!hasData.current) setError(e instanceof Error?e.message:"Die Netzwerk-Aufschlüsselung konnte nicht geladen werden.");
      }finally{ inFlight=false; }
    }
    void load();
    const timer=window.setInterval(()=>void load(),2000);
    const onKey=(event:KeyboardEvent)=>{ if(event.key==="Escape") onClose(); };
    window.addEventListener("keydown",onKey);
    return ()=>{ active=false; window.clearInterval(timer); window.removeEventListener("keydown",onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  return <div className="modal-backdrop" onMouseDown={event=>{ if(event.target===event.currentTarget) onClose(); }}>
    <section className="detail-dialog" role="dialog" aria-modal="true" aria-labelledby="network-dialog-title">
      <header className="detail-dialog-head">
        <div>
          <small>NETZWERK / INTERNET</small>
          <h3 id="network-dialog-title">Wer nutzt wie viel Netzwerk?</h3>
          <p>Aktueller Durchsatz je laufendem Container (Spielserver, Panel, Relay-/VPN-Agent) und Host gesamt – aktualisiert alle 2 Sekunden.</p>
        </div>
        <button type="button" className="quiet detail-close" onClick={onClose} aria-label="Netzwerk-Details schließen">Schließen ✕</button>
      </header>
      {error&&!data&&<p role="alert">{error}</p>}
      {!data&&!error&&<p className="setting-note">Messwerte werden geladen …</p>}
      {data&&<>
        <div className="net-total">
          <span className="net-total-label">HOST GESAMT</span>
          {data.host.available
            ? <div className="net-total-values"><strong>↓ {formatRate(data.host.rxBytesPerSec)}</strong><strong>↑ {formatRate(data.host.txBytesPerSec)}</strong></div>
            : <span className="net-total-off">Auf diesem System nicht verfügbar</span>}
        </div>
        {data.error&&<p className="setting-note" role="status">{data.error}</p>}
        <div className="net-list-head"><span>CONTAINER / SERVER</span><span>↓ EMPFANGEN</span><span>↑ GESENDET</span></div>
        {data.containers.length>0
          ? <ul className="net-list">
              {data.containers.map(container=><li key={container.name} className={`net-row kind-${container.kind}`}>
                <span className="net-dot" aria-hidden="true"/>
                <span className="net-name"><strong>{container.label}</strong><span>{NET_KIND_LABEL[container.kind]} · {container.name}</span></span>
                <span className="net-rate"><b>{container.rxBytesPerSec===null?"–":`↓ ${formatRate(container.rxBytesPerSec)}`}</b><span>{container.txBytesPerSec===null?"–":`↑ ${formatRate(container.txBytesPerSec)}`}</span></span>
              </li>)}
            </ul>
          : data.dockerReachable
            ? <p className="setting-note">Keine laufenden Container gefunden – aktuell nutzt nur das Panel selbst Netzwerk (siehe Host gesamt).</p>
            : null}
        {data.first&&data.containers.length>0&&<p className="setting-note" role="status">Erste Messung läuft – die Raten je Container erscheinen beim nächsten Abruf (in ca. 2 Sekunden).</p>}
        <p className="setting-note">Container-Werte kommen von Docker (kumulativ empfangen/gesendet seit Containerstart, daraus die Rate). „Host gesamt“ zeigt den gesamten messbaren Verkehr – im Container nur den des Panel-Containers; Container-Verkehr kann darin enthalten sein.</p>
      </>}
      <div className="detail-dialog-foot">
        <span className="setting-note">Stand {data?formatTime(data.at):"…"}</span>
        <button type="button" className="quiet" onClick={onClose}>Schließen</button>
      </div>
    </section>
  </div>;
}
