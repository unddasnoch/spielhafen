import {Switch} from "./ui.tsx";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";

type Status={engine:"mysql"|"mariadb"|null;oxmysql?:boolean;running?:boolean;available?:boolean;unknown?:boolean;size?:number|null;eventScheduler?:string;users?:{login:string;role:string}[];copies?:{id:string;engine:string;at:number;manual?:boolean;imported?:boolean}[]};
const t=(de:string,en:string)=>english?en:de;
export const databaseTitle=t("Datenbanken","Databases");
type Row=Status&{owner:string;name:string;server:string|null;kind:string;state:string};
const game=(r:Row)=>r.kind==="openmp"?"open.mp":r.kind==="minecraft"?"Minecraft":"FiveM";
export function DatabaseManager({locked}:{locked:boolean}){
  const [rows,setRows]=useState<Row[]>(),[selected,select]=useState(""),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[name,setName]=useState(""),[engine,setEngine]=useState("mariadb");
  const [target,setTarget]=useState(""),[password,setPassword]=useState("");
  const [revision,setRevision]=useState(0);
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
      <button className="quiet" disabled={busy} onClick={async()=>{await refresh();setRevision(n=>n+1);}}>{busy?t("Lädt …","Loading…"):t("Aktualisieren","Refresh")}</button>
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
          <DatabaseTab key={`${current.owner}:${revision}`} kind={current.kind} owner={current.owner} disabled={disabled||current.state!=="stopped"} changed={()=>refresh()}/>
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
function Tables({path,disabled,password,clear}:{path:string;disabled:boolean;password:string;clear:()=>void}){
  type Preview={tables:string[];table?:string;columns:string[];offset:number;more?:boolean;rows:(string|null)[][];primary:string;editable:string[]};
  const [edit,setEdit]=useState<{column:string;id:string;old:string|null;value:string;nullValue:boolean}>();
  const [preview,setPreview]=useState<Preview>(),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [filter,setFilter]=useState("");
  async function load(table?:string,offset=0){
    setBusy(true);setError("");setFilter("");setEdit(undefined);
    try{setPreview(await api(`${path}/tables${table?`?table=${encodeURIComponent(table)}&offset=${offset}`:""}`));}
    catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  async function save(){
    if(!edit||!preview||disabled||!password)return;
    setBusy(true);setError("");
    try{
      await api(path,{action:"edit",password,table:preview.table,column:edit.column,id:edit.id,old:edit.old,value:edit.nullValue?null:edit.value});
      await load(preview.table,preview.offset);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{clear();setBusy(false);}
  }
  return <div className="db-preview">
    <button disabled={busy} className="quiet" onClick={()=>preview?setPreview(undefined):load()}>{preview?t("Tabellen schließen","Close tables"):t("Tabellen ansehen","Browse tables")}</button>
    {error&&<p role="alert">{error}</p>}
    {preview&&<>
      <p>{t("Bis zu 50 Spalten und 256 Zeichen je Wert. Zum Bearbeiten eine markierte Zelle auswählen.","Up to 50 columns and 256 characters per value. Select a highlighted cell to edit it.")}</p>
      <select aria-label={t("Tabelle","Table")} value={preview.table??""} disabled={busy} onChange={e=>load(e.target.value)}>
        <option value="">{preview.tables.length?t("Tabelle auswählen","Select table"):t("Keine Tabellen","No tables")}</option>
        {preview.tables.map(name=><option key={name}>{name}</option>)}
      </select>
      {preview.table&&<>
        <input placeholder={t("Auf dieser Seite suchen","Search this page")} value={filter} onChange={e=>setFilter(e.target.value)}/>
        <div translate="no"><table>
          <thead><tr>{preview.columns?.map(name=><th key={name}>{name}</th>)}</tr></thead>
          <tbody>{preview.rows.filter(row=>row.join(" ").toLowerCase().includes(filter.toLowerCase())).map((row,i)=><tr key={i}>{row.map((cell,j)=>{
            const column=preview.columns[j],id=row[preview.columns.indexOf(preview.primary)];
            const canEdit=id!=null&&id.length<256&&preview.editable.includes(column)&&(cell?.length??0)<256;
            return <td key={j}>{canEdit?<button className="quiet" disabled={disabled||busy} onClick={()=>setEdit({column,id,old:cell,value:cell??"",nullValue:cell===null})}>{cell===null?<em>NULL</em>:cell||"∅"} ✎</button>:cell??<em>NULL</em>}</td>;
          })}</tr>)}</tbody>
        </table></div>
        <nav className="db-nav"><button disabled={busy||!preview.offset} onClick={()=>load(preview.table,preview.offset-25)}>←</button>
        <span> {1+preview.offset/25} </span>
        <button disabled={busy||!preview.more} onClick={()=>load(preview.table,preview.offset+25)}>→</button></nav>
        {edit&&<fieldset disabled={disabled||busy}>
          <legend translate="no">{preview.table} · {preview.primary} = {edit.id} · {edit.column}</legend>
          <textarea aria-label={edit.column} disabled={edit.nullValue} maxLength={2048} value={edit.value} onChange={e=>setEdit({...edit,value:e.target.value})}/>
          <label className="db-null"><Switch help={["Speichert NULL statt eines leeren Texts.","Stores NULL instead of empty text."]} checked={edit.nullValue} onChange={e=>setEdit({...edit,nullValue:e.target.checked})}/> NULL</label>
          <button disabled={!password} onClick={save}>{t("Wert speichern","Save value")}</button>
          <button className="quiet" onClick={()=>setEdit(undefined)}>{t("Abbrechen","Cancel")}</button>
        </fieldset>}
      </>}
    </>}
  </div>;
}
export function DatabaseTab({kind,owner,disabled,changed}:{kind:string;owner:string;disabled:boolean;changed?:()=>Promise<void>}){
  const path=`my-servers/${kind}/${owner}/database`;
  const [status,setStatus]=useState<Status>(),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [engine,setEngine]=useState("mariadb"),[password,setPassword]=useState(""),[message,setMessage]=useState("");
  const [login,setLogin]=useState(""),[role,setRole]=useState("read"),[file,setFile]=useState<File>();
  const [migration,setMigration]=useState("");
  const [section,setSection]=useState(0);
  const roles:Record<string,string>={read:t("Lesen","Read"),write:t("Lesen und Schreiben","Read and write"),schema:t("Daten und Tabellenstruktur","Data and schema")};
  async function run(action?:string,id?:string,mode="replace"){
    if(busy)return;
    const warning=action==="delete"?t("Datenbank mit allen Tabellen unwiderruflich löschen?","Permanently delete the database and all tables?"):
      action==="remove-user"?t(`Konto sh_${id} löschen?`,`Delete account sh_${id}?`):
      action==="user"?t(`Rechte für sh_${login} speichern? Bei der ersten Einrichtung startet die Datenbank kurz neu.`,`Save permissions for sh_${login}? Initial setup briefly restarts the database.`):
      action==="rotate"?t("Neues Passwort erzeugen? Plugin anschließend aktualisieren.","Generate a new password? Update your plugin afterwards."):
      action==="drop-copy"?t("SQL-Sicherung dauerhaft löschen?","Permanently delete this SQL backup?"):
      action==="event-scheduler"?(status?.eventScheduler==="ON"?
        t("Event-Scheduler ausschalten? Die Datenbank startet neu. Geplante Events pausieren.","Turn off the event scheduler? The database restarts and scheduled events pause."):
        t("Event-Scheduler einschalten? Die Datenbank startet neu. Aktivierte Events können danach nach ihrem Zeitplan laufen.","Turn on the event scheduler? The database restarts and enabled events may run on schedule.")):
      action==="migrate-schema"?t("Diese Anweisung kann Daten dauerhaft ändern oder löschen. Schließe schreibende Datenbank-Clients. Spielhafen prüft die Anweisung an einer Kopie und behält die Sicherung vor der Änderung. Jetzt prüfen und anwenden?","This statement can permanently change or delete data. Close clients that write to the database. Spielhafen validates the statement on a copy and keeps the pre-change backup. Validate and apply now?"):
      action==="restore"&&mode==="append"?t("Nur neue Tabellen ergänzen? Vorhandene Tabellen bleiben unverändert; bei Überschneidung wird abgebrochen.","Add new tables only? Existing tables stay unchanged; conflicts abort the import."):
      action==="restore"&&mode==="merge"?t("Fehlende Zeilen einfügen und fehlende Spalten ergänzen? Bestehende Werte bleiben unverändert; vorhandene Tabellen brauchen einen Primärschlüssel. Typänderungen oder Löschungen von Spalten erfolgen nicht. Vorher wird gesichert.","Add missing rows and columns? Existing values stay unchanged; existing tables need a primary key. Column types are not changed and columns are not dropped. A safety backup is created first."):
      action==="restore"?t("SQL-Sicherung wiederherstellen? Die Datenbankobjekte werden ersetzt. Aktivierte Events können bei laufendem Scheduler nach ihrem Zeitplan ausgeführt werden.","Restore the SQL backup? Database objects are replaced. Enabled events may run on schedule when the scheduler is on."):"";
    if(warning&&!await confirmDialog({tone:"danger",title:t("Datenbank","Database"),message:warning,confirmLabel:t("Bestätigen","Confirm"),cancelLabel:t("Abbrechen","Cancel")}))return;
    setBusy(true);setError("");setMessage("");
    let result:{imported?:{migratedColumns?:{table:string;column:string}[]}}|undefined;
    try{
      if(action==="credentials"||action==="user-password"){
        const result=await api(path,{action,password,login:id});
        await navigator.clipboard.writeText(result.password);
        setMessage(t("Passwort kopiert. Zwischenablage nach Gebrauch leeren.","Password copied. Clear your clipboard after use."));
      }else{
        if(action==="import"&&file){
          if(!file.size||file.size>64*1024*1024)throw Error(t("SQL-Datei bis 64 MiB auswählen.","Select a SQL file up to 64 MiB."));
          const ticket=await api(path,{action,password});
          await api(`${path}/import`,file,{"x-sql-upload":ticket.token});
          setMessage(t("Import geprüft. Bei der importierten Sicherung „Tabellen ergänzen“, „Zeilen zusammenführen“ oder „Alles ersetzen“ wählen.","Import validated. On the imported backup select Add tables, Merge rows or Replace all."));
        }else if(action==="migrate-schema"){
          try{await api(path,{action,password,sql:migration});}
          finally{await api(path).then(setStatus).catch(()=>{});}
          setMigration("");
          setMessage(t("Schemaänderung angewendet. Die Sicherung vor der Änderung steht unter SQL-Sicherungen bereit.","Schema change applied. The pre-change backup is available under SQL backups."));
        }else if(action==="event-scheduler")await api(path,{action,password,enabled:status?.eventScheduler!=="ON"});
        else if(action==="oxmysql")await api(path,{action,password,enabled:!status?.oxmysql});
        else if(action==="user"){await api(path,{action,password,login,role});setLogin("");}
        else if(action==="remove-user"){await api(path,{action,password,login:id});setLogin("");}
        else if(action)result=await api(path,action==="create"?{action,engine}:action==="delete"||action==="rotate"?{action,password}:action==="restore"?{action,id,password,mode}:action==="drop-copy"?{action,id,password}:{action});
        if(action==="rotate")setMessage(t("Passwort geändert. Kopiere es und aktualisiere dein Plugin.","Password changed. Copy it and update your plugin."));
        if(action==="restore"){
          const migrated=(result?.imported as {migratedColumns?:{table:string;column:string}[]}|undefined)?.migratedColumns;
          setMessage(mode==="append"?t("Neue Tabellen ergänzt. Vorhandene Tabellen blieben unverändert.","New tables added. Existing tables stayed unchanged."):
            mode==="merge"?(migrated?.length?t(`Neue Zeilen zusammengeführt; Spalten ergänzt: ${migrated.map(column=>`${column.table}.${column.column}`).join(", ")}. Vorhandene Werte blieben unverändert.`,`New rows merged; columns added: ${migrated.map(column=>`${column.table}.${column.column}`).join(", ")}. Existing values stayed unchanged.`):t("Neue Zeilen zusammengeführt. Vorhandene Werte blieben unverändert.","New rows merged. Existing values stayed unchanged.")):
            t("SQL-Sicherung wiederhergestellt. Views, Routinen, Trigger und Events wurden dabei mit ersetzt.","SQL backup restored. Views, routines, triggers and events were replaced as well."));
        }
        if(action==="delete")setSection(0);
        if(action&&changed)await changed();
        if(action!=="delete"||kind!=="independent")setStatus(await api(path));
      }
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);setPassword("");}
  }
  useEffect(()=>{void run();},[path]);
  return <section className="server-tab-panel db-panel" aria-busy={busy}>
    <h3>{t("Private Datenbank","Private database")}</h3>
    <p>{t("Privates Docker-Netz · 1 CPU · 1 GiB RAM. Neue Spiel-Backups sichern SQL separat im Panel. Datei-Downloads enthalten keinen SQL-Dump.","Private Docker network · 1 CPU · 1 GiB RAM. New game backups save SQL separately on the panel. File downloads exclude SQL dumps.")}</p>
    {disabled&&<p>{t("Spielserver vor Änderungen stoppen.","Stop the game server before making changes.")}</p>}
    {error&&<p role="alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    {!changed&&<button className="quiet" disabled={busy} onClick={()=>run()}>{t("Aktualisieren","Refresh")}</button>}
    {status&&!status.engine&&<fieldset disabled={disabled||busy}>
      <label>{t("Datenbanksystem","Engine")} <select value={engine} onChange={e=>setEngine(e.target.value)}>
        <option value="mariadb">MariaDB 11.4</option><option value="mysql">MySQL 8.4</option>
      </select></label>
      <button onClick={()=>run("create")}>{t("Datenbank erstellen","Create database")}</button>
    </fieldset>}
    {status?.engine&&<>
      <h4>{status.engine==="mysql"?"MySQL 8.4":"MariaDB 11.4"} · {status.unknown?t("Unbekannt","Unknown"):status.available?t("Bereit","Ready"):status.running?t("Nicht bereit","Unavailable"):t("Gestoppt","Stopped")}</h4>
      {status.size!=null&&<p>{t("Tabellen und Indizes","Tables and indexes")}: {(status.size/1048576).toFixed(2)} MiB</p>}
      <nav className="db-nav" aria-label={databaseTitle}>{[t("Verbindung","Connection"),t("Tabellen","Tables"),t("Benutzer","Users"),t("Sicherungen & Import","Backups & import")].map((text,index)=>
        <button key={index} disabled={busy} aria-pressed={section===index} className={index===section?"current":"quiet"} onClick={()=>{setSection(index);setPassword("");setMessage("");setError("");setFile(undefined);}}>{text}</button>)}</nav>
      {section===0&&<>
      <p>Host: <code>database:3306</code> · {t("Datenbank und Benutzer","Database and user")}: <code>game</code></p>
      <p>{t("Trage diese Daten in deinem Plugin ein. Das Passwort wird nach erneuter Anmeldung in die Zwischenablage kopiert.","Enter these settings in your plugin. Confirm your admin password to copy the database password.")}</p>
      <fieldset disabled={disabled||busy||status.unknown}>
        <button onClick={()=>run(status.running?"stop":"start")}>{status.running?t("Stoppen","Stop"):t("Starten","Start")}</button>
        <button disabled={!status.running} onClick={()=>run("restart")}>{t("Neu starten","Restart")}</button>
      </fieldset>
      </>}
      <label>{t("Admin-Passwort","Admin password")} <input type="password" autoComplete="off" disabled={busy} value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <small>{t("Für geschützte Aktionen erforderlich. Nach jeder Aktion wird das Feld geleert.","Required for protected actions. Cleared after each action.")}</small>
      {section===0&&<>
      <button disabled={busy||!password} onClick={()=>run("credentials")}>{t("Datenbankpasswort kopieren","Copy database password")}</button>
      {kind==="fivem"&&<>
        <p>{t("oxmysql: Beim Start Zugangsdaten in der temporären server.cfg bereitstellen. Nur bei vertrauenswürdigen Server-Ressourcen aktivieren.","oxmysql: Supply credentials in the temporary server.cfg at startup. Enable only for trusted server resources.")}</p>
        <button disabled={disabled||busy||!password} onClick={()=>run("oxmysql")}>{status.oxmysql?t("oxmysql trennen","Disconnect oxmysql"):t("oxmysql verbinden","Connect oxmysql")}</button>
      </>}
      <button disabled={disabled||busy||!password||!status.running} onClick={()=>run("rotate")}>{t("Passwort erneuern","Rotate password")}</button>
      <button className="danger" disabled={disabled||busy||!password} onClick={()=>run("delete")}>{t("Datenbank löschen","Delete database")}</button>
      </>}
      {section!==0&&!status.available&&<p>{t("Datenbank unter „Verbindung“ starten.","Start the database under Connection.")}</p>}
      {section===1&&status.available&&<Tables path={path} disabled={disabled||busy} password={password} clear={()=>setPassword("")}/>}
      {section===2&&<div className="db-users">
        <h4>{t("SQL-Benutzer und Rechte","SQL users and permissions")} · {status.users?.length??0}</h4>
        <p>{t("Zusätzliche Konten gelten nur für game. Strukturrechte erlauben auch das Löschen von Tabellen. Nach Rechteänderungen bestehende Sitzungen durch einen Neustart beenden.","Additional accounts apply only to game. Schema access includes dropping tables. Restart after permission changes to end existing sessions.")}</p>
        {status.users?.map(user=><div key={user.login}>
          <strong translate="no">sh_{user.login}</strong> · {roles[user.role]}
          <button className="quiet" onClick={()=>{setLogin(user.login);setRole(user.role);}}>{t("Bearbeiten","Edit")}</button>
          <button disabled={busy||disabled||!password} onClick={()=>run("user-password",user.login)}>{t("Passwort kopieren","Copy password")}</button>
          <button className="danger" disabled={busy||disabled||!password} onClick={()=>run("remove-user",user.login)}>{t("Entfernen","Remove")}</button>
        </div>)}
        <fieldset disabled={busy||disabled||!status.available}>
          <label>{t("Benutzername","Username")} · sh_{login}<input placeholder="reader" value={login} maxLength={24} onChange={e=>setLogin(e.target.value)}/></label>
          <small>{t("2–24 Zeichen: a–z, 0–9 und _. Mit Buchstabe beginnen.","2–24 characters: a–z, 0–9 and _. Start with a letter.")}</small>
          <select aria-label={t("Rechte","Permissions")} value={role} onChange={e=>setRole(e.target.value)}>{Object.entries(roles).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
          <button disabled={!password||!/^[a-z][a-z0-9_]{1,23}$/.test(login)} onClick={()=>run("user")}>{status.users?.some(u=>u.login===login)?t("Rechte speichern","Save permissions"):t("Benutzer erstellen","Create user")}</button>
        </fieldset>
      </div>}
      {section===3&&<>
      <h4>{t("SQL-Sicherungen","SQL backups")}</h4>
      {status.eventScheduler&&<div className="row">
        <p>{t("SQL-Event-Scheduler","SQL event scheduler")} · {status.eventScheduler}</p>
        <button type="button" className="quiet" disabled={busy||disabled||!status.available||!password} onClick={()=>run("event-scheduler")}>
          {status.eventScheduler==="ON"?t("Scheduler ausschalten","Turn scheduler off"):t("Scheduler einschalten","Turn scheduler on")}
        </button>
      </div>}
      <button disabled={busy||disabled||!status.available} onClick={()=>run("backup")}>{t("SQL-Sicherung erstellen","Create SQL backup")}</button>
      <fieldset disabled={busy||disabled||!status.available}>
        <legend>{t("SQL-Datei importieren","Import SQL file")}</legend>
        <p>{t("Nur vertrauenswürdige SQL-Dateien bis 64 MiB für game. Tabellen, Views, Routinen, Trigger und Events werden ohne aktiven Scheduler geprüft. Für Dateien mit SQL-Objekten außer Tabellen „Alles ersetzen“ wählen.","Use trusted SQL files up to 64 MiB for game. Tables, views, routines, triggers and events are checked with the scheduler disabled. For files with SQL objects beyond tables, select Replace all.")}</p>
        <FilePicker title="SQL · 64 MiB" accept=".sql" file={file??null} onSelect={setFile}/>
        <button disabled={!file||!password} onClick={()=>run("import")}>{t("Datei prüfen und importieren","Validate and import")}</button>
      </fieldset>
      <details>
        <summary>{t("Schema gezielt ändern","Apply a schema change")}</summary>
        <fieldset disabled={busy||disabled||!status.available}>
          <p>{t("Eine ALTER-TABLE-Anweisung für eine InnoDB-Tabelle eingeben. Damit kannst du Spaltentypen sowie Spalten, Indizes und Fremdschlüssel ändern. Schreibende Clients vor der Änderung trennen.","Enter one ALTER TABLE statement for an InnoDB table. Use it to change column types, columns, indexes and foreign keys. Disconnect clients that write to the database before applying.")}</p>
          <label>ALTER TABLE<textarea maxLength={16000} spellCheck={false} value={migration} onChange={event=>setMigration(event.target.value)} placeholder="ALTER TABLE players MODIFY COLUMN score BIGINT"/></label>
          <button type="button" className="danger" disabled={!migration.trim()||!password} onClick={()=>run("migrate-schema")}>{t("Schemaänderung prüfen und anwenden","Validate and apply schema change")}</button>
        </fieldset>
      </details>
      <p>{kind==="independent"?t("Spiel-Backups sind nach der Zuweisung verfügbar.","Game backups become available after assignment."):t("Erstelle eine Sicherung unter „Backups“. Für den SQL-Import Datenbank starten, Spiel stoppen und Admin-Passwort eingeben.","Create a backup under Backups. To import SQL, start the database, stop the game and enter your admin password.")}</p>
      {status.copies?.map(copy=><div key={copy.id}>
        {new Date(copy.at).toLocaleString()} · {copy.engine} · {copy.imported?t("Importiert","Imported"):copy.manual?t("Manuell","Manual"):t("Spiel","Game")}{" "}
        <a href={`/api/${path}/export?id=${copy.id}`} download>{t("SQL herunterladen","Download SQL")}</a>{" "}
        {copy.manual&&<button disabled={busy||disabled||!password} onClick={()=>run("drop-copy",copy.id)}>{t("Sicherung löschen","Delete backup")}</button>}
        {copy.manual?<div className="db-modes">
          <small>{t("Importieren:","Import:")}</small>
          <button disabled={busy||disabled||!password||!status.available||copy.engine!==status.engine} onClick={()=>run("restore",copy.id,"append")}>{t("Tabellen ergänzen","Add tables")}</button>
          <button disabled={busy||disabled||!password||!status.available||copy.engine!==status.engine} onClick={()=>run("restore",copy.id,"merge")}>{t("Zeilen zusammenführen","Merge rows")}</button>
          <button disabled={busy||disabled||!password||!status.available||copy.engine!==status.engine} onClick={()=>run("restore",copy.id,"replace")}>{t("Alles ersetzen","Replace all")}</button>
        </div>:<button disabled={busy||disabled||!password||!status.available||copy.engine!==status.engine} onClick={()=>run("restore",copy.id,"replace")}>{t("Nur SQL wiederherstellen","Restore SQL only")}</button>}
      </div>)}
      </>}
    </>}
  </section>;
}
import {FilePicker} from "./file-picker.tsx";
