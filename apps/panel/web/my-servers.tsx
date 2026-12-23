import {useEffect,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import type {Server} from "./server.tsx";
import {BackupsTab,ConfigEditor,FilesTab,LogsTab} from "./server-tools.tsx";
import {AddressBox} from "./network.tsx";

type Item={owner:string;kind:"minecraft"|"fivem"|"openmp"|"enshrouded"|"cs2";game:string;name:string;port:number;
  protocol:"TCP"|"UDP";exposure?:"local"|"network";addresses?:string[];state:"running"|"stopped"|"unknown";players:{online:number;max:number}|null;details?:string[];maxClients?:number};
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
        await api(item.kind,action==="delete"?{action,id:item.owner,confirm:String(item.port)}:{action,id:item.owner});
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
        return <article key={`${item.kind}:${item.owner}`}>
          <div className="server-card-head"><small>{item.game} · {unknown?"Status unbekannt":running?"Läuft":"Gestoppt"}</small>
            <button className="quiet server-gear" aria-label={`${item.name} · Servereinstellungen`} title="Serverdetails und Einstellungen" onClick={()=>setDetailKey(`${item.kind}:${item.owner}`)}>⚙</button>
          </div>
          <h3>{item.name}</h3>
          <p><strong>IP:</strong> {(item.addresses??[]).length?item.addresses!.map(address=><AddressBox key={address} address={`${address}:${item.port}`}/>):"LAN-IP nicht gefunden"} · {item.protocol}</p>
          <p><strong>Spieler:</strong> {item.players?`${item.players.online} / ${item.players.max}`:"Nicht verfügbar"}</p>
          <footer>
            <button disabled={locked||unknown||running} onClick={()=>void control(item,"start")}>Starten</button>
            <button disabled={locked||unknown||!running} onClick={()=>void control(item,"stop")}>Stoppen</button>
            <button className="danger" disabled={locked||unknown||running} onClick={()=>void control(item,"delete")}>Server löschen</button>
          </footer>
        </article>;
      })}</div>}
  </>;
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
  const gamePage=item.kind==="openmp"?"open.mp":item.kind==="fivem"?"GTA V":item.kind==="cs2"?"Counter-Strike 2":"Enshrouded";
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
    </section>}
    {tab==="Konfiguration"&&((item.kind==="enshrouded"||item.kind==="cs2")?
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
        {item.kind==="openmp"&&<p>Gamemode und vertrauenswürdige AMX-Datei kannst du in der bestehenden open.mp-Verwaltung ändern.</p>}
        {item.kind==="openmp"&&<button className="quiet" onClick={()=>navigate(gamePage)}>Vorhandene Spielverwaltung öffnen →</button>}
      </section>)}
    {tab==="Dateien"&&<FilesTab kind={item.kind} owner={item.owner} state={item.state} locked={locked} stop={stop}/>}
    {tab==="Terminal"&&<LogsTab kind={item.kind} owner={item.owner}/>}
    {tab==="Backups"&&<BackupsTab kind={item.kind} owner={item.owner} state={item.state} locked={locked} run={run} stop={stop}/>}
  </>;
}
