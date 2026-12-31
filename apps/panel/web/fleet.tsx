import {Switch} from "./ui.tsx";
import {useEffect,useState} from "react";
import {english} from "./language.ts";
import {api} from "./main.tsx";
import {confirmDialog} from "./confirm.tsx";
import {VpsTunnelBox} from "./vps-tunnel.tsx";

type Game={id:string;name:string;game:string;world?:boolean;backups?:{id:string;at:number;sql:boolean}[]};
type BackupGrant={server:string;grant:string;expires:number;restoreAt?:number;sql:boolean};
type Offer={grant:string;port:number;expires:number};
type Command="players"|"save"|"time";
type Choice={path:string;field?:string};
type SharedFile=Choice&{server:string;grant:string;text:string;editable:boolean;expires:number};
const fileLabel=(f:Choice)=>f.field?`${f.path} · ${f.field}`:f.path;
type LinkInfo={link:{origin:string;servers:string[]}|null;connected:boolean;servers:Game[];offer?:Offer;backup?:BackupGrant;
  document?:SharedFile;
  console?:{server:string;expires:number;commands:boolean}};
type Host={id:string;name:string;online:boolean;seen:number;platform:string;cores:number;memory:number;free:number;
  servers?:(Game&{state:"running"|"stopped"|"unknown"})[];
  offer?:Offer;backup?:BackupGrant;
  document?:SharedFile;
  frame?:{server:string;grant:string;log:string;output?:string;commands:Command[];expires:number};
  job?:{status:"queued"|"sent"|"done"|"failed"|"expired"}&({server:string;action:"start"|"stop"|"restart"|"edit"|"backup"|"restore"}|{action:"install";plan:{name:string;edition:string}}|{action:"console";server:string;command:Command})};
const t=(de:string,en:string)=>english?en:de;
const actions={start:t("Starten","Start"),stop:t("Stoppen","Stop"),restart:t("Neu starten","Restart"),edit:t("Änderung","Edit"),backup:t("Backup erstellen","Create backup"),restore:t("Wiederherstellen","Restore")};
const commands={players:t("Spielerliste","List players"),save:t("Welt speichern","Save world"),time:t("Spielzeit abfragen","Show game time")};
const outcomes={queued:t("Wartet","Queued"),sent:t("Gesendet","Sent"),done:t("Erledigt","Done"),failed:t("Fehlgeschlagen","Failed"),expired:t("Abgelaufen – Status prüfen","Expired – check status")};
const gib=(bytes:number)=>(bytes/2**30).toFixed(1);

function InstallGame({host,offer,disabled,onInstall}:{host:string;offer:Offer;disabled:boolean;onInstall:(name:string,edition:string)=>void}){
  const [name,setName]=useState(""),[edition,setEdition]=useState("vanilla");
  return <div>
    <h4>{t("Terraria installieren","Install Terraria")} · {offer.port} TCP</h4>
    <p>{t("Nur auf dem Host erreichbar. Freigabe bis","Accessible only on the host. Permission expires at")} {new Date(offer.expires).toLocaleTimeString()}</p>
    <label>{t("Profil","Profile")}<select value={edition} onChange={e=>setEdition(e.target.value)}>
      <option value="vanilla">Terraria Vanilla</option><option value="tmodloader">tModLoader</option><option value="tshock">TShock</option>
    </select></label>
    <label>{t("Servername","Server name")}<input maxLength={48} value={name} onChange={e=>setName(e.target.value)}/></label>
    <button disabled={disabled||!name.trim()} onClick={async()=>{
      if(await confirmDialog({title:t("Installieren und starten?","Install and start?"),message:`${host} · ${name} · Terraria ${edition} · ${offer.port} TCP`}))
        onInstall(name.trim(),edition);
    }}>{t("Installieren und starten","Install and start")}</button>
  </div>;
}

