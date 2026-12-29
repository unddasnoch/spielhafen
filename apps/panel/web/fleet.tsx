import {useEffect,useState} from "react";
import {english} from "./language.ts";
import {api} from "./main.tsx";
import {confirmDialog} from "./confirm.tsx";

type Game={id:string;name:string;game:string};
type LinkInfo={link:{origin:string;servers:string[]}|null;connected:boolean;servers:Game[]};
type Host={id:string;name:string;online:boolean;seen:number;platform:string;cores:number;memory:number;free:number;
  servers?:(Game&{state:"running"|"stopped"|"unknown"})[];
  job?:{server:string;action:"start"|"stop"|"restart";status:"queued"|"sent"|"done"|"failed"|"expired"}};
const t=(de:string,en:string)=>english?en:de;
const actions={start:t("Starten","Start"),stop:t("Stoppen","Stop"),restart:t("Neu starten","Restart")};
const outcomes={queued:t("Wartet","Queued"),sent:t("Gesendet","Sent"),done:t("Erledigt","Done"),failed:t("Fehlgeschlagen","Failed"),expired:t("Abgelaufen – Status prüfen","Expired – check status")};
const gib=(bytes:number)=>(bytes/2**30).toFixed(1);

export function Fleet(){
  const [hosts,setHosts]=useState<Host[]>([]);
  const [info,setInfo]=useState<LinkInfo>();
  const [selected,select]=useState<string[]>([]),[origin,setOrigin]=useState(""),[code,setCode]=useState("");
  const [localPassword,setLocalPassword]=useState("");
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
      }catch(e){if(active)setError(String(e));}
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
        {!info.servers.length&&<p>{t("Keine lokalen Spielserver vorhanden.","No local game servers yet.")}</p>}
        {info.servers.map(s=><label key={s.id}><input type="checkbox" checked={selected.includes(s.id)} onChange={e=>select(e.target.checked?[...selected,s.id]:selected.filter(id=>id!==s.id))}/>{s.name} · {s.game}</label>)}
      </>}
      <label>{t("Lokales Admin-Passwort","Local admin password")}<input type="password" value={localPassword} onChange={e=>setLocalPassword(e.target.value)}/></label>
      <button disabled={busy||!localPassword||!info.link&&(!origin||!code||!selected.length||selected.length>32)}
        onClick={()=>void send("link",info.link?{action:"disconnect",password:localPassword}:{action:"connect",origin,code,password:localPassword,servers:selected})}>
        {info.link?t("Freigabe beenden","Stop sharing"):t("Freigabe bestätigen","Confirm sharing")}</button>
    </details>}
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
      {h.servers?.map(s=><div key={s.id}>
        <strong>{s.name} · {s.game}</strong>
        <p>{!h.online?"Offline":s.state==="running"?t("Läuft","Running"):s.state==="stopped"?t("Gestoppt","Stopped"):t("Unbekannt","Unknown")}
          {h.job?.server===s.id&&` · ${actions[h.job.action]}: ${outcomes[h.job.status]}`}</p>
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
