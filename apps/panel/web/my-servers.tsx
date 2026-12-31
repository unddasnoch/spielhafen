import {Switch} from "./ui.tsx";
import {RelayTargets} from "./setup-wizard.tsx";
﻿import {useEffect,useRef,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import {PortList,usePortCheck} from "./port-check.tsx";
import type {Server} from "./server.tsx";
import {BackupsTab,ConfigEditor,FilesTab,LogsTab,TShockSetup,ZomboidSetup} from "./server-tools.tsx";
import {AddressBox,NetworkChoice,RelayAddresses,useRelayAddresses,type Exposure} from "./network.tsx";
import {ActionBar,deleteConfirmName,EmptyState,InfoTile,SettingCard,TabHeader} from "./ui.tsx";
import {AutomationTab} from "./automation.tsx";
import {UpdateCard} from "./updates.tsx";
import {ModsTab} from "./mods.tsx";
import {DatabaseTab} from "./database.tsx";
import {Extensions} from "./extensions.tsx";
import {FilePicker} from "./file-picker.tsx";
import {toast} from "./toast.tsx";
import {PlayersTab} from "./players.tsx";
import {ServerLogDrawer} from "./server-log.tsx";
import {consoleSupport} from "../../../packages/docker/console-catalog.ts";
import {groupedPorts} from "../../../packages/templates/blueprint.ts";
import {kits} from "../../../packages/templates/server-kits.ts";
import {DuneSetup} from "./dune.tsx";
import {SoftwareCard} from "./software.tsx";
import {english,locale} from "./language.ts";
import {joinGuide} from "../../../packages/config/join.ts";
import {confirmDialog} from "./confirm.tsx";
import {HeapField,ResourceFields,formatCpuLimit,formatMemoryLimit,useResourceHost,validResourceChoice,type ResourceChoice} from "./resources.tsx";
import {javaHeapDefault,isJavaGame} from "../../../packages/templates/java-games.ts";

const STEAM_GAME_KINDS=new Set(["palworld","valheim","satisfactory","project-zomboid","seven-days-to-die","unturned","core-keeper","soulmask","rust","ark-se","conan-exiles","arma-reforger","csgo-legacy","v-rising","sons-of-the-forest"]);
const kindPath=(kind:string)=>kind==="venice-unleashed"?"venice":STEAM_GAME_KINDS.has(kind)||Object.hasOwn(kits,kind)?`game/${kind}`:kind;

type UpdateInfo={at:number;available:boolean|null;current:string;latest?:string;canUpdate?:boolean;detail?:string;error?:string};
type Item={owner:string;kind:string;game:string;brand?:string;name:string;port:number;
  generation?:number;
  protocol:string;ports:{port:number;protocol:string}[];exposure?:Exposure;addresses?:string[];state:"running"|"stopped"|"unknown"|"installing";players:{online:number;max:number}|null;
  resources?:{cpuPercent:number;memoryUsage:string;memoryLimit:string;memoryPercent:number}|null;details?:string[];version?:string;readiness?:string;maxClients?:number;
  update?:UpdateInfo|null;autoUpdate?:boolean;modsSupported?:boolean;edition?:string;heap?:number;
  limits?:{cpuCores:number|null;memoryMiB:number|null;autoRestart:boolean};
  limitDefaults?:{cpuCores:number|null;memoryMiB:number|null}};
type Inventory={list:Item[];updatesChecking?:boolean;lastCheck?:number};
type Props={locked:boolean;error:string;run:(fn:()=>Promise<void>)=>Promise<void>;minecraft:Server[];listHeading:ReactNode;
  minecraftDetails:(server:Server)=>ReactNode;navigate:(page:string)=>void;initialDetail?:string};

export function MyServers({locked,error,run,minecraft,listHeading,minecraftDetails,navigate,initialDetail=""}:Props){
  const [inventory,setInventory]=useState<Inventory>(),[detailKey,setDetailKey]=useState(initialDetail);
  const [deleting,setDeleting]=useState<Item>(),[deleteName,setDeleteName]=useState("");
  const [logItem,setLogItem]=useState<Item>();
  const [busyUpdate,setBusyUpdate]=useState("");
  const deleteDialog=useRef<HTMLDialogElement>(null);
  function normalize(value:Inventory):Inventory{
    return {list:Array.isArray(value?.list)?value.list.map(item=>({...item,addresses:Array.isArray(item.addresses)?item.addresses:[],
      details:Array.isArray(item.details)?item.details:[],exposure:item.exposure??"local"})):[],updatesChecking:!!value?.updatesChecking,lastCheck:value?.lastCheck??0};
  }
  async function refresh(){setInventory(normalize(await api("my-servers")));}
  useEffect(()=>{
    let active=true;
    const read=()=>api("my-servers").then((value:Inventory)=>{if(active)setInventory(normalize(value));}).catch(()=>{});
    void read();const timer=setInterval(read,5000);
    return()=>{active=false;clearInterval(timer);};
  },[]);
  async function control(item:Item,action:"start"|"stop"){
    await run(async()=>{
      await controlServer(item,action);
      await refresh();
    });
  }
  function openDetails(item:Item){
    rememberServer(item);
    setDetailKey(serverKey(item));
  }
  const list=inventory?.list??[];
  const relayKey=list.filter(i=>i.exposure==="playit").map(i=>`${i.owner}:${i.port}`).sort().join(",");
  const relay=useRelayAddresses(relayKey);
  const updatable=list.filter(item=>item.update?.available===true&&item.update.canUpdate);
  async function checkUpdates(){
    await run(async()=>{await api("my-servers/updates",{});await refresh();});
  }
  async function updateOne(item:Item){
    if(!item.update?.available||!item.update.canUpdate)return;
    const ok=await confirmDialog({
      tone:"warning",title:english?"Install update?":"Update installieren?",
      message:english?<><strong translate="no">{item.name}</strong> · Installed: {item.update.current} · Available: {item.update.latest??"latest version"}</>:<><strong translate="no">{item.name}</strong> · Installiert: {item.update.current} · Verfügbar: {item.update.latest??"neueste Version"}</>,
      detail:english?"The panel will stop the server if needed, back it up automatically and restart it if it was running.":"Der Server wird bei Bedarf gestoppt, automatisch gesichert und – falls er lief – danach neu gestartet.",
      confirmLabel:english?"Install update":"Update installieren",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    setBusyUpdate(`${item.kind}:${item.owner}`);
    try{
      await run(async()=>{
        const result=await api(`my-servers/${item.kind}/${item.owner}/update`,{});
        toast(result.restarted?`Update installiert, Server neu gestartet: ${result.to}`:`Update installiert: ${result.to}`);
      });
    }finally{setBusyUpdate("");await refresh().catch(()=>{});}
  }
  async function updateAll(){
    if(!updatable.length)return;
    const ok=await confirmDialog({
      tone:"warning",title:english?"Install all updates?":"Alle Updates installieren?",
      message:english?`Install all ${updatable.length} available updates?`:`Alle ${updatable.length} verfügbaren Updates installieren?`,
      detail:english?"Each server will be stopped if needed, backed up automatically and restarted if it was running. This may take a few minutes.":"Jeder Server wird bei Bedarf gestoppt, automatisch gesichert und – falls er lief – danach neu gestartet. Das kann einige Minuten dauern.",
      confirmLabel:english?"Install all":"Alle installieren",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{
      let done=0;
      try{
        for(const item of updatable){
          setBusyUpdate(`${item.kind}:${item.owner}`);
          await api(`my-servers/${item.kind}/${item.owner}/update`,{});
          done++;
        }
        toast(`${done} Update${done===1?"":"s"} installiert`);
      }finally{setBusyUpdate("");await refresh().catch(()=>{});}
    });
  }
  async function requestDelete(item:Item,code:string){
    if(code!==deleteConfirmName(item.name))return;
    const confirmValue=item.kind==="minecraft"||item.kind==="openmp"?item.name:String(item.port);
    if(item.kind==="minecraft")await api(`${item.owner}/manage`,{action:"delete",confirm:confirmValue});
    else if(item.kind==="fivem")await api("fivem",{action:"delete",id:item.owner,confirm:confirmValue});
    else if(item.kind==="openmp")await api("openmp",{action:"delete",id:item.owner,confirm:confirmValue});
    else await api(kindPath(item.kind),{action:"delete",id:item.owner,confirm:confirmValue});
  }
  function openDelete(item:Item){setDeleting(item);setDeleteName("");deleteDialog.current?.showModal();}
  function closeDelete(){deleteDialog.current?.close();setDeleting(undefined);setDeleteName("");}
  async function confirmDelete(){
    if(!deleting||deleteName!==deleteConfirmName(deleting.name))return;
    const item=deleting;
    let success=false;
    await run(async()=>{await requestDelete(item,deleteName);await refresh();success=true;});
    if(success)closeDelete();
  }
  const selected=list.find(item=>`${item.kind}:${item.owner}`===detailKey);
  if(selected&&selected.state!=="installing"){
    const mc=selected.kind==="minecraft"?minecraft.find(server=>server.owner===selected.owner):undefined;
    return <div className="server-detail-view">
      <button type="button" className="quiet server-detail-back" onClick={()=>setDetailKey("")}>← Zurück zu Meine Server</button>
      {selected.exposure==="playit"&&<><RelayAddresses ports={relay} owner={selected.owner}/><RelayTargets servers owner={selected.owner} key={`${selected.owner}:${selected.port}`}/></>}
      {mc?minecraftDetails(mc):selected.kind==="minecraft"?<p role="status">Minecraft-Details werden geladen …</p>:<ServerSettings item={selected} locked={locked} error={error} run={run} refresh={refresh}
        toggle={()=>control(selected,selected.state==="running"?"stop":"start")} onBack={()=>setDetailKey("")}/>}
    </div>;
  }
  return <>{listHeading}{error&&<p role="alert">{error}</p>}
    {relayKey&&<RelayTargets servers key={relayKey}/>}
    <DuneSetup compact/>
    <SoftwareCard list/>
    {!inventory?<p>Serverliste wird geladen …</p>:!list.length?<section><p>Lege im Katalog einen Server an. Installierte Server erscheinen hier gesammelt.</p></section>:<>
      <div className="updates-toolbar">
        <div className="updates-toolbar-text">
          <strong>{updatable.length?`${updatable.length} Update${updatable.length===1?"":"s"} verfügbar`:"Alle Server aktuell"}</strong>
          <span>{inventory.updatesChecking?"Update-Prüfung läuft …":inventory.lastCheck?`Zuletzt geprüft: ${new Date(inventory.lastCheck).toLocaleString(locale)}`:"Noch nicht geprüft"}</span>
        </div>
        <div className="updates-toolbar-actions">
          <button className="quiet" disabled={locked||inventory.updatesChecking} onClick={()=>void checkUpdates()}>{inventory.updatesChecking?"Prüfung läuft …":"Jetzt auf Updates prüfen"}</button>
          {updatable.length>0&&<button disabled={locked||!!busyUpdate} onClick={()=>void updateAll()}>Alle aktualisieren ({updatable.length})</button>}
        </div>
      </div>
      <div className="cards server-list">{list.map(item=>{
        if(item.state==="installing")return <article className="server-card" key={serverKey(item)} aria-busy="true">
          <div className="server-card-content">
            <div className="server-card-top"><span className="server-game-name">{item.game}</span>
              <span className="server-state unknown" role="status" translate="no"><i/>{serverStateLabel(item)}</span></div>
            <h3 translate="no">{item.name}</h3>
            <p translate="no">{english?"The server will stop automatically after initialization. Settings unlock once it stops.":"Nach der Einrichtung stoppt der Server automatisch. Danach kannst du die Einstellungen öffnen."}</p>
            <footer className="server-card-actions"><button disabled>Details</button></footer>
          </div>
        </article>;
        const mc=item.kind==="minecraft"?minecraft.find(server=>server.owner===item.owner):undefined;
        const unknown=item.state==="unknown";
        const running=item.state==="running";
        const resourceState=unknown?"Status unklar":running?"Nicht verfügbar":"Server gestoppt";
        const itemKey=serverKey(item);
        return <article className={`server-card ${running?"is-running":unknown?"is-unknown":"is-stopped"}`} key={itemKey}>
          <div className="server-card-content">
            <div className="server-card-top">
              <div className="server-game-mark" aria-hidden="true">{item.brand?<img src={`/brands/${item.brand}`} alt="" loading="lazy" draggable={false}/>:item.game.split(/\s+/).map(part=>part[0]).join("").slice(0,2).toUpperCase()}</div>
              <div className="server-card-meta"><span className="server-game-name">{item.game}</span>
                <span className={`server-state ${running?"online":unknown?"unknown":"offline"}`}><i/>{serverStateLabel(item)}</span>
                <span className="server-version">{item.version||item.update?.current||"Version unbekannt"}</span>
              </div>
              {item.update?.available===true&&item.update.canUpdate&&<button className={`update-pill${busyUpdate===itemKey?" is-busy":""}`} disabled={locked||!!busyUpdate} title={item.update.detail??"Update verfügbar"} onClick={()=>void updateOne(item)}>{busyUpdate===itemKey?"Update läuft …":"Update verfügbar"}</button>}
              <button type="button" className="quiet server-log-trigger" aria-label={`${item.name} · Serverlog öffnen`} title="Serverlog im Fenster öffnen" onClick={()=>{rememberServer(item);setLogItem(item);}}><span aria-hidden="true">▤</span> Log</button>
              <button className="quiet server-details-action" aria-label={`${item.name} · Details öffnen`} title="Serverdetails und Einstellungen" onClick={()=>openDetails(item)}>Details</button>
            </div>
            <div className="server-card-title-row"><h3 translate="no">{item.name}</h3>
              <div className="server-address-block"><span className="server-overline">ADRESSE</span>
                <div className="server-addresses">{(item.addresses??[]).length?item.addresses!.map(address=><AddressBox key={address} address={`${address}:${item.port}`} compact/>):<span className="muted">Nicht verfügbar</span>}
                  {item.exposure==="playit"&&<RelayAddresses ports={relay} owner={item.owner}/>}
                </div>
              </div>
            </div>
            <div className="server-resource-grid" aria-label="Ressourcennutzung">
              <ResourceMetric label="CPU" value={item.resources?`${item.resources.cpuPercent.toFixed(1)}%`:resourceState} percent={item.resources?item.resources.cpuPercent:null}/>
              <ResourceMetric label="ARBEITSSPEICHER" value={item.resources?`${item.resources.memoryUsage} / ${item.resources.memoryLimit}`:resourceState} percent={item.resources?item.resources.memoryPercent:null}/>
            </div>
            <div className="server-card-facts"><div><span>Spieler</span><strong>{item.players?`${item.players.online} / ${item.players.max}`:"Nicht verfügbar"}</strong></div>
              <div><span>Ports</span>{groupedPorts(item.ports).map(line=><strong key={line}>{line}</strong>)}</div></div>
            <footer className="server-card-actions">
              {running?<button className="server-stop" disabled={locked||unknown} onClick={()=>void control(item,"stop")}>Server stoppen</button>:
                <button className="server-start" disabled={locked||unknown} onClick={()=>void control(item,"start")}>Server starten</button>}
              <button className="danger server-delete" title={running?"Zum Löschen zuerst stoppen.":unknown?"Serverstatus ist unbekannt.":undefined} disabled={locked||unknown||running} onClick={()=>openDelete(item)}>Löschen</button>
            </footer>
            {unknown&&<p className="setting-note">Serverstatus unbekannt. Prüfe Docker im Systemcheck.</p>}
          </div>
        </article>;
      })}</div></>}
    <dialog ref={deleteDialog} className="confirm-dialog" onCancel={e=>{e.preventDefault();if(!locked)closeDelete();}}>
      {deleting&&<>
        <div className="confirm-icon" aria-hidden="true">!</div>
        <h2>Server löschen?</h2>
        <p>Du bist dabei, den Server <strong translate="no">{deleting.name}</strong> dauerhaft zu löschen. Alle Serverdaten und das Server-Volume werden entfernt. Dieser Vorgang kann nicht rückgängig gemacht werden.</p>
        <p className="delete-code-box">Löschcode: <code>{deleteConfirmName(deleting.name)}</code></p>
        <label>Zur Bestätigung den Löschcode eingeben
          <input autoFocus value={deleteName} onChange={e=>setDeleteName(e.target.value)} placeholder="Löschcode eingeben" autoComplete="off" spellCheck={false}/>
        </label>
        <p className="confirm-hint">{deleteName&&deleteName!==deleteConfirmName(deleting.name)?"Der Löschcode stimmt noch nicht überein.":"Der Code wird nur in diesem Löschfenster angezeigt."}</p>
        <div className="confirm-actions">
          <button type="button" className="quiet" onClick={closeDelete}>Abbrechen</button>
          <button type="button" className="danger" disabled={deleteName!==deleteConfirmName(deleting.name)||locked} onClick={()=>void confirmDelete()}>Löschen</button>
        </div>
      </>}
    </dialog>
    {logItem&&<ServerLogDrawer kind={logItem.kind} owner={logItem.owner} name={logItem.name} close={()=>setLogItem(undefined)}/>}
  </>;
}

function ResourceMetric({label,value,percent}:{label:string;value:string;percent:number|null}){
  const visual=percent===null?0:Math.max(0,Math.min(100,percent));
  return <div className="server-resource">
    <span className="server-overline">{label}</span>
    <strong title={value}>{value}</strong>
    <progress max={100} value={visual} aria-label={`${label}: ${value}`} className={percent===null?"is-empty":""}/>
  </div>;
}

function ServerSettings({item,locked,error,run,refresh,toggle,onBack}:{item:Item;locked:boolean;error:string;run:(fn:()=>Promise<void>)=>Promise<void>;
  refresh:()=>Promise<void>;toggle:()=>Promise<void>;onBack:()=>void}){
  const [port,setPort]=useState(item.port);
  const [name,setName]=useState(item.name),[maxClients,setMaxClients]=useState(item.maxClients??8);
  const limits=item.limits??{cpuCores:item.limitDefaults?.cpuCores??null,memoryMiB:item.limitDefaults?.memoryMiB??null,autoRestart:false};
  const java=isJavaGame(item.kind),currentHeap=item.heap??(java?javaHeapDefault(item.kind):0);
  const [cpuLimit,setCpuLimit]=useState<number|null>(limits.cpuCores),[memoryLimit,setMemoryLimit]=useState<number|null>(limits.memoryMiB),[limitMsg,setLimitMsg]=useState("");
  const [javaHeap,setJavaHeap]=useState(currentHeap);
  const [ompRcon,setOmpRcon]=useState(""),[ompRconMsg,setOmpRconMsg]=useState("");
  const ompRconOk=/^[A-Za-z0-9]{8,32}$/.test(ompRcon)&&!/^change-?me\d*$/i.test(ompRcon);
  const resourceHost=useResourceHost();
  const limitChoice:ResourceChoice={cpuCores:cpuLimit,memoryMiB:java?javaHeap+1024:memoryLimit};
  const limitsChanged=java?cpuLimit!==limits.cpuCores||javaHeap!==currentHeap:cpuLimit!==limits.cpuCores||memoryLimit!==limits.memoryMiB;
  const databaseSupported=["minecraft","fivem","openmp"].includes(item.kind),extensionsSupported=databaseSupported||["rust","cs2"].includes(item.kind)||(item.kind==="terraria"&&item.edition==="tshock");
  const [tab,setTab]=useState<"Übersicht"|"Einstellungen"|"Konfiguration"|"Mods"|"Dateien"|"Spieler"|"Terminal"|"Backups"|"Automation"|"Datenbank"|"Erweiterungen">("Übersicht");
  const consoleProfile=consoleSupport(item.kind),playerManager=consoleProfile.players?.list?consoleProfile.players:undefined;
  useEffect(()=>{setPort(item.port);setName(item.name);setMaxClients(item.maxClients??8);},[item.port,item.owner,item.name,item.maxClients]);
  useEffect(()=>{setCpuLimit(limits.cpuCores);setMemoryLimit(limits.memoryMiB);setJavaHeap(item.heap??(java?javaHeapDefault(item.kind):0));},[item.owner,limits.cpuCores,limits.memoryMiB,item.heap,item.kind]);
  useEffect(()=>{setLimitMsg("");setOmpRcon("");setOmpRconMsg("");},[item.owner]);
  useEffect(()=>{if(tab==="Mods"&&!item.modsSupported)setTab("Übersicht");},[item.owner,item.modsSupported,tab]);
  const isRunning=item.state==="running",unknown=item.state==="unknown";
  const portCheck=usePortCheck({kind:item.kind,owner:item.owner,port,enabled:tab==="Einstellungen"&&!locked&&!unknown&&!isRunning});
  const portOk=portCheck.result?.ok===true;
  const addressList=(item.addresses??[]).map(address=>`${address}:${item.port}`);
  async function applyPort(){
    if(item.state!=="stopped"||!portOk||port===item.port)return;
    const ok=await confirmDialog({
      tone:"primary",title:english?"Change port?":"Port ändern?",
      message:english?`Change port ${item.port} to ${port}?`:`Port ${item.port} auf ${port} ändern?`,
      detail:english?"The server must be stopped. Docker will recreate the port binding and keep the data volume.":"Der Server muss gestoppt sein. Docker erstellt die neue Portbindung; das Serverdaten-Volume bleibt erhalten.",
      confirmLabel:english?"Change port":"Port ändern",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{
      await api("my-servers",{action:"port",kind:item.kind,owner:item.owner,port});
      await refresh();onBack();
    });
  }
  async function saveFivem(){
    await run(async()=>{await api("fivem",{action:"settings",id:item.owner,name:name.trim(),maxClients});await refresh();});
  }
  async function applyExposure(next:Exposure){
    if(next===(item.exposure??"local"))return;
    const ok=await confirmDialog({
      tone:"primary",title:english?"Change network access?":"Netzwerkzugriff umstellen?",
      message:english?"Change the network mode for this server?":"Möchtest du den Netzwerkzugriff dieses Servers umstellen?",
      detail:english?"The server must be stopped. The data volume is kept; the container is reconnected.":"Der Server muss gestoppt sein. Das Datenvolume bleibt erhalten; der Container wird neu angebunden.",
      confirmLabel:english?"Change access":"Zugriff umstellen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{
      await api(kindPath(item.kind),{action:"exposure",id:item.owner,exposure:next});
      await refresh();
    });
  }
  async function applyLimits(){
    setLimitMsg("");
    await run(async()=>{
      const body=java?{cpuCores:cpuLimit,memoryMiB:javaHeap+1024,heap:javaHeap,autoRestart:limits.autoRestart}:{cpuCores:cpuLimit,memoryMiB:memoryLimit,autoRestart:limits.autoRestart};
      await api(`my-servers/${item.kind}/${item.owner}/resources`,body);
      await refresh();setLimitMsg(java?(english?"CPU and memory saved.":"CPU und Arbeitsspeicher gespeichert."):"CPU- und RAM-Limit gespeichert.");
    });
  }
  async function toggleAutoRestart(next:boolean){
    await run(async()=>{
      const body=java?{cpuCores:limits.cpuCores,memoryMiB:currentHeap+1024,heap:currentHeap,autoRestart:next}:{cpuCores:limits.cpuCores,memoryMiB:limits.memoryMiB,autoRestart:next};
      await api(`my-servers/${item.kind}/${item.owner}/resources`,body);
      await refresh();
    });
  }
  async function changeOmpMode(mode:string){
    await run(async()=>{await api("openmp",{action:"mode",id:item.owner,mode});await refresh();});
  }
  async function uploadOmp(file:File){
    await run(async()=>{await api("openmp?id="+item.owner,file);await refresh();});
  }
  async function saveOmpRcon(){
    setOmpRconMsg("");
    await run(async()=>{
      await api("openmp",{action:"rcon",id:item.owner,rconPassword:ompRcon});
      setOmpRcon("");setOmpRconMsg("RCON-Passwort geändert. Es gilt nach dem nächsten Serverstart.");
    });
  }
  const statusLabel=serverStateLabel(item);
  if(item.state==="installing")return <p role="status">{statusLabel}</p>;
  const exposedLabel=item.exposure==="playit"?"LAN + playit.gg":item.exposure==="network"?"LAN":"Loopback";
  return <><div className="server-detail-heading"><div><small>{item.game} · SERVERDETAILS</small><h1 translate="no">{item.name}</h1></div>
      <div className="server-detail-controls">
        <span className={`server-state ${isRunning?"online":unknown?"unknown":"offline"}`}><i/>{statusLabel}</span>
        <div className="power-controls" role="group" aria-label="Serversteuerung">
          <button type="button" className="power-button play" disabled={locked||unknown||isRunning} onClick={()=>void toggle()} aria-label="Server starten" title="Server starten">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.2 15.2 10l-8.7 5.8z"/></svg>
          </button>
          <button type="button" className="power-button stop" disabled={locked||unknown||!isRunning} onClick={()=>void toggle()} aria-label="Server stoppen" title="Server stoppen">
            <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="5.5" width="9" height="9" rx="1.5"/></svg>
          </button>
        </div>
      </div></div>
    {error&&<p role="alert">{error}</p>}
    <nav className="server-tabs" aria-label="Serverdetails">
      {(["Übersicht","Einstellungen","Konfiguration",...(item.modsSupported?["Mods" as const]:[]),"Dateien",...(playerManager?["Spieler" as const]:[]),"Terminal",...(extensionsSupported?["Erweiterungen" as const]:[]),...(databaseSupported?["Datenbank" as const]:[]),"Backups","Automation"] as const).map(value=><button key={value} className={tab===value?"current":"quiet"} aria-pressed={tab===value} onClick={()=>setTab(value)}>{value==="Datenbank"&&english?"Database":value==="Erweiterungen"&&english?"Extensions":value}</button>)}
    </nav>
    {tab==="Datenbank"&&databaseSupported&&<DatabaseTab key={item.owner} kind={item.kind} owner={item.owner} disabled={locked||isRunning||unknown}/>}
    {tab==="Erweiterungen"&&extensionsSupported&&<Extensions key={item.owner} kind={item.kind} owner={item.owner} disabled={locked||isRunning||unknown}/>}
    {tab==="Übersicht"&&<section className="server-tab-panel">
      <TabHeader title="Übersicht" description="Status, Erreichbarkeit und zentrale Serverdaten auf einen Blick."/>
      {unknown&&<p role="status">Serverstatus ist unbekannt. Änderungen sind vorsorglich gesperrt.</p>}
      <div className="info-grid">
        <InfoTile label="Container" value={unknown?"Unbekannt":isRunning?"Läuft":"Gestoppt"} hint={item.details?.[0]} tone={isRunning?"ok":unknown?"warn":"muted"}/>
        <InfoTile label={english?"Game readiness":"Spielbereitschaft"} value={unknown?"Unbekannt":!isRunning?"Gestoppt":item.generation!==undefined?serverStateLabel(item):item.readiness??(item.players?"Spielabfrage beantwortet":"Ungeprüft")} hint={item.version||"Version unbekannt"}/>
        <InfoTile label="Spieler" value={item.players?`${item.players.online} / ${item.players.max}`:"Nicht verfügbar"} hint={item.players?"Aktuell verbunden":"Keine Live-Spielerzahl"}/>
        <InfoTile label="Spielport" value={`${item.port}`} hint={groupedPorts(item.ports).join(" · ")}/>
        <InfoTile label="Netzwerk" value={exposedLabel} hint={item.exposure!=="local"?"Alle IPv4-Schnittstellen":"Lokale Bindung"}/>
      </div>
      <SettingCard title="Verbindungsadressen" description={joinGuide(item.kind,english,addressList[0])}>
        <p>{english?"Local client join: unverified · External client join: unverified":"Lokaler Beitritt: ungeprüft · Externer Beitritt: ungeprüft"}</p>
        {addressList.length?<div className="address-list">{addressList.map(address=><AddressBox key={address} address={address}/>)}</div>:<p role="status">LAN-IP nicht gefunden. Prüfe die Netzwerkkonfiguration des Hosts.</p>}
      </SettingCard>
      {item.kind==="terraria"&&item.edition==="tshock"&&<TShockSetup key={item.owner} owner={item.owner}/>}
      {item.kind==="project-zomboid"&&<ZomboidSetup key={item.owner} owner={item.owner}/>}
      {(item.details??[]).length>0&&<SettingCard title="Serverdetails" description="Version, Laufzeit und technische Zusatzinformationen.">
        <ul className="detail-list">{item.details!.map(value=><li key={value}>{value}</li>)}</ul>
      </SettingCard>}
      <UpdateCard kind={item.kind} owner={item.owner} locked={locked} run={run} onChanged={refresh}/>
    </section>}
    {tab==="Einstellungen"&&<section className="server-tab-panel">
      <TabHeader title="Einstellungen" description="Spielport und Netzwerkzugriff. Änderungen sind nur bei gestopptem Server möglich."/>
      {isRunning&&<p role="status"><strong>Server läuft:</strong> Einstellungen sind gesperrt. Stoppe den Server oben über die rote Stopp-Schaltfläche, um Änderungen vorzunehmen.</p>}
      <div className="settings-grid">
        <SettingCard title="Spielport" description="Der Port wird nach der Eingabe automatisch geprüft (Panel-Reservierungen und lokale TCP/UDP-Belegung). Das Datenvolume bleibt erhalten." disabled={isRunning||unknown}>
          <div className="current-value"><span>Aktueller Port</span><code>{item.port}</code></div>
          <label>Neuer Port<input type="number" inputMode="numeric" className={`port-input${portCheck.className?` ${portCheck.className}`:""}`} min={1024} max={65535} value={port||""} disabled={locked||unknown||isRunning}
            onChange={event=>setPort(Number(event.target.value))} aria-invalid={portCheck.state==="bad"||undefined} title={portCheck.result?.message}/></label>
          <ActionBar align="center">
            <button disabled={locked||unknown||isRunning||!portOk||port===item.port} onClick={()=>void applyPort()}>Port übernehmen</button>
          </ActionBar>
          <PortList check={portCheck}/>
          {portCheck.result&&(portCheck.definitions?.length??0)<2&&<p className={portCheck.result.ok?"inline-success":"port-error-text"} role="status">{portCheck.result.message}</p>}
        </SettingCard>
        {item.kind!=="fivem"?<SettingCard title="Netzwerkzugriff" description="Standardmäßig ist der Server nur auf diesem PC erreichbar. Für andere Geräte im lokalen Netzwerk kannst du Netzwerkzugriff erlauben." disabled={isRunning||unknown}>
          <div className="current-value"><span>Aktueller Modus</span><code>{exposedLabel}</code></div>
          <NetworkChoice value={item.exposure??"local"} disabled={locked||unknown||isRunning} onChange={next=>void applyExposure(next)}/>
          <p className="setting-note">Firewall des Hosts prüfen. Keine Router-Portweiterleitung einrichten.</p>
        </SettingCard>:<SettingCard title="Netzwerkzugriff" description="FiveM nutzt TCP und UDP auf demselben Port. Die Netzwerkbindung wird beim Anlegen des Servers festgelegt." disabled={isRunning||unknown}>
          <div className="current-value"><span>Aktueller Modus</span><code>{exposedLabel}</code></div>
        </SettingCard>}
        <SettingCard title={english?"CPU & memory":"CPU & Arbeitsspeicher"} description={java?(english?"Controls CPU time and memory for the game (RAM + JVM buffer). Docker automatically adds a 1024 MiB JVM buffer. Changes are only possible while stopped.":"Steuert CPU-Zeit und Arbeitsspeicher für das Spiel (RAM + JVM-Puffer). Docker ergänzt automatisch 1024 MiB JVM-Puffer. Änderungen nur bei gestopptem Server."):"Legt fest, wie viel CPU-Zeit (Threads bzw. Kerne) und RAM der Server-Container maximal nutzen darf – als hartes Docker-Limit. Änderungen sind nur bei gestopptem Server möglich; „Unbegrenzt“ entfernt das jeweilige Limit."} disabled={isRunning||unknown}>
          {item.limitDefaults?<ResourceFields defaults={item.limitDefaults} value={limitChoice} onChange={value=>{setCpuLimit(value.cpuCores);if(!java)setMemoryLimit(value.memoryMiB);setLimitMsg("");}} disabled={locked||unknown||isRunning} cpuOnly={java}
            leading={java?(host=><HeapField value={javaHeap} onChange={value=>{setJavaHeap(value);setLimitMsg("");}} disabled={locked||unknown||isRunning} host={host} recommendedMiB={javaHeapDefault(item.kind)}/>):undefined}/>
            :<p className="setting-note">Empfohlene Werte werden geladen …</p>}
          <p className="setting-note">{java
            ?(english?`Currently saved: CPU ${formatCpuLimit(limits.cpuCores,resourceHost)} · Memory ${formatMemoryLimit(currentHeap)} · Container limit ${formatMemoryLimit(currentHeap+1024)} (automatic).`:`Aktuell gespeichert: CPU ${formatCpuLimit(limits.cpuCores,resourceHost)} · Arbeitsspeicher ${formatMemoryLimit(currentHeap)} · Container-Limit ${formatMemoryLimit(currentHeap+1024)} (automatisch).`)
            :(english?`Currently saved: CPU ${formatCpuLimit(limits.cpuCores,resourceHost)} · RAM ${formatMemoryLimit(limits.memoryMiB)}.`:`Aktuell gespeichert: CPU ${formatCpuLimit(limits.cpuCores,resourceHost)} · RAM ${formatMemoryLimit(limits.memoryMiB)}.`)}</p>
          {limitMsg&&<p className="inline-success" role="status">{limitMsg}</p>}
          <ActionBar align="center">
            <button disabled={locked||unknown||isRunning||!validResourceChoice(limitChoice)||!limitsChanged} onClick={()=>void applyLimits()}>{java?(english?"Apply CPU & memory":"CPU & Arbeitsspeicher übernehmen"):"CPU & RAM übernehmen"}</button>
          </ActionBar>
        </SettingCard>
        <SettingCard title="Automatischer Neustart" description="Startet den Server-Container nach einem Absturz automatisch neu (Docker-Restart-Policy on-failure). Ein manuelles Stoppen bleibt ein Stopp.">
          <label className="resource-check"><Switch help={["Startet den Container nach einem Absturz erneut.","Restarts the container after a crash."]} checked={limits.autoRestart} disabled={locked||unknown} onChange={e=>void toggleAutoRestart(e.target.checked)}/> Bei Absturz automatisch neu starten</label>
          <p className="setting-note">{limits.autoRestart?"Aktiv: Nach einem Absturz startet Docker den Container automatisch erneut.":"Aus: Nach einem Absturz bleibt der Server gestoppt, bis du ihn manuell startest."}</p>
        </SettingCard>
      </div>
    </section>}
    {tab==="Konfiguration"&&(!["minecraft","fivem","openmp"].includes(item.kind)?
      <ConfigEditor kind={item.kind} owner={item.owner} state={item.state} locked={locked} run={run}/>:
      <section><h2>Konfiguration</h2>
        {item.kind==="fivem"&&<>
          <p>Servername und maximale Spielerzahl werden beim nächsten Start in die geschützte FXServer-Konfiguration geschrieben. Der Cfx-Schlüssel bleibt verschlüsselt im Tresor und wird nie angezeigt.</p>
          <fieldset className="settings" disabled={locked||unknown||isRunning}>
            <label>Servername<input value={name} maxLength={48} onChange={event=>setName(event.target.value)}/></label>
            <label>Maximale Spieler<input type="number" min={1} max={48} value={maxClients} onChange={event=>setMaxClients(Number(event.target.value))}/></label>
            <button disabled={!name.trim()||maxClients<1||maxClients>48||(name.trim()===item.name&&maxClients===(item.maxClients??8))} onClick={()=>void saveFivem()}>Einstellungen speichern</button>
          </fieldset>
          {isRunning&&<p role="status">FiveM zuerst stoppen, um Einstellungen zu ändern.</p>}
        </>}
        {item.kind==="openmp"&&<>
          <p>Gamemode und eigene AMX-Dateien nur bei gestopptem Server ändern. Eigene .amx-Dateien führen Code im Container aus; nur vertrauenswürdige Skripte ohne externe Plugins verwenden.</p>
          <fieldset className="settings" disabled={locked||unknown||isRunning}>
            <div className="form-actions">
              {["gungame","derby","simpletdm"].map(mode=><button className="quiet" key={mode} onClick={()=>void changeOmpMode(mode)}>{mode}</button>)}
            </div>
            <FilePicker compact accept=".amx" disabled={locked||unknown||isRunning} title="Eigene AMX-Datei auswählen" hint="Kompilierte .amx bis 16 MiB · hier ablegen oder auswählen" onSelect={file=>void uploadOmp(file)}/>
          </fieldset>
          {isRunning&&<p role="status">open.mp zuerst stoppen, um Gamemode oder Dateien zu ändern.</p>}
          <h3>RCON-Passwort ändern</h3>
          <p>Nur bei gestopptem Server. Das neue Passwort wird in der open.mp-Konfiguration gespeichert und gilt nach dem nächsten Serverstart.</p>
          <fieldset className="settings" disabled={locked||unknown||isRunning}>
            <label>Neues RCON-Passwort<input type="password" value={ompRcon} minLength={8} maxLength={32} autoComplete="new-password" spellCheck={false} placeholder="8–32 Zeichen, Buchstaben und Zahlen" onChange={e=>{setOmpRcon(e.target.value);setOmpRconMsg("");}} aria-invalid={ompRcon.length>0&&!ompRconOk||undefined}/></label>
            <button disabled={!ompRconOk||locked||unknown||isRunning} onClick={()=>void saveOmpRcon()}>RCON-Passwort speichern</button>
          </fieldset>
          {ompRconMsg&&<p role="status">{ompRconMsg}</p>}
        </>}
      </section>)}
    {tab==="Mods"&&item.modsSupported&&<ModsTab kind={item.kind} owner={item.owner} state={item.state} locked={locked} run={run}/>}
    {tab==="Dateien"&&<FilesTab kind={item.kind} owner={item.owner} state={item.state} locked={locked}/>}
    {tab==="Spieler"&&playerManager&&<PlayersTab kind={item.kind} owner={item.owner} state={item.state} locked={locked}/>}
    {tab==="Terminal"&&<LogsTab kind={item.kind} owner={item.owner}/>}
    {tab==="Backups"&&<BackupsTab kind={item.kind} owner={item.owner} state={item.state} locked={locked} run={run} onRestore={refresh}/>}
    {tab==="Automation"&&<AutomationTab kind={item.kind} owner={item.owner} locked={locked} run={run}/>}
  </>;
}

function serverKey(item:Item){return item.kind+":"+item.owner;}
function rememberServer(item:Item){localStorage.setItem("panel.recentServer",serverKey(item));}
function serverStateLabel(item:Item){
  if(item.state==="installing")return english?"Installing":"Wird installiert";
  if(item.state==="unknown")return "Unbekannt";
  if(item.state==="stopped")return "Gestoppt";
  if(item.generation!==undefined)return `${english?"Generating world":"Weltgenerierung"} · ${item.generation.toLocaleString(locale)} %`;
  return item.readiness||"Läuft";
}
async function controlServer(item:Item,action:"start"|"stop"){
  await api(item.kind==="minecraft"?"action":kindPath(item.kind),{action,id:item.owner});
  rememberServer(item);
}

export function RecentServer({locked,run,open}:{locked:boolean;run:Props["run"];open:(key:string)=>void}){
  const key=localStorage.getItem("panel.recentServer");
  const [item,setItem]=useState<Item|null>();
  useEffect(()=>{
    if(!key)return;
    let active=true;
    const refresh=async()=>{
      try{
        const {list}:Inventory=await api("my-servers");
        if(active)setItem(list.find(server=>serverKey(server)===key)??null);
      }catch{if(active)setItem(null);}
    };
    void refresh();
    const timer=setInterval(()=>void refresh(),5000);
    return()=>{active=false;clearInterval(timer);};
  },[key]);
  return <section className="recent-server">
    <h2>Zuletzt genutzter Server</h2>
    {!item?<p>{key&&item===undefined?"Serverstatus wird geladen …":"Öffne einen Server in der Serverübersicht, damit er hier angezeigt wird."}</p>:<>
      <p><strong translate="no">{item.name}</strong> · {serverStateLabel(item)}</p>
      <div className="row">
        <button className="quiet" disabled={item.state==="installing"} onClick={()=>open(serverKey(item))}>Details öffnen</button>
        {item.state==="stopped"&&<button disabled={locked} onClick={()=>void run(async()=>{
          await controlServer(item,"start");
          const {list}:Inventory=await api("my-servers");
          setItem(list.find(server=>serverKey(server)===key)??null);
        })}>Server starten</button>}
      </div>
    </>}
  </section>;
}
