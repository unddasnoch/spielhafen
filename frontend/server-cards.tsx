/** @jsxImportSource react */
import "./server-cards.css";

const states={
  running:["Läuft","Running"],stopped:["Gestoppt","Stopped"],starting:["Startet","Starting"],
  installing:["Installation läuft","Installing"],failed:["Fehler","Failed"],unknown:["Unbekannt","Unknown"]
} as const;
export type ServerSnapshot={
  id:string;name:string;game:string;cover?:string;version?:string;
  state:keyof typeof states;observedAt?:number;
  players?:number;capacity?:number;cpuPercent?:number;ramBytes?:number;diskBytes?:number;
  addresses?:string[];backupAt?:number|null;update?:"current"|"available";
};

export function ServerCards({servers,en,now}:{servers:ServerSnapshot[];en:boolean;now:number}){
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
  return <div className="server-cards">{servers.map(s=>{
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
    return <article key={s.id}>
      {s.cover&&/^\/[a-z0-9/_-]+\.(png|jpe?g|webp)$/i.test(s.cover)&&
        <img src={s.cover} loading="lazy" alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
      <header><small>{s.game}</small><h2>{s.name}</h2>
        <strong data-state={state}>{states[state][en?1:0]}</strong>
        {!fresh&&<p>{t("Keine aktuellen Messwerte. Verbindung prüfen.","No recent readings. Check the connection.")}</p>}
      </header>
      <dl>{rows.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    </article>;
  })}</div>;
}
