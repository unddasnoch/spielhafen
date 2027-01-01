/** @jsxImportSource react */
import "./server-cards.css";
import {Diagnosis} from "./diagnosis.tsx";
import {useState} from "react";

const states={
  running:["Läuft","Running"],stopped:["Gestoppt","Stopped"],starting:["Startet","Starting"],
  installing:["Installation läuft","Installing"],failed:["Fehler","Failed"],unknown:["Unbekannt","Unknown"]
} as const;
export type ServerSnapshot={
  diagnosis?:string;loop?:boolean;portCheck?:boolean;
  id:string;name:string;game:string;cover?:string;version?:string;
  state:keyof typeof states;observedAt?:number;
  players?:number;capacity?:number;cpuPercent?:number;ramBytes?:number;diskBytes?:number;
  addresses?:string[];backupAt?:number|null;update?:"current"|"available";
  history?:string[];dropped?:number;
  gameReady?:boolean;scheduled?:number;heap?:number;
  files?:string[];extensions?:string[];console?:string[];truncated?:boolean;
};
const covers:Record<string,string>={minecraft:"minecraft-java.png",bedrock:"minecraft-bedrock.png",fivem:"gtav.jpeg",openmp:"openmp-game.jpeg","venice-unleashed":"bf3.jpeg","ark-se":"ark-survival-evolved.jpeg","seven-days-to-die":"7-days-to-die.jpeg","csgo-legacy":"csgo.jpeg"};

export function coverFor(id:string){return "/brands/"+(id==="paper"?"paper.png":covers[id]??`${id}.jpeg`)}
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
  return <div className="server-cards">{(selected?[selected]:servers).map(s=>{
    const fresh=valid(s.observedAt)&&now>=s.observedAt&&now-s.observedAt<=30000;
    const live=fresh&&s.state==="running";
    const state=fresh?s.state:"unknown";
    const backup=s.backupAt===null?t("Noch keine","None yet"):
      valid(s.backupAt)&&s.backupAt<=now?new Date(s.backupAt).toLocaleString(locale):unknown;
    const rows=[
      ["Version",s.version||unknown],
      [t("Spieler","Players"),live&&valid(s.players)?`${s.players}${valid(s.capacity)?` / ${s.capacity}`:""}`:unknown],
      ["CPU",live&&valid(s.cpuPercent)?`${number.format(s.cpuPercent)} %`:unknown],
      ["RAM",live?size(s.ramBytes):unknown],
      [t("Speicher","Disk"),fresh?size(s.diskBytes):unknown],
      [t("Netzwerk","Network"),s.addresses?.join("\n")||unknown],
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
      ...(s.addresses?.length?[{id:"network",name:t("Netzwerk","Network"),rows:[rows[5]]}]:[]),
      ...(s.backupAt!=null?[{id:"backup",name:t("Sicherungen","Backups"),rows:[rows[6]]}]:[]),
      ...(s.players!=null?[{id:"players",name:t("Spieler","Players"),rows:[rows[1]]}]:[]),
      ...(s.heap!=null?[{id:"settings",name:t("Einstellungen","Settings"),rows:[["Java Heap",`${s.heap} MiB`]]}]:[]),
      ...(s.scheduled!=null?[{id:"schedules",name:t("Zeitpläne","Schedules"),rows:[[t("Gespeicherte Zeitpläne","Saved schedules"),String(s.scheduled)]]}]:[]),
      ...(s.history?.length?[{id:"logs",name:t("Statusprotokoll","Status log"),rows:[]}]:[])
    ];
    const active=selected&&tabs.find(item=>item.id===tab)||tabs[0];
    return <article key={s.id}>
      {cover&&/^\/[a-z0-9/_-]+\.(png|jpe?g|webp)$/i.test(cover)&&
        <img src={cover} loading="lazy" alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
      <header><small>{s.game}</small><h2>{s.name}</h2>
        <strong data-state={state}>{live&&s.gameReady?t("Spiel antwortet","Game responding"):live?t("Container läuft","Container running"):states[state][en?1:0]}</strong>
        {!fresh&&<p>{t("Keine aktuellen Messwerte. Verbindung prüfen.","No recent readings. Check the connection.")}</p>}
      </header>
      <Diagnosis key={s.id+":"+s.diagnosis+":"+s.portCheck} s={s} en={en}/>
      {selected&&<nav aria-label={t("Serverdetails","Server details")}>{tabs.map(item=><button key={item.id} aria-pressed={item===active} onClick={()=>choose(item.id)}>{item.name}</button>)}</nav>}
      {active.id==="logs"?<div className="state-log">
        {!!s.dropped&&<p>{s.dropped} {t("ältere Einträge ausgelassen","older entries omitted")}</p>}
        <ol>{s.history?.map((line,i)=><li key={i}>{line}</li>)}</ol>
      </div>:<dl>{active.rows.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}
      <button onClick={()=>{choose("overview");open(selected?"":s.id)}}>{selected?t("Zurück zur Liste","Back to list"):t("Details öffnen","View details")}</button>
    </article>;
  })}</div>;
}
