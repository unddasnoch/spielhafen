import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {ActionBar,EmptyState,InfoTile,SettingCard,TabHeader} from "./ui.tsx";

type Kind=string;
type Props={kind:Kind;owner:string;state:"running"|"stopped"|"unknown";locked:boolean;stop:()=>Promise<void>};
const size=(n:number)=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KiB`:`${(n/1048576).toFixed(1)} MiB`;
const route=(kind:Kind,owner:string,suffix:string)=>`my-servers/${kind}/${owner}/${suffix}`;

export function FilesTab({kind,owner,state,locked,stop}:Props){
  const [path,setPath]=useState(""),[entries,setEntries]=useState<{name:string;path:string;type:"directory"|"file";size:number}[]>([]);
  const [selected,setSelected]=useState<{path:string;text:string;size:number}>(),[loading,setLoading]=useState(false),[error,setError]=useState("");
  async function browse(directory=path){
    setLoading(true);setError("");setSelected(undefined);
    try{
      const result=await api(`${route(kind,owner,"files")}?path=${encodeURIComponent(directory)}`);
      setPath(result.path);setEntries(result.entries);
    }catch(e){setError(e instanceof Error?e.message:"Ordner konnte nicht gelesen werden.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(state==="stopped")void browse("");},[kind,owner,state]);
  async function open(file:string){
    setLoading(true);setError("");
    try{setSelected(await api(`${route(kind,owner,"file")}?path=${encodeURIComponent(file)}`));}
    catch(e){setError(e instanceof Error?e.message:"Datei kann nicht angezeigt werden.");}
    finally{setLoading(false);}
  }
  const parent=path.includes("/")?path.slice(0,path.lastIndexOf("/")):"";
  return <section className="server-tab-panel"><TabHeader title="Dateien" description="Schreibgeschützter Dateibrowser für das Server-Volume. Der Server muss gestoppt sein. Symlinks, versteckte Dateien und Dateien mit erkennbaren Zugangsdaten werden nicht geöffnet."/>
    {state!=="stopped"?<><p>{state==="unknown"?"Serverstatus unbekannt; Dateizugriff bleibt gesperrt.":"Bitte den Server stoppen, bevor Dateien gelesen werden."}</p>
      {state==="running"&&<button className="danger" disabled={locked} onClick={()=>void stop()}>Server stoppen</button>}</>:
      <>
        <div className="row file-toolbar"><strong>/{path}</strong><div>
          {path&&<button className="quiet" disabled={loading} onClick={()=>void browse(parent)}>Übergeordnet</button>}
          <button className="quiet" disabled={loading} onClick={()=>void browse(path)}>Neu laden</button>
          {selected&&<button className="quiet" disabled={loading} onClick={()=>setSelected(undefined)}>Dateiliste</button>}
        </div></div>
        {loading&&<p role="status">Dateien werden gelesen …</p>}
        {error&&<p role="alert">{error}</p>}
        {selected?<><h3>{selected.path} · {size(selected.size)}</h3><pre className="file-preview">{selected.text}</pre></>:
          <ul className="file-list">{[...entries].sort((a,b)=>Number(b.type==="directory")-Number(a.type==="directory")||a.name.localeCompare(b.name)).map(entry=><li key={entry.path}>
            <button className="quiet" disabled={loading} onClick={()=>entry.type==="directory"?void browse(entry.path):void open(entry.path)}>
              {entry.type==="directory"?"📁":"📄"} {entry.name}{entry.type==="file"?` · ${size(entry.size)}`:""}
            </button>
          </li>)}</ul>}
        {!loading&&!error&&!selected&&!entries.length&&<p>Dieser Ordner ist leer.</p>}
      </>}
  </section>;
}

export function LogsTab({kind,owner}:Pick<Props,"kind"|"owner">){
  const [log,setLog]=useState("Lade Serverprotokoll …"),[running,setRunning]=useState(false),[error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    const refresh=async()=>{
      try{const result=await api(route(kind,owner,"logs"));if(active){setLog(result.log||"Noch keine Protokollausgabe.");setRunning(result.running);setError("");}}
      catch(e){if(active)setError(e instanceof Error?e.message:"Serverprotokoll nicht verfügbar.");}
    };
    void refresh();const timer=setInterval(()=>void refresh(),3000);
    return()=>{active=false;clearInterval(timer);};
  },[kind,owner]);
  return <section className="server-tab-panel"><TabHeader title="Terminal · Serverprotokoll" description={`${running?"Laufender Server · letzte Ausgabe wird alle 3 Sekunden aktualisiert.":"Server gestoppt · zuletzt gespeicherte Docker-Ausgabe."} Nur echte Serverlogs; es werden keine freien Shell-Befehle ausgeführt.`}/>
    {error&&<p role="alert">{error}</p>}<pre className="terminal-output" role="log" aria-label="Serverprotokoll">{log}</pre>
  </section>;
}

type Backup={id:string;at:number};
export function BackupsTab({kind,owner,state,locked,run,stop}:Props&{run:(fn:()=>Promise<void>)=>Promise<void>}){
  const [backups,setBackups]=useState<Backup[]>([]),[error,setError]=useState(""),[note,setNote]=useState(""),[loading,setLoading]=useState(false);
  async function refresh(){
    setLoading(true);setError("");
    try{const result=await api(route(kind,owner,"backups"));setBackups(result.backups);}
    catch(e){setError(e instanceof Error?e.message:"Backups konnten nicht geladen werden.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{void refresh();},[kind,owner]);
  async function create(){
    if(!window.confirm("Vollständiges Server-Volume sichern? Das kann fast so viel zusätzlichen Speicher wie die vorhandenen Serverdaten benötigen. Die Kopie bleibt auf diesem Rechner."))return;
    let success=false;
    await run(async()=>{await api(route(kind,owner,"backups"),{action:"create"});await refresh();success=true;});
    if(success)setNote("Sicherung kopiert und Dateivergleich erfolgreich.");
  }
  async function remove(backup:Backup){
    if(!window.confirm(`Sicherung vom ${new Date(backup.at).toLocaleString("de-DE")} endgültig löschen?`))return;
    await run(async()=>{await api(route(kind,owner,"backups"),{action:"delete",id:backup.id});await refresh();});
  }
  async function restore(backup:Backup){
    if(!window.confirm(`Sicherung vom ${new Date(backup.at).toLocaleString("de-DE")} wiederherstellen? Der aktuelle Serverstand wird dabei vorher gesichert und bei einem Fehler automatisch zurückgespielt. Der Server bleibt danach gestoppt.`))return;
    let success=false;
    await run(async()=>{await api(route(kind,owner,"backups"),{action:"restore",id:backup.id});await refresh();success=true;});
    if(success)setNote("Sicherung wiederhergestellt und mit der Quelle verglichen. Server danach neu starten.");
  }
  const canCreate=state==="stopped"&&!locked&&!loading;
  return <section className="server-tab-panel">
    <TabHeader title="Backups" description="Vollständige Docker-Volume-Kopien mit anschließendem Dateivergleich. Für konsistente Daten muss der Server gestoppt sein." aside={
      <button disabled={!canCreate} onClick={()=>void create()}>{loading?"Backups werden geladen …":"Backup erstellen"}</button>
    }/>
    {state==="running"&&<div className="inline-notice">
      <div><strong>Server läuft</strong><p>Zum Erstellen einer Sicherung muss der Server gestoppt werden. Bestehende Sicherungen können weiterhin exportiert oder gelöscht werden.</p></div>
      <button className="danger" disabled={locked} onClick={()=>void stop()}>Server stoppen</button>
    </div>}
    {state==="unknown"&&<p role="status">Status unbekannt; neue Sicherungen und Wiederherstellungen sind gesperrt.</p>}
    {loading&&<p role="status">Backup-Liste wird geladen …</p>}{error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
    <div className="info-grid">
      <InfoTile label="Sicherungen" value={String(backups.length)} hint="Maximal 10 pro Server" tone={backups.length?"ok":"muted"}/>
      <InfoTile label="Speicherort" value="Lokales Docker-Volume" hint="Nicht außerhalb des Hosts"/>
      <InfoTile label="Letzte Sicherung" value={backups[0]?new Date(backups[0].at).toLocaleDateString("de-DE"):"Keine"} hint={backups[0]?new Date(backups[0].at).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})+" Uhr":"Noch kein Backup erstellt"}/>
    </div>
    <h3 className="section-title">Vorhandene Sicherungen <span className="count-badge">{backups.length}</span></h3>
    {!loading&&!backups.length?<EmptyState icon="🗂" title="Noch keine Sicherungen" text="Erstelle ein vollständiges Backup, sobald der Server gestoppt ist. Die Sicherung wird nach dem Kopieren automatisch mit dem Original verglichen."/>:
      <div className="backup-list">{backups.map(backup=><article className="backup-card" key={backup.id}>
        <div className="backup-card-main">
          <div className="backup-card-date"><span className="backup-icon" aria-hidden="true">▣</span><div><strong>{new Date(backup.at).toLocaleDateString("de-DE",{day:"2-digit",month:"long",year:"numeric"})}</strong><span>{new Date(backup.at).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})} Uhr</span></div></div>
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

type ConfigOption={key:string[];label:{de:string;[language:string]:string};type:"boolean"|"integer"|"choice"|"text"|"password";min?:number;max?:number;values?:string[];maxLength?:number};
type ConfigFile={path:string;format:string;options:ConfigOption[];values:Record<string,string>;hash:string;exists:boolean};
const optionId=(o:ConfigOption)=>o.key.join(".");
const fallbackValue=(o:ConfigOption)=>o.type==="boolean"?"false":o.type==="integer"?String(o.min??0):o.type==="choice"?o.values?.[0]??"":"";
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
  function change(file:ConfigFile,o:ConfigOption,next:string){
    const current=file.values[optionId(o)];
    setDrafts(prev=>{
      const fileDraft={...(prev[file.path]??{})};
      if(current===next)delete fileDraft[optionId(o)];else fileDraft[optionId(o)]=next;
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
          {file.exists&&<fieldset className={`settings config-editor${state==="running"?" is-locked":""}`} disabled={locked||loading||state!=="stopped"}>
            {file.options.map(o=>{
              const v=value(file,o);
              return <label className="option" key={optionId(o)}><div>{o.label.de}<p>{optionId(o)}</p></div>
                {o.type==="boolean"?<input type="checkbox" role="switch" checked={v==="true"} onChange={e=>change(file,o,String(e.target.checked))}/>:
                  o.type==="choice"?<select value={v} onChange={e=>change(file,o,e.target.value)}>{(o.values??[]).map(x=><option key={x} value={x}>{x}</option>)}</select>:
                  o.type==="integer"?<input type="number" min={o.min} max={o.max} value={v} onChange={e=>change(file,o,e.target.value)}/>:
                  o.type==="password"?<input type="password" maxLength={o.maxLength} value={v} onChange={e=>change(file,o,e.target.value)}/>:
                  <input type="text" maxLength={o.maxLength} value={v} onChange={e=>change(file,o,e.target.value)}/>}
              </label>;
            })}
            <ActionBar align="center"><button disabled={locked||loading||state!=="stopped"||!Object.keys(drafts[file.path]??{}).length} onClick={()=>void save(file)}>Änderungen speichern</button></ActionBar>
          </fieldset>}
        </SettingCard>)}</div>
      </>)}
  </section>;
}