function LocalFile({info,password,busy,send}:{info:LinkInfo;password:string;busy:boolean;send:(path:string,body:object)=>Promise<void>}){
  const [server,setServer]=useState(""),[files,setFiles]=useState<Choice[]>(),[selected,setSelected]=useState(0);
  const [editable,setEditable]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState("");
  async function load(){
    setLoading(true);setError("");setFiles(undefined);setEditable(false);setSelected(0);
    try{setFiles((await api("nodes/documents",{server})).files as Choice[]);}
    catch(e){setError(String(e));}
    finally{setLoading(false);}
  }
  const file=info.document;
  return <div>
    <h4>{t("Datei oder Einstellung freigeben","Share a file or setting")}</h4>
    {file?<>
      <p>{info.servers.find(s=>s.id===file.server)?.name} · {fileLabel(file)} · {file.editable?t("Eine Änderung","One edit"):t("Nur lesen","Read only")} · {new Date(file.expires).toLocaleTimeString()}</p>
      <button disabled={busy||!password} onClick={()=>void send("link",{action:"close-document",password})}>{t("Dateifreigabe beenden","Stop file sharing")}</button>
    </>:<>
      <p>{t("Server zuerst stoppen. Die Zentrale erhält für zehn Minuten den ausgewählten Inhalt. Nur nicht vertrauliche Daten teilen.",
        "Stop the server first. The controller gets the selected content for ten minutes. Only share non-confidential data.")}</p>
      <label>{t("Spielserver","Game server")}<select disabled={loading} value={server} onChange={e=>{setServer(e.target.value);setFiles(undefined);setError("");}}>
        <option value="">{t("Bitte auswählen","Select a server")}</option>
        {info.servers.filter(s=>info.link?.servers.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name} · {s.game}</option>)}
      </select></label>
      <button disabled={!server||loading||busy} onClick={()=>void load()}>{t("Verfügbare Inhalte suchen","Find available content")}</button>
      {error&&<p role="alert">{error}</p>}
      {files?.length===0&&<p>{t("Keine geeigneten Dateien oder Einstellungen gefunden.","No eligible files or settings found.")}</p>}
      {!!files?.length&&<>
        <label>{t("Inhalt","Content")}<select value={selected} onChange={e=>{setSelected(+e.target.value);setEditable(false);}}>
          {files.map((f,i)=><option key={i} value={i}>{fileLabel(f)}</option>)}
        </select></label>
        <label><Switch help={["Erlaubt der Zentrale eine einmalige Änderung.","Allows the controller to make one edit."]} checked={editable} onChange={e=>setEditable(e.target.checked)}/>{t("Einen Schreibversuch erlauben","Allow one write attempt")}</label>
        <button disabled={busy||!password} onClick={()=>void send("link",{action:"document",password,server,editable,...files[selected]})}>{t("Inhalt freigeben","Share content")}</button>
      </>}
    </>}
  </div>;
}

function RemoteFile({file,disabled,save}:{file:SharedFile;disabled:boolean;save:(value:string)=>void}){
  const [text,setText]=useState(file.text);
  const readOnly=disabled||!file.editable;
  return <div>
    <label>{fileLabel(file)} · {t("bis","until")} {new Date(file.expires).toLocaleTimeString()}
      <textarea rows={file.field?2:8} readOnly={readOnly} disabled={disabled} maxLength={file.field?256:8192} value={text} onChange={e=>setText(e.target.value)}/>
    </label>
    {file.editable?<button disabled={disabled||text===file.text||new TextEncoder().encode(text).length>8192} onClick={async()=>{
      if(await confirmDialog({title:t("Änderung speichern?","Save change?"),message:t("Der Schreibversuch beendet die Freigabe.","The write attempt ends this share.")}))save(text);
    }}>{t("Speichern","Save")}</button>:<p>{t("Nur lesen","Read only")}</p>}
  </div>;
}

