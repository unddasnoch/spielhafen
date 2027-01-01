/** @jsxImportSource react */
import {useState} from "react";
import {portPreview} from "./client.ts";
import type {ServerSnapshot} from "./server-cards.tsx";

type Advice=[string,string,string,string];
const catalog:Record<string,[string,Advice,Advice]>={
 port:["SH-101",["Portkonflikt gemeldet","Der Spielzugang kann nicht starten.","Prüfe alle Spiel- und Abfrageports zusammen. Ändere keine Routerregel auf Verdacht.","Vergleiche TCP und UDP mit den Portzuordnungen anderer Container."],["Port conflict reported","Game access may fail to start.","Check game and query ports together. Leave router rules unchanged.","Compare TCP and UDP bindings with other containers."]],
 network:["SH-102",["Netzwerkfehler gemeldet","Verbindungen oder Downloads können abbrechen.","Prüfe die lokale Verbindung und DNS. Warte auf eine stabile Verbindung.","Teste den Zugang zuerst im Heimnetz ohne Tunnel."],["Network error reported","Connections or downloads may fail.","Check local connectivity and DNS. Wait for a stable connection.","Try the LAN address without a tunnel first."]],
 oom:["SH-103",["Docker meldet einen Abbruch wegen RAM-Mangels","Ungespeicherter Fortschritt kann fehlen.","Vergleiche RAM-Limit und freien Hostspeicher vor dem nächsten Start.","Reduziere die Spielerzahl oder prüfe speicherintensive Mods in einer Kopie."],["Docker reports an out-of-memory kill","Unsaved progress may be missing.","Compare the RAM limit with free host memory before restarting.","Reduce player slots or test memory-intensive mods on a copy."]],
 heap:["SH-104",["Speicherfehler im Spielprotokoll","Das Spiel konnte keinen weiteren Speicher anfordern.","Vergleiche den Java-Heap mit dem Containerlimit. Lasse Platz für die Laufzeit.","Teste die letzte funktionierende Modauswahl in einer Kopie."],["Memory error in game log","The game could not allocate memory.","Compare Java heap with the container limit. Leave room for runtime overhead.","Try the last working mod set on a copy."]],
 config:["SH-105",["Konfiguration konnte nicht gelesen werden","Der Start kann an einem ungültigen Wert scheitern.","Sichere die Datei und prüfe die zuletzt geänderten Werte und das Dateiformat.","Vergleiche mit der letzten funktionierenden Version. Teste Änderungen in einer Kopie."],["Configuration read error","An invalid value may prevent startup.","Back up the file and check recent edits and file format.","Compare with the last working version. Test edits on a copy."]],
 world:["SH-106",["Fehler beim Lesen der Welt","Weltdaten könnten beschädigt oder unzugänglich sein.","Lass den Server gestoppt. Sichere den Istzustand separat. Überschreibe keine Sicherung.","Prüfe Dateirechte und Spielversion. Stelle eine geprüfte Sicherung ausschließlich in einer privaten Kopie wieder her."],["World read error","World data may be damaged or inaccessible.","Keep the server stopped. Preserve the current data separately. Never overwrite backups.","Check permissions and game version. Restore a verified backup to a private copy only."]],
 disk:["SH-107",["Schreibfehler wegen Platzmangel","Speichern kann fehlschlagen.","Prüfe freien Speicher, Dateianzahl und Quoten des betroffenen Volumes.","Erweitere den Speicher. Lösche keine Welten oder Sicherungen."],["Storage exhaustion reported","Saving may fail.","Check space, inode availability and quotas on the affected volume.","Expand storage. Preserve worlds and backups."]],
 exit:["SH-108",["Containerfehler ohne eindeutige Ursache","Der Spielserver ist möglicherweise nicht erreichbar.","Prüfe die letzten Ereignisse sowie RAM und Speicherplatz.","Vergleiche Version und Einstellungen mit dem letzten erfolgreichen Start."],["Container error with unclear cause","The game may be unavailable.","Check recent events, RAM and free storage.","Compare version and settings with the last successful start."]],
 loop:["SH-109",["Wiederholte Startfehler","Der Server bleibt instabil.","Keine weiteren Startversuche auslösen. Prüfe die Neustartrichtlinie in Docker.","Untersuche den ersten Fehler an einer getrennten Kopie."],["Repeated startup failures","The server is unstable.","Avoid further starts. Check Docker restart policy.","Investigate the first error on a separate copy."]],
 unknown:["SH-110",["Keine verlässlichen Messwerte","Der Zustand ist unbekannt.","Prüfe Docker-Verbindung, Containerzuordnung und Volume.","Prüfe in der Hostoberfläche, ob der Container noch vorhanden ist."],["No reliable readings","Current state is unknown.","Check Docker connectivity, container identity and volume.","Check whether the container exists in the host interface."]]
};
export function Diagnosis({s,en}:{s:ServerSnapshot;en:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [ports,show]=useState<string>(),[busy,wait]=useState(false);
 const key=s.diagnosis??"";
 if(!Object.hasOwn(catalog,key))return null;
 const entry=catalog[key],code=entry[0],[title,impact,action,manual]=entry[en?2:1];
 function download(){
  // Construct a new document entirely from constants. Never serialize the card.
  const body=JSON.stringify({format:1,code,confirmed:key==="oom",restartLock:s.loop===true,observation:title,impact,action,manual},null,2);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"application/json"}));
  a.download=`spielhafen-${code}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 return <details className="diagnosis">
 <summary><span role="status">{code} · {title}{s.loop&&key!=="loop"?" · SH-109":""}</span></summary>
 <small>{key==="oom"?t("Von Docker bestätigt","Confirmed by Docker"):t("Hinweis · Ursache prüfen","Indication · verify cause")}</small>
 <p>{impact}</p>
 {s.loop&&<p role="alert">{t("Weitere automatische Versuche gesperrt. Externe Docker-Neustarts separat prüfen.","Further automatic retries blocked. Check external Docker restarts separately.")}</p>}
 <h3>{t("Sicherer nächster Schritt","Safe next step")}</h3><p>{action}</p>
 {key==="port"&&s.portCheck&&<>
 <button disabled={busy} onClick={async()=>{wait(true);try{const result=await portPreview({server:s.id},sessionStorage.getItem("panel-csrf")??"");show(result.ports.join(" · "))}catch{show("")}finally{wait(false)}}}>{t("Alternativen prüfen","Check alternatives")}</button>
 {ports!==undefined&&<p role="status">{ports?`${ports} — `+t("Vorschlag nach Docker- und Panelprüfung. Am Host auf freie Ports prüfen. Nichts geändert.","Candidate based on Docker and panel records. Check availability on the host. Nothing changed."):t("Keine vollständige Alternative ermittelt. Berechtigungen und Belegung prüfen.","No complete candidate found. Check permissions and bindings.")}</p>}</>}
 <h3>{t("Manuelle Alternative","Manual alternative")}</h3><p>{manual}</p>
 <details><summary>{t("Wo finde ich das?","Where do I check?")}</summary>
 <p>Unraid → Docker → {t("Container → Bearbeiten / Protokoll","Container → Edit / Logs")}</p>
 <p>CasaOS → Apps → {t("Einstellungen / Protokolle","Settings / Logs")}</p>
 <p>Docker Desktop → Containers → Inspect / Logs / Stats</p>
 <p>Debian / Ubuntu → <code>docker ps -a</code> · <code>docker stats --no-stream</code> · <code>df -h</code></p></details>
 <button onClick={download}>{t("Diagnose exportieren","Export diagnosis")}</button>
 <small>{t("Nur Fehlercode, Prüfstatus und Hilfetexte. Keine Namen, Adressen oder Logzeilen.","Only error code, check status and guidance. No names, addresses or log lines.")}</small>
 </details>
}
