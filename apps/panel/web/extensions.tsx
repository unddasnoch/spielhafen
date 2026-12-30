import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";
import {DatabaseTab} from "./database.tsx";
import type {ExtensionReport} from "../../../packages/docker/extensions.ts";

type Plan=ExtensionReport&{missing:string[];enabled:string[];dbEngine:string|null;conflicts:string[]|null};
type LibraryEntry={id:string;description:{de:string;en:string};provides:string[];dependencies:string[];installed:boolean;installedVersion:string|null;latestVersion:string|null;size:number|null;updateAvailable:boolean;error:string|null};
const t=(de:string,en:string)=>english?en:de;
const notes:Record<string,string>={
  manifest:t("Pro ZIP ist genau eine FiveM-Ressource mit Manifest erforderlich.","Use one FiveM resource with a manifest per ZIP."),
  name:t("Ressourcenname ungültig. Bitte einfachen Ordnernamen verwenden.","Use a simple resource folder name."),
  game:t("Diese Ressource ist für ein anderes Spiel vorgesehen.","This resource targets another game."),
  scripts:t("Installationsskripte oder Programme erkannt. Die Prüfung führt nichts aus.","Installer scripts or programs detected. Analysis runs no code."),
  sensitive:t("Mögliche Schlüssel- oder Konfigurationsdateien enthalten. Paket vor Installation prüfen.","Potential credentials or server configuration detected. Review the package."),
  excluded:t("Nicht unterstützte Dateien werden übersprungen.","Unsupported files will be skipped."),
  windows:t("Windows-DLLs funktionieren unter Linux nicht und werden übersprungen.","Windows DLLs cannot run on Linux and will be skipped."),
  "omp-config":t("Das Paket ersetzt die Startkonfiguration und kann gleichnamige Dateien überschreiben.","The package replaces startup settings and may overwrite matching files."),
  "omp-package":t("Gamemode, config.json oder Linux-Plugins nicht kompatibel. Paketstruktur prüfen.","Check gamemode, config.json, Linux plugins and package layout."),
  plugin:t("Kein gültiges Bukkit- oder Paper-Plugin mit Hauptklasse erkannt.","No valid Bukkit or Paper plugin with a main class detected."),
  layout:t("Manifest im ZIP-Hauptordner zusammen mit weiteren Ressourcen wird nicht unterstützt. Jede Ressource in einen eigenen Ordner legen.","A manifest at the archive root together with other resources is unsupported. Put each resource in its own folder."),
  nested:t("Eine Ressource enthält eine weitere Ressource. Verschachtelte Ressourcenordner werden nicht installiert.","One resource contains another resource. Nested resource folders are not installed."),
  duplicate:t("Mehrere Ressourcen tragen denselben Namen. Ordnernamen eindeutig machen.","Multiple resources share the same name. Use unique folder names."),
  cycle:t("Ressourcen verweisen wechselseitig aufeinander. Abhängigkeiten prüfen.","Resources depend on each other in a cycle. Check dependencies."),
  framework:t("Erforderliches Plugin-Framework (Oxide/uMod 2.0 bei Rust, Metamod + CounterStrikeSharp bei CS2 oder TShock bei Terraria) wurde im Servervolume nicht gefunden. Zuerst das Framework installieren bzw. das passende Serverprofil starten.",
    "Required plugin framework (Oxide/uMod 2.0 for Rust, Metamod + CounterStrikeSharp for CS2 or TShock for Terraria) was not found in the server volume. Install the framework or start the matching server profile first."),
  "tshock-plugin":t("Keine gültige TShock-Plugin-Datei (.dll) erkannt.","No valid TShock plugin file (.dll) detected."),
  "tshock-core":t("TShockAPI.dll ist Teil des TShock-Kerns und darf nicht als Plugin hochgeladen werden.","TShockAPI.dll is part of the TShock core and cannot be uploaded as a plugin."),
  "rust-plugin":t("Keine gültige Rust-Oxide/Carbon-Plugin-Quelldatei (.cs) erkannt.","No valid Rust Oxide/Carbon plugin source file (.cs) detected."),
  "css-layout":t("CS2-Plugin muss als Ordner mit gleichnamiger DLL unter plugins/<Name>/<Name>.dll vorliegen (auch im addons/counterstrikesharp-Layout).",
    "CS2 plugin must be a folder with a matching DLL at plugins/<Name>/<Name>.dll (or inside the addons/counterstrikesharp layout)."),
  "css-extras":t("configs, shared oder gamedata werden nicht automatisch kopiert; vorhandene Einstellungen bleiben unangetastet. Benötigte Shared-Bibliotheken bei Bedarf separat installieren.",
    "configs, shared or gamedata are not copied automatically; existing settings stay untouched. Install required shared libraries separately if needed."),
  exists:t("Bereits vorhanden. Automatisches Überschreiben gesperrt.","Already present. Automatic overwrite blocked."),
  dependencies:t("Erforderliche Abhängigkeiten fehlen oder sind nicht in der Startliste.","Required dependencies are missing or absent from the startup list."),
  loader:t("Dieser Import unterstützt Paper und Purpur. Für Mods den Mods-Reiter verwenden.","This import supports Paper and Purpur. Use Mods for other loaders."),
  filenames:t("Vorhandene Plugins anhand der JAR-Namen geschätzt. Versionen separat prüfen.","Existing plugins inferred from JAR names. Check versions separately."),
  large:t("FiveM-Installation bis 32 MiB entpackt.","FiveM installation supports up to 32 MiB uncompressed.")
};
export function Extensions({kind,owner,disabled}:{kind:string;owner:string;disabled:boolean}){
  const [file,setFile]=useState<File>(),[plan,setPlan]=useState<Plan>(),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[message,setMessage]=useState(""),[password,setPassword]=useState("");
  const [revision,setRevision]=useState(0);
  const [library,setLibrary]=useState<LibraryEntry[]>(),[libraryError,setLibraryError]=useState(""),[libraryBusy,setLibraryBusy]=useState(false);
  const path=`my-servers/${kind}/${owner}`,accept=kind==="minecraft"?".jar":kind==="openmp"?".zip,.amx":kind==="rust"?".cs,.zip":kind==="terraria"?".dll,.zip":".zip";
  const label=kind==="minecraft"?"Paper / Purpur":kind==="fivem"?"FiveM":kind==="openmp"?"open.mp":kind==="rust"?"Rust · Oxide/uMod":kind==="terraria"?"Terraria TShock":"Counter-Strike 2 · CounterStrikeSharp";
  async function loadLibrary(){
    if(kind!=="fivem")return;
    setLibraryBusy(true);setLibraryError("");
    try{setLibrary((await api(`${path}/extensions/library`)).items);}
    catch(e){setLibraryError(e instanceof Error?e.message:String(e));}
    finally{setLibraryBusy(false);}
  }
  useEffect(()=>{void loadLibrary();},[kind,owner]);
  async function libraryAction(action:"install"|"update"|"dependency",id?:string,names?:string[]){
    if(busy||libraryBusy||disabled)return;
    const title=t("Bibliothek","Library");
    const text=action==="install"?t("Ressource aus der offiziellen Bibliothek installieren? Fehlende Bibliotheks-Abhängigkeiten werden mitinstalliert. Vorher wird ein Backup erstellt.",
        "Install this resource from the official library? Missing library dependencies will be installed too. A backup is created first."):
      action==="update"?t("Ressource auf die neueste Version aktualisieren? Vorhandene Dateien werden ersetzt; Einstellungen im Servervolume können sich ändern. Vorher wird ein Backup erstellt.",
        "Update the resource to the latest version? Existing files will be replaced; settings in the server volume may change. A backup is created first."):
      t("Fehlende Abhängigkeiten aus der Bibliothek installieren? Danach wird das Paket erneut geprüft.","Install missing dependencies from the library? The package will be checked again.");
    if(!await confirmDialog({tone:"warning",title,message:text,confirmLabel:t("Installieren","Install"),cancelLabel:t("Abbrechen","Cancel")}))return;
    setLibraryBusy(true);setError("");setMessage("");
    try{
      const body=action==="dependency"?{action,names}:{action,id};
      const result=await api(`${path}/extensions/library`,body);
      if(file&&action==="dependency")setPlan(await api(`${path}/extensions?name=${encodeURIComponent(file.name)}`,file));
      setMessage(t("Bibliothek aktualisiert: ","Library updated: ")+(result.installed??[]).map((entry:{id:string;version:string})=>`${entry.id} ${entry.version}`).join(", "));
      await loadLibrary();
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setLibraryBusy(false);}
  }
  const working=busy||libraryBusy;
  const resolveMissing=(name:string)=>library?.find(item=>item.id.toLowerCase()===name.toLowerCase()||item.provides.some(provided=>provided.toLowerCase()===name.toLowerCase()));
  const missingUnresolved=plan?.missing.filter(name=>!resolveMissing(name))??[];
  async function submit(action:"scan"|"install"|"sql",index=0){
    if(!file||busy||libraryBusy||disabled)return;
    if(action==="install"&&!await confirmDialog({tone:"warning",title:t("Erweiterung installieren?","Install extension?"),
      message:file.name,detail:t("Nur vertrauenswürdige Pakete verwenden. Vorher wird ein Backup erstellt. Beim nächsten Spielstart läuft der enthaltene Code. SQL bleibt unverändert.",
        "Use trusted packages only. A backup will be created first. Code runs on the next game start. SQL remains unchanged."),
      confirmLabel:t("Installieren","Install"),cancelLabel:t("Abbrechen","Cancel")}))return;
    setBusy(true);setError("");setMessage("");
    try{
      if(file.size>64*1024*1024)throw Error(t("Maximal 64 MiB.","Maximum 64 MiB."));
      if(action==="sql"&&plan){
        const {token}=await api(`${path}/database`,{action:"import",password});
        await api(`${path}/database/import`,file,{"x-sql-upload":token,"x-extension-hash":plan.hash,"x-sql-index":String(index)});
        setRevision(n=>n+1);
        setMessage(t("SQL als Sicherung vorbereitet. Unter Datenbank → Sicherungen & Import ergänzen, zusammenführen oder ersetzen.","SQL staged as a backup. Review under Database → Backups & import to add tables, merge rows or replace all."));
      }else{
        const url=`${path}/extensions?name=${encodeURIComponent(file.name)}`;
        if(action==="scan")setPlan(await api(url,file));
        else if(plan){
          await api(`${url}&install=${plan.hash}`,file);
          setPlan(undefined);
          setMessage(t("Backup erstellt und Erweiterung installiert. Der Server bleibt gestoppt.","Backup created and extension installed. The server remains stopped.")+
            (plan.resources?.some(resource=>resource.name==="oxmysql")?t(" Unter Datenbank → Verbindung kannst du oxmysql verbinden."," Enable oxmysql under Database → Connection."):""));
        }
      }
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);setPassword("");}
  }
  return <section className="server-tab-panel extension-panel">
    <h3>{t("Erweiterungen","Extensions")}</h3>
    <p>{t("Paket vor der Installation auf Struktur und erkennbare Abhängigkeiten prüfen. Die Analyse führt keinen Code aus und ist kein Virenscan.",
      "Review package structure and detectable dependencies before installing. Analysis runs no code and is not a malware scan.")}</p>
    {disabled&&<p>{t("Für die Prüfung den Server stoppen und laufende Vorgänge abwarten.","Stop the game and wait for active tasks before scanning.")}</p>}
    <FilePicker title={`${label} · 64 MiB`} accept={accept} file={file??null} disabled={disabled||working} onSelect={next=>{setFile(next);setPlan(undefined);setError("");setMessage("");setPassword("");}}/>
    <button disabled={working||disabled||!file} onClick={()=>submit("scan")}>{t("Paket prüfen","Analyze package")}</button>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    {plan&&<>
      <div className="db-summary"><strong translate="no">{plan.resources?.length?plan.resources.map(resource=>resource.name).join(" + "):plan.resource??plan.plugin??plan.mode??file?.name}</strong>
        <span>{plan.count} {t("Dateien","files")} · {(plan.size/1048576).toFixed(2)} MiB</span>
        <span>{plan.dbEngine??t("Keine Datenbank verbunden","No database assigned")}</span></div>
      {plan.items.length>0&&<p translate="no">{plan.items.join(" · ")}</p>}
      {(plan.resources?.length??0)>1&&<ul className="db-summary">{plan.resources!.map(resource=><li key={resource.name}>
        <strong translate="no">{resource.name}</strong> · {resource.files} {resource.files===1?t("Datei","file"):t("Dateien","files")}{resource.dependencies.length?<> · <span translate="no">{resource.dependencies.join(", ")}</span></>:null}
      </li>)}</ul>}
      {plan.dependencies.length>0&&<p>{t("Deklariert","Declared")}: <span translate="no">{plan.dependencies.join(", ")}</span></p>}
      {plan.optional.length>0&&<p>Optional: <span translate="no">{plan.optional.join(", ")}</span></p>}
      {plan.missing.length>0&&<p role="alert">{t("Nicht gefunden","Not detected")}: <span translate="no">{plan.missing.join(", ")}</span></p>}
      {plan.missing.length>0&&missingUnresolved.length===0&&<button disabled={working||disabled} onClick={()=>libraryAction("dependency",undefined,plan.missing)}>
        {t("Fehlende Abhängigkeiten aus Bibliothek installieren","Install missing dependencies from library")} ({plan.missing.join(", ")})
      </button>}
      {plan.order?.length?<p>{t("Geplante Startfolge","Planned startup order")}: <span translate="no">{[...plan.enabled,...plan.order].join(" → ")}</span></p>:null}
      {plan.warnings.map(code=><p key={code}>⚠ {notes[code]}</p>)}
      {plan.blocked.map(code=><p key={code} role="alert">{notes[code]}</p>)}
      {plan.database&&<details>
        <summary>{t("Datenbank und SQL prüfen","Review database and SQL")} · {plan.sql.length}</summary>
        <p>{t("SQL wird separat vorbereitet. Danach neue Tabellen ergänzen, vorhandene Zeilen ohne Überschreiben zusammenführen oder alles ersetzen. Für oxmysql ist eine automatische Verbindung verfügbar.",
          "SQL is staged separately. Then add new tables, merge rows without overwriting existing ones, or replace everything. Automatic connection is available for oxmysql.")}</p>
        {plan.sql.length>0&&<p>{plan.conflicts?t("Erkannte Tabellenüberschneidungen","Detected table overlaps")+": "+(plan.conflicts.join(", ")||"–"):t("Tabellenabgleich nicht verfügbar.","Table comparison unavailable.")}</p>}
        {plan.sql.length>0&&<label>{t("Admin-Passwort für SQL-Prüfung","Admin password for SQL validation")}<input type="password" autoComplete="off" value={password} onChange={e=>setPassword(e.target.value)}/></label>}
        {plan.sql.map((sql,i)=><div key={sql.path}>
          <strong translate="no">{sql.path}</strong> · <span translate="no">{sql.tables.join(", ")}</span>
          {sql.destructive&&<p role="alert">{t("Ändernde Befehle erkannt oder SQL nur teilweise geprüft.","Potential destructive statements or partial scan.")}</p>}
          <button disabled={working||disabled||!password} onClick={()=>submit("sql",i)}>{t("Als SQL-Sicherung prüfen","Validate as SQL backup")}</button>
        </div>)}
        <DatabaseTab key={revision} kind={kind} owner={owner} disabled={disabled||working} changed={async()=>{
          if(file)setPlan(await api(`${path}/extensions?name=${encodeURIComponent(file.name)}`,file));
        }}/>
      </details>}
      <button disabled={disabled||working||!!plan.blocked.length} onClick={()=>submit("install")}>{t("Sichern und installieren","Back up and install")}</button>
    </>}
    {kind==="fivem"&&<section className="extension-library">
      <h4>{t("Offizielle Bibliothek","Official library")}</h4>
      <p>{t("Quellen: offizielle GitHub-Releases von Overextended. Downloads werden per SHA-256 geprüft und vor Installationsänderungen gesichert.",
        "Sources: official Overextended GitHub releases. Downloads are verified with SHA-256 and backed up before installation changes.")}</p>
      {libraryError&&<p role="alert">{libraryError}</p>}
      <button className="quiet" disabled={libraryBusy} onClick={()=>loadLibrary()}>{libraryBusy?t("Lädt …","Loading…"):t("Bibliothek aktualisieren","Refresh library")}</button>
      {!library&&!libraryError&&<p>{t("Bibliothek wird geladen …","Loading library …")}</p>}
      {library?.map(item=><div key={item.id} className="library-item">
        <div className="db-summary"><strong translate="no">{item.id}</strong>
          <span>{item.installed?<>{t("Installiert","Installed")}: {item.installedVersion??t("Version unbekannt","version unknown")}</>:t("Nicht installiert","Not installed")}</span>
          {item.latestVersion&&<span>{t("Neueste","Latest")}: {item.latestVersion}</span>}
        </div>
        <p>{item.description[english?"en":"de"]}</p>
        <small>{t("Abhängigkeiten","Dependencies")}: <span translate="no">{item.dependencies.length?item.dependencies.join(", "):"–"}</span>{item.size?` · ${(item.size/1048576).toFixed(2)} MiB`:""}</small>
        {item.error&&<p role="alert">{item.error}</p>}
        {!item.installed&&<button disabled={working||disabled||!item.latestVersion||!!item.error} onClick={()=>libraryAction("install",item.id)}>{t("Installieren","Install")}</button>}
        {item.installed&&item.updateAvailable&&<button disabled={working||disabled||!!item.error} onClick={()=>libraryAction("update",item.id)}>{t("Auf neueste Version aktualisieren","Update to latest version")}</button>}
      </div>)}
    </section>}
  </section>;
}
import {FilePicker} from "./file-picker.tsx";