function LocalBackup({info,password,busy,send,clear}:{info:LinkInfo;password:string;busy:boolean;send:(path:string,body:object)=>Promise<void>;clear:()=>void}){
  const [server,choose]=useState(""),[copy,setCopy]=useState(""),[transfer,setTransfer]=useState("");
  const [ticket,setTicket]=useState(""),[working,setWorking]=useState(false),[message,notify]=useState("");
  const games=info.servers.filter(s=>info.link?.servers.includes(s.id));
  const selected=games.find(s=>s.id===server),grant=info.backup;
  const disabled=working||busy||!password;
  useEffect(()=>{
    if(ticket){const timer=setTimeout(()=>setTicket(""),600000);return ()=>clearTimeout(timer);}
  },[ticket]);
  async function world(importing:boolean){
    if(importing&&!await confirmDialog({tone:"danger",title:t("Zielwelt ersetzen?","Replace destination world?"),
      message:t(`Vorher wird ${selected?.name} gesichert. Nur einer vertrauenswürdigen Quelle zustimmen.`,`A backup of ${selected?.name} will be created first. Only accept a trusted source.`)}))return;
    setWorking(true);notify("");
    try{
      const result=await api("nodes/world",{server,password,...importing?{transfer}:{}});
      if(importing){setTransfer("");notify(t("Welt übernommen. Zielserver vor dem Spielen starten.","World copied. Start the destination server before playing."));}
      else setTicket(String(result.transfer));
    }catch(error){notify(String(error));}
    finally{setWorking(false);clear();}
  }
  return <details>
    <summary>{t("Backups und Weltumzug","Backups and world transfer")}</summary>
    <p>{t("Server zuerst stoppen. Die Zentrale darf die ausgewählte Aktion einmal innerhalb von zehn Minuten anfordern. Backups bleiben auf diesem Host.",
      "Stop the server first. The controller may request the selected action once within ten minutes. Backups stay on this host.")}</p>
    {grant?<p>{games.find(s=>s.id===grant.server)?.name} · {grant.restoreAt?`${actions.restore} ${new Date(grant.restoreAt).toLocaleString()}`:actions.backup} · {new Date(grant.expires).toLocaleTimeString()}</p>:<>
      <label>{t("Spielserver","Game server")}<select disabled={working} value={server} onChange={e=>{choose(e.target.value);setCopy("");notify("");setTransfer("");}}>
        <option value="">{t("Bitte auswählen","Select a server")}</option>
        {games.map(s=><option key={s.id} value={s.id}>{s.name} · {s.game}</option>)}
      </select></label>
      {selected&&<label>{t("Aktion","Action")}<select value={copy} onChange={e=>setCopy(e.target.value)}>
        <option value="">{actions.backup}</option>
        {selected.backups?.map(b=><option key={b.id} value={b.id}>{actions.restore} · {new Date(b.at).toLocaleString()}{b.sql?" · SQL":""}</option>)}
      </select></label>}
    </>}
    <button disabled={disabled||!grant&&!selected} onClick={async()=>{
      if(!grant&&copy&&!await confirmDialog({tone:"danger",title:t("Wiederherstellung erlauben?","Allow restore?"),
        message:t("Der aktuelle Stand wird beim Abruf durch die Zentrale ersetzt, einschließlich zugehöriger SQL-Daten.","The controller can replace current data, including any associated SQL database.")}))return;
      await send("link",{action:"backup",server:grant?null:server,password,...!grant&&copy?{backupId:copy}:{}});
    }}>{grant?t("Erlaubnis widerrufen","Revoke permission"):t("Aktion erlauben","Allow action")}</button>
    {selected?.world&&!grant&&<>
      <h4>{t("Terraria-Welt umziehen","Transfer Terraria world")}</h4>
      <p>{t("Nur World.wld bis 64 MiB, ohne Plugins, Konten oder Einstellungen. Gleiche Spielversion verwenden. Die Quelle bleibt erhalten. Der Code gilt zehn Minuten für einen Abruf auf einem anderen Host derselben Zentrale.",
        "World.wld only, up to 64 MiB. Plugins, accounts and settings stay behind. Use matching game versions. The source remains intact. Redeem the code once within ten minutes on another host paired to this controller.")}</p>
      <button disabled={disabled||!!ticket} onClick={()=>void world(false)}>{t("Quellwelt bereitstellen","Stage source world")}</button>
      {ticket&&<label>{t("Geheimer Umzugscode","Private transfer code")}<input readOnly value={ticket} onFocus={e=>e.target.select()}/></label>}
      <label>{t("Am Ziel: Umzugscode einfügen","Destination: paste transfer code")}<input type="password" autoComplete="off" value={transfer} onChange={e=>setTransfer(e.target.value.trim())}/></label>
      <button disabled={disabled||!transfer} onClick={()=>void world(true)}>{t("Ziel sichern und Welt übernehmen","Back up destination and import world")}</button>
    </>}
    {working&&<p role="status">{t("Welt wird übertragen …","Transferring world …")}</p>}
    {message&&<p role="status">{message}</p>}
  </details>;
}

