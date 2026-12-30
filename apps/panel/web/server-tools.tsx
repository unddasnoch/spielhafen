import {BooleanSetting,Switch} from "./ui.tsx";
import {GamePassword} from "./creation-tools.tsx";
import {privileged} from "../../../packages/config/access.ts";
import {StorageMove} from "./storage-move.tsx";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english,locale} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";
import {ActionBar,EmptyState,InfoTile,SettingCard,TabHeader} from "./ui.tsx";
import {toast} from "./toast.tsx";
import {ConsoleInput,type CommandInfo} from "./console.tsx";

type Kind=string;
type Props={kind:Kind;owner:string;state:"running"|"stopped"|"unknown";locked:boolean};
const size=(n:number)=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KiB`:`${(n/1048576).toFixed(1)} MiB`;
const route=(kind:Kind,owner:string,suffix:string)=>`my-servers/${kind}/${owner}/${suffix}`;

type FileEntry={name:string;path:string;type:"directory"|"file";size:number};
type OpenedFile={path:string;text:string;size:number;hash:string;editable:boolean};
export function FilesTab({kind,owner,state,locked}:Props){
  const [path,setPath]=useState(""),[entries,setEntries]=useState<FileEntry[]>([]);
  const [selected,setSelected]=useState<OpenedFile>(),[draft,setDraft]=useState("");
  const [loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(""),[note,setNote]=useState("");
  async function browse(directory=path){
    setLoading(true);setError("");setNote("");setSelected(undefined);setDraft("");
    try{
      const result=await api(`${route(kind,owner,"files")}?path=${encodeURIComponent(directory)}`);
      setPath(result.path);setEntries(result.entries);
    }catch(e){setError(e instanceof Error?e.message:"Ordner konnte nicht gelesen werden.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(state==="stopped")void browse("");},[kind,owner,state]);
  async function open(file:string){
    setLoading(true);setError("");setNote("");
    try{
      const result:OpenedFile=await api(`${route(kind,owner,"file")}?path=${encodeURIComponent(file)}`);
      setSelected(result);setDraft(result.text);
    }catch(e){setError(e instanceof Error?e.message:"Datei kann nicht angezeigt werden.");}
    finally{setLoading(false);}
  }
  async function save(){
    if(!selected||draft===selected.text)return;
    setSaving(true);setError("");setNote("");
    try{
      const result=await api(route(kind,owner,"file"),{path:selected.path,hash:selected.hash,text:draft});
      setSelected(result.file);setDraft(result.file.text);
      setNote("Datei gespeichert. Die Änderung wird beim nächsten Laden des Spiels wirksam.");
      toast(`${selected.path} gespeichert`);
    }catch(e){setError(e instanceof Error?e.message:"Datei konnte nicht gespeichert werden.");}
    finally{setSaving(false);}
  }
  const parent=path.includes("/")?path.slice(0,path.lastIndexOf("/")):"";
  const dirty=!!selected&&draft!==selected.text;
  const ext=(name:string)=>name.includes(".")?name.split(".").pop()!.toUpperCase().slice(0,4):"TXT";
  async function backToFiles(){
    if(dirty){
      const ok=await confirmDialog({
        tone:"warning",title:english?"Discard changes?":"Änderungen verwerfen?",
        message:english?"Discard unsaved changes and return to the files?":"Ungespeicherte Änderungen verwerfen und zu den Dateien zurückkehren?",
        detail:english?"Unsaved edits to this file will be lost.":"Nicht gespeicherte Änderungen an dieser Datei gehen verloren.",
        confirmLabel:english?"Discard changes":"Änderungen verwerfen",cancelLabel:english?"Cancel":"Abbrechen"
      });
      if(!ok)return;
    }
    setSelected(undefined);setDraft("");setNote("");setError("");
  }
  return <section className="server-tab-panel">
    <TabHeader title="Dateien" description="Dateimanager und Texteditor für das Server-Volume. Bearbeiten ist nur bei gestopptem Server möglich; Symlinks, versteckte Dateien, Binärdateien und wahrscheinliche Zugangsdaten bleiben gesperrt."/>
    {state==="unknown"&&<p role="status">Serverstatus unbekannt; Dateizugriff bleibt gesperrt.</p>}
    {state==="running"&&<div className="inline-notice"><div><strong>Server läuft</strong><p>Dateien und Editor sind gesperrt. Zum Durchsuchen oder Bearbeiten den Server oben über den roten Stopp-Button stoppen.</p></div></div>}
    {error&&<p role="alert">{error}</p>}
    {state==="stopped"&&(selected?<div className="file-editor-panel file-editor-full">
      <header className="file-editor-topbar">
        <button type="button" className="quiet file-back-button" disabled={saving} onClick={()=>void backToFiles()}><span aria-hidden="true">←</span> Zurück zu den Dateien</button>
        <div className="file-editor-title"><span className="file-kind-badge">{ext(selected.path)}</span><div><strong title={selected.path}>{selected.path}</strong><small>{size(selected.size)}</small></div></div>
        <div className="file-editor-top-actions">
          <span className={`file-edit-state${dirty?" is-dirty":""}${!selected.editable?" is-readonly":""}`}>{!selected.editable?"Nur Lesen":dirty?"Ungespeichert":"Gespeichert"}</span>
          {selected.editable&&<button type="button" disabled={!dirty||saving||locked||state!=="stopped"} onClick={()=>void save()}>{saving?"Speichert …":"Speichern"}</button>}
        </div>
      </header>
      {note&&<p className="inline-success" role="status">{note}</p>}
      {selected.editable?
        <textarea className="file-editor" aria-label={`${selected.path} bearbeiten`} spellCheck={false} value={draft} disabled={saving||locked||state!=="stopped"} onChange={event=>{setDraft(event.target.value);setNote("");}}/>:
        <pre className="file-preview">{selected.text}</pre>}
      <p className="setting-note file-editor-hint">{selected.editable?"Änderungen werden erst mit „Speichern“ in die Datei geschrieben. Mit „Zurück zu den Dateien“ werden ungespeicherte Änderungen nach Rückfrage verworfen.":"Diese Datei wird aus Sicherheitsgründen nur zur Ansicht geöffnet."}</p>
    </div>:<div className="file-browser">
      <div className="file-browser-toolbar">
        <div className="file-path"><span>Aktueller Ordner</span><code>/{path}</code></div>
        <div className="file-browser-buttons">
          {path&&<button className="quiet" disabled={loading} onClick={()=>void browse(parent)}>Nach oben</button>}
          <button className="quiet" disabled={loading} onClick={()=>void browse(path)}>Aktualisieren</button>
        </div>
      </div>
      {loading&&<p role="status">Dateien werden gelesen …</p>}
      {!loading&&!entries.length?<EmptyState icon="📁" title="Ordner ist leer" text="In diesem Verzeichnis wurden keine sichtbaren Dateien oder Unterordner gefunden."/>:
        <ul className="file-list">{[...entries].sort((a,b)=>Number(b.type==="directory")-Number(a.type==="directory")||a.name.localeCompare(b.name)).map(entry=><li key={entry.path}>
          <button className="file-entry" disabled={loading} onClick={()=>entry.type==="directory"?void browse(entry.path):void open(entry.path)}>
            <span className={`file-entry-icon ${entry.type==="directory"?"dir":"doc"}`} aria-hidden="true">{entry.type==="directory"?"📁":"📄"}</span>
            <span translate="no" className="file-entry-name">{entry.name}</span>
            <span className="file-entry-meta">{entry.type==="directory"?"Ordner":`${ext(entry.name)} · ${size(entry.size)}`}</span>
          </button>
        </li>)}</ul>}
    </div>)}
  </section>;
}

type ConsoleInfo={supported:boolean;reason?:string;hint?:string;commands?:CommandInfo[]};
export function LogsTab({kind,owner}:Pick<Props,"kind"|"owner">){
  const [log,setLog]=useState("Lade Serverprotokoll …"),[running,setRunning]=useState(false),[logError,setLogError]=useState(""),[commandError,setCommandError]=useState("");
  const [files,setFiles]=useState<{path:string;size:number}[]>([]),[file,setFile]=useState<{path:string;text:string;size:number}>();
  const [consoleInfo,setConsoleInfo]=useState<ConsoleInfo>(),[sending,setSending]=useState(false),[feedback,setFeedback]=useState("");
  useEffect(()=>{
    let active=true;
    const refresh=async()=>{
      try{const result=await api(route(kind,owner,"logs"));if(active){setLog(result.log||"Noch keine Protokollausgabe.");setRunning(result.running);setConsoleInfo(result.console);setLogError("");}}
      catch(e){if(active)setLogError(e instanceof Error?e.message:"Serverprotokoll nicht verfügbar.");}
    };
    void refresh();const timer=setInterval(()=>void refresh(),3000);
    return()=>{active=false;clearInterval(timer);};
  },[kind,owner]);
  useEffect(()=>{
    let active=true;
    void api(route(kind,owner,"log-files")).then(result=>{if(active)setFiles(result.files??[]);}).catch(()=>{});
    return()=>{active=false;};
  },[kind,owner]);
  async function openFile(path:string){
    try{setFile(await api(`${route(kind,owner,"log-file")}?path=${encodeURIComponent(path)}`));}
    catch(e){setLogError(e instanceof Error?e.message:"Spieldatei-Log konnte nicht gelesen werden.");}
  }
  async function send(line:string){
    if(!line.trim()||sending)return false;
    setSending(true);setCommandError("");setFeedback("");
    try{
      const result=await api(route(kind,owner,"console"),{line});
      setFeedback(result.output?`Antwort: ${result.output}`:"Befehl gesendet.");
      toast("Befehl gesendet");
      return true;
    }catch(e){setCommandError(e instanceof Error?e.message:"Befehl konnte nicht gesendet werden.");return false;}
    finally{setSending(false);}
  }
  const error=commandError||logError;
  const firstExample=consoleInfo?.commands?.[0]?.usage;
  return <section className="server-tab-panel"><TabHeader title="Terminal · Serverprotokoll" description={`${running?"Laufender Server · letzte Ausgabe wird alle 3 Sekunden aktualisiert.":"Server gestoppt · zuletzt gespeicherte Docker-Ausgabe."} Nur echte Serverlogs und freigegebene Spielbefehle; es werden keine Shell-Befehle ausgeführt.`}/>
    {error&&<p role="alert">{error}</p>}<pre className="terminal-output" role="log" aria-label="Serverprotokoll">{log}</pre>
    <details className="server-log-files"><summary>Zusätzliche Spieldatei-Logs{files.length?` · ${files.length}`:""}</summary>
      {!files.length?<p className="setting-note">Keine freigegebenen Spieldatei-Logs gefunden. Das Docker-Log bleibt die aktuelle Quelle.</p>:
        <div className="setup-fields">{files.map(entry=><button type="button" className="quiet" key={entry.path} onClick={()=>void openFile(entry.path)}>{entry.path}</button>)}</div>}
      {file&&<><h3 translate="no">{file.path}</h3><pre className="terminal-output" role="log" aria-label={`${file.path} Log`}>{file.text}</pre></>}
    </details>
    {consoleInfo?.supported?
      <ConsoleInput key={`${kind}:${owner}`} commands={consoleInfo.commands??[]} disabled={!running} sending={sending} label="Konsolenbefehl"
        placeholder={running?(firstExample?`Befehl eingeben, z. B. ${firstExample}`:"Befehl an die Serverkonsole senden"):"Server muss laufen, um Befehle zu senden"}
        onSend={send}/>:
      <p className="setting-note">Konsoleneingabe nicht verfügbar: {consoleInfo?.reason??"wird geprüft …"}</p>}
    {consoleInfo?.supported&&<p className="setting-note">Tab vervollständigt Befehle · ↑/↓ blättert im Verlauf · Enter sendet. {consoleInfo.hint??""}</p>}
    {feedback&&<p className="inline-success" role="status">{feedback}</p>}
  </section>;
}

type Backup={id:string;at:number;terrariaVersion?:string};
export function BackupsTab({kind,owner,state,locked,run,onRestore}:Props&{run:(fn:()=>Promise<void>)=>Promise<void>;onRestore?:()=>Promise<void>}){
  const [backups,setBackups]=useState<Backup[]>([]),[error,setError]=useState(""),[note,setNote]=useState(""),[loading,setLoading]=useState(false);
  async function refresh(){
    setLoading(true);setError("");
    try{const result=await api(route(kind,owner,"backups"));setBackups(result.backups);}
    catch(e){setError(e instanceof Error?e.message:"Backups konnten nicht geladen werden.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{void refresh();},[kind,owner]);
  async function create(){
    const ok=await confirmDialog({
      tone:"warning",title:english?"Create backup?":"Backup erstellen?",
      message:english?"Back up the complete server volume?":"Vollständiges Server-Volume sichern?",
      detail:english?"This may need almost as much additional disk space as the existing server data. The copy stays on this computer.":"Das kann fast so viel zusätzlichen Speicher wie die vorhandenen Serverdaten benötigen. Die Kopie bleibt auf diesem Rechner.",
      confirmLabel:english?"Create backup":"Backup erstellen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    let success=false;
    await run(async()=>{await api(route(kind,owner,"backups"),{action:"create"});await refresh();success=true;});
    if(success)setNote("Sicherung kopiert und Dateivergleich erfolgreich.");
  }
  async function remove(backup:Backup){
    const date=new Date(backup.at).toLocaleString(locale);
    const ok=await confirmDialog({
      tone:"danger",title:english?"Delete backup?":"Sicherung löschen?",
      message:english?`Permanently delete the backup from ${date}?`:`Sicherung vom ${date} endgültig löschen?`,
      detail:english?"This cannot be undone.":"Dieser Vorgang kann nicht rückgängig gemacht werden.",
      confirmLabel:english?"Delete":"Löschen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{await api(route(kind,owner,"backups"),{action:"delete",id:backup.id});await refresh();});
  }
  async function restore(backup:Backup){
    const date=new Date(backup.at).toLocaleString(locale);
    const ok=await confirmDialog({
      tone:"warning",title:english?"Restore backup?":"Sicherung wiederherstellen?",
      message:(english?`Restore the backup from ${date}?`:`Sicherung vom ${date} wiederherstellen?`)+(backup.terrariaVersion?` · Version ${backup.terrariaVersion}`:""),
      detail:english?"This also replaces the linked database if included. Start it first. A safety backup is created before restoring. The game stays stopped.":"Eine mitgesicherte Datenbank wird ebenfalls ersetzt. Starte sie vorher. Vor dem Wiederherstellen wird eine Sicherheitssicherung erstellt. Das Spiel bleibt gestoppt.",
      confirmLabel:english?"Restore":"Wiederherstellen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    let success=false;
    await run(async()=>{await api(route(kind,owner,"backups"),{action:"restore",id:backup.id});success=true;await refresh();await onRestore?.();});
    if(success)setNote("Sicherung wiederhergestellt und mit der Quelle verglichen. Server danach neu starten.");
  }
  const canCreate=state==="stopped"&&!locked&&!loading;
  return <section className="server-tab-panel">
    <StorageMove key={`${kind}:${owner}`} path={route(kind,owner,"storage")} locked={locked}/>
    <TabHeader title="Backups" description="Vollständige Docker-Volume-Kopien mit anschließendem Dateivergleich. Für konsistente Daten muss der Server gestoppt sein." aside={
      <button disabled={!canCreate} onClick={()=>void create()}>{loading?"Backups werden geladen …":"Backup erstellen"}</button>
    }/>
    {state==="running"&&<div className="inline-notice">
      <div><strong>Server läuft</strong><p>Zum Erstellen oder Wiederherstellen einer Sicherung den Server oben über den roten Stopp-Button stoppen. Bestehende Sicherungen können weiterhin exportiert oder gelöscht werden.</p></div>
    </div>}
    {state==="unknown"&&<p role="status">Status unbekannt; neue Sicherungen und Wiederherstellungen sind gesperrt.</p>}
    {loading&&<p role="status">Backup-Liste wird geladen …</p>}{error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
    <div className="info-grid">
      <InfoTile label="Sicherungen" value={String(backups.length)} hint="Maximal 10 pro Server" tone={backups.length?"ok":"muted"}/>
      <InfoTile label="Speicherort" value="Lokales Docker-Volume" hint="Nicht außerhalb des Hosts"/>
      <InfoTile label="Letzte Sicherung" value={backups[0]?new Date(backups[0].at).toLocaleDateString(locale):"Keine"} hint={backups[0]?new Date(backups[0].at).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"}):"Noch kein Backup erstellt"}/>
    </div>
    <h3 className="section-title">Vorhandene Sicherungen <span className="count-badge">{backups.length}</span></h3>
    {!loading&&!backups.length?<EmptyState icon="🗂" title="Noch keine Sicherungen" text="Erstelle ein vollständiges Backup, sobald der Server gestoppt ist. Die Sicherung wird nach dem Kopieren automatisch mit dem Original verglichen."/>:
      <div className="backup-list">{backups.map(backup=><article className="backup-card" key={backup.id}>
        <div className="backup-card-main">
          {kind==="terraria"&&<span>{backup.terrariaVersion?`Version ${backup.terrariaVersion}`:english?"Version unknown":"Version unbekannt"}</span>}
          <div className="backup-card-date"><span className="backup-icon" aria-hidden="true">▣</span><div><strong>{new Date(backup.at).toLocaleDateString(locale,{day:"2-digit",month:"long",year:"numeric"})}</strong><span>{new Date(backup.at).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"})}</span></div></div>
          <div className="meta-chips"><span>Vollständige Volume-Kopie</span><span>Dateivergleich bestanden</span></div>
        </div>
        <ActionBar align="start">
          <button disabled={locked||state!=="stopped"} onClick={()=>void restore(backup)}>Wiederherstellen</button>
          <a className="button-link quiet" href={`/api/${route(kind,owner,`backups/${backup.id}/export`)}`} download>Exportieren (.tar.gz)</a>
          <button className="danger" disabled={locked} onClick={()=>void remove(backup)}>Löschen</button>
        </ActionBar>
      </article>)}</div>}
    <p className="setting-note">Backups liegen auf demselben Rechner und schützen nicht vor einem Ausfall des Hosts. Exportiere wichtige Sicherungen zusätzlich als <code>.tar.gz</code> außerhalb des Servers.</p>
  </section>;
}

type ConfigOption={key:string[];label:{de:string;[language:string]:string};type:"boolean"|"integer"|"number"|"choice"|"text"|"password";min?:number;max?:number;values?:string[];maxLength?:number};
type ConfigFile={path:string;format:string;options:ConfigOption[];values:Record<string,string>;protectedKeys?:string[];hash:string;exists:boolean};
const optionId=(o:ConfigOption)=>o.key.join(".");
const fallbackValue=(o:ConfigOption)=>o.type==="boolean"?"false":o.type==="integer"||o.type==="number"?String(o.min??0):o.type==="choice"?o.values?.[0]??"":"";
export function ZomboidSetup({owner}:{owner:string}){
  return <div className="setup-block">
    <h3>{english?"Project Zomboid administrator":"Project-Zomboid-Administrator"}</h3>
    <p>{english?"For the first login as admin. If you changed the password in game, use the new one.":"Für die erste Anmeldung als admin. Falls du das Passwort im Spiel geändert hast, gilt das neue Passwort."}</p>
    <GameCredential url={route("project-zomboid",owner,"credential")} path="Zomboid/Server/panel.ini"
      option={{type:"password",key:["initial-admin"],label:{de:"Startpasswort",en:"Initial password"}}}/>
  </div>;
}
export function TShockSetup({owner}:{owner:string}){
  return <div className="setup-block">
    <h3>{english?"First TShock administrator":"Erster TShock-Administrator"}</h3>
    <p>{english?"After first start, join the server and enter /setup followed by the code in game. It grants temporary administrator rights. Keep it private. After setup the code may no longer be available.":"Nach dem ersten Start im Spiel beitreten und /setup gefolgt vom Code eingeben. Er verleiht vorübergehend Administratorrechte. Halte ihn geheim. Nach der Einrichtung ist der Code eventuell nicht mehr verfügbar."}</p>
    <GameCredential url={route("terraria",owner,"credential")} path="server/tshock/setup-code.txt"
      option={{type:"password",key:["setup-code"],label:{de:english?"TShock setup code":"TShock-Einrichtungscode"}}}/>
  </div>;
}
function GameCredential({url,path,option}:{url:string;path:string;option:ConfigOption}){
  const [value,reveal]=useState(""),[error,fail]=useState(false),[busy,wait]=useState(false);
  useEffect(()=>{
    if(!value)return;
    const hide=()=>reveal("");
    const timer=setTimeout(hide,20000);
    document.addEventListener("visibilitychange",hide);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",hide);};
  },[value]);
  return <details onToggle={e=>{if(!e.currentTarget.open){reveal("");e.currentTarget.querySelector("form")?.reset();}}}>
    <summary>{english?option.label.en??option.label.de:option.label.de} · {english?"Reveal for 20 seconds":"20 Sekunden anzeigen"}</summary>
    {value?<div translate="no"><code>{value}</code> <button type="button" className="quiet" onClick={()=>reveal("")}>{english?"Hide":"Verbergen"}</button></div>:
      <form onSubmit={async e=>{
        e.preventDefault();
        const password=new FormData(e.currentTarget).get("admin"),details=e.currentTarget.closest("details");
        e.currentTarget.reset();fail(false);wait(true);
        try{const result=await api(url,{password,path,key:optionId(option)});if(details?.open&&!document.hidden)reveal(result.value);}
        catch{fail(true);}finally{wait(false);}
      }}>
        <label>{english?"Panel admin password":"Panel-Admin-Passwort"}<input name="admin" required type="password" autoComplete="current-password"/></label>
        <button disabled={busy}>{english?"Reveal":"Anzeigen"}</button>
        {error&&<p role="alert">{english?"Check password and configuration.":"Passwort und Konfiguration prüfen."}</p>}
      </form>}
  </details>;
}
function EditAccess({kind,file,option,change}:{kind:string;file:ConfigFile;option:ConfigOption;change:(value:string|undefined)=>void}){
  const key=optionId(option),stored=!!file.protectedKeys?.includes(key);
  const mandatory=privileged(key)||kind==="valheim";
  const [enabled,toggle]=useState(stored),[text,edit]=useState("");
  const label=english?option.label.en??option.label.de:option.label.de;
  return <div className="setup-option">
    <label className="check-option">{!mandatory&&<Switch checked={enabled} onChange={event=>{
      toggle(event.target.checked);edit("");change(event.target.checked||!stored?undefined:"");
    }} help={["Ausschalten und speichern entfernt das Passwort.","Turn off and save to remove this password."]}/>}{label}</label>
    {(enabled||mandatory)&&<>
      <small>{stored?(english?"Leave empty to retain the current password.":"Leer lassen, um das bestehende Passwort zu behalten."):(english?"Enter a new value to activate.":"Zum Aktivieren einen neuen Wert eingeben.")}</small>
      <GamePassword label={label} maxLength={option.maxLength??64} token={/token/i.test(key)} value={text} update={v=>{edit(v);change(v||undefined);}}/>
    </>}
  </div>;
}
export function ConfigEditor({kind,owner,state,locked,run}:{kind:Kind;owner:string;state:"running"|"stopped"|"unknown";locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>}){
  const [configs,setConfigs]=useState<ConfigFile[]>([]),[drafts,setDrafts]=useState<Record<string,Record<string,string>>>({});
  const [loading,setLoading]=useState(false),[error,setError]=useState(""),[note,setNote]=useState("");
  const routePath=`my-servers/${kind}/${owner}/config`;
  async function refresh(){
    setLoading(true);setError("");
    try{const result=await api(routePath);setConfigs(result.configs);setDrafts({});}
    catch(e){setError(e instanceof Error?e.message:"Konfiguration konnte nicht geladen werden.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(state!=="unknown")void refresh();},[kind,owner,state]);
  function value(file:ConfigFile,o:ConfigOption){return drafts[file.path]?.[optionId(o)]??file.values[optionId(o)]??fallbackValue(o);}
  function change(file:ConfigFile,o:ConfigOption,next:string|undefined){
    const current=file.values[optionId(o)];
    setDrafts(prev=>{
      const fileDraft={...(prev[file.path]??{})};
      if(next===undefined||current===next)delete fileDraft[optionId(o)];else fileDraft[optionId(o)]=next;
      return {...prev,[file.path]:fileDraft};
    });
  }
  async function save(file:ConfigFile){
    const changes=drafts[file.path]??{};
    if(!Object.keys(changes).length)return;
    let success=false;
    await run(async()=>{
      await api(routePath,{path:file.path,hash:file.hash,changes});
      const result=await api(routePath);setConfigs(result.configs);setDrafts({});success=true;
    });
    if(success)setNote(`${file.path} gespeichert. Wirksam nach dem nächsten Serverstart.`);
  }
  return <section className="server-tab-panel">
    <TabHeader title="Konfiguration" description="Nur freigegebene Einstellungen werden bearbeitet; andere Felder, Kommentare und Passwörter bleiben unverändert. Änderungen sind nur bei gestopptem Server möglich."/>
    {state==="unknown"&&<p role="status">Serverstatus unbekannt. Konfiguration wird vorsorglich nicht geladen.</p>}
    {state==="running"&&<p role="status"><strong>Server läuft:</strong> Die vorhandenen Einstellungen werden schreibgeschützt und ausgegraut angezeigt. Zum Bearbeiten zuerst stoppen.</p>}
    {state!=="unknown"&&(loading&&!configs.length?<p role="status">Konfiguration wird geladen …</p>:
      <>{error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
        <div className="config-list">{configs.map(file=><SettingCard key={file.path} title={file.path} description={!file.exists?"Die Datei entsteht beim ersten Serverstart. Bitte den Server einmal starten und wieder stoppen.":"Freigegebene Felder; unbekannte Schlüssel bleiben erhalten."} disabled={state==="running"}>
          {file.exists&&file.options.filter(o=>o.type==="password"&&privileged(optionId(o))).map(o=>
            <GameCredential key={`${owner}:${optionId(o)}`} option={o} path={file.path} url={route(kind,owner,"credential")}/>)}
          {file.exists&&<fieldset className={`settings config-editor${state==="running"?" is-locked":""}`} disabled={locked||loading||state!=="stopped"}>
            {file.options.map(o=>{
              if(optionId(o)==="ServerDescription_Persistent.IsPasswordProtected")return null;
              if(o.type==="password")return <EditAccess key={`${owner}:${file.hash}:${optionId(o)}`} kind={kind} file={file} option={o} change={next=>change(file,o,next)}/>;
              const v=value(file,o);
              return <label className="option" key={optionId(o)}><div>{english?o.label.en??o.label.de:o.label.de}<p>{optionId(o)}</p></div>
                {o.type==="boolean"?<BooleanSetting value={v} onChange={next=>change(file,o,next)}/>:
                  o.type==="choice"?<select value={v} onChange={e=>change(file,o,e.target.value)}>{(o.values??[]).map(x=><option key={x} value={x}>{x}</option>)}</select>:
                  o.type==="integer"?<input type="number" min={o.min} max={o.max} value={v} onChange={e=>change(file,o,e.target.value)}/>:
                  o.type==="number"?<input type="number" step="any" min={o.min} max={o.max} value={v} onChange={e=>change(file,o,e.target.value)}/>:
                  <input type="text" maxLength={o.maxLength} value={v} onChange={e=>change(file,o,e.target.value)}/>}
              </label>;
            })}
            <ActionBar align="center"><button disabled={locked||loading||state!=="stopped"||!Object.keys(drafts[file.path]??{}).length} onClick={()=>void save(file)}>Änderungen speichern</button></ActionBar>
          </fieldset>}
        </SettingCard>)}</div>
      </>)}
  </section>;
}
