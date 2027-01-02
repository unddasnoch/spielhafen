/** @jsxImportSource react */
import "./server-cards.css";
import {Diagnosis} from "./diagnosis.tsx";
import {Management} from "./management.tsx";
import {useState} from "react";
import {editRelay,type CardEndpoint} from "./client.ts";
import {games} from "./games.ts";

const states={
  running:["Online","Online"],stopped:["Offline","Offline"],starting:["Startet","Starting"],
  installing:["Installation","Installing"],failed:["Offline","Offline"],unknown:["Unbekannt","Unknown"]
} as const;
export type ServerSnapshot={
  managed?:boolean;
  diagnosis?:string;loop?:boolean;portCheck?:boolean;
  id:string;name:string;game:string;cover?:string;version?:string;
  state:keyof typeof states;observedAt?:number;
  players?:number;capacity?:number;cpuPercent?:number;ramBytes?:number;diskBytes?:number;
  addresses?:string[];backupAt?:number|null;update?:"current"|"available";
  connections?:CardEndpoint[];
  editRelay?:boolean;
  history?:string[];dropped?:number;
  gameReady?:boolean;scheduled?:number;heap?:number;
  files?:string[];extensions?:string[];console?:string[];truncated?:boolean;
};
const covers:Record<string,string>={minecraft:"minecraft-java.png",bedrock:"minecraft-bedrock.png",fivem:"gtav.jpeg",openmp:"openmp-game.jpeg","venice-unleashed":"bf3.jpeg","ark-se":"ark-survival-evolved.jpeg","seven-days-to-die":"7-days-to-die.jpeg","csgo-legacy":"csgo.jpeg"};

