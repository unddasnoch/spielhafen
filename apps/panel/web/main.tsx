import { useState,useEffect,useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type Release={version:string;build:number;java:number};
type Status={draft:null|{release:Release;revision:string;heap:number;accepted:boolean};
  instance:null|{release:Release;heap:number};step:string;status:string;termsUrl:string;
  heap:{label:string;min:number;max:number}};
async function api(path:string,body?:object){
  const res=await fetch(`/api/${path}`,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
  const result=await res.json();
  if(res.status===401) location.reload();
  if(!res.ok) throw Error(result.error);
  return result;
}
function App(){
  const [auth,setAuth]=useState<{setup:boolean;authenticated:boolean}>();
  const [s,set]=useState<Status>();
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const [ram,edit]=useState(2048);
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
  const d=s?.draft,i=s?.instance;
  const invalid=!Number.isInteger(ram)||ram<(s?.heap.min??0)||ram>(s?.heap.max??0);
  function action(action:string){
    run(async()=>{
      try{
        await api("action",{action,revision:d?.revision,heap:["save","install","accept"].includes(action)?ram:undefined});
        if(["decline","save","install"].includes(action))dialog.current?.close();
      }finally{
        const fresh=await load();
        if(fresh.instance)dialog.current?.close();
        if(action==="prepare" && fresh.draft){
          edit(fresh.draft.heap);
          dialog.current?.showModal();
        }
      }
    });
  }
  const message=<>{error&&<p role="alert">{error}</p>}{(busy||s?.step)&&<><p>{s?.step||"Bitte warten …"}</p><progress/></>}</>;
  return <main>
    <header><strong><span>◈</span> Spielhafen</strong>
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
    </section>:<>
      <small>ÜBERSICHT</small><h1>Mein Server</h1>
      <section>
        <small>MINECRAFT · JAVA EDITION</small>
        <h2>Paper {i?.release.version}</h2>
        <p>{i?`${s.status} · Build ${i.release.build} · ${i.heap} MiB RAM`:"Die neueste stabile Version und die passende Java-Laufzeit werden automatisch ausgewählt."}</p>
        {i&&<p>Lokale Adresse: <code>127.0.0.1:25565</code></p>}
        <fieldset disabled={busy||!!s?.step||!s}>
          {i?<><button onClick={()=>action("start")}>Starten</button>
            <button className="quiet" onClick={()=>action("stop")}>Stoppen</button>
            <button className="quiet" onClick={()=>action("restart")}>Neu starten</button></>:
            <button onClick={()=>action("prepare")}>{d?"Installation fortsetzen":"Installieren"}</button>}
        </fieldset>{message}
      </section>
      <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)invalid?dialog.current?.close():action("save");}}>
        {d&&s&&<>
          <small>SCHRITT {d.accepted?"2":"1"} VON 2</small>
          <h2>{d.accepted?"Server einrichten":"Minecraft-EULA"}</h2>
          <p>Paper {d.release.version} · Build {d.release.build} · Java {d.release.java}</p>
          {!d.accepted?<><p>Für den Betrieb des Servers ist deine Zustimmung zur Minecraft-Lizenz erforderlich. Bei Ablehnung wird die Installation abgebrochen.</p>
            <a href={s.termsUrl} target="_blank" rel="noreferrer">Vollständige EULA lesen ↗</a>
            <fieldset disabled={busy}><button onClick={()=>action("decline")}>Ablehnen</button>
              <button onClick={()=>action("accept")}>Annehmen</button></fieldset></>:
            <><label>{s.heap.label}<input type="number" value={ram||""} min={s.heap.min} max={s.heap.max}
              onChange={e=>edit(Number(e.target.value))}/></label>
              <p>{invalid?`Bitte ${s.heap.min} bis ${s.heap.max} ganze MiB eingeben.`:"Docker benötigt zusätzlich 1024 MiB für die Laufzeit."}</p>
              <button disabled={busy||invalid} onClick={()=>action("install")}>Installieren und starten</button></>}
          <button className="quiet" disabled={busy} onClick={()=>invalid?dialog.current?.close():action("save")}>Später fortsetzen</button>
          {message}
        </>}
      </dialog>
    </>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
