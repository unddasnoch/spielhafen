import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";

type Status={engine:"mysql"|"mariadb"|null;running?:boolean;available?:boolean;unknown?:boolean;size?:number|null;copies?:{id:string;engine:string;at:number}[]};
const t=(de:string,en:string)=>english?en:de;
export function DatabaseTab({kind,owner,disabled}:{kind:string;owner:string;disabled:boolean}){
  const path=`my-servers/${kind}/${owner}/database`;
  const [status,setStatus]=useState<Status>(),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [engine,setEngine]=useState("mariadb"),[password,setPassword]=useState(""),[message,setMessage]=useState("");
  async function run(action?:string,id?:string){
    if(busy)return;
    const warning=action==="delete"?t("Datenbank mit allen Tabellen unwiderruflich löschen?","Permanently delete the database and all tables?"):
      action==="rotate"?t("Neues Passwort erzeugen? Plugin anschließend aktualisieren.","Generate a new password? Update your plugin afterwards."):
      action==="restore"?t("Nur die Datenbank überschreiben? Spielstand bleibt unverändert.","Overwrite only the database? Game files will stay unchanged."):"";
    if(warning&&!await confirmDialog({tone:"danger",title:t("Datenbank","Database"),message:warning,confirmLabel:t("Bestätigen","Confirm"),cancelLabel:t("Abbrechen","Cancel")}))return;
    setBusy(true);setError("");setMessage("");
    try{
      if(action==="credentials"){
        const result=await api(path,{action,password});
        await navigator.clipboard.writeText(result.password);
        setMessage(t("Passwort kopiert. Zwischenablage nach Gebrauch leeren.","Password copied. Clear your clipboard after use."));
      }else{
        if(action)await api(path,action==="create"?{action,engine}:action==="delete"||action==="rotate"?{action,password}:action==="restore"?{action,id,password}:{action});
        if(action==="rotate")setMessage(t("Passwort geändert. Kopiere es und aktualisiere dein Plugin.","Password changed. Copy it and update your plugin."));
        setStatus(await api(path));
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
      <h4>{t("SQL-Sicherungen","SQL backups")}</h4>
      <p>{t("Erstelle eine Sicherung unter „Backups“. Für den SQL-Import Datenbank starten, Spiel stoppen und Admin-Passwort eingeben.","Create a backup under Backups. To import SQL, start the database, stop the game and enter your admin password.")}</p>
      {status.copies?.map(copy=><div key={copy.id}>
        {new Date(copy.at).toLocaleString()} · {copy.engine}{" "}
        <button disabled={busy||disabled||!password||!status.available||copy.engine!==status.engine} onClick={()=>run("restore",copy.id)}>{t("Nur SQL wiederherstellen","Restore SQL only")}</button>
      </div>)}
    </>}
  </section>;
}
