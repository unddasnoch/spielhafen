/** @jsxImportSource react */
import {useEffect,useState} from "react";
import {fleet,type FleetInput,type FleetItem,type FleetResult} from "./client.ts";
import {AccessView} from "./access.tsx";
import type {ServerCard} from "./client.ts";

export function Hosts({en,owner,servers}:{en:boolean;owner:boolean;servers:ServerCard[]}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [items,set]=useState<FleetItem[]>(),[pair,show]=useState<FleetResult>(),[error,fail]=useState(false),[busy,wait]=useState(false),[revision,refresh]=useState(0);
 const csrf=()=>sessionStorage.getItem("panel-csrf")??"";
 useEffect(()=>{
  let active=true,timer:number;
  async function load(){
   try{const data=await fleet({operation:"list"},csrf());if(active)set(data.items)}
   catch{if(active)set(undefined)}
   if(active)timer=window.setTimeout(load,5000)
  }
  void load();return()=>{active=false;clearTimeout(timer)}
 },[revision]);
 useEffect(()=>{if(!pair)return;const id=setTimeout(()=>show(undefined),600000);return()=>clearTimeout(id)},[pair]);
 async function run(body:FleetInput){
  wait(true);fail(false);show(undefined);
  try{const r=await fleet(body,csrf());if(r.code)show(r);refresh(v=>v+1)}
  catch{fail(true)}finally{wait(false)}
 }
 const labels:Record<string,string>={running:t("Läuft","Running"),stopped:t("Gestoppt","Stopped"),unknown:t("Unbekannt","Unknown"),done:t("Erledigt","Done"),queued:t("Wartend","Queued"),sent:t("Gesendet","Sent"),failed:t("Fehlgeschlagen","Failed"),uncertain:t("Ausführung vor Ort prüfen","Verify execution locally"),cancelled:t("Abgebrochen","Cancelled")};
 return <><AccessView en={en} servers={servers} remote={items}/>
 {items&&<details className="access" onToggle={e=>{if(!e.currentTarget.open)show(undefined)}}>
 <summary>{t("Weitere Hosts","Remote hosts")} ({items.length})</summary>
 <p>{t("Der Agent verbindet sich von deinem Host aus. Die Docker-Schnittstelle bleibt lokal.","The agent connects from your host. Docker access stays local.")}</p>
 {items.map(h=><div key={h.Host}><strong>{h.Name} · {h.Host}</strong>
 <p>Server · {h.Server}</p>
 <p>{h.Revoked?t("Widerrufen","Revoked"):labels[h.State]} · {h.Seen?`${Math.max(0,Math.floor((Date.now()-h.Seen)/1000))} s`:t("Noch keine Meldung","No report yet")} · {labels[h.Job]}</p>
 {h.Control&&!h.Revoked&&<button disabled={busy||["queued","sent","uncertain"].includes(h.Job)} onClick={()=>{
 const operation=h.State==="running"?"stop":"start";
 if(confirm(`${h.Name} · ${h.Host}\n${operation==="stop"?t("Server stoppen?","Stop server?"):t("Server starten?","Start server?")}`))void run({operation,host:h.Host,server:h.Server,request:crypto.randomUUID()})
 }}>{h.State==="running"?t("Stoppen","Stop"):t("Starten","Start")}</button>}
 {owner&&!h.Revoked&&<button disabled={busy} onClick={()=>{if(confirm(t("Agent widerrufen? Lokale Server laufen weiter.","Revoke agent? Local servers keep running.")))void run({operation:"revoke",host:h.Host,server:h.Server})}}>{t("Agent widerrufen","Revoke agent")}</button>}</div>)}
 {owner&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run({operation:"pair",name:String(f.get("hostName")),fingerprint:String(f.get("pin"))})}}>
 <label>{t("Anzeigename","Display name")}<input name="hostName" required minLength={3} maxLength={48}/></label>
 <label>{t("SHA-256 des Agentenzertifikats · 64 Hexzeichen","Agent certificate SHA-256 · 64 hex digits")}<input name="pin" required pattern="[a-fA-F0-9]{64}"/></label>
 <button disabled={busy}>{t("Kopplung vorbereiten","Prepare pairing")}</button></form>}
 {pair&&<div>{t("Einmalcode · zehn Minuten · privat als pair.txt speichern","Single-use code · ten minutes · save privately as pair.txt")}<code>{pair.code}</code>Host: {pair.host}<br/>Server: {pair.server}<button onClick={()=>show(undefined)}>{t("Ausblenden","Hide")}</button></div>}
 {error&&<p role="alert">{t("Vorgang abgelehnt. Rechte, Zertifikat und Hoststatus prüfen.","Request denied. Check permissions, certificate and host status.")}</p>}
 </details>}</>
}
