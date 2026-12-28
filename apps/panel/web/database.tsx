import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";

type Status={engine:"mysql"|"mariadb"|null;running?:boolean;available?:boolean;unknown?:boolean;size?:number|null;copies?:{id:string;engine:string;at:number;manual?:boolean}[]};
const t=(de:string,en:string)=>english?en:de;
export const databaseTitle=t("Datenbanken","Databases");
type Row=Status&{owner:string;name:string;server:string|null;kind:string;state:string};
const game=(r:Row)=>r.kind==="openmp"?"open.mp":r.kind==="minecraft"?"Minecraft":"FiveM";
export function DatabaseManager({locked}:{locked:boolean}){
  const [rows,setRows]=useState<Row[]>(),[selected,select]=useState(""),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[name,setName]=useState(""),[engine,setEngine]=useState("mariadb");
  const [target,setTarget]=useState(""),[password,setPassword]=useState("");
  const databases=rows?.filter(r=>r.engine)??[],free=rows?.filter(r=>!r.engine)??[];
  const current=rows?.find(r=>r.owner===selected),destination=free.find(r=>r.owner===target);
  const disabled=busy||locked;
  function choose(id:string){select(id);setTarget("");setPassword("");setError("");}
  async function refresh(body?:object){
    setBusy(true);setError("");
    try{
      if(body){
        const result=await api("databases",body);
        choose(result.id??target);
        setName("");
      }
      setRows((await api("databases")).list);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);setPassword("");}
  }
  useEffect(()=>{void refresh();},[]);
  return <>
    <div className="server-page-heading"><div>
      <small>MariaDB 11.4 · MySQL 8.4</small><h2>{databaseTitle}</h2>
      <p>{t("Datenbanken erstellen, überwachen und einem Spielserver zuweisen.","Create, monitor and assign databases to a game server.")}</p>
    </div><button disabled={disabled} onClick={()=>choose("new")}>+ {t("Neue Datenbank","New database")}</button></div>
    <div className="db-summary">
      <strong>{databases.length} {t("gesamt","total")}</strong>
      <span>{databases.filter(r=>r.available).length} {t("bereit","ready")}</span>
      <span>{databases.filter(r=>!r.server).length} {t("nicht zugewiesen","unassigned")}</span>
      <button className="quiet" disabled={busy} onClick={()=>refresh()}>{busy?t("Lädt …","Loading…"):t("Aktualisieren","Refresh")}</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    <div className="db-layout">
      <div className="db-list">
        {rows&&!databases.length&&<p>{t("Noch keine Datenbanken vorhanden.","No databases yet.")}</p>}
        {databases.map(row=><button key={row.owner} className="quiet" aria-pressed={selected===row.owner} onClick={()=>choose(row.owner)}>
          <strong translate="no">{row.name}</strong>
          <small>{row.engine==="mysql"?"MySQL":"MariaDB"} · {row.unknown?t("Unbekannt","Unknown"):row.available?t("Bereit","Ready"):row.running?t("Nicht bereit","Unavailable"):t("Gestoppt","Stopped")}
            {row.size!=null&&` · ${(row.size/1048576).toFixed(2)} MiB`}</small>
          <span>{row.server?<>{game(row)} · <span translate="no">{row.server}</span></>:t("Nicht zugewiesen","Unassigned")}</span>
        </button>)}
      </div>
      <div className="db-detail">
        {current?<><h3 translate="no">{current.name}</h3>
          {current.kind==="independent"&&<fieldset disabled={disabled}>
            <legend>{t("Spielserver zuweisen","Assign game server")}</legend>
            <p>{t("Die Zuweisung ist dauerhaft. Nur der ausgewählte Spielserver erhält Netzwerkzugriff.","Assignment is permanent. Only the selected game server gets network access.")}</p>
            <select aria-label={t("Spielserver","Game server")} value={target} onChange={e=>setTarget(e.target.value)}>
              <option value="">{t("Gestoppten Server auswählen","Select a stopped server")}</option>
              {free.map(r=><option key={r.owner} value={r.owner} disabled={r.state!=="stopped"}>{game(r)} · {r.server}</option>)}
            </select>
            {destination&&<><label>{t("Admin-Passwort","Admin password")}<input type="password" autoComplete="off" value={password} onChange={e=>setPassword(e.target.value)}/></label>
              <button disabled={!password} onClick={()=>refresh({action:"assign",id:current.owner,owner:target,kind:destination.kind,password})}>{t("Dauerhaft zuweisen","Assign permanently")}</button></>}
          </fieldset>}
          <DatabaseTab key={current.owner} kind={current.kind} owner={current.owner} disabled={disabled||current.state!=="stopped"} changed={()=>refresh()}/>
        </>:selected==="new"||!databases.length?<fieldset disabled={disabled||!rows}>
          <legend>{t("Neue Datenbank","New database")}</legend>
          <p>{t("Die Datenbank startet in einem eigenen privaten Netz. Die Serverzuweisung kann später erfolgen.","The database starts on its own private network. You can assign a server later.")}</p>
          <label>Name<input value={name} maxLength={64} onChange={e=>setName(e.target.value)}/></label>
          <label>{t("Datenbanksystem","Engine")}<select value={engine} onChange={e=>setEngine(e.target.value)}><option value="mariadb">MariaDB 11.4</option><option value="mysql">MySQL 8.4</option></select></label>
          <button disabled={!name.trim()} onClick={()=>refresh({action:"create",name:name.trim(),engine})}>{t("Datenbank erstellen","Create database")}</button>
        </fieldset>:<p>{t("Wähle eine Datenbank aus der Liste.","Select a database from the list.")}</p>}
      </div>
    </div>
  </>;
}
function Tables({path}:{path:string}){
  type Preview={tables:string[];table?:string;columns?:string[];offset:number;more?:boolean;rows?:(string|null)[][]};
  const [preview,setPreview]=useState<Preview>(),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [filter,setFilter]=useState("");
  async function load(table?:string,offset=0){
    setBusy(true);setError("");setFilter("");
    try{setPreview(await api(`${path}/tables${table?`?table=${encodeURIComponent(table)}&offset=${offset}`:""}`));}
    catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  return <div className="db-preview">
    <button disabled={busy} className="quiet" onClick={()=>preview?setPreview(undefined):load()}>{preview?t("Tabellen schließen","Close tables"):t("Tabellen ansehen","Browse tables")}</button>
    {error&&<p role="alert">{error}</p>}
    {preview&&<>
      <p>{t("Schreibgeschützte Vorschau · bis zu 50 Spalten und 256 Zeichen je Wert.","Read-only preview · up to 50 columns and 256 characters per value.")}</p>
      <select aria-label={t("Tabelle","Table")} value={preview.table??""} disabled={busy} onChange={e=>load(e.target.value)}>
        <option value="">{preview.tables.length?t("Tabelle auswählen","Select table"):t("Keine Tabellen","No tables")}</option>
        {preview.tables.map(name=><option key={name}>{name}</option>)}
      </select>
      {preview.table&&<>
        <input placeholder={t("Auf dieser Seite suchen","Search this page")} value={filter} onChange={e=>setFilter(e.target.value)}/>
        <div translate="no"><table>
          <thead><tr>{preview.columns?.map(name=><th key={name}>{name}</th>)}</tr></thead>
          <tbody>{preview.rows?.filter(row=>row.join(" ").toLowerCase().includes(filter.toLowerCase())).map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell??<em>NULL</em>}</td>)}</tr>)}</tbody>
        </table></div>
        <button disabled={busy||!preview.offset} onClick={()=>load(preview.table,preview.offset-25)}>←</button>
        <span> {1+preview.offset/25} </span>
        <button disabled={busy||!preview.more} onClick={()=>load(preview.table,preview.offset+25)}>→</button>
      </>}
    </>}
  </div>;
}
export function DatabaseTab({kind,owner,disabled,changed}:{kind:string;owner:string;disabled:boolean;changed?:()=>Promise<void>}){
  const path=`my-servers/${kind}/${owner}/database`;
  const [status,setStatus]=useState<Status>(),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [engine,setEngine]=useState("mariadb"),[password,setPassword]=useState(""),[message,setMessage]=useState("");
  async function run(action?:string,id?:string){
    if(busy)return;
    const warning=action==="delete"?t("Datenbank mit allen Tabellen unwiderruflich löschen?","Permanently delete the database and all tables?"):
      action==="rotate"?t("Neues Passwort erzeugen? Plugin anschließend aktualisieren.","Generate a new password? Update your plugin afterwards."):
      action==="drop-copy"?t("SQL-Sicherung dauerhaft löschen?","Permanently delete this SQL backup?"):
      action==="restore"?t("Nur die Datenbank überschreiben? Spielstand bleibt unverändert.","Overwrite only the database? Game files will stay unchanged."):"";
    if(warning&&!await confirmDialog({tone:"danger",title:t("Datenbank","Database"),message:warning,confirmLabel:t("Bestätigen","Confirm"),cancelLabel:t("Abbrechen","Cancel")}))return;
    setBusy(true);setError("");setMessage("");
    try{
      if(action==="credentials"){
        const result=await api(path,{action,password});
        await navigator.clipboard.writeText(result.password);
        setMessage(t("Passwort kopiert. Zwischenablage nach Gebrauch leeren.","Password copied. Clear your clipboard after use."));
      }else{
        if(action)await api(path,action==="create"?{action,engine}:action==="delete"||action==="rotate"?{action,password}:action==="restore"||action==="drop-copy"?{action,id,password}:{action});
        if(action==="rotate")setMessage(t("Passwort geändert. Kopiere es und aktualisiere dein Plugin.","Password changed. Copy it and update your plugin."));
        if(action&&changed)await changed();
        if(action!=="delete"||kind!=="independent")setStatus(await api(path));
      }
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);setPassword("");}
  }
  useEffect(()=>{void run();},[path]);
  return <section className="server-tab-panel" aria-busy={busy}>
    <h3>{t("Private Datenbank","Private database")}</h3>
    <p>{t("Privates Docker-Netz · 1 CPU · 1 GiB RAM. Neue Spiel-Backups sichern SQL separat im Panel. Datei-Downloads enthalten keinen SQL-Dump.","Private Docker network · 1 CPU · 1 GiB RAM. New game backups save SQL separately on the panel. File downloads exclude SQL dumps.")}</p>
    {disabled&&<p>{t("Spielserver vor Änderungen stoppen.","Stop the game server before making changes.")}</p>}
    {error&&<p role="alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    <button className="quiet" disabled={busy} onClick={()=>run()}>{t("Aktualisieren","Refresh")}</button>
    {status&&!status.engine&&<fieldset disabled={disabled||busy}>
      <label>{t("Datenbanksystem","Engine")} <select value={engine} onChange={e=>setEngine(e.target.value)}>
        <option value="mariadb">MariaDB 11.4</option><option value="mysql">MySQL 8.4</option>
      </select></label>
      <button onClick={()=>run("create")}>{t("Datenbank erstellen","Create database")}</button>
    </fieldset>}
    {status?.engine&&<>
      <h4>{status.engine==="mysql"?"MySQL 8.4":"MariaDB 11.4"} · {status.unknown?t("Unbekannt","Unknown"):status.available?t("Bereit","Ready"):status.running?t("Nicht bereit","Unavailable"):t("Gestoppt","Stopped")}</h4>
      {status.size!=null&&<p>{t("Tabellen und Indizes","Tables and indexes")}: {(status.size/1048576).toFixed(2)} MiB</p>}
      <p>Host: <code>database:3306</code> · {t("Datenbank und Benutzer","Database and user")}: <code>game</code></p>
      <p>{t("Trage diese Daten in deinem Plugin ein. Das Passwort wird nach erneuter Anmeldung in die Zwischenablage kopiert.","Enter these settings in your plugin. Confirm your admin password to copy the database password.")}</p>
      <fieldset disabled={disabled||busy||status.unknown}>
        <button onClick={()=>run(status.running?"stop":"start")}>{status.running?t("Stoppen","Stop"):t("Starten","Start")}</button>
        <button disabled={!status.running} onClick={()=>run("restart")}>{t("Neu starten","Restart")}</button>
      </fieldset>
      <label>{t("Admin-Passwort","Admin password")} <input type="password" autoComplete="off" disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button disabled={busy||!password} onClick={()=>run("credentials")}>{t("Datenbankpasswort kopieren","Copy database password")}</button>
      <button disabled={disabled||busy||!password||!status.running} onClick={()=>run("rotate")}>{t("Passwort erneuern","Rotate password")}</button>
      <button className="danger" disabled={disabled||busy||!password} onClick={()=>run("delete")}>{t("Datenbank löschen","Delete database")}</button>
      {status.available&&<Tables path={path}/>}
      <h4>{t("SQL-Sicherungen","SQL backups")}</h4>
      <button disabled={busy||disabled||!status.available} onClick={()=>run("backup")}>{t("SQL-Sicherung erstellen","Create SQL backup")}</button>
      <p>{kind==="independent"?t("Spiel-Backups sind nach der Zuweisung verfügbar.","Game backups become available after assignment."):t("Erstelle eine Sicherung unter „Backups“. Für den SQL-Import Datenbank starten, Spiel stoppen und Admin-Passwort eingeben.","Create a backup under Backups. To import SQL, start the database, stop the game and enter your admin password.")}</p>
      {status.copies?.map(copy=><div key={copy.id}>
        {new Date(copy.at).toLocaleString()} · {copy.engine} · {copy.manual?t("Manuell","Manual"):t("Spiel","Game")}{" "}
        <a href={`/api/${path}/export?id=${copy.id}`} download>{t("SQL herunterladen","Download SQL")}</a>{" "}
        {copy.manual&&<button disabled={busy||disabled||!password} onClick={()=>run("drop-copy",copy.id)}>{t("Sicherung löschen","Delete backup")}</button>}
        <button disabled={busy||disabled||!password||!status.available||copy.engine!==status.engine} onClick={()=>run("restore",copy.id)}>{t("Nur SQL wiederherstellen","Restore SQL only")}</button>
      </div>)}
    </>}
  </section>;
}
