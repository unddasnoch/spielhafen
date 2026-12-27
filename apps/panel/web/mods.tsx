import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {ActionBar,EmptyState,SettingCard,TabHeader} from "./ui.tsx";
import {toast} from "./toast.tsx";
import {FilePicker} from "./file-picker.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";

type Run=(fn:()=>Promise<void>)=>Promise<void>;
type Entry={name:string;title:string;version?:string;size?:number;enabled?:boolean|null;kind?:string;description?:string;detail?:string;url?:string};
type Overview={mode:string;label:string;directory:string;entries:Entry[];canUpload:boolean;canToggle:boolean;accept:string;uploadLabel:string;note:string;portalUrl?:string;canAddId?:boolean;idLabel?:string;idPlaceholder?:string};
const sizeText=(n?:number)=>n===undefined||n===0?"":n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KiB`:`${(n/1048576).toFixed(1)} MiB`;

export function ModsTab({kind,owner,state,locked,run}:{kind:string;owner:string;state:"running"|"stopped"|"unknown";locked:boolean;run:Run}){
  const [overview,setOverview]=useState<Overview>();
  const [error,setError]=useState("");
  const [uploading,setUploading]=useState(false);
  const [addingId,setAddingId]=useState(false);
  const [idError,setIdError]=useState("");
  const route=`my-servers/${kind}/${owner}/mods`;
  async function refresh(){
    try{setOverview(await api(route));setError("");}
    catch(e){setError(e instanceof Error?e.message:"Mod-Liste konnte nicht geladen werden.");}
  }
  useEffect(()=>{void refresh();},[kind,owner]);
  const editable=state==="stopped"&&!locked;
  async function upload(file:File){
    if(!editable||uploading)return;
    if(file.size>134217728){setError("Datei zu groß. Maximal 128 MiB pro Mod-Datei.");return;}
    setUploading(true);setError("");
    try{
      await run(async()=>{
        const result=await api(`${route}?action=add&filename=${encodeURIComponent(file.name)}`,file);
        setOverview(result.overview);
        const warnings:string[]=Array.isArray(result.warnings)?result.warnings:[];
        const title=result.title??result.name??file.name;
        const parts=result.packs?`${result.packs.length} Pack${result.packs.length===1?"":"s"} installiert`:"installiert";
        toast(`${title}: ${parts}${warnings.length?` · ${warnings.length} Hinweis${warnings.length===1?"":"e"}`:""}`);
        for(const warning of warnings)toast(warning);
      });
    }finally{setUploading(false);}
  }
  async function addId(form:HTMLFormElement){
    if(!editable||addingId)return;
    const id=String(new FormData(form).get("modId")??"").trim();
    if(!/^[1-9][0-9]{0,11}$/.test(id)){setIdError("Bitte nur die Zahlen-ID eingeben (ohne Leerzeichen oder URL).");return;}
    setIdError("");setAddingId(true);
    try{
      await run(async()=>{
        const result=await api(`${route}?action=add-id`,{id});
        setOverview(result.overview);
        form.reset();
        toast(english?`Mod ${id} added`:`Mod ${id} hinzugefügt`);
      });
    }finally{setAddingId(false);}
  }
  async function toggle(entry:Entry){
    if(!editable||entry.enabled===null||entry.enabled===undefined)return;
    await run(async()=>{
      const result=await api(`${route}?action=toggle&name=${encodeURIComponent(entry.name)}&enabled=${entry.enabled?"false":"true"}`,{});
      setOverview(result.overview);
      toast(`${entry.title}: ${entry.enabled?"deaktiviert":"aktiviert"}`);
    });
  }
  async function remove(entry:Entry){
    if(!editable)return;
    const ok=await confirmDialog({
      tone:"danger",title:english?"Remove mod?":"Mod entfernen?",
      message:english?<>Permanently remove <strong translate="no">{entry.title}</strong> from this server?</>:<>Möchtest du <strong translate="no">{entry.title}</strong> endgültig vom Server entfernen?</>,
      detail:overview?.canAddId
        ?(english?"The ID is removed from the server configuration. Mod files already downloaded stay in the server volume.":"Die ID wird aus der Serverkonfiguration entfernt. Bereits heruntergeladene Mod-Dateien bleiben im Servervolume.")
        :(english?"The file is removed from the server volume.":"Die Datei wird aus dem Servervolume entfernt."),
      confirmLabel:english?"Remove":"Entfernen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{
      const result=await api(`${route}?action=remove&name=${encodeURIComponent(entry.name)}`,{});
      setOverview(result.overview);
      toast(english?`${entry.title} removed`:`${entry.title} entfernt`);
    });
  }
  return <section className="server-tab-panel">
    <TabHeader title={overview?.label??"Mods"} description={overview?.note??"Mods dieses Servers verwalten."} aside={
      overview?.portalUrl?<a className="button-link quiet" href={overview.portalUrl} target="_blank" rel="noreferrer">Mod-Portal öffnen ↗</a>:undefined
    }/>
    {error&&<p role="alert">{error}</p>}
    {state==="unknown"&&<p role="status">Serverstatus unbekannt; Mod-Änderungen sind gesperrt.</p>}
    {state==="running"&&<div className="inline-notice"><div><strong>Server läuft</strong><p>Mods können nur bei gestopptem Server hinzugefügt, entfernt oder umgeschaltet werden. Zum Verwalten den Server oben stoppen – die Liste bleibt sichtbar.</p></div></div>}
    {overview&&<>
      {overview.canUpload&&<SettingCard title="Mod hinzufügen" description={`${overview.uploadLabel} · maximal 128 MiB pro Datei. Nur vertrauenswürdige Dateien aus offiziellen Quellen verwenden.`}>
        <FilePicker accept={overview.accept} disabled={!editable||uploading} title={uploading?"Wird hochgeladen und geprüft …":"Mod-Datei auswählen"} hint={`${overview.uploadLabel} · hier ablegen oder auswählen`} onSelect={file=>void upload(file)}/>
        {overview.directory&&<p className="setting-note">Ablage im Servervolume: <code>{overview.directory}</code></p>}
      </SettingCard>}
      {overview.canAddId&&<SettingCard title="Mod per ID hinzufügen" description="Die ID wird gespeichert und beim nächsten Serverstart automatisch geladen. Die Reihenfolge in der Liste bestimmt die Priorität (oben zuerst).">
        <form className="mod-id-form" onSubmit={event=>{event.preventDefault();void addId(event.currentTarget);}}>
          <label>{overview.idLabel??"Mod-ID"}
            <input name="modId" required inputMode="numeric" pattern="[1-9][0-9]{0,11}" maxLength={12}
              placeholder={overview.idPlaceholder??""} autoComplete="off" spellCheck={false} disabled={!editable||addingId}/></label>
          <button disabled={!editable||addingId}>{addingId?"Wird hinzugefügt …":"Hinzufügen"}</button>
        </form>
        {idError&&<p role="alert">{idError}</p>}
        {overview.directory&&<p className="setting-note">{english?"Saved in":"Gespeichert in"}: <code>{overview.directory}</code></p>}
      </SettingCard>}
      {overview.mode==="pz"&&<p className="setting-note">Aktivierung: Nach dem Ablegen die Mod-ID unter <strong>Konfiguration → Zomboid/Server/panel.ini → Mods</strong> eintragen (mehrere mit <code>;</code> trennen) und den Server neu starten.</p>}
      <h3 className="section-title">{overview.canAddId?"Eingetragen":"Installiert"} <span className="count-badge">{overview.entries.length}</span></h3>
      {!overview.entries.length?<EmptyState icon="🧩" title={overview.canAddId?"Noch keine Mods eingetragen":"Noch keine Mods installiert"} text={overview.canAddId?"Trage oben eine Mod-ID ein, um sie beim nächsten Serverstart laden zu lassen.":"Lade eine Mod-Datei hoch, um sie in den Server aufzunehmen. Die Liste zeigt danach alle installierten Mods mit Version und Status."}/>:
        <div className="mod-list">{overview.entries.map(entry=><article className="mod-item" key={entry.name}>
          <div className="mod-item-main">
            <div className="mod-item-title">
              {entry.url?<h4><a href={entry.url} target="_blank" rel="noreferrer" translate="no">{entry.title} ↗</a></h4>:<h4 translate="no">{entry.title}</h4>}
              {entry.version&&<span className="meta-chip">v{entry.version}</span>}
              {entry.kind&&<span className="meta-chip">{entry.kind}</span>}
              {entry.enabled===true&&<span className="mod-state on">Aktiv</span>}
              {entry.enabled===false&&<span className="mod-state off">Deaktiviert</span>}
              {entry.size?<span className="meta-chip">{sizeText(entry.size)}</span>:null}
            </div>
            {(entry.description||entry.detail)&&<p className="setting-note">{[entry.detail,entry.description].filter(Boolean).join(" · ")}</p>}
          </div>
          <ActionBar align="start">
            {overview.canToggle&&entry.enabled!==null&&entry.enabled!==undefined&&<button className="quiet" disabled={!editable} onClick={()=>void toggle(entry)}>{entry.enabled?"Deaktivieren":"Aktivieren"}</button>}
            <button className="danger" disabled={!editable} onClick={()=>void remove(entry)}>Entfernen</button>
          </ActionBar>
        </article>)}</div>}
    </>}
  </section>;
}

type ModrinthContext={folder:"mods"|"plugins";projectType:"mod"|"plugin";loaders:string[];gameVersion:string};
type Hit={projectId:string;slug:string;title:string;description:string;iconUrl:string|null;downloads:number;categories:string[]};
export function ModrinthBrowser({owner,locked,run,context,onInstalled}:{owner:string;locked:boolean;run:Run;context:ModrinthContext|null;onInstalled:(entries:{name:string;size:number;enabled:boolean}[])=>void}){
  const [query,setQuery]=useState("");
  const [hits,setHits]=useState<Hit[]|null>(null);
  const [searching,setSearching]=useState(false);
  const [installing,setInstalling]=useState("");
  const [error,setError]=useState("");
  const [warnings,setWarnings]=useState<string[]>([]);
  const contextKey=context?`${context.projectType}:${context.loaders.join(",")}:${context.gameVersion}`:"";
  async function search(text:string){
    if(!context)return;
    setSearching(true);setError("");
    try{const result=await api(`${owner}/mods/search?q=${encodeURIComponent(text)}`);setHits(result.hits);}
    catch(e){setError(e instanceof Error?e.message:"Modrinth-Suche fehlgeschlagen.");setHits([]);}
    finally{setSearching(false);}
  }
  useEffect(()=>{if(context)void search("");},[contextKey]);
  async function install(hit:Hit){
    if(installing||locked)return;
    setInstalling(hit.projectId);setWarnings([]);setError("");
    try{
      await run(async()=>{
        const result=await api(`${owner}/mods/install`,{projectId:hit.projectId});
        onInstalled(result.entries);
        const installed=(result.installed??[]) as {title:string;version:string}[];
        toast(installed.length?`Installiert: ${installed.map(item=>item.title).join(", ")}`:"Keine neuen Dateien installiert (bereits vorhanden).");
        if(Array.isArray(result.warnings)&&result.warnings.length)setWarnings(result.warnings);
      });
    }finally{setInstalling("");}
  }
  const noun=context?.folder==="plugins"?"Plugins":"Mods";
  return <div className="modrinth-box">
    <div className="modrinth-head">
      <div>
        <h3>Modrinth-Katalog · {noun} suchen und installieren</h3>
        <p className="setting-note">{context?`Gefiltert für ${context.projectType==="plugin"?"Paper/Purpur/Spigot/Bukkit":"Loader "+context.loaders.join(" / ")} und Minecraft ${context.gameVersion}. Benötigte Abhängigkeiten werden automatisch mitinstalliert und per SHA-512 geprüft.`:"Katalog wird geladen …"}</p>
      </div>
    </div>
    <form className="modrinth-search" onSubmit={event=>{event.preventDefault();void search(query);}}>
      <input type="search" aria-label={`${noun} auf Modrinth suchen`} placeholder={`${noun} auf Modrinth suchen (leer = beliebte)`} value={query} maxLength={80} onChange={event=>setQuery(event.target.value)} disabled={!context}/>
      <button disabled={!context||searching}>{searching?"Sucht …":"Suchen"}</button>
    </form>
    {locked&&<p className="setting-note">Zum Installieren oder Entfernen von {noun} zuerst den Server stoppen.</p>}
    {error&&<p role="alert">{error}</p>}
    {!!warnings.length&&<div className="modrinth-warnings" role="status"><strong>Hinweise zur Installation</strong><ul>{warnings.map(warning=><li key={warning}>{warning}</li>)}</ul></div>}
    {hits===null&&<p role="status">Modrinth-Katalog wird geladen …</p>}
    {hits&&!hits.length&&!searching&&<p className="setting-note">Keine passenden {noun} gefunden. Suchbegriff ändern oder prüfen, ob der Loader bzw. die Serverart unterstützt wird.</p>}
    {hits&&hits.length>0&&<div className="modrinth-hits">{hits.map(hit=><article className="modrinth-hit" key={hit.projectId}>
      <div className="modrinth-icon" aria-hidden="true">{hit.iconUrl?<img src={hit.iconUrl} alt="" loading="lazy"/>:<span>🧩</span>}</div>
      <div className="modrinth-hit-body">
        <strong>{hit.title}</strong>
        <p>{hit.description}</p>
        <span className="modrinth-meta">{hit.downloads.toLocaleString(document.documentElement.lang)} Downloads{hit.categories.length?` · ${hit.categories.slice(0,4).join(", ")}`:""}</span>
      </div>
      <button disabled={locked||!!installing} onClick={()=>void install(hit)}>{installing===hit.projectId?"Wird installiert …":"Installieren"}</button>
    </article>)}</div>}
  </div>;
}