export function coverFor(id:string){return "/brands/"+(id==="paper"?"paper.png":covers[id]??`${id}.jpeg`)}
function RelayEditor({s,en}:{s:ServerSnapshot;en:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [busy,wait]=useState(false),[message,notify]=useState(""),[value,setValue]=useState("");
 const ports=new Map((s.connections??[]).filter(c=>c.protocol&&c.scope!=="playit").map(c=>[`${c.localPort}/${c.protocol}`,c]));
 async function change(operation:"add"|"remove",item:CardEndpoint,address:string){
  if(busy||!address)return;
  if(operation==="remove"&&!confirm(t("Nur die gespeicherte Zuordnung entfernen? Der Tunnel bleibt bestehen.","Remove the saved mapping only? The tunnel will stay active.")))return;
  wait(true);notify("");
  try{
   if(s.managed)await games({operation:"relay",game:s.game,id:s.id,action:operation,port:item.localPort,protocol:item.protocol,address});
   else await editRelay({operation,server:s.id,port:item.localPort,protocol:item.protocol,address},sessionStorage.getItem("panel-csrf")??"");
   if(operation==="add")setValue("");
   notify(t("Gespeichert. Die Liste aktualisiert sich in wenigen Sekunden.","Saved. The list will refresh in a few seconds."));
  }catch{notify(t("Änderung nicht bestätigt. Prüfe Adresse, Port und Berechtigung.","Change unconfirmed. Check address, port and permissions."))}
  finally{wait(false)}
 }
 if(!ports.size)return null;
 return <details className="relay-editor"><summary>{t("playit.gg-Adressen verwalten","Manage playit.gg addresses")}</summary>
  <p>{t("Nur bestehende Tunnel zuordnen. Kein Konto wird verbunden, kein Port geöffnet. Bis zu acht Adressen je Port und Protokoll.","Map existing tunnels only. This does not link an account or open ports. Up to eight addresses per port and protocol.")}</p>
  <form onSubmit={e=>{e.preventDefault();const item=ports.get(String(new FormData(e.currentTarget).get("target")));if(item)void change("add",item,value.trim())}}>
   <label>{t("Lokaler Port","Local port")}<select name="target" disabled={busy}>{[...ports.keys()].map(k=><option key={k} value={k}>{k.toUpperCase()}</option>)}</select></label>
   <label>{t("Öffentliche Spieladresse","Public game address")}<input name="relayAddress" required maxLength={259} autoComplete="off" disabled={busy} value={value} onChange={e=>setValue(e.target.value)} placeholder="hafen.playit.gg:30000"/></label>
   <button disabled={busy||!value.trim()}>{t("Adresse hinzufügen","Add address")}</button>
  </form>
  {s.connections?.filter(c=>c.scope==="playit").map(c=><p key={`${c.address}-${c.localPort}-${c.protocol}`}>{c.address} → {c.localPort}/{c.protocol} <button type="button" disabled={busy} onClick={()=>void change("remove",c,c.address)}>{t("Entfernen","Remove")}</button></p>)}
  <p role="status">{message}</p>
 </details>
}
function Connections({s,en,expanded}:{s:ServerSnapshot;en:boolean;expanded:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [feedback,setFeedback]=useState("");
 const scopes={local:t("Dieser Rechner","This host"),lan:t("Heimnetz","LAN"),playit:"playit.gg",other:t("Adressen","Addresses")};
 const roles={game:t("Spiel","Game"),query:t("Abfrage","Query"),voice:t("Sprache","Voice")};
 const entries=s.connections?.length?s.connections:[...new Set(s.addresses)].map(address=>({address,scope:"other" as const,role:"game" as const,protocol:"",localPort:0}));
 if(!entries.length)return null;
 return <div className="join-list">
  {Object.entries(scopes).map(([scope,title])=>{
   const group=entries.filter(item=>item.scope===scope);
   if(!group.length)return null;
   return <div key={scope} className="join-group">
    <div className="join-title">{title}{scope==="playit"&&<span> · {t("gespeichert","saved")}</span>}</div>
    {group.map(({address,protocol,role,localPort})=>
     <div className="join-line" key={`${address}-${protocol}-${role}-${localPort}`}>
      <code dir="ltr" translate="no">{address||`Port ${localPort}`}</code>
      <span>{roles[role]} {protocol.toUpperCase()}{expanded&&scope==="playit"&&` → ${localPort}`}</span>
      {address&&<button type="button" aria-label={`${t("Kopieren","Copy")}: ${address} ${protocol}`} onClick={async e=>{
       const text=e.currentTarget.parentElement?.querySelector("code");
       try{await navigator.clipboard.writeText(address);setFeedback(t("Adresse kopiert","Address copied"))}
       catch{if(text)window.getSelection()?.selectAllChildren(text);setFeedback(t("Markiert – bitte manuell kopieren","Selected – copy manually"))}
      }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M5 16H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1"/></svg></button>}
     </div>)}
   </div>
  })}
  {expanded&&<p>{t("Konfigurierte Adressen. Die Erreichbarkeit von außen wurde nicht geprüft.","Configured addresses. External reachability has not been verified.")}</p>}
  {expanded&&s.editRelay&&<RelayEditor s={s} en={en}/>}
  <div role="status">{feedback}</div>
 </div>
}
const symbols:Record<string,string>={
 overview:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 console:"M3 5l7 7-7 7M12 19h9", players:"M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-1a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v1",
 resources:"M2 12h5l3-9 4 18 3-9h5", files:"M3 5h7l2 3h9v12H3z",
 mods:"M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5",
 settings:"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
 network:"M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4",
 backup:"M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l3 2",
 schedules:"M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M7 15h3",
 logs:"M5 3h14v18H5zM9 8h6M9 12h6M9 16h4"
};
export function ServerCards({servers,en,now}:{servers:ServerSnapshot[];en:boolean;now:number}){
  const [detail,open]=useState(""),[tab,choose]=useState("overview");
  const selected=servers.find(s=>s.id===detail);
  const t=(de:string,eng:string)=>en?eng:de;
  const unknown=t("Unbekannt","Unknown");
  const locale=en?"en-US":"de-DE";
  const number=new Intl.NumberFormat(locale,{maximumFractionDigits:1});
  const valid=(n?:number):n is number=>n!==undefined&&Number.isFinite(n)&&n>=0;
  function size(bytes?:number){
    if(!valid(bytes))return unknown;
    const unit=Math.min(4,Math.floor(Math.log(Math.max(1,bytes))/Math.log(1024)));
    return `${number.format(bytes/1024**unit)} ${["B","KiB","MiB","GiB","TiB"][unit]}`;
  }
  return <div className="server-cards" data-view={selected?"detail":"list"}>{(selected?[selected]:servers).map(s=>{
    const fresh=valid(s.observedAt)&&now>=s.observedAt&&now-s.observedAt<=30000;
    const live=fresh&&s.state==="running";
    const state=fresh?s.state:"unknown";
    const backup=s.backupAt===null?t("Noch keine","None yet"):
      valid(s.backupAt)&&s.backupAt<=now?new Date(s.backupAt).toLocaleString(locale):unknown;
    const rows=[
      ["Version",s.version||unknown],
      [t("Spieler","Players"),live&&valid(s.players)?`${s.players}${valid(s.capacity)?` / ${s.capacity}`:""}`:valid(s.capacity)?`— / ${s.capacity}`:unknown],
      ["CPU",live&&valid(s.cpuPercent)?`${number.format(s.cpuPercent)} %`:unknown],
      ["RAM",live?size(s.ramBytes):unknown],
      [t("Speicher","Disk"),fresh?size(s.diskBytes):unknown],
      [t("Letzte Sicherung","Last backup"),backup],
      ["Updates",s.update==="available"?t("Verfügbar","Available"):s.update==="current"?t("Aktuell","Up to date"):unknown]
    ];
    const cover=s.cover??(["database","software"].includes(s.game)?"":coverFor(s.game));
    const events:Record<string,string>={ready:t("Bereit","Ready"),saving:t("Speichert","Saving"),stopping:t("Stoppt","Stopping"),error:t("Fehler","Error"),warning:t("Warnung","Warning")};
    const tabs=[
      {id:"overview",name:t("Übersicht","Overview"),rows},
      ...(s.console?.length||s.truncated?[{id:"console",name:t("Konsole","Console"),rows:[
        [t("Ereignisse · nur Lesen","Events · read only"),s.console?.map(code=>events[code]??unknown).join("\n")||unknown],
        [t("Auszug","Excerpt"),s.truncated?t("Ältere oder zu große Einträge ausgelassen","Older or oversized entries omitted"):t("Erkannte Ereignisse der letzten 100 Zeilen","Recognized events in the last 100 lines")]
      ]}]:[]),
      ...(s.files?.length?[{id:"files",name:t("Dateien","Files"),rows:[[t("Erkannte Dateien","Detected files"),s.files.join("\n")]]}]:[]),
      ...(s.extensions?.length?[{id:"mods",name:"Mods",rows:[[t("Verzeichnisse","Directories"),s.extensions.join("\n")]]}]:[]),
      {id:"resources",name:t("Ressourcen","Resources"),rows:rows.slice(2,5)},
      ...(s.connections?.length||s.addresses?.length?[{id:"network",name:t("Netzwerk","Network"),rows:[]}]:[]),
      ...(s.backupAt!=null?[{id:"backup",name:t("Sicherungen","Backups"),rows:[rows[5]]}]:[]),
      ...(s.players!=null?[{id:"players",name:t("Spieler","Players"),rows:[rows[1]]}]:[]),
      ...(s.heap!=null?[{id:"settings",name:t("Einstellungen","Settings"),rows:[["Java Heap",`${s.heap} MiB`]]}]:[]),
      ...(s.scheduled!=null?[{id:"schedules",name:t("Zeitpläne","Schedules"),rows:[[t("Gespeicherte Zeitpläne","Saved schedules"),String(s.scheduled)]]}]:[]),
      ...(s.history?.length?[{id:"logs",name:t("Statusprotokoll","Status log"),rows:[]}]:[])
    ];
    if(s.managed)for(const [id,name] of [["console",t("Konsole","Console")],["players",t("Spieler","Players")],["backup",t("Sicherungen","Backups")],["settings",t("Einstellungen","Settings")],["files",t("Dateien","Files")],["mods","Mods"]]){
      if(!tabs.some(item=>item.id===id))tabs.push({id,name,rows:[]});
    }
    if(s.managed)tabs.push({id:"schedules",name:t("Zeitpläne","Schedules"),rows:[]});
    const active=selected&&tabs.find(item=>item.id===tab)||tabs[0];
    const groups=[
      {label:t("Betrieb","Operations"),ids:["overview","console","players","resources"]},
      {label:t("Konfiguration","Configuration"),ids:["settings","network","files","mods"]},
      {label:t("Wartung","Maintenance"),ids:["backup","schedules","logs"]}
    ].map(({label,ids})=>({label,items:ids.flatMap(id=>tabs.filter(item=>item.id===id))})).filter(group=>group.items.length);
    const content=<>
      {(active.id==="overview"||active.id==="network")&&<Connections s={s} en={en} expanded={active.id==="network"}/>}
      {active.id==="network"?null:active.id==="logs"?<div className="state-log">
        {!!s.dropped&&<p>{s.dropped} {t("ältere Einträge ausgelassen","older entries omitted")}</p>}
        <ol>{s.history?.map((line,i)=><li key={i}>{line}</li>)}</ol>
      </div>:<dl>{(selected?active.rows:rows.slice(1,5)).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{!selected&&value===unknown?"—":value}</dd></div>)}</dl>}
    </>;
    return <article key={s.id}>
      {cover&&/^\/[a-z0-9/_-]+\.(png|jpe?g|webp)$/i.test(cover)&&
        <img src={cover} loading="lazy" alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
      <header>
        <div className="card-status"><small title={s.game}>{s.game.trim().toLowerCase()===s.name.trim().toLowerCase()?s.version:s.game}</small>
          <strong role="status" data-state={state} title={live?t("Container läuft. Externer Zugriff nicht geprüft.","Container running. External access not verified."):undefined}>{states[state][en?1:0]}</strong>
        </div>
        <h2 title={s.name}>{s.name}</h2>
        {live&&s.gameReady&&<small>{t("Spiel antwortet","Game responding")}</small>}
        {state==="failed"&&<small className="card-failure">{t("Fehler","Failed")}</small>}
        {!fresh&&<p>{t("Keine aktuellen Messwerte. Verbindung prüfen.","No recent readings. Check the connection.")}</p>}
      </header>
      <Diagnosis key={s.id+":"+s.diagnosis+":"+s.portCheck} s={s} en={en}/>
      {selected?<div className="detail-body">
        <nav aria-label={t("Serverdetails","Server details")}>
          <select aria-label={t("Bereich auswählen","Choose section")} value={active.id} onChange={e=>choose(e.target.value)}>
            {groups.map(g=><optgroup key={g.label} label={g.label}>{g.items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}
          </select>
          {groups.map(g=><div key={g.label}>
            <h4>{g.label}</h4>
            {g.items.map(item=><button key={item.id} aria-pressed={item===active} onClick={()=>choose(item.id)}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={symbols[item.id]}/></svg>
              {item.name}
            </button>)}
          </div>)}
        </nav>
        <div className="detail-content"><h3>{active.name}</h3>{s.managed&&<Management key={s.id+active.id} tab={active.id} s={s} en={en} state={state}/>}{content}</div>
      </div>:content}
      <button aria-label={selected?t("Zurück zur Liste","Back to list"):`${t("Details und Einstellungen","Details and settings")}: ${s.name}`} title={selected?undefined:t("Details und Einstellungen","Details and settings")} onClick={()=>{choose("overview");open(selected?"":s.id)}}>
        {selected?t("Zurück zur Liste","Back to list"):<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M10.4 2h3.2l.6 2.5 1.6.7 2.2-1.4 2.2 2.2-1.4 2.2.7 1.6 2.5.6v3.2l-2.5.6-.7 1.6 1.4 2.2-2.2 2.2-2.2-1.4-1.6.7-.6 2.5h-3.2l-.6-2.5-1.6-.7-2.2 1.4L3.8 18l1.4-2.2-.7-1.6-2.5-.6v-3.2l2.5-.6.7-1.6L3.8 6 6 3.8l2.2 1.4 1.6-.7Z"/>
          <circle cx="12" cy="12" r="3.3"/>
        </svg>}
      </button>
    </article>;
  })}</div>;
}