export function Fleet(){
  const [hosts,setHosts]=useState<Host[]>([]);
  const [info,setInfo]=useState<LinkInfo>();
  const [selected,select]=useState<string[]>([]),[origin,setOrigin]=useState(""),[code,setCode]=useState("");
  const [localPassword,setLocalPassword]=useState("");
  const [consoleServer,setConsoleServer]=useState(""),[allowCommands,setAllowCommands]=useState(false);
  const [port,setPort]=useState("7777");
  const [name,setName]=useState(""),[password,setPassword]=useState("");
  const [invite,setInvite]=useState<{name:string;code:string}>();
  const [error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    let active=true,timer:number;
    async function load(){
      try{
        const [data,local]=await Promise.all([api("nodes"),api("nodes/link")]) as unknown as [Host[],LinkInfo];
        if(active){
          setInfo(local);
          setHosts(data);
          setInvite(old=>data.some(h=>h.name===old?.name)?undefined:old);
        }
      }catch(e){if(active){setHosts([]);setError(String(e));}}
      if(active)timer=window.setTimeout(load,5000);
    }
    void load();
    return ()=>{active=false;clearTimeout(timer);};
  },[revision]);
  useEffect(()=>{
    if(!invite)return;
    const timer=setTimeout(()=>setInvite(undefined),600000);
    return ()=>clearTimeout(timer);
  },[invite]);
  async function change(host?:Host){
    if(busy||host&&!await confirmDialog({title:t("Zugriff widerrufen","Revoke access"),tone:"danger",
      message:t(`Zugriff für ${host.name} widerrufen?`,`Revoke access for ${host.name}?`)}))return;
    setBusy(true);setError("");
    try{
      const result=await api("nodes",host?{action:"remove",id:host.id,password}:{action:"invite",name,password});
      if(!host)setInvite({name:name.trim(),code:String(result.code)});
      refresh(n=>n+1);
    }catch(e){setError(String(e));}
    finally{setBusy(false);setPassword("");}
  }
  async function send(path:string,body:object){
    if(busy)return;
    setBusy(true);setError("");
    try{
      await api("nodes/"+path,body);
      if(path==="link"){select([]);setCode("");setLocalPassword("");}
      refresh(n=>n+1);
    }catch(e){setError(String(e));}
    finally{setBusy(false);}
  }
  return <section className="system-section" translate="no">
    <h2>Nodes</h2>
    <p>{t("Für Fernsteuerung einen Einmalcode im zentralen Panel erstellen und im lokalen Spielhafen-Panel unter System → Nodes eingeben. Der separate Monitoring-Agent ist dafür nicht erforderlich.",
      "For remote control, create a code on the central panel and enter it under System → Nodes on the local Spielhafen panel. The separate monitoring agent is optional.")}</p>
    {info&&<details className="wizard-box" open={!!info.link}>
      <summary>{t("Lokale Spielserver freigeben","Share local game servers")}</summary>
      {info.link?<p>{info.link.origin} · {info.connected?"Online":"Offline"} · {info.servers.filter(s=>info.link?.servers.includes(s.id)).map(s=>s.name).join(", ")}</p>:<>
        <p>{t("Nur einem vertrauenswürdigen zentralen Panel erlauben, die ausgewählten Server zu sehen, zu starten, zu stoppen und neu zu starten.",
          "Only allow a trusted central panel to view, start, stop and restart the selected servers.")}</p>
        <label>{t("Zentrales Panel","Central panel")}<input type="url" placeholder="https://panel.example.org" value={origin} onChange={e=>setOrigin(e.target.value)}/></label>
        <label>{t("Einmalcode","Pairing code")}<input type="password" autoComplete="off" value={code} onChange={e=>setCode(e.target.value.trim())}/></label>
        <p>{t("Eine Kopplung ohne ausgewählte Server ist möglich. Danach kannst du eine einzelne Terraria-Installation erlauben.","You can pair without selecting servers and then allow a single Terraria installation.")}</p>
        {info.servers.map(s=><label key={s.id}><Switch help={["Gibt diesen Server für die Zentrale frei.","Shares this server with the controller."]} checked={selected.includes(s.id)} onChange={e=>select(e.target.checked?[...selected,s.id]:selected.filter(id=>id!==s.id))}/>{s.name} · {s.game}</label>)}
      </>}
      <label>{t("Lokales Admin-Passwort","Local admin password")}<input type="password" value={localPassword} onChange={e=>setLocalPassword(e.target.value)}/></label>
      {info.link&&!!info.link.servers.length&&<LocalBackup key={`backup:${info.link.origin}`} info={info} password={localPassword} busy={busy} send={send} clear={()=>setLocalPassword("")}/>}
      {info.link&&!!info.link.servers.length&&<LocalFile key={info.document?.grant??info.link.origin} info={info} password={localPassword} busy={busy} send={send}/>}
      {info.link&&!!info.link.servers.length&&<div>
        <h4>{t("Live-Logs und Fernkonsole","Live logs and remote console")}</h4>
        {info.console?<p>{info.servers.find(s=>s.id===info.console?.server)?.name} · {info.console.commands?t("Mit Schnellbefehlen","With quick commands"):t("Nur lesen","Read only")} · {t("bis","until")} {new Date(info.console.expires).toLocaleTimeString()}</p>:<>
          <p>{t("Für 15 Minuten mit der Zentrale teilen. Logs können trotz Filterung Chat, Spielernamen und vertrauliche Angaben enthalten.",
            "Share with the controller for 15 minutes. Filtered logs may still contain chat, player names and confidential information.")}</p>
          <label>{t("Spielserver","Game server")}<select value={consoleServer} onChange={e=>setConsoleServer(e.target.value)}>
            <option value="">{t("Bitte auswählen","Select a server")}</option>
            {info.servers.filter(s=>info.link?.servers.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name} · {s.game}</option>)}
          </select></label>
          <label><Switch help={["Erlaubt der Zentrale zusätzliche Spielbefehle.","Allows additional game commands from the controller."]} checked={allowCommands} onChange={e=>setAllowCommands(e.target.checked)}/>
            {t("Je nach Spiel zusätzlich Spielerliste, Spielzeit und Speichern erlauben","Also allow player list, game time and saving where supported")}</label>
        </>}
        <button disabled={busy||!localPassword||!info.console&&!consoleServer} onClick={()=>{
          void send("link",{action:"console",password:localPassword,server:info.console?null:consoleServer,commands:!info.console&&allowCommands});
          setAllowCommands(false);
        }}>{info.console?t("Logfreigabe beenden","Stop sharing logs"):t("Logs freigeben","Share logs")}</button>
      </div>}
      {info.link&&info.link.servers.length<32&&<div>
        <h4>{t("Einmalige Installation","One-time installation")}</h4>
        <p>{t("Die Zentrale darf innerhalb von 10 Minuten einen Terraria-Server installieren, starten und anschließend steuern. Der Spielport wird fürs Heimnetz auf allen IPv4-Schnittstellen geöffnet. Firewall prüfen.",
          "The controller may install and start one Terraria server within 10 minutes and control it afterwards. The game port binds to all IPv4 interfaces for LAN play. Check your firewall.")}</p>
        {info.offer?<p>TCP {info.offer.port} · {new Date(info.offer.expires).toLocaleTimeString()}</p>:
          <label>TCP <input type="number" min="1024" max="65535" value={port} onChange={e=>setPort(e.target.value)}/></label>}
        <button disabled={busy||!localPassword||!info.offer&&(!Number.isInteger(+port)||+port<1024||+port>65535)}
          onClick={()=>void send("link",{action:"offer",port:info.offer?null:+port,password:localPassword,exposure:"network"})}>
          {info.offer?t("Erlaubnis widerrufen","Revoke permission"):t("Eine Installation erlauben","Allow one installation")}</button>
      </div>}
      <button disabled={busy||!localPassword||!info.link&&(!origin||!code||selected.length>32)}
        onClick={()=>void send("link",info.link?{action:"disconnect",password:localPassword}:{action:"connect",origin,code,password:localPassword,servers:selected})}>
        {info.link?t("Freigabe beenden","Stop sharing"):t("Freigabe bestätigen","Confirm sharing")}</button>
    </details>}
    {info?.link&&<details className="wizard-box"><summary>{t("Spielports über VPS weiterleiten","Forward game ports via VPS")}</summary>
      <VpsTunnelBox path="node" key={info.link.servers.join(",")}/></details>}
    <div className="wizard-box">
      <h3>{t("Host koppeln","Pair host")}</h3>
      <details><summary>{t("Nur Monitoring: eigenständiger Agent","Monitoring only: standalone agent")}</summary>
      <a href="/api/nodes/install" download>{t("Linux-Installer herunterladen","Download Linux installer")}</a>
      <p>{t("Datei auf den Zielhost mit Docker Compose ab 2.23.1 übertragen. Dort im Terminal starten, die HTTPS-Adresse des Panels und anschließend den Einmalcode eingeben.",
        "Transfer the file to the target host with Docker Compose 2.23.1 or later. Run in a terminal and enter the panel HTTPS address followed by the pairing code.")}</p>
      <code>sh spielhafen-node.sh</code>
      <p>{t("Der Agent startet mit Docker. Status prüfen:","The agent starts with Docker. Check status:")} <code>cd ~/.spielhafen-node &amp;&amp; docker compose ps</code></p>
      <details><summary>{t("Alternative: manuell mit Node.js","Alternative: run manually with Node.js")}</summary>
      <a href="/api/nodes/agent" download>{t("Agent herunterladen","Download agent")}</a>
      <p>{t("Auf dem Zielhost mit Node.js 24.7+ starten und den Code eingeben. Verwende die erreichbare HTTPS-Adresse des Panels.",
        "Run on the host with Node.js 24.7+ and enter the code. Use the panel’s reachable HTTPS address.")}</p>
      <code>node spielhafen-agent.mjs {location.protocol==="https:"?location.origin:"https://panel.example.org"}</code>
      <p>{t("Pro Benutzer eine Kopplung in ~/.spielhafen/agent.json. Für Folgestarts genügt node spielhafen-agent.mjs. Den Prozess laufen lassen.",
        "One pairing per user in ~/.spielhafen/agent.json. Restart with node spielhafen-agent.mjs. Keep the process running.")}</p>
      </details>
      </details>
      <label>{t("Host-Name","Host name")}<input value={name} maxLength={48} onChange={e=>setName(e.target.value)}/></label>
      <label>{t("Admin-Passwort für Kopplung oder Widerruf","Admin password for pairing or revocation")}<input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button disabled={busy||!name.trim()||!password} onClick={()=>void change()}>{t("Einmalcode erstellen","Create pairing code")}</button>
      <p>{t("10 Minuten gültig. Ersetzt den vorherigen Code.","Valid for 10 minutes. Replaces the previous code.")}</p>
      {invite&&<p role="status">{invite.name}: <code>{invite.code}</code></p>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {hosts.map(h=><div className="wizard-box" key={h.id}>
      <h3>{h.name} · {h.online?"Online":"Offline"}</h3>
      <p>{h.platform} · {h.cores} CPU · {gib(h.free)} / {gib(h.memory)} GiB {t("frei","free")} · {new Date(h.seen).toLocaleString()}</p>
      {h.job?.action==="install"&&<p role="status">{h.job.plan.name} · Terraria {h.job.plan.edition} · {outcomes[h.job.status]}</p>}
      {h.offer&&h.offer.expires>Date.now()&&<InstallGame key={h.offer.grant} host={h.name} offer={h.offer}
        disabled={busy||!h.online||h.job?.status==="sent"||h.job?.status==="queued"}
        onInstall={(name,edition)=>void send("provision",{id:h.id,plan:{name,edition,grant:h.offer?.grant}})}/>}
      {h.servers?.map(s=><div key={s.id}>
        <strong>{s.name} · {s.game}</strong>
        {h.backup?.server===s.id&&h.backup.expires>Date.now()&&<button
          disabled={busy||!h.online||s.state!=="stopped"||h.job?.status==="sent"||h.job?.status==="queued"}
          onClick={async()=>{
            const action=h.backup!.restoreAt?"restore":"backup";
            if(action==="restore"&&!await confirmDialog({tone:"danger",title:t("Aktuellen Stand ersetzen?","Replace current data?"),
              message:`${h.name} · ${s.name} · ${new Date(h.backup!.restoreAt!).toLocaleString()}${h.backup!.sql?" · SQL":""}`}))return;
            await send("backup",{action,id:h.id,server:s.id,grant:h.backup!.grant});
          }}>{h.backup.restoreAt?`${actions.restore} · ${new Date(h.backup.restoreAt).toLocaleString()}`:actions.backup}{h.backup.sql?" · SQL":""}</button>}
        <p>{!h.online?"Offline":s.state==="running"?t("Läuft","Running"):s.state==="stopped"?t("Gestoppt","Stopped"):t("Unbekannt","Unknown")}
          {h.job&&h.job.action!=="install"&&h.job.server===s.id&&` · ${h.job.action==="console"?commands[h.job.command]:actions[h.job.action]}: ${outcomes[h.job.status]}`}</p>
        {h.document?.server===s.id&&h.document.expires>Date.now()&&<RemoteFile key={h.document.grant} file={h.document}
          disabled={busy||s.state!=="stopped"||h.job?.status==="sent"||h.job?.status==="queued"}
          save={text=>void send("edit",{id:h.id,server:s.id,grant:h.document?.grant,text})}/>}
        {h.frame?.server===s.id&&h.frame.expires>Date.now()&&<div>
          <p>Live · {t("bis","until")} {new Date(h.frame.expires).toLocaleTimeString()}</p>
          <pre className="terminal-output" role="log" aria-label={s.name}>{h.frame.log}</pre>
          {h.frame.output&&<pre className="terminal-output">{h.frame.output}</pre>}
          {h.frame.commands.map(command=><button key={command}
            disabled={busy||s.state!=="running"||h.job?.status==="sent"||h.job?.status==="queued"}
            onClick={()=>void send("console",{id:h.id,server:s.id,grant:h.frame?.grant,command})}>{commands[command]}</button>)}
        </div>}
        {(["start","restart","stop"] as const).map(action=><button key={action}
          disabled={busy||!h.online||s.state==="unknown"||h.job?.status==="sent"||h.job?.status==="queued"||(action==="start")!==(s.state==="stopped")}
          onClick={async()=>{
            if(action==="start"||await confirmDialog({title:actions[action],message:`${h.name} · ${s.name}`,tone:"warning"}))
              await send("control",{id:h.id,server:s.id,action});
          }}>{actions[action]}</button>)}
      </div>)}
      <button disabled={busy||!password} onClick={()=>void change(h)}>{t("Zugriff widerrufen","Revoke access")}</button>
    </div>)}
  </section>;
}
