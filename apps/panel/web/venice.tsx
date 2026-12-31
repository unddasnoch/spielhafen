import {useCreation} from "./creation.tsx";
import {SetupAction,SetupNameField,SetupReview,portSummary,setupPortBlocker} from "./setup-review.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {PortList,usePortCheck,SetupPortField} from "./port-check.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {KeyFileField,SecretField,type Entry} from "./secrets.tsx";
import {SetupGuide,type SetupStage} from "./setup-guide.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";

type Term={label:string;url:string;revision:string};
type Pending={name:string;owner:string;port:number;exposure?:Exposure;bf3Path:string;cpuCores?:number|null;memoryMiB?:number|null};
type State={pending:Pending|null;host:{path:string|null;valid:boolean};key:Entry|null;token:Entry|null;
  template:{id:string;name:string;diskMiB:number|"auto";ports:{id:string;container:number;protocol:string;hostOffset?:number}[]}};
type Folder={path:string;parent:string|null;bf3:boolean;entries:{name:string;path:string;bf3:boolean}[]};

export function VenicePanel({locked,run,onNavigate}:{locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const [status,set]=useState<State>(),[name,rename]=useState("Mein Battlefield-3-Server"),[port,edit]=useState(25200);
  const [exposure,setExposure]=useState<Exposure>("network"),[terms,showTerms]=useState<Term[]>([]);
  const [folder,setFolder]=useState<Folder>(),[browsing,setBrowsing]=useState(false);
  const [installing,setInstalling]=useState(false),[error,warn]=useState("");
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults("venice-unleashed");
  const [resources,setResources]=useState<ResourceChoice>();
  const creation=useCreation("venice-unleashed",false,{input:{name,port,exposure,resources},restore:d=>{
    rename(d.name);edit(d.port??25200);setExposure(d.exposure??"local");setResources(d.resources??resourceDefaults);
  }});
  const portCheck=usePortCheck({kind:"venice-unleashed",port,enabled:!locked&&!installing&&!!status,autoSelect:status?.pending?undefined:edit});
  useEffect(()=>{
    if(resourceDefaults&&!resources){
      const p=status?.pending;
      setResources(p?{cpuCores:p.cpuCores===undefined?resourceDefaults.cpuCores:p.cpuCores,memoryMiB:p.memoryMiB===undefined?resourceDefaults.memoryMiB:p.memoryMiB}:resourceDefaults);
    }
  },[resourceDefaults,status]);
  const loaded=useRef(false);
  async function refresh(){
    const next:State=await api("venice");
    set(next);
    if(!loaded.current){
      loaded.current=true;
      edit(next.pending?.port??25200);
      rename(next.pending?.name??"Mein Battlefield-3-Server");
      if(next.pending)setExposure(next.pending.exposure??"local");
      if(!next.host.valid){setBrowsing(true);void loadFolders("");}
    }
    return next;
  }
  useEffect(()=>{
    refresh().catch(e=>warn(e instanceof Error?e.message:"Battlefield-3-Status konnte nicht geladen werden."));
  },[]);
  async function loadFolders(path=""){try{setFolder(await api("venice/folders"+(path?"?path="+encodeURIComponent(path):"")));warn("");}catch(e){warn(e instanceof Error?e.message:"Ordner konnte nicht gelesen werden.");}}
  async function chooseFolder(){
    if(!folder?.bf3)return;
    await run(async()=>{
      try{
        await api("venice/host-folder",{path:folder.path});
        await refresh();setBrowsing(false);
      }catch(e){warn(e instanceof Error?e.message:"BF3-Spielordner konnte nicht gespeichert werden.");throw e;}
    });
  }
  async function prepare(){
    if(!name.trim()||port<1024||port>65535)return;
    await run(async()=>{
      try{
        const result=await api("venice",{action:"prepare",name:name.trim(),port,exposure,
          ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})});
        showTerms(result.terms);await refresh();
      }catch(e){warn(e instanceof Error?e.message:"Bedingungen konnten nicht geladen werden.");throw e;}
    });
  }
  async function decline(){
    await run(async()=>{
      try{await api("venice",{action:"decline"});await creation.clear();showTerms([]);await refresh();}
      catch(e){warn(e instanceof Error?e.message:"Entwurf konnte nicht verworfen werden.");throw e;}
    });
  }
  async function install(){
    if(!status?.pending||!terms.length||locked||installing)return;
    if(status.key?.status==="fehlt"||status.token?.status==="fehlt")return;
    setInstalling(true);warn("");
    await run(async()=>{
      try{
        await api("venice",{action:"install",creation:creation.values,owner:status.pending!.owner,revisions:terms.map(t=>t.revision)});
        await creation.clear();
        onNavigate?.("Meine Server");
      }catch(e){warn(e instanceof Error?e.message:"Battlefield 3 konnte nicht installiert werden.");throw e;}
      finally{setInstalling(false);}
    });
  }
  const pending=status?.pending??null;
  const keyReady=!!status?.key&&status.key.status!=="fehlt";
  const tokenReady=!!status?.token&&status.token.status!=="fehlt";
  const hostReady=!!status?.host.valid;
  const step2Done=!!pending&&keyReady&&tokenReady;
  const steps:SetupStage[]=[
    {title:"BF3-Spielordner auf dem Host auswählen",details:"Nur ein vorhandener Battlefield-3-Installationsordner mit bf3.exe wird schreibgeschützt eingebunden. Kein Upload und keine Kopie der Spieldateien.",state:hostReady?"done":"current"},
    {title:"Server-Key und EA-Token hinterlegen",details:"Server-Key (server.key) und EA-Anmeldetoken werden verschlüsselt gespeichert und nur beim Start an den Container übergeben.",state:step2Done?"done":hostReady?"current":"waiting"},
    {title:"Lizenz bestätigen und installieren",details:"Nach Zustimmung zur EA-Nutzungsvereinbarung lädt das Panel den offiziellen VU-Client, baut das Wine-Image und stoppt den Server nach dem Erststart.",state:installing||step2Done?"current":"waiting"},
  ];
  return <>
    <small>EXPERIMENTELL · WINE · HOST-ORDNER · VENICE UNLEASHED</small><h1>Battlefield 3 · Venice Unleashed</h1>
    <SetupGuide steps={steps}/>
    {error&&<p role="alert">{error}</p>}
    <section><h2>Battlefield-3-Spielordner</h2>
      <p>Der VU-Server benötigt eine vollständige, rechtmäßige Battlefield-3-Installation auf dem Host. Der Ordner wird allen BF3-Servern schreibgeschützt unter <code>/bf3</code> bereitgestellt und nicht hochgeladen oder verändert.</p>
      {status?.host.valid&&!browsing?<div className="setting-card">
        <div className="current-value"><span>Ausgewählter Host-Ordner</span><code>{status.host.path}</code></div>
        <p className="inline-success" role="status">bf3.exe gefunden. Der Ordner ist schreibgeschützt eingebunden.</p>
        {!pending&&<div className="form-actions"><button className="quiet" disabled={locked} onClick={()=>{setBrowsing(true);void loadFolders(status.host.path??"");}}>Anderen Ordner wählen</button></div>}
        {pending&&<p className="setting-note">Für einen Ordnerwechsel zuerst den Entwurf verwerfen oder unten die Bedingungen mit dem neuen Ordner neu laden.</p>}
      </div>:<div className="host-folder-browser">
        <div className="file-browser-toolbar">
          <div className="file-path"><span>Aktueller Ordner</span><code>{folder?.path||"Laufwerke"}</code></div>
          <div className="file-browser-buttons">
            {folder?.path&&<button className="quiet" disabled={locked} onClick={()=>void loadFolders("")}>Laufwerke / Wurzel</button>}
            {folder?.parent&&<button className="quiet" disabled={locked} onClick={()=>void loadFolders(folder.parent!)}>Nach oben</button>}
            {folder&&<button className="quiet" disabled={locked} onClick={()=>void loadFolders(folder.path)}>Aktualisieren</button>}
          </div>
        </div>
        {folder?.bf3&&<p className="inline-success" role="status">bf3.exe in diesem Ordner gefunden.</p>}
        {!folder?<p role="status">Ordner werden geladen …</p>:!folder.entries.length?<p>Keine Unterordner vorhanden.</p>:
          <ul className="file-list">{folder.entries.map(entry=><li key={entry.path}>
            <button className="file-entry" disabled={locked} onClick={()=>void loadFolders(entry.path)}>
              <span className="file-entry-icon dir" aria-hidden="true">📁</span>
              <span translate="no" className="file-entry-name">{entry.name}</span>
              <span className="file-entry-meta">{entry.bf3?"bf3.exe gefunden":"Ordner"}</span>
            </button>
          </li>)}</ul>}
        <div className="form-actions">
          <button disabled={locked||!folder?.bf3} onClick={()=>void chooseFolder()}>Diesen Ordner verwenden</button>
        </div>
        <p className="setting-note">Ordner nur anklicken; es gibt kein freies Pfad-Eingabefeld. Der Ordner muss bf3.exe enthalten.</p>
      </div>}
    </section>
    <section><h2>Server und Zugangsdaten</h2>
      <fieldset className="setup-form" disabled={locked||installing}>
        <div className="setup-fields">
          <SetupNameField value={name} onChange={rename}/>
          <SetupPortField label="UDP-Grundport" check={portCheck} onChange={edit}/>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        <PortList check={portCheck} defs={status?.template.ports}/>
        {exposure==="network"&&<p className="setting-note">Der Server ist im lokalen Netzwerk erreichbar. Für die VU-Serverliste und Beitritte von außen müssen Ports und Join-Adresse passen; die echte Erreichbarkeit wird erst beim Clienttest bestätigt.</p>}
        {creation.form}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||installing}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <SetupReview version={undefined} exposure={exposure} ports={portSummary(portCheck,String(port))} resources={resources}/>
        <SetupAction reason={creation.reason||(locked||installing?"Ein anderer Vorgang läuft.":"")||(!name.trim()?"Gib einen Namen für den Server ein.":"")||setupPortBlocker(portCheck)||(!hostReady?"Wähle zuerst den Battlefield-3-Spielordner.":"")||(!validResourceChoice(resources)?"Prüfe CPU und RAM.":"")} onClick={()=>void prepare()}>{pending?"Entwurf aktualisieren":"Weiter zu Schlüssel und Lizenz"}</SetupAction>
      </fieldset>
      {!hostReady&&<p className="setting-note">Zuerst den BF3-Spielordner auswählen. Bis dahin wird kein Download und kein Container gestartet.</p>}
      {pending&&<div className="venice-credentials">
        <h3>Zugangsdaten für diesen Server</h3>
        <p>Diese Angaben werden verschlüsselt im Tresor gespeichert und nicht in Logs oder Container-Argumente außerhalb des Aktivierungsprozesses geschrieben. Der EA-Token läuft regelmäßig ab und kann im Tresor ersetzt werden.</p>
        {status?.key&&<KeyFileField key={`${status.key.scope}:key`} entry={status.key} refresh={refresh}/>}
        {status?.token&&<SecretField key={`${status.token.scope}:token`} entry={status.token} refresh={refresh}/>}
      </div>}
      {pending&&<div className="license-box">
        <h3>Lizenz und Installation</h3>
        <SetupReview exposure={pending.exposure??"local"} ports={portSummary(portCheck,String(pending.port),pending.port)} resources={pending.cpuCores!==undefined&&pending.memoryMiB!==undefined?{cpuCores:pending.cpuCores,memoryMiB:pending.memoryMiB}:undefined}/>
        {!terms.length?<p>Für die Installation muss die aktuelle EA-Nutzungsvereinbarung geladen und ausdrücklich bestätigt werden. Oben „Weiter zu Schlüssel und Lizenz“ lädt den vollständigen Textlink und die aktuelle Fassung.</p>:
          <><p>Mit der Installation bestätigst du die aktuelle Fassung der EA-Nutzungsvereinbarung. Außerdem müssen Server-Key und EA-Token gespeichert sein.</p>
            {terms.map(term=><p key={term.url}><a href={term.url} target="_blank" rel="noreferrer">{term.label} vollständig lesen ↗</a></p>)}
            {!keyReady&&<p className="setting-note">Server-Key-Datei fehlt noch.</p>}
            {!tokenReady&&<p className="setting-note">EA-Token fehlt noch.</p>}
            <div className="form-actions">
              <button className="quiet" disabled={locked||installing} onClick={()=>void decline()}>Ablehnen</button>
              <button disabled={locked||installing||!keyReady||!tokenReady||pending.port!==port||portCheck.state!=="ok"} onClick={()=>void install()}>{installing?"Wird installiert …":"Annehmen und installieren"}</button>
            </div>
          </>}
      </div>}
    </section>
  </>;
}
