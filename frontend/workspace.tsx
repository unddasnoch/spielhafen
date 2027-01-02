/** @jsxImportSource react */
import {useEffect,useRef,useState,type ReactNode} from "react";
import pkg from "../package.json" with {type:"json"};
import {mask,reveal,localTrial,type Inventory,type ServerCard} from "./client.ts";
import {showOnce} from "./reveal.ts";
import {Catalog,Network} from "./catalog.tsx";
import {ServerCards,type ServerSnapshot} from "./server-cards.tsx";
import {installed,games as gameAction} from "./games.ts";
import {Hosts} from "./fleet.tsx";

function PanelUpdate({en}:{en:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [msg,say]=useState(""),[busy,wait]=useState(false);
 async function check(){
  wait(true);say("");
  try{
   const {enabled,version,ticket}=await gameAction<{enabled:boolean;version?:string;ticket?:string}>({operation:"release"});
   if(!enabled)return say(t("Hostfreigabe fehlt. Bei unterstützten Linux-Installationen einmal spielhafen web-updates ausführen.","Host approval missing. Run spielhafen web-updates once on supported Linux installations."));
   if(!ticket)return say(t("Keine neuere stabile Version verfügbar.","No newer stable version available."));
   if(!confirm(t(`Auf ${version} aktualisieren? Sichere Daten und Schlüssel vorher getrennt. Das Panel wird neu gestartet.`,`Update to ${version}? Back up data and keys separately first. The panel will restart.`)))return;
   await gameAction({operation:"updatePanel",ticket});
   say(t("Angefordert. Lade die Seite nach dem Neustart neu und prüfe die Version.","Requested. Reload after restart and check the version."));
  }catch{say(t("Update nicht bestätigt. Prüfe den Host und die Versionsnummer.","Update unconfirmed. Check host and version."))}
  finally{wait(false)}
 }
 return <section className="surface"><h3>Spielhafen {pkg.version}</h3><button disabled={busy} onClick={()=>void check()}>{t("Panel-Updates prüfen","Check panel updates")}</button><p role="status">{msg}</p></section>
}
function LocalTrial({en}:{en:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [status,set]=useState("");
 async function start(){
  if(status||!confirm(t("Vorbereiteten open.mp-Testserver einmalig erstellen und starten?","Create and start the prepared open.mp trial server once?")))return;
  set(t("Server wird erstellt …","Creating server …"));
  try{
   await localTrial({confirm:"openmp-offline"},sessionStorage.getItem("panel-csrf")??"");
   location.hash="servers";location.reload();
  }catch{set(t("Start unbestätigt. Prüfe den Container am Host, bevor du fortfährst.","Start unconfirmed. Check the container on the host before continuing."))}
 }
 return <section className="surface"><h3>open.mp · Offline</h3><p>{t("Lokaler Test mit vorbereiteten Dateien, einer CPU und 512 MiB RAM. Keine Netzwerkverbindung oder Spielerbeitritte.","Local test with prepared files, one CPU and 512 MiB RAM. No networking or player joins.")}</p><button disabled={!!status} onClick={()=>void start()}>{t("Testserver anlegen","Create test server")}</button><p role="status">{status}</p></section>
}
function Vault({servers,en}:{servers:ServerCard[];en:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [status,say]=useState(""),[configured,set]=useState(false),[busy,wait]=useState(false);
 const node=useRef<HTMLElement>(null),clear=useRef<()=>void>(()=>{}),serial=useRef(0);
 function reset(){serial.current++;clear.current();set(false);say("")}
 useEffect(()=>()=>{serial.current++;clear.current()},[]);
 if(!servers.length)return <p>{t("Noch keine Spielserver.","No game servers yet.")}</p>;
 return <form className="surface" onSubmit={async e=>{
  e.preventDefault();const form=e.currentTarget,f=new FormData(form),n=++serial.current;
  const key={server:String(f.get("server")),role:String(f.get("role"))},csrf=sessionStorage.getItem("panel-csrf")??"";
  wait(true);clear.current();say("");
  try{
   if(!configured){
    const state=await mask(key,csrf);if(n!==serial.current)return;
    set(!!state.configured);say(state.configured?t("Zum Anzeigen erneut anmelden.","Confirm your identity to reveal."):t("Kein Passwort hinterlegt.","No password stored."))
   }else{
    const body={...key,password:String(f.get("password")),code:String(f.get("code"))};
    form.querySelectorAll("input").forEach(i=>i.value="");
    const data=await reveal(body,csrf);if(n!==serial.current||!node.current||!data.value)return;
    clear.current=showOnce(node.current,data.value);set(false);say(t("Anzeige für höchstens 20 Sekunden.","Visible for up to 20 seconds."))
   }
  }catch{if(n===serial.current)say(t("Zugriff verweigert. Berechtigung und Anmeldung prüfen.","Access denied. Check permissions and credentials."))}
  finally{wait(false)}
 }}>
 <h3>{t("Spielpasswörter","Game passwords")}</h3>
 <div className="fields"><label>Server<select name="server" onChange={reset}>{servers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <label>{t("Zugang","Access")}<select name="role" onChange={reset}><option value="join">{t("Beitritt","Join")}</option><option value="admin">Admin</option></select></label></div>
 {configured&&<div className="fields"><label>{t("Panel-Passwort","Panel password")}<input type="password" name="password" required autoComplete="current-password"/></label>
 <label>{t("Zwei-Faktor-Code (falls aktiv)","Two-factor code (if enabled)")}<input name="code" autoComplete="one-time-code"/></label></div>}
 <p role="status">{status}</p><code ref={node}/><button disabled={busy}>{configured?t("Anzeigen","Reveal"):t("Status prüfen","Check status")}</button></form>
}

export function Workspace({inventory,en,cleanup}:{inventory:Inventory;en:boolean;cleanup:ReactNode}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [managed,update]=useState<ServerSnapshot[]>([]),[unavailable,fail]=useState(false),[reload,refresh]=useState(0);
 useEffect(()=>{
  if(!inventory.canReview){update([]);return}
  let active=true,timer=0;
  async function load(){
   try{const rows=await installed();if(active){update(rows);fail(false)}}
   catch{if(active)fail(true)}
   if(active)timer=window.setTimeout(load,8000);
  }
  void load();return()=>{active=false;clearTimeout(timer)}
 },[inventory.canReview,reload]);
 const games:ServerSnapshot[]=[...inventory.servers.filter(s=>!["software","database"].includes(s.game)),...inventory.canReview?managed:[]];
 const empty=!inventory.servers.length&&!games.length;
 const home=empty?"home":"servers";
 const names:Record<string,string>={[home]:empty?"Home":t("Meine Server","My servers"),catalog:t("Katalog","Catalog"),database:t("Datenbanken","Databases"),software:t("Bots & Dienste","Bots & services"),vault:t("Tresor","Vault"),system:"System",notes:"Patch Notes"};
  const [hash,set]=useState(location.hash.slice(1));
 if(inventory.canReview)names.drafts=t("Entwürfe","Drafts");
 const previous=useRef(empty);
 useEffect(()=>{
  const changed=()=>set(location.hash.slice(1));
  window.addEventListener("hashchange",changed);
  return()=>window.removeEventListener("hashchange",changed)
 },[]);
 useEffect(()=>{
  if((previous.current!==empty&&!hash)||hash&&!Object.hasOwn(names,hash)){
   previous.current=empty;history.replaceState(null,"","#"+home);set(home);
  }else previous.current=empty;
 },[empty,hash]);
 const page=Object.hasOwn(names,hash)?hash:home;
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true});window.scrollTo(0,0)},[page]);
 const list=page==="servers"?games:inventory.servers.filter(s=>s.game===page);
 const icons:Record<string,string>={home:"M3 11 12 3l9 8v10H3z",servers:"M3 4h18v6H3zM3 14h18v6H3zM6 7h1M6 17h1",catalog:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",database:"M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0",software:"M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10",vault:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",system:"M3 7h5m5 0h8M3 17h9m5 0h4M8 5h5v4H8zM12 15h5v4h-5z",notes:"M5 2h10l4 4v16H5zM9 10h6M9 14h6M9 18h4"};
 return <div className="workspace">
 <nav className="rail" aria-label={t("Hauptnavigation","Main navigation")}>{Object.entries(names).map(([k,name])=><a key={k} href={"#"+k} aria-current={page===k?"page":undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[k]??"M5 3h10l4 4v14H5zM9 10h6M9 14h6M9 18h3"}/></svg>{name}{k==="drafts"&&<small className="draft-beta">Beta</small>}</a>)}</nav>
  <div className="content">
  {inventory.canReview&&unavailable&&["catalog","home","servers"].includes(page)&&<p role="status">{t("Spielverwaltung nicht erreichbar. Erneuter Versuch läuft automatisch.","Game management unavailable. Retrying automatically.")}</p>}
 <div className="bar"><h2 ref={heading} tabIndex={-1}>{names[page]}{page==="drafts"&&<> <small className="draft-beta">Beta</small></>}</h2>{page==="servers"&&inventory.canReview&&<a className="primary" href="#catalog">+ {t("Server erstellen","Create server")}</a>}</div>
 {page==="home"&&<div className="surface welcome"><small>SPIELHAFEN · {pkg.version}</small><h2>{t("Willkommen im Hafen","Welcome to your harbor")}</h2><p>{t("Wähle ein Spiel und bereite deinen ersten Server vor.","Choose a game and prepare your first server.")}</p><a className="primary" href="#catalog">{t("Katalog öffnen","Open catalog")} →</a><Network en={en}/></div>}
 {page==="software"&&<p>{t("Hier siehst du, ob dein Discord-Bot oder dein Java-Dienst läuft und wie viel CPU und Arbeitsspeicher er nutzt. Spielserver wie Valheim findest du unter „Meine Server“.","Check whether your Discord bot or Java service is running and how much CPU and memory it uses. Game servers like Valheim appear under My servers.")}</p>}
 {["servers","database","software"].includes(page)&&(list.length?<ServerCards key={page} servers={list} en={en} now={Date.now()}/>:<p className="surface">{t("Keine Einträge für dieses Konto.","No entries for this account.")}</p>)}
 {page==="catalog"&&inventory.localTrial&&<LocalTrial en={en}/>}
 {page==="catalog"&&<Catalog en={en} owner={!!inventory.canReview} created={()=>{refresh(n=>n+1);location.hash="servers"}}/>}
 {page==="drafts"&&inventory.canReview&&<><p>{t("Hier kannst du Konfigurationen für später speichern. Ein Entwurf startet keinen Server.","Save configurations for later. Drafts do not start a server.")}</p><Catalog key="drafts" drafts en={en} owner/></>}
 {page==="vault"&&<Vault key={inventory.servers.map(s=>s.id).join()} servers={inventory.servers.filter(s=>!["software","database"].includes(s.game))} en={en}/>}
 {page==="system"&&<>
 {inventory.canReview&&<PanelUpdate en={en}/>}
 <div className="surface"><h3>{t("Weg & Zugriff","Connection & access")}</h3><Network en={en}/><p>{t("Spieler im Heimnetz nutzen die lokale Spieladresse. Für externe Spieler nur die benötigten Spielports im Router weiterleiten. Den Panelport privat halten.","LAN players use the local game address. Forward only required game ports for outside players. Keep the panel port private.")}</p>
 {games.flatMap(s=>s.addresses?.map(a=><p key={s.id+a}>{s.name} · <code>{a}</code></p>)??[])}</div>
 <Hosts en={en} servers={inventory.servers} owner={!!inventory.canReview}/>{inventory.canReview&&cleanup}</>}
 {page==="notes"&&<div className="surface"><h3>Spielhafen {pkg.version}</h3><ul>
 <li>{t("Eigentümer können unterstützte lokale Server direkt im Katalog installieren und über das Zahnrad verwalten.","Owners can install supported local servers directly from the catalog and manage them using the gear icon.")}</li>
 <li>{t("CasaOS: Nach einer Deinstallation kannst du getrennt neu beginnen oder eine registrierte Installation wiederherstellen.","CasaOS: After uninstalling, start fresh with separate storage or restore a registered installation.")}</li>
 <li>{t("Neue Linux-Terminalinstallationen: Mit spielhafen status die Verwaltung prüfen. CasaOS wird bei allen Zugriffsarten erkannt.","New Linux terminal installations: check management with spielhafen status. CasaOS detection works with every access mode.")}</li>
 <li>{t("Installation mit Versionsanzeige, Heimnetz, lokalem Zugriff oder VPS. Die LAN-Erkennung überspringt typische VPN-Schnittstellen.","Installer with version display and LAN, local or VPS access. LAN detection skips common VPN interfaces.")}</li>
 <li>{t("Gleich große Serverzeilen mit Online- und Offline-Anzeige. Das Zahnrad öffnet die Bereiche Betrieb, Konfiguration und Wartung.","Uniform server rows with Online and Offline indicators. The gear opens Operations, Configuration and Maintenance.")}</li>
 <li>{t("Meine Server zeigt Spielports und gespeicherte playit.gg-Adressen getrennt an.","My servers separates game ports and saved playit.gg addresses.")}</li>
 <li>{t("Server direkt im Katalog erstellen. Gespeicherte Entwürfe findest du separat unter „Entwürfe · Beta“.","Create servers directly in the catalog. Find saved drafts under Drafts · Beta.")}</li>
 <li>{t("Rollen, Einladungen und Sitzungswiderruf.","Roles, invitations and session revocation.")}</li>
 <li>{t("Live-Daten, Serverdetails und Bereinigungsvorschau.","Live metrics, server details and cleanup preview.")}</li></ul>
 <a href="https://github.com/unddasnoch/spielhafen/blob/v2/CHANGELOG.md" target="_blank" rel="noreferrer">{t("Vollständiges Änderungsprotokoll auf GitHub","Full changelog on GitHub")} ↗</a></div>}
 </div></div>
}
