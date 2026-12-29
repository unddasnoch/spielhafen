import {useEffect,useState} from "react";
import {english} from "./language.ts";
import {api} from "./main.tsx";
import {confirmDialog} from "./confirm.tsx";

type Host={id:string;name:string;online:boolean;seen:number;platform:string;cores:number;memory:number;free:number};
const t=(de:string,en:string)=>english?en:de;
const gib=(bytes:number)=>(bytes/2**30).toFixed(1);

export function Fleet(){
  const [hosts,setHosts]=useState<Host[]>([]);
  const [name,setName]=useState(""),[password,setPassword]=useState("");
  const [invite,setInvite]=useState<{name:string;code:string}>();
  const [error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    let active=true,timer:number;
    async function load(){
      try{
        const data=await api("nodes") as unknown as Host[];
        if(active){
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
  return <section className="system-section" translate="no">
    <h2>Nodes</h2>
    <p>{t("Der Agent meldet alle 15 Sekunden Systemdaten. Nach 45 Sekunden ohne Meldung gilt der Host als offline. Spielserver bleiben lokal.",
      "The agent reports system metrics every 15 seconds. Hosts go offline after 45 seconds without reports. Game servers remain local.")}</p>
    <div className="wizard-box">
      <h3>{t("Automatischer Start mit Docker","Automatic startup with Docker")}</h3>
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
      <button disabled={busy||!password} onClick={()=>void change(h)}>{t("Zugriff widerrufen","Revoke access")}</button>
    </div>)}
  </section>;
}
