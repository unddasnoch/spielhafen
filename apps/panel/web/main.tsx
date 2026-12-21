import { useState,useEffect,useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import {ServerPanel,type Server} from "./server.tsx";
import {Secrets,SecretField,type Entry} from "./secrets.tsx";

type Release={version:string;build:number;java:number};
type Status={servers:Server[];contact:string;draft:null|{secrets:Entry[];name:string;release:Release;revision:string;heap:number;accepted:boolean};
  instance:null|{release:Release;heap:number};step:string;status:string;termsUrl:string;
  heap:{label:string;min:number;max:number}};
export async function api(path:string,body?:object){
  const res=await fetch(`/api/${path}`,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
  const result=await res.json();
  if(res.status===401) location.reload();
  if(!res.ok) throw Error(result.error);
  return result;
}
function App(){
  const [keys,showKeys]=useState(false);
  const [auth,setAuth]=useState<{setup:boolean;authenticated:boolean}>();
  const [s,set]=useState<Status>();
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const [ram,edit]=useState(2048);
  const [name,rename]=useState("");
  const [selected,select]=useState("");
  const [version,choose]=useState("");
  const [versions,list]=useState<string[]>([]);
  const contact=useRef<HTMLDialogElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  async function load(){
    const data:Status=await api("status");
    set(data);
    return data;
  }
  useEffect(()=>{api("auth").then(setAuth).catch(()=>warn("Panel nicht erreichbar."));},[]);
  useEffect(()=>{
    if(!auth?.authenticated)return;
    const refresh=()=>load().catch(()=>warn("Verbindung unterbrochen. Panel prüfen."));
    refresh();
    const timer=setInterval(refresh,3000);
    return ()=>clearInterval(timer);
  },[auth]);
  async function run(fn:()=>Promise<void>){
    wait(true);warn("");
    try {await fn();}catch(e){warn(e instanceof Error?e.message:"Bitte erneut versuchen.");}
    finally{wait(false);}
  }
  const d=s?.draft,i=s?.servers.find(v=>v.owner===selected)??s?.servers[0];
  const invalid=!Number.isInteger(ram)||ram<(s?.heap.min??0)||ram>(s?.heap.max??0);
  function action(action:string){
    if(action==="prepare"&&!s?.contact){contact.current?.showModal();return;}
    run(async()=>{
      try{
        await api("action",{action,revision:d?.revision,id:i?.owner,
          name:d&&name.trim()?name:undefined,version:d&&version?version:undefined,
          heap:["save","install","accept"].includes(action)?ram:undefined});
        if(["decline","save","install"].includes(action))dialog.current?.close();
      }finally{
        const fresh=await load();
        if(!fresh.draft)dialog.current?.close();
        if(action==="install"&&!fresh.draft)select(fresh.servers.at(-1)?.owner??"");
        if(action==="prepare" && fresh.draft){
          edit(fresh.draft.heap);
          rename(fresh.draft.name);
          choose(fresh.draft.release.version);
          api("versions").then(list).catch(()=>list([]));
          dialog.current?.showModal();
        }
      }
    });
  }
  const message=<>{error&&<p role="alert">{error}</p>}{(busy||s?.step)&&<><p>{s?.step||"Bitte warten …"}</p><progress/></>}</>;
  return <main>
    <header><strong><span>◈</span> Spielhafen</strong>
      {auth?.authenticated&&<button className="quiet" onClick={()=>showKeys(!keys)}>{keys?"Meine Server":"Schlüssel & Tokens"}</button>}
      {auth?.authenticated&&<button className="quiet" onClick={()=>run(async()=>{await api("logout",{});location.reload();})}>Abmelden</button>}
    </header>
    {!auth?.authenticated ? <section className="login">
      <small>LOKALES PANEL</small><h1>{auth?.setup?"Panel einrichten":"Anmelden"}</h1>
      {auth&&<form onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        run(async()=>{await api("login",body);setAuth(await api("auth"));});}}>
        {auth.setup&&<label>Einrichtungscode aus dem Startfenster<input name="code" required autoComplete="off"/></label>}
        <label>{auth.setup?"Admin-Passwort festlegen":"Admin-Passwort"}
          <input type="password" name="password" required minLength={12} maxLength={256}
            autoComplete={auth.setup?"new-password":"current-password"}/></label>
        {auth.setup&&<p>Mindestens 12 Zeichen. Der Code ist 15 Minuten gültig.</p>}
        <button disabled={busy}>{auth.setup?"Zugang erstellen":"Anmelden"}</button>
      </form>}{message}
    </section>:keys?<Secrets/>:<>
      <div className="row"><h1>Meine Server</h1><fieldset disabled={busy||!!s?.step||!s}>
        <button className="quiet" onClick={()=>contact.current?.showModal()}>PaperMC-Kontakt</button>
        <button onClick={()=>action("prepare")}>{d?"Installation fortsetzen":"+ Paper installieren"}</button>
      </fieldset></div>
      {message}
      {s&&<dialog ref={contact}><form onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        run(async()=>{await api("contact",body);await load();contact.current?.close();});}}>
        <h2>PaperMC-Kontakt</h2><p>PaperMC verlangt eine Kontaktadresse für API-Anfragen. Sie wird lokal gespeichert und im User-Agent an PaperMC gesendet.</p>
        <a href="https://docs.papermc.io/misc/downloads-service/" target="_blank" rel="noreferrer">Vorgaben lesen ↗</a>
        <label>E-Mail oder HTTPS-Kontaktseite<input required name="contact" defaultValue={s.contact} maxLength={200} pattern="https://.+|[^@ ]+@[^@ ]+\..+"/></label>
        <button disabled={busy}>Speichern</button> <button type="button" className="quiet" onClick={()=>contact.current?.close()}>Abbrechen</button>{message}
      </form></dialog>}
      {s&&!i&&<section><h2>Minecraft · Paper</h2><p>Wähle „Paper installieren“. Die neueste stabile Version und die passende Java-Laufzeit werden automatisch ermittelt.</p></section>}
      {i&&s&&<div className="layout"><aside>{s.servers.map(v=><button key={v.owner} className={v===i?"active":"quiet"} onClick={()=>select(v.owner)}>
        {v.name}<small>:{v.port} · {v.status.split(" ·")[0]}</small></button>)}</aside>
        <ServerPanel key={i.owner} i={i} run={run} busy={busy||!!s.step} action={action} reload={load} contact={s.contact} terms={s.termsUrl}/></div>}
      <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)invalid?dialog.current?.close():action("save");}}>
        {d&&s&&<>
          <small>SCHRITT {d.accepted?"2":"1"} VON 2</small>
          <h2>{d.accepted?"Server einrichten":"Minecraft-EULA"}</h2>
          <p>Paper {d.release.version} · Build {d.release.build} · Java {d.release.java}</p>
          {!d.accepted?<><p>Für den Betrieb des Servers ist deine Zustimmung zur Minecraft-Lizenz erforderlich. Bei Ablehnung wird die Installation abgebrochen.</p>
            <a href={s.termsUrl} target="_blank" rel="noreferrer">Vollständige EULA lesen ↗</a>
            <fieldset disabled={busy}><button onClick={()=>action("decline")}>Ablehnen</button>
              <button onClick={()=>action("accept")}>Annehmen</button></fieldset></>:
            <>{d.secrets.map(e=><SecretField key={e.kind+e.scope} entry={e} refresh={load}/>)}
              <label>Servername<input value={name} onChange={e=>rename(e.target.value)} maxLength={48}/></label>
              <label>Minecraft-Version<select value={version} onChange={e=>choose(e.target.value)}>
                {[...new Set([d.release.version,...versions])].map(v=><option key={v}>{v}</option>)}</select></label>
              <label>{s.heap.label}<input type="number" value={ram||""} min={s.heap.min} max={s.heap.max}
              onChange={e=>edit(Number(e.target.value))}/></label>
              <p>{invalid?`Bitte ${s.heap.min} bis ${s.heap.max} ganze MiB eingeben.`:"Docker benötigt zusätzlich 1024 MiB für die Laufzeit."}</p>
              <button disabled={busy||invalid||!name.trim()||d.secrets.some(e=>e.status==="fehlt")} onClick={()=>action("install")}>Installieren und starten</button></>}
          <button className="quiet" disabled={busy} onClick={()=>invalid?dialog.current?.close():action("save")}>Später fortsetzen</button>
          {message}
        </>}
      </dialog>
    </>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
