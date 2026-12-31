import {BooleanSetting,Switch} from "./ui.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck} from "./port-check.tsx";
import type {Instance} from "../../../packages/docker/paper.ts";
import type {fields} from "../../../packages/config/properties.ts";
import type {Conflict,Choice} from "../../../packages/config/merge.ts";
import {Backups} from "./backups.tsx";
import {GameConsole} from "./console.tsx";
import {Versions,type StartPack} from "./catalog.tsx";
import {NetworkAddress,NetworkChoice,type Exposure} from "./network.tsx";
import {toast} from "./toast.tsx";
import {ActionBar,deleteConfirmName,SettingCard,TabHeader} from "./ui.tsx";
import {HeapField,ResourceFields,formatCpuLimit,formatMemoryLimit,useResourceHost,validResourceChoice,type ResourceChoice} from "./resources.tsx";
import {AutomationTab} from "./automation.tsx";
import {DatabaseTab} from "./database.tsx";
import {Extensions} from "./extensions.tsx";
import {UpdateCard} from "./updates.tsx";
import {ModrinthBrowser} from "./mods.tsx";
import {FilePicker} from "./file-picker.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";

type ResourceSettings={cpuCores:number|null;memoryMiB:number|null;autoRestart:boolean};
export type Server=Instance&{status:string;limits?:ResourceSettings;limitDefaults?:{cpuCores:number|null;memoryMiB:number|null}};
type Files={fields:typeof fields;hash:string;values:Record<string,string>;ops:string[];whitelist:string[];bans:string[]};
type Live={running:boolean;cpu?:string;memory?:string;log:string;ping?:{online:number;max:number;names:string[]}};
type Props={i:Server;startPack:StartPack;action:(action:string)=>void;busy:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;
  reload:()=>Promise<unknown>;contact:string;terms:string};

