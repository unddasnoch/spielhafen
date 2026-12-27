import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {locale} from "./language.ts";

export function ServerLogDrawer({kind,owner,name,close}:{kind:string;owner:string;name:string;close:()=>void}){
  const [log,setLog]=useState("Lade Serverprotokoll …");
  const [running,setRunning]=useState<boolean|null>(null);
  const [error,warn]=useState("");
  const [updatedAt,setUpdatedAt]=useState(0);
  const closeButton=useRef<HTMLButtonElement>(null);
  const closeRef=useRef(close);closeRef.current=close;
  const pre=useRef<HTMLPreElement>(null);
  useEffect(()=>{
    closeButton.current?.focus();
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")closeRef.current();};
    window.addEventListener("keydown",onKey);
    return ()=>window.removeEventListener("keydown",onKey);
  },[]);
  useEffect(()=>{
    let active=true;
    async function read(){
      try{
        const result=await api(`my-servers/${kind}/${owner}/logs`);
        if(!active)return;
        setLog(result.log||"Noch keine Protokollausgabe.");setRunning(Boolean(result.running));setUpdatedAt(Date.now());warn("");
      }catch(e){if(active)warn(e instanceof Error?e.message:"Serverprotokoll nicht verfügbar.");}
    }
    void read();const timer=setInterval(()=>void read(),3000);
    return ()=>{active=false;clearInterval(timer);};
  },[kind,owner]);
  useEffect(()=>{if(pre.current)pre.current.scrollTop=pre.current.scrollHeight;},[log]);
  return <div className="log-drawer-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)close();}}>
    <aside className="log-drawer" role="dialog" aria-modal="true" aria-label={`Serverlog ${name}`}>
      <header className="log-drawer-head">
        <div><small>TERMINAL · BACKLOG</small><h2>Serverlog</h2>
          <p><strong translate="no">{name}</strong><span className={`server-state ${running?"online":"offline"}`}><i/>{running===null?"Lädt …":running?"Online":"Gestoppt"}</span></p>
        </div>
        <button ref={closeButton} type="button" className="quiet" aria-label="Log schließen" title="Schließen (Esc)" onClick={close}>×</button>
      </header>
      {error&&<p role="alert">{error}</p>}
      <pre ref={pre} className="log-drawer-output" role="log" aria-label="Serverprotokoll">{log}</pre>
      <footer className="log-drawer-foot">
        <span>Letzte Ausgabe · automatische Aktualisierung alle 3 Sekunden</span>
        <time>{updatedAt?new Date(updatedAt).toLocaleTimeString(locale):""}</time>
      </footer>
    </aside>
  </div>;
}
