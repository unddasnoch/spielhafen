import {useEffect,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import type {Server} from "./server.tsx";
import {BackupsTab,ConfigEditor,FilesTab,LogsTab} from "./server-tools.tsx";
import {AddressBox,NetworkChoice,type Exposure} from "./network.tsx";

type Item={owner:string;kind:string;game:string;name:string;port:number;
  protocol:"TCP"|"UDP";exposure?:"local"|"network";addresses?:string[];state:"running"|"stopped"|"unknown";players:{online:number;max:number}|null;
  resources?:{cpuPercent:number;memoryUsage:string;memoryLimit:string;memoryPercent:number}|null;details?:string[];maxClients?:number};
type Inventory={list:Item[]};
type Props={locked:boolean;error:string;run:(fn:()=>Promise<void>)=>Promise<void>;minecraft:Server[];
  minecraftDetails:(server:Server)=>ReactNode;navigate:(page:string)=>void};

export function MyServers({locked,error,run,minecraft,minecraftDetails,navigate}:Props){
  const [inventory,setInventory]=useState<Inventory>(),[detailKey,setDetailKey]=useState("");
  function normalize(value:Inventory){
    return {list:Array.isArray(value?.list)?value.list.map(item=>({...item,addresses:Array.isArray(item.addresses)?item.addresses:[],
      details:Array.isArray(item.details)?item.details:[],exposure:item.exposure??"local"})):[]};
  }
  async function refresh(){setInventory(normalize(await api("my-servers")));}
  useEffect(()=>{
    let active=true;
    const read=()=>api("my-servers").then((value:Inventory)=>{if(active)setInventory(normalize(value));}).catch(()=>{});
    void read();const timer=setInterval(read,5000);
    return()=>{active=false;clearInterval(timer);};
  },[]);
  async function control(item:Item,action:"start"|"stop"|"delete"){
    let confirmValue="";
    if(action==="delete"){
      const expected=item.kind==="minecraft"||item.kind==="openmp"?item.name:String(item.port);
      confirmValue=window.prompt(`Zum Löschen von ${item.name} bitte ${item.kind==="minecraft"||item.kind==="openmp"?"den Servernamen":"dem Port"} „${expected}“ eingeben.`)??"";
      if(confirmValue!==expected)return;
    }
    await run(async()=>{
      if(item.kind==="minecraft"){
        if(action==="delete")await api(`${item.owner}/manage`,{action,confirm:confirmValue});
        else await api("action",{action,id:item.owner});
      }else if(item.kind==="fivem"){
        await api("fivem",action==="delete"?{action,id:item.owner,confirm:String(item.port)}:{action,id:item.owner});
      }else if(item.kind==="openmp"){
        await api("openmp",action==="delete"?{action,id:item.owner,confirm:confirmValue}:{action,id:item.owner});
      }else{
        const path=item.kind==="cs2"||item.kind==="enshrouded"?item.kind:`game/${item.kind}`;
        await api(path,action==="delete"?{action,id:item.owner,confirm:String(item.port)}:{action,id:item.owner});
      }
      await refresh();
    });
  }
  const list=inventory?.list??[];
  const selected=list.find(item=>`${item.kind}:${item.owner}`===detailKey);
  if(selected){
    const mc=selected.kind==="minecraft"?minecraft.find(server=>server.owner===selected.owner):undefined;
    return <><button className="quiet" onClick={()=>setDetailKey("")}>← Zurück zu Meine Server</button>
      {mc?minecraftDetails(mc):selected.kind==="minecraft"?<p role="status">Minecraft-Details werden geladen …</p>:<ServerSettings item={selected} locked={locked} error={error} run={run} refresh={refresh}
        stop={()=>control(selected,"stop")} navigate={navigate} onBack={()=>setDetailKey("")}/>}
    </>;
  }
  return <>{error&&<p role="alert">{error}</p>}
    {!inventory?<p>Serverliste wird geladen …</p>:!list.length?<section><h2>Noch keine Server</h2><p>Lege im Katalog einen Server an. Installierte Server erscheinen hier gesammelt.</p></section>:
      <div className="cards server-list">{list.map(item=>{
        const mc=item.kind==="minecraft"?minecraft.find(server=>server.owner===item.owner):undefined;
        const unknown=item.state==="unknown";
        const running=item.state==="running";
        const resourceState=unknown?"Status unklar":running?"Nicht verfügbar":"Server gestoppt";
        return <article className={`server-card ${running?"is-running":unknown?"is-unknown":"is-stopped"}`} key={`${item.kind}:${item.owner}`}>
          <div className="server-card-content">
            <div className="server-card-top">
              <div className="server-game-mark" aria-hidden="true">{item.game.split(/\s+/).map(part=>part[0]).join("").slice(0,2).toUpperCase()}</div>
              <div className="server-card-meta"><span className="server-game-name">{item.game}</span>
                <span className={`server-state ${running?"online":unknown?"unknown":"offline"}`}><i/>{unknown?"Unbekannt":running?"Online":"Gestoppt"}</span>
              </div>
              <button className="quiet server-gear" aria-label={`${item.name} · Servereinstellungen`} title="Serverdetails und Einstellungen" onClick={()=>setDetailKey(`${item.kind}:${item.owner}`)}>⚙</button>
            </div>
            <div className="server-card-title-row"><h3>{item.name}</h3>
              <div className="server-address-block"><span className="server-overline">ADRESSE · {item.protocol}</span>
                <div className="server-addresses">{(item.addresses??[]).length?item.addresses!.map(address=><AddressBox key={address} address={`${address}:${item.port}`} compact/>):<span className="muted">Nicht verfügbar</span>}</div>
              </div>
            </div>
            <div className="server-resource-grid" aria-label="Ressourcennutzung">
              <ResourceMetric label="CPU" value={item.resources?`${item.resources.cpuPercent.toFixed(1)}%`:resourceState} percent={item.resources?item.resources.cpuPercent:null}/>
              <ResourceMetric label="ARBEITSSPEICHER" value={item.resources?`${item.resources.memoryUsage} / ${item.resources.memoryLimit}`:resourceState} percent={item.resources?item.resources.memoryPercent:null}/>
            </div>
            <div className="server-card-facts"><div><span>Spieler</span><strong>{item.players?`${item.players.online} / ${item.players.max}`:"Nicht verfügbar"}</strong></div>
              <div><span>Port</span><strong>{item.port} · {item.protocol}</strong></div></div>
            <footer className="server-card-actions">
              {running?<button className="quiet" disabled={locked||unknown} onClick={()=>void control(item,"stop")}>Server stoppen</button>:
                <button disabled={locked||unknown} onClick={()=>void control(item,"start")}>Server starten</button>}
              <button className="danger server-delete" disabled={locked||unknown||running} onClick={()=>void control(item,"delete")}>Löschen</button>
            </footer>
          </div>
        </article>;
      })}</div>}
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

function ServerSettings({item,locked,error,run,refresh,stop,navigate,onBack}:{item:Item;locked:boolean;error:string;run:(fn:()=>Promise<void>)=>Promise<void>;
  refresh:()=>Promise<void>;stop:()=>Promise<void>;navigate:(page:string)=>void;onBack:()=>void}){
  const [port,setPort]=useState(item.port),[checked,setChecked]=useState(false),[checkedPort,setCheckedPort]=useState<number>(),[protocols,setProtocols]=useState<string[]>([]);
  const [name,setName]=useState(item.name),[maxClients,setMaxClients]=useState(item.maxClients??8);
  const [tab,setTab]=useState<"Übersicht"|"Einstellungen"|"Konfiguration"|"Dateien"|"Terminal"|"Backups">("Übersicht");
  useEffect(()=>{setPort(item.port);setChecked(false);setCheckedPort(undefined);setName(item.name);setMaxClients(item.maxClients??8);},[item.port,item.owner,item.name,item.maxClients]);
  const isRunning=item.state==="running",unknown=item.state==="unknown";
  const addressList=(item.addresses??[]).map(address=>`${address}:${item.port}`);
  async function checkPort(){
    setChecked(false);
    await run(async()=>{
      const result=await api("my-servers",{action:"port-check",kind:item.kind,owner:item.owner,port});
      setProtocols(result.protocols.map((p:string)=>p.toUpperCase()));setCheckedPort(port);setChecked(true);
    });
  }
  async function applyPort(){
    if(item.state!=="stopped"||!checked||checkedPort!==port||port===item.port)return;
    if(!window.confirm(`Port ${item.port} auf ${port} ändern? Der Server muss gestoppt sein. Docker erstellt die neue Portbindung; das Serverdaten-Volume bleibt erhalten.`))return;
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
    if(!window.confirm("Netzwerkzugriff umstellen? Der Server muss gestoppt sein. Das Datenvolume bleibt erhalten; der Container wird neu angebunden. Fortfahren?"))return;
    await run(async()=>{
      if(item.kind==="openmp")await api("openmp",{action:"exposure",id:item.owner,exposure:next});
      else if(item.kind==="cs2"||item.kind==="enshrouded")await api(item.kind,{action:"exposure",id:item.owner,exposure:next});
      else await api(`game/${item.kind}`,{action:"exposure",id:item.owner,exposure:next});
      await refresh();
    });
  }
  async function changeOmpMode(mode:string){
    await run(async()=>{await api("openmp",{action:"mode",id:item.owner,mode});await refresh();});
  }
  async function uploadOmp(file:File){
    await run(async()=>{await api("openmp?id="+item.owner,file);await refresh();});
  }
  const gamePage=item.kind==="openmp"?"open.mp":item.kind==="fivem"?"GTA V":item.kind==="cs2"?"Counter-Strike 2":item.kind==="enshrouded"?"Enshrouded":item.game.split(" · ")[0];
  return <><small>{item.game} · SERVERDETAILS</small><h1>{item.name}</h1>{error&&<p role="alert">{error}</p>}
    <nav className="server-tabs" aria-label="Serverdetails">
      {(["Übersicht","Einstellungen","Konfiguration","Dateien","Terminal","Backups"] as const).map(value=><button key={value} className={tab===value?"current":"quiet"} aria-pressed={tab===value} onClick={()=>setTab(value)}>{value}</button>)}
    </nav>
    {tab==="Übersicht"&&<section><h2>Übersicht</h2>
      <p>Status: {unknown?"unbekannt":isRunning?"läuft":"gestoppt"}</p>
      <p>IP und Port: {addressList.length?addressList.map(address=><AddressBox key={address} address={address}/>):"LAN-IP nicht gefunden"} · {item.protocol}</p>
      <p>Netzwerkzugriff: {item.exposure==="network"?"LAN / Netzwerk":"nur dieser PC"}</p>
      <p>Spieler: {item.players?`${item.players.online} / ${item.players.max}`:"Nicht verfügbar"}</p>
      {(item.details??[]).map(value=><p key={value}>{value}</p>)}
      {isRunning&&<button className="danger" disabled={locked} onClick={()=>void stop()}>Server stoppen, um Einstellungen zu ändern</button>}
      {unknown&&<p role="status">Serverstatus ist unbekannt. Änderungen sind vorsorglich gesperrt.</p>}
    </section>}
    {tab==="Einstellungen"&&<section><h2>Spielport ändern</h2>
      <p>Der Server muss vollständig gestoppt sein. Die Prüfung kontrolliert bestehende Panel-Portreservierungen und die lokale TCP/UDP-Belegung. Direkt vor dem Ändern wird erneut geprüft; die Spielerdaten bleiben im vorhandenen Volume.</p>
      <label>Neuer Port<input type="number" min={1024} max={65535} value={port} disabled={locked||unknown||isRunning}
        onChange={event=>{setPort(Number(event.target.value));setChecked(false);}}/></label>
      <div className="row"><button disabled={locked||unknown||isRunning||port===item.port||!Number.isInteger(port)||port<1024||port>65535} onClick={()=>void checkPort()}>Port prüfen</button>
        <button disabled={locked||unknown||isRunning||!checked||checkedPort!==port||port===item.port} onClick={()=>void applyPort()}>Port übernehmen</button></div>
      {isRunning&&<p role="status">Server zuerst stoppen. Nutze die Schaltfläche in „Übersicht“ und warte, bis der Status „gestoppt“ lautet.</p>}
      {checked&&checkedPort===port&&<p role="status">Port {port} ist für {protocols.join(" und ")} frei. Vor dem Übernehmen erfolgt die Prüfung erneut.</p>}
      {item.kind!=="fivem"&&<>
        <h3>Netzwerkzugriff</h3>
        <p>Standardmäßig ist der Server nur auf diesem PC erreichbar. Für andere Geräte im lokalen Netzwerk auf „Netzwerkgeräte zulassen“ umstellen. Der Server muss dafür gestoppt sein.</p>
        <NetworkChoice value={item.exposure??"local"} disabled={locked||unknown||isRunning} onChange={next=>void applyExposure(next)}/>
        {isRunning&&<p role="status">Server zuerst stoppen, um den Netzwerkzugriff zu ändern.</p>}
      </>}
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
            <label>Eigene .amx · bis 16 MiB<input type="file" accept=".amx" onChange={e=>{
              const file=e.target.files?.[0];e.target.value="";
              if(file)void uploadOmp(file);
            }}/></label>
          </fieldset>
          {isRunning&&<p role="status">open.mp zuerst stoppen, um Gamemode oder Dateien zu ändern.</p>}
        </>}
      </section>)}
    {tab==="Dateien"&&<FilesTab kind={item.kind} owner={item.owner} state={item.state} locked={locked} stop={stop}/>}
    {tab==="Terminal"&&<LogsTab kind={item.kind} owner={item.owner}/>}
    {tab==="Backups"&&<BackupsTab kind={item.kind} owner={item.owner} state={item.state} locked={locked} run={run} stop={stop}/>}
  </>;
}