type McModEntry={name:string;size:number;enabled:boolean};
type McModInfo={folder:"mods"|"plugins";projectType:"mod"|"plugin";loaders:string[];gameVersion:string};
export function ServerPanel({i,action,busy,run,reload,contact,terms,startPack}:Props){
  const pack=i.release.pack;
  const [mods,listMods]=useState<McModEntry[]>([]);
  const [modInfo,setModInfo]=useState<McModInfo|null>(null);
  async function readMods(){
    const result=await api(i.owner+"/mods");
    listMods(result.entries);setModInfo({folder:result.folder,projectType:result.projectType,loaders:result.loaders,gameVersion:result.gameVersion});
    return result;
  }
  const [tab,open]=useState("Übersicht");
  const [live,update]=useState<Live>();
  const [data,config]=useState<Files>();
  const [error,warn]=useState("");
  const [query,search]=useState("");
  const [source,write]=useState<string|null>(null);
  const [inputs,select]=useState<Record<string,string>>({});
  const [versions,list]=useState<string[]>([]);
  const [form,set]=useState({name:i.name,heap:i.heap,port:i.port,version:i.release.version,exposure:(i.exposure??"local") as Exposure});
  const [changes,change]=useState<Record<string,string>>({});
  const [confirm,confirmName]=useState("");
  const [request,pending]=useState<{start:boolean;revision:string}>();
  const [updateBuild,upgrade]=useState(false);
  const [review,preview]=useState<{start:boolean;ticket:string;conflicts:Conflict[]}>();
  const [choices,decide]=useState<Record<string,Choice>>({});
  const conflicts=useRef<HTMLDialogElement>(null);
  const [feedback,notify]=useState("");
  const [roster,players]=useState<string[]|null>(null);
  const removal=useRef<HTMLDialogElement>(null);
  const eula=useRef<HTMLDialogElement>(null);
  const stopped=i.status==="Gestoppt";
  const ready=i.status.startsWith("Online");
  const starting=i.status.startsWith("Startet");
  const online=ready||starting;
  const unknown=!stopped&&!online;
  const statusLabel=stopped?(english?"Stopped":"Gestoppt"):starting?"Startet":ready?"Online":(english?"Unknown":"Unbekannt");
  const statusClass=stopped?"offline":online?"online":"unknown";
  const downgradeBlocked=!!i.worldVersion&&i.worldVersion.localeCompare(i.release.version,"en",{numeric:true})>0;
  const kind=i.release.kind??"paper";
  const paper=kind==="paper";
  const typeName={paper:"Paper",purpur:"Purpur",vanilla:"Vanilla",fabric:"Fabric",quilt:"Quilt",forge:"Forge",neoforge:"NeoForge"}[kind];
  const limits=i.limits??{cpuCores:null,memoryMiB:null,autoRestart:false};
  const limitDefaults=i.limitDefaults??{cpuCores:2,memoryMiB:Math.round(i.heap)+1024};
  const [cpuLimit,setCpuLimit]=useState<number|null>(limits.cpuCores);
  const [resourceMsg,setResourceMsg]=useState("");
  const [hostFallback,setHostFallback]=useState(false);
  const resourceHost=useResourceHost();
  useEffect(()=>{
    if(resourceHost){setHostFallback(false);return;}
    const timer=setTimeout(()=>setHostFallback(true),1500);
    return ()=>clearTimeout(timer);
  },[resourceHost]);
  const containerMinimum=Math.round(i.heap)+1024;
  const limitChoice:ResourceChoice={cpuCores:cpuLimit,memoryMiB:containerMinimum};
  const limitsChanged=cpuLimit!==limits.cpuCores;
  const dirty=form.name!==i.name||form.port!==i.port||form.heap!==i.heap||form.version!==i.release.version||form.exposure!==(i.exposure??"local")||updateBuild||Object.keys(changes).some(key=>changes[key]!==data?.values[key])||source!==null;
  const editing=tab==="Einstellungen"||tab==="Konfiguration";
  const needsFiles=editing||tab==="Spieler";
  const portCheck=usePortCheck({kind:"minecraft",owner:i.owner,port:form.port,enabled:editing&&stopped&&!busy&&!!data});
  const manage=(body:object)=>api(i.owner+"/manage",body);
  const read=()=>api(i.owner+"/files");
  useEffect(()=>{setCpuLimit(limits.cpuCores);},[i.owner,limits.cpuCores]);
  useEffect(()=>{setResourceMsg("");},[i.owner]);
  useEffect(()=>{
    if(tab!=="Spieler"||!ready||!i.console){players(null);return;}
    let active=true;
    const refresh=()=>api(i.owner+"/players",{}).then(r=>{if(active)players(r.names);}).catch(()=>{if(active)players(null);});
    refresh();
    const timer=setInterval(refresh,5000);
    return ()=>{active=false;clearInterval(timer);};
  },[tab,ready,i.container]);
  useEffect(()=>{
    if(tab==="Konsole")return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function refresh(){
      try{
        const stats=await api(i.owner+"/live");
        if(active){update(stats);warn("");}
      }catch(e){if(active)warn("Status nicht verfügbar. Docker prüfen.");}
      finally{if(active)timer=setTimeout(refresh,3000);}
    }
    refresh();
    return ()=>{active=false;clearTimeout(timer);};
  },[i.container,stopped,tab]);
  useEffect(()=>{
    if(!needsFiles||unknown){config(undefined);return;}
    upgrade(false);
    let active=true;
    config(undefined);change({});notify("");write(null);
    set({name:i.name,heap:i.heap,port:i.port,version:i.release.version,exposure:i.exposure??"local"});
    read().then(f=>{if(active)config(f);}).catch(()=>{if(active)notify("Dateien konnten nicht gelesen werden. Server einmal vollständig starten.");});
    return ()=>{active=false;};
  },[needsFiles,stopped,unknown,i.container]);
  useEffect(()=>{
    if(tab==="Einstellungen"&&contact&&paper)api("versions").then(list).catch(()=>list([]));
  },[tab,contact,paper]);
  const save=(start:boolean,consent?:string,ticket?:string)=>run(async()=>{
    const result=await manage({action:"edit",...form,changes,hash:data!.hash,start,consent,updateBuild,ticket,choices:ticket?choices:undefined});
    if(result.consent){pending({start,revision:result.consent});eula.current?.showModal();return;}
    if(result.conflicts){
      preview({...result,start});decide({});conflicts.current?.showModal();return;
    }
    await reload();change({});notify("Gespeichert.");
    if(start)open("Übersicht");else config(await read());
  });
  const send=(command:string,name="")=>run(async()=>{
    await manage({action:"player",command,player:name});
    notify("Befehl gesendet. Ergebnis im Serverlog prüfen.");
    await new Promise(resolve=>setTimeout(resolve,1100));
    const updated:Files=await read();
    config(updated);update(await api(i.owner+"/live"));
    for(const [group,add,remove] of [["whitelist","add","remove"],["ops","op","deop"],["bans","ban","pardon"]] as const){
      if(command!==add&&command!==remove)continue;
      const present=updated[group].some(n=>n.toLowerCase()===name.toLowerCase());
      notify(present===(command===add)?`${name}: Liste aktualisiert.`:
        `Änderung für ${name} nicht bestätigt. Schreibweise und Minecraft-Konto prüfen, dann Liste neu laden.`);
    }
    players((await api(i.owner+"/players",{})).names);
  });
  async function moderate(name:string,action:"kick"|"ban"){
    const kick=action==="kick";
    const ok=await confirmDialog({
      tone:kick?"kick":"danger",
      title:kick?(english?"Kick player?":"Spieler kicken?"):(english?"Ban player?":"Spieler bannen?"),
      message:kick
        ?(english?<>Are you sure you want to kick <strong translate="no">{name}</strong> from the server?</>:<>Bist du sicher, dass du <strong translate="no">{name}</strong> wirklich vom Server kicken willst?</>)
        :(english?<>Are you sure you want to ban <strong translate="no">{name}</strong>?</>:<>Bist du sicher, dass du <strong translate="no">{name}</strong> wirklich bannen willst?</>),
      detail:kick
        ?(english?"The player can rejoin immediately afterwards.":"Der Spieler kann danach sofort wieder beitreten.")
        :(english?"The player is permanently banned and cannot rejoin.":"Der Spieler wird dauerhaft gebannt und kann nicht mehr beitreten."),
      confirmLabel:kick?(english?"Kick":"Kicken"):(english?"Ban":"Bannen"),
      cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(ok)await send(action,name);
  }
  async function removeMod(entry:McModEntry){
    const ok=await confirmDialog({
      tone:"danger",
      title:english?"Remove mod?":"Mod entfernen?",
      message:english?<>Are you sure you want to remove <strong translate="no">{entry.name}</strong> from the server?</>:<>Möchtest du <strong translate="no">{entry.name}</strong> wirklich vom Server entfernen?</>,
      detail:english?"The file is deleted from the server volume.":"Die Datei wird aus dem Servervolume gelöscht.",
      confirmLabel:english?"Remove":"Entfernen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{
      const result=await api(i.owner+"/mods?action=remove&name="+encodeURIComponent(entry.name),{});
      listMods(result.entries);toast(`${entry.name} entfernt`);
    });
  }
  async function applyResources(){
    setResourceMsg("");
    await run(async()=>{
      await api(`my-servers/minecraft/${i.owner}/resources`,{cpuCores:cpuLimit,memoryMiB:containerMinimum,autoRestart:limits.autoRestart});
      await reload();
      setResourceMsg(english?"CPU limit saved.":"CPU-Limit gespeichert.");
    });
  }
  async function toggleAutoRestart(next:boolean){
    await run(async()=>{
      await api(`my-servers/minecraft/${i.owner}/resources`,{cpuCores:limits.cpuCores,memoryMiB:containerMinimum,autoRestart:next});
      await reload();
    });
  }
  const names=roster??live?.ping?.names??[];
  const contains=(list:string[],name:string)=>list.some(v=>v.toLowerCase()===name.toLowerCase());
  const groups=["Allgemein","Gameplay","Welt","Netzwerk","Erweitert"];
  function applyText(){
    if(!data||source===null)return;
    const seen=new Set<string>();
    const next={...changes};
    for(const line of source.split(/\r?\n/)){
      if(!line.trim())continue;
      const pos=line.indexOf("="),key=line.slice(0,pos);
      if(pos<=0||!Object.hasOwn(data.values,key)||seen.has(key)){
        notify("Unbekannter oder doppelter Schlüssel: "+key);return;
      }
      seen.add(key);
      const value=line.slice(pos+1);
      if(value===data.values[key])delete next[key];else next[key]=value;
    }
    change(next);write(null);notify("Änderungen ins Formular übernommen. Bitte speichern.");
  }
  return <section className="server">
    <div className="server-detail-heading">
      <div>
        <small>{typeName} {i.release.version}{i.release.build?` · BUILD ${i.release.build}`:""}{i.release.loader?` · LOADER ${i.release.loader} · MODS`:paper||kind==="purpur"?" · PLUGINS":""} · SERVERDETAILS</small>
        <h1 translate="no">{i.name}</h1>
      </div>
      <div className="server-detail-controls">
        <span className={`server-state ${statusClass}`} title={i.status}><i/>{statusLabel}</span>
        <div className="power-controls" role="group" aria-label="Serversteuerung">
          <button type="button" className="power-button play" disabled={busy||unknown||!stopped||downgradeBlocked} onClick={()=>action("start")} aria-label="Server starten" title="Server starten">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.2 15.2 10l-8.7 5.8z"/></svg>
          </button>
          <button type="button" className="power-button stop" disabled={busy||unknown||stopped} onClick={()=>action("stop")} aria-label="Server stoppen" title="Server stoppen">
            <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="5.5" width="9" height="9" rx="1.5"/></svg>
          </button>
          <button type="button" className="power-button restart" disabled={busy||unknown||stopped} onClick={()=>action("restart")} aria-label="Server neu starten" title="Server neu starten">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10a6 6 0 1 0 1.8-4.3L4 7.5M4 3.5v4h4"/></svg>
          </button>
        </div>
      </div>
    </div>
    {downgradeBlocked&&<p role="alert">Diese Welt wurde mit {i.worldVersion} gestartet. Zum Schutz der Daten die passende Version installieren oder unter Backups eine separate Weltkopie anlegen.</p>}
    {pack&&<><strong>{pack.title} · {pack.version}</strong>
      {!ready&&!stopped&&live?.running&&<><p>Große Packs benötigen beim ersten Start mehrere Minuten. Aktueller Stand im Serverlog:</p><progress/><pre>{live?.log.split("\n").slice(-3).join("\n")}</pre></>}
      {pack.skipped.length>0&&<details><summary>{pack.skipped.length} Client-Dateien und optionale Mods übersprungen</summary>{pack.skipped.map(f=><p key={f}>{f}</p>)}</details>}</>}
    <nav className="server-tabs" aria-label="Serverdetails">{["Übersicht","Einstellungen","Konfiguration","Spieler","Konsole",...kind!=="vanilla"?["Mods","Erweiterungen"]:[],"Datenbank","Backups","Automation"].map(t=><button key={t} aria-pressed={tab===t} className={tab===t?"current":"quiet"} onClick={()=>{
      open(t);if(t==="Mods")run(async()=>{await readMods();});
    }}>{t==="Datenbank"&&english?"Database":t==="Erweiterungen"&&english?"Extensions":t}</button>)}</nav>
    {tab==="Erweiterungen"&&<Extensions kind="minecraft" owner={i.owner} disabled={busy||!stopped}/>}
    {tab==="Datenbank"&&<DatabaseTab kind="minecraft" owner={i.owner} disabled={busy||!stopped}/>}
    {tab==="Mods"&&<>
      {!stopped&&<p>Zum Ändern der {modInfo?.folder==="plugins"?"Plugins":"Mods"} oder Aktualisieren des Packs zuerst den Server stoppen.</p>}
      {pack&&pack.source!=="Import"&&<Versions source={pack.source} project={pack.project} current={pack.file} start={startPack} update={i.owner} locked={busy||!stopped}/>}
      {(i.release.kind==="forge"||i.release.kind==="neoforge")&&(!pack||pack.source==="Import")&&<div className="overlay-box">
        <div className="overlay-head"><div><h3>Optional: Modpack-Auswahl</h3>
          <p>Wende ein Modpack-ZIP bis 512 MiB nachträglich auf diesen {i.release.kind==="forge"?"Forge":"NeoForge"}-Server an. Übernommen werden nur <code>mods/</code>, <code>config/</code>, <code>defaultconfigs/</code>, <code>kubejs/</code>, <code>scripts/</code>, <code>serverconfig/</code>, <code>global_packs/</code>, <code>openloader/</code> und <code>datapacks/</code>. Vorher wird automatisch ein Backup erstellt; der Server muss gestoppt sein.</p></div>
          {pack?.source==="Import"&&<button className="quiet" disabled={busy||!stopped} onClick={()=>run(async()=>{await api(`${i.owner}/overlay/remove`,{});await reload();toast("Modpack-Overlay entfernt");})}>Overlay entfernen</button>}
        </div>
        <FilePicker accept=".zip,application/zip" disabled={busy||!stopped} title={pack?.source==="Import"?"Anderes Modpack-ZIP anwenden":"Modpack-ZIP auswählen"} hint="ZIP hier ablegen oder auswählen · bis 512 MiB" onSelect={file=>run(async()=>{
          if(file.size>536870912)throw Error("Modpack-ZIP zu groß. Maximal 512 MiB hochladen.");
          const result=await api(`${i.owner}/overlay`,file);
          toast(`Modpack-Overlay angewendet: ${result.pack.count} Dateien übernommen, ${result.pack.skippedCount} übersprungen. Backup wurde erstellt.`);
          await reload();
        })}/>
        {pack?.source==="Import"&&<p className="overlay-ready"><strong>{pack.title}</strong><span>{pack.count} relevante Dateien{pack.skipped.length?` · ${pack.skipped.length} übersprungen`:""}</span></p>}
        {!stopped&&<p className="setting-note">Server läuft – zum Anwenden oder Entfernen zuerst oben über den roten Stopp-Button stoppen.</p>}
      </div>}
      <div className="mod-manager">
        <h3>{modInfo?.folder==="plugins"?"Installierte Plugins":"Installierte Mods"} ({mods.length})</h3>
        <p className="setting-note">{modInfo?.folder==="plugins"?"Plugins liegen im Ordner plugins/ (Paper/Purpur). Deaktivierte Plugins werden mit der Endung .disabled aufbewahrt und beim Start nicht geladen.":"Mods liegen im Ordner mods/. Deaktivierte Mods werden mit der Endung .disabled aufbewahrt und beim Start nicht geladen."}</p>
        <FilePicker compact accept=".jar" disabled={!stopped||busy} title={modInfo?.folder==="plugins"?"Server-Plugin hinzufügen":"Server-Mod hinzufügen"} hint="Nur vertrauenswürdige JARs bis 128 MiB · ablegen oder auswählen" onSelect={file=>run(async()=>{
          if(file.size>134217728)throw Error("Datei zu groß. Maximal 128 MiB hochladen.");
          const result=await api(i.owner+"/mods?action=add&name="+encodeURIComponent(file.name),file);
          listMods(result.entries);toast(`${file.name} hinzugefügt`);
        })}/>
        {!mods.length?<p className="setting-note">Noch keine Dateien installiert. Nutze den Modrinth-Katalog oder lade eine JAR-Datei hoch.</p>:
          <div className="mod-list">{mods.map(entry=><article className="mod-item" key={entry.name}>
            <div className="mod-item-main">
              <div className="mod-item-title"><h4 translate="no">{entry.name}</h4>
                {entry.enabled?<span className="mod-state on">Aktiv</span>:<span className="mod-state off">Deaktiviert</span>}
                <span className="meta-chip">{entry.size<1048576?`${(entry.size/1024).toFixed(1)} KiB`:`${(entry.size/1048576).toFixed(1)} MiB`}</span>
              </div>
            </div>
            <div className="section-actions align-start">
              <button className="quiet" disabled={!stopped||busy} onClick={()=>run(async()=>{
                const result=await api(i.owner+"/mods?action=toggle&name="+encodeURIComponent(entry.name)+"&enabled="+(!entry.enabled),{});
                listMods(result.entries);toast(`${entry.name}: ${entry.enabled?"deaktiviert":"aktiviert"}`);
              })}>{entry.enabled?"Deaktivieren":"Aktivieren"}</button>
              <button className="danger" disabled={!stopped||busy} onClick={()=>void removeMod(entry)}>Entfernen</button>
            </div>
          </article>)}</div>}
      </div>
      <ModrinthBrowser owner={i.owner} locked={busy||!stopped} run={run} context={modInfo} onInstalled={entries=>listMods(entries)}/>
    </>}
    <GameConsole owner={i.owner} enabled={!!i.console&&!stopped&&i.status!=="Docker nicht erreichbar"} visible={tab==="Konsole"}/>
    {tab==="Backups"&&<Backups {...{i,run,busy,reload}}/>}
    {tab==="Automation"&&<AutomationTab kind="minecraft" owner={i.owner} locked={busy} run={run}/>}
    {error&&<p role="alert">{error}</p>}
    {tab==="Übersicht"&&<>
      <div className="metrics">{[["CPU",live?.cpu],["Arbeitsspeicher",live?.memory],["Spieler",live?.ping?.online!=null?`${live.ping.online} / ${live.ping.max}`:null]].map(([k,v])=>
        <div key={k}><small>{k}</small><strong>{v??"–"}</strong></div>)}</div>
      <p>Java {i.release.java} · {i.heap} MiB Heap · {i.exposure==="playit"?"LAN + playit.gg":i.exposure==="network"?"LAN":"Nur lokal"}</p>
      <NetworkAddress value={i.exposure??"local"} port={i.port} protocol="TCP"/>
      <UpdateCard kind="minecraft" owner={i.owner} locked={busy} run={run} onChanged={reload}/>
      <details><summary>Serverlog · letzte 100 Zeilen</summary><pre>{live?.log||"Noch keine Einträge"}</pre></details>
      <button className="danger" disabled={busy||!stopped} onClick={()=>{confirmName("");removal.current?.showModal();}}>Server löschen</button>
      {!stopped&&<p>Zum Löschen zuerst stoppen.</p>}
    </>}
    {tab==="Einstellungen"&&<section className="server-tab-panel">
      <TabHeader title="Einstellungen" description={english?"Name, memory (RAM + JVM buffer), port, access and Docker limits for CPU and memory. Changes are only possible while the server is stopped.":"Name, Arbeitsspeicher (RAM + JVM-Puffer), Port, Zugriff sowie Docker-Limits für CPU und Arbeitsspeicher. Änderungen sind nur bei gestopptem Server möglich."}/>
      {!stopped&&!unknown&&<p role="status">{english?<><strong>Server running:</strong> Settings are locked. Stop the server using the red stop button at the top to make changes.</>:<><strong>Server läuft:</strong> Einstellungen sind gesperrt. Stoppe den Server oben über die rote Stopp-Schaltfläche, um Änderungen vorzunehmen.</>}</p>}
      {unknown&&<p role="status">{english?"Server status unknown. Changes are locked as a precaution.":"Serverstatus ist unbekannt. Änderungen sind vorsorglich gesperrt."}</p>}
      <fieldset className="settings" disabled={!stopped||busy||!data}>
        <div className="grid">
          <label>Name<input value={form.name} maxLength={48} onChange={e=>set({...form,name:e.target.value})}/></label>
          <label>Port<input type="number" inputMode="numeric" className={`port-input${portCheck.className?` ${portCheck.className}`:""}`} min={1024} max={65535} value={form.port||""} onChange={e=>set({...form,port:+e.target.value})} aria-invalid={portCheck.state==="bad"||undefined} title={portCheck.result?.message}/></label>
          <label>Minecraft-Version<select disabled={!paper} value={form.version} onChange={e=>set({...form,version:e.target.value})}>
            {[...new Set([i.release.version,...versions.filter(v=>v.localeCompare(i.release.version,"en",{numeric:true})>0)])].map(v=><option key={v}>{v}</option>)}</select></label>
        </div>
        <div className="resource-fields heap-fields">
          {resourceHost||hostFallback
            ?<HeapField value={form.heap} onChange={heap=>set({...form,heap})} disabled={!stopped||busy||!data} host={resourceHost}/>
            :<p className="setting-note">{english?"Detecting CPU and memory …":"CPU und Arbeitsspeicher werden erkannt …"}</p>}
        </div>
        <NetworkChoice value={form.exposure} onChange={exposure=>set({...form,exposure})} disabled={!stopped||busy||!data}/>
        {form.exposure==="network"&&<p>Für andere Geräte Host-IP und Spielport verwenden. Windows-Firewall freigeben; keine Router-Portweiterleitung einrichten.</p>}
        {!paper&&<p>Für einen Versions- oder Serverartwechsel bitte einen neuen Server anlegen. Diese Instanz bleibt erhalten.</p>}
        {paper&&!contact&&<p>Für die Versionsauswahl zuerst den PaperMC-Kontakt hinterlegen.</p>}
        {paper&&form.version===i.release.version&&contact&&<label className="option">Auf neuesten stabilen Build dieser Version aktualisieren<Switch help={["Installiert beim Speichern den neuesten stabilen Build.","Installs the latest stable build on save."]} checked={updateBuild} onChange={e=>upgrade(e.target.checked)}/></label>}
        {(form.version!==i.release.version||updateBuild)&&<p>Das Panel vergleicht die Standarddateien, fragt bei Konflikten nach und sichert vor dem Upgrade das gesamte Volume. Ein Downgrade ist gesperrt.</p>}
      </fieldset>
      <div className="settings-grid">
        <SettingCard title={english?"CPU limit":"CPU-Limit"} description={english?"Controls how much CPU time (threads or cores) the server container may use at most – as a hard Docker limit. Changes are only possible while the server is stopped; “Unlimited” removes the CPU limit.":"Legt fest, wie viel CPU-Zeit (Threads bzw. Kerne) der Server-Container maximal nutzen darf – als hartes Docker-Limit. Änderungen sind nur bei gestopptem Server möglich; „Unbegrenzt“ entfernt das CPU-Limit."} disabled={!stopped||unknown}>
          {resourceHost||hostFallback
            ?<ResourceFields cpuOnly defaults={limitDefaults} value={limitChoice} onChange={value=>{setCpuLimit(value.cpuCores);setResourceMsg("");}} disabled={busy||unknown||!stopped}/>
            :<p className="setting-note">{english?"Detecting CPU and memory …":"CPU und Arbeitsspeicher werden erkannt …"}</p>}
          <p className="setting-note">{english?`Currently saved: CPU ${formatCpuLimit(limits.cpuCores,resourceHost)} · Memory ${formatMemoryLimit(i.heap)} · Container limit ${formatMemoryLimit(containerMinimum)} (automatic).`:`Aktuell gespeichert: CPU ${formatCpuLimit(limits.cpuCores,resourceHost)} · Arbeitsspeicher ${formatMemoryLimit(i.heap)} · Container-Limit ${formatMemoryLimit(containerMinimum)} (automatisch).`}</p>
          {resourceMsg&&<p className="inline-success" role="status">{resourceMsg}</p>}
          <ActionBar align="center">
            <button disabled={busy||unknown||!stopped||!limitsChanged} onClick={()=>void applyResources()}>{english?"Apply CPU limit":"CPU-Limit übernehmen"}</button>
          </ActionBar>
        </SettingCard>
        <SettingCard title="Automatischer Neustart" description="Startet den Server-Container nach einem Absturz automatisch neu (Docker-Restart-Policy on-failure). Ein manuelles Stoppen bleibt ein Stopp.">
          <label className="resource-check"><Switch help={["Startet den Container nach einem Absturz erneut.","Restarts the container after a crash."]} checked={limits.autoRestart} disabled={busy||unknown} onChange={e=>void toggleAutoRestart(e.target.checked)}/> Bei Absturz automatisch neu starten</label>
          <p className="setting-note">{limits.autoRestart?(english?"Enabled: after a crash Docker restarts the container automatically.":"Aktiv: Nach einem Absturz startet Docker den Container automatisch erneut."):(english?"Disabled: after a crash the server stays stopped until you start it manually.":"Aus: Nach einem Absturz bleibt der Server gestoppt, bis du ihn manuell startest.")}</p>
        </SettingCard>
      </div>

      <p role="status">{!data?"":busy?"Vorgang läuft …":dirty?"Ungespeicherte Änderungen in Einstellungen oder Konfiguration":feedback||"Keine ungespeicherten Änderungen"}</p>
      <fieldset disabled={!stopped||busy||!data||source!==null}>
        <div className="save"><button className="quiet" disabled={portCheck.state!=="ok"} onClick={()=>save(false)}>Speichern</button> <button disabled={portCheck.state!=="ok"} onClick={()=>save(true)}>Speichern und starten</button></div>
      </fieldset>
    </section>}
    {tab==="Konfiguration"&&<section className="server-tab-panel">
      <TabHeader title="Konfiguration" description="Spieleinstellungen aus server.properties. Zum Speichern muss der Server gestoppt sein."/>
      {unknown&&<p role="status">Serverstatus unbekannt. Die Konfiguration ist derzeit nicht verfügbar.</p>}
      <h3>server.properties</h3>
      {data&&!unknown&&<details onToggle={e=>{if(!e.currentTarget.open)write(null);}}>
        <summary>Texteditor für freigegebene Schlüssel</summary>
        <p>Eine Zeile pro Schlüssel. Nicht aufgeführte Werte bleiben erhalten. Passwörter und interne Einstellungen sind ausgeblendet.</p>
        <textarea disabled={!stopped||busy} aria-label="Eigenschaften als Text" spellCheck={false}
          value={source??Object.entries({...data.values,...changes}).filter(([,v])=>!/[\r\n]/.test(v)).map(([k,v])=>`${k}=${v}`).join("\n")}
          onChange={e=>write(e.target.value)}/>
        <button disabled={!stopped||busy||source===null} onClick={applyText}>Ins Formular übernehmen</button>
        {feedback&&<p>{feedback}</p>}
      </details>}
      <input type="search" aria-label="Einstellungen suchen" placeholder="Einstellungen suchen …" value={query} onChange={e=>search(e.target.value)}/>
      {data&&!unknown&&<fieldset className="settings" disabled={!stopped||busy||source!==null}>
        {groups.map(group=>{
          const options=Object.entries(data.fields).filter(([k,f])=>f.group===group&&k in data.values&&
            (k!=="enforce-whitelist"||(changes["white-list"]??data.values["white-list"])==="true")&&
            `${group} ${k} ${f.label} ${f.help}`.toLowerCase().includes(query.toLowerCase()));
          if(!options.length)return null;
          return <div key={group}><h3>{group}</h3>{options.map(([k,f])=>{
            const value=changes[k]??data.values[k];
            const put=(v:string)=>change({...changes,[k]:v});
            return <label className="option" key={k}><div>{k==="enforce-whitelist"?(english?"Disconnect removed players on reload":"Entfernte Spieler beim Neuladen trennen"):f.label}<p>{f.help}</p></div>
              {f.type==="boolean"?<BooleanSetting value={value} onChange={put}/>:
              f.type==="choice"?<select value={value} onChange={e=>put(e.target.value)}>{Object.entries(f.choices!).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>:
              <input type={f.type==="int"?"number":"text"} min={f.min} max={f.max} maxLength={256} value={value} onChange={e=>put(e.target.value)}/>}</label>;
          })}</div>;
        })}
      </fieldset>}

      <p role="status">{busy?"Vorgang läuft …":feedback|| (dirty?"Ungespeicherte Änderungen":"Keine ungespeicherten Änderungen")}</p>
      <fieldset disabled={!stopped||busy||!data||source!==null}>
        <div className="save"><button className="quiet" disabled={portCheck.state!=="ok"} onClick={()=>save(false)}>Speichern</button> <button disabled={portCheck.state!=="ok"} onClick={()=>save(true)}>Speichern und starten</button></div>
      </fieldset>
    </section>}
    {tab==="Spieler"&&<>
      {!i.console&&<p>Einmal „Neu starten“ wählen, um die Spielersteuerung für diesen bestehenden Server zu aktivieren.</p>}
      {!ready&&<p>Zum Verwalten der Spieler muss der Server online sein.</p>}
      {data&&<fieldset className="settings people" disabled={!ready||busy||!i.console}>
        <h3>Angemeldet <span>{ready?names.length:0}</span></h3>
        {ready&&names.map(n=>{
          const op=contains(data.ops,n);
          return <div className="person" key={n}>
            <b>{n}{op&&<small>OP</small>}</b>
            <div className="actions">
              <button disabled={op} onClick={()=>send("op",n)}>Op</button>
              <button className="danger" disabled={!op} onClick={()=>send("deop",n)}>Deop</button>
              <button className="moderation-kick" onClick={()=>void moderate(n,"kick")}>Kicken</button>
              <button className="danger" disabled={contains(data.bans,n)} onClick={()=>void moderate(n,"ban")}>Bannen</button>
            </div>
          </div>;
        })}
        {!names.length&&<p>{live?.ping?.online?"Keine Namen in der Statusantwort.":"Niemand online."}</p>}
        <datalist id="online">{names.map(n=><option key={n} value={n}/>)}</datalist>
        <div className="lists">{([["Whitelist","whitelist","add","remove"],["Operatoren","ops","op","deop"],["Bans","bans","ban","pardon"]] as const).map(([label,key,add,remove])=>{
          const name=inputs[key]??"";
          const valid=/^[a-zA-Z0-9_]{1,16}$/.test(name);
          const listed=contains(data[key],name);
          return <div className="list" key={key}><div className="list-title"><h4>{label} <span>{data[key].length}</span></h4>
            {key==="whitelist"&&<label className="option"><Switch aria-label="Whitelist aktiv" help={["Lässt nur Spieler auf der Liste beitreten.","Only allows listed players to join."]} checked={data.values["white-list"]==="true"}
              onChange={e=>send(e.target.checked?"on":"off")}/></label>}</div>
            <input aria-label={`Spielername · ${label}`} list="online" placeholder="Spielername" autoComplete="off" value={name}
              aria-invalid={!!name&&!valid} onChange={e=>select({...inputs,[key]:e.target.value})}/>
            {!!name&&!valid&&<p role="alert">Bitte 1 bis 16 Zeichen eingeben: A–Z, a–z, Zahlen oder Unterstrich. Keine Leerzeichen.</p>}
            <div className="actions">
              <button className={key==="bans"?"danger":""} disabled={!valid||listed} onClick={()=>send(add,name)}>{key==="ops"?"Op":key==="bans"?"Bannen":"Hinzufügen"}</button>
              <button className="danger" disabled={!valid||!listed} onClick={()=>send(remove,name)}>{key==="ops"?"Deop":key==="bans"?"Entbannen":"Entfernen"}</button>
            </div>
            <ul>{data[key].map(n=><li key={n}>{n}<button className="danger" aria-label={`${n} aus ${label} entfernen`} onClick={()=>send(remove,n)}>×</button></li>)}</ul>
          </div>;
        })}</div>
      </fieldset>}
    </>}
    {feedback&&tab!=="Konsole"&&!editing&&<p role="status">{feedback}</p>}
    <dialog className="review" ref={conflicts}><h2>Einstellungen vergleichen</h2>
      <p>server.properties · Entscheide für jede Option. Bis zur Freigabe bleibt die Datei unverändert.</p>
      {review?.conflicts.map(c=><section key={c.id}><strong>{c.key}</strong>
        <p>{c.removed?"Option entfernt oder umbenannt":"Beide Seiten wurden geändert"} · Alter Standard: <code>{c.old}</code></p>
        <fieldset><button className={choices[c.id]==="mine"?"":"quiet"} onClick={()=>decide({...choices,[c.id]:"mine"})}>Eigener Wert: {c.mine}</button>
        <button aria-pressed={choices[c.id]==="new"} className={c.removed?"danger":choices[c.id]==="new"?"":"quiet"} onClick={()=>decide({...choices,[c.id]:"new"})}>{c.removed?"Option entfernen":`Neuer Standard: ${c.next}`}</button></fieldset>
      </section>)}
      <fieldset><button className="quiet" onClick={()=>conflicts.current?.close()}>Abbrechen</button>
      <button disabled={busy||!review||review.conflicts.some(c=>!choices[c.id])} onClick={()=>{conflicts.current?.close();save(review!.start,undefined,review!.ticket);}}>Auswahl anwenden und aktualisieren</button></fieldset>
    </dialog>
    <dialog ref={removal} className="confirm-dialog">
      <div className="confirm-icon" aria-hidden="true">!</div>
      <h2>Server löschen?</h2>
      <p>Du bist dabei, den Server <strong translate="no">{i.name}</strong> dauerhaft zu löschen. Alle Serverdaten und das Server-Volume werden entfernt. Dieser Vorgang kann nicht rückgängig gemacht werden.</p>
      <p className="delete-code-box">Löschcode: <code>{deleteConfirmName(i.name)}</code></p>
      <label>Zur Bestätigung den Löschcode eingeben<input autoFocus value={confirm} onChange={e=>confirmName(e.target.value)} placeholder="Löschcode eingeben" autoComplete="off" spellCheck={false}/></label>
      <p className="confirm-hint">{confirm&&confirm!==deleteConfirmName(i.name)?"Der Löschcode stimmt noch nicht überein.":"Der Code wird nur in diesem Löschfenster angezeigt."}</p>
      <div className="confirm-actions">
        <button type="button" className="quiet" onClick={()=>removal.current?.close()}>Abbrechen</button>
        <button type="button" className="danger" disabled={confirm!==deleteConfirmName(i.name)||busy}
          onClick={()=>run(async()=>{removal.current?.close();await manage({action:"delete",confirm:i.name});await reload();})}>Löschen</button>
      </div>
    </dialog>
    <dialog ref={eula}><h2>Lizenz geändert</h2><a href={terms} target="_blank" rel="noreferrer">Vollständige EULA lesen ↗</a>
      <fieldset><button className="quiet" onClick={()=>eula.current?.close()}>Ablehnen</button><button onClick={()=>{eula.current?.close();save(request!.start,request!.revision);}}>Annehmen</button></fieldset></dialog>
  </section>;
}
