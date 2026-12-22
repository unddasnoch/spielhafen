import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
type Term={label:string;url:string;revision:string};
type State={pending:{port:number}|null;list:{owner:string;port:number;state:string}[]};
const running=(state:string)=>state==="running"||state==="ready";
export function Enshrouded({locked,run}:{locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>}){
  const [status,set]=useState<State>(),[port,edit]=useState(15637),[terms,show]=useState<Term[]>([]);
  const dialog=useRef<HTMLDialogElement>(null);
  const refresh=async()=>set(await api("enshrouded"));
  useEffect(()=>{
    run(async()=>{const initial:State=await api("enshrouded");set(initial);edit(initial.pending?.port??15637);});
    const timer=setInterval(()=>refresh().catch(()=>set(undefined)),6000);
    return ()=>clearInterval(timer);
  },[]);
  function send(body:object){
    run(async()=>{
      try{
        const result=await api("enshrouded",body);
        if(result.terms){show(result.terms);dialog.current?.showModal();}
      }finally{await refresh();}
    });
  }
  return <><small>EXPERIMENTELL · WINDOWS ÜBER WINE</small><h1>Enshrouded</h1>
    <section><h2>Server einrichten</h2>
      <p>30 GiB freier Docker-Speicher und 8 GiB Docker-RAM erforderlich. Der UDP-Port wird lokal gebunden. Der Server kann sich bei Steam anmelden und in der Serverliste erscheinen.</p>
      <fieldset disabled={locked||!status}>
        <label>UDP-Port<input type="number" min={1024} max={65535} value={port} onChange={e=>edit(+e.target.value)}/></label>
        <button onClick={()=>send({action:"prepare",port})}>{status?.pending?"Installation fortsetzen":"Lizenzen prüfen"}</button>
        {status?.pending&&<button className="quiet" onClick={()=>send({action:"decline"})}>Entwurf verwerfen</button>}
      </fieldset>
    </section>
    <dialog ref={dialog}><h2>Enshrouded installieren</h2>
      <p>Bitte lies beide Verträge. Mit deiner Zustimmung startet der Download über SteamCMD.</p>
      {terms.map(t=><p key={t.url}><a href={t.url} target="_blank" rel="noreferrer">{t.label} ↗</a></p>)}
      <fieldset disabled={locked}>
        <button onClick={()=>{dialog.current?.close();send({action:"decline"});}}>Ablehnen</button>
        <button onClick={()=>{dialog.current?.close();send({action:"install",port,revisions:terms.map(t=>t.revision)});}}>Beide annehmen</button>
      </fieldset>
    </dialog>
    {status?.list.map(w=><section key={w.owner}><h2>Enshrouded · 127.0.0.1:{w.port}</h2>
      <p>{w.state==="ready"?"Server meldet HostOnline":w.state==="running"?"Container läuft · Keine aktuelle Startbestätigung":w.state==="unknown"?"Docker nicht erreichbar":"Gestoppt"}</p>
      {running(w.state)&&<p>Die Welt wird alle fünf Minuten gespeichert. Vor dem Stoppen den nächsten Speicherstand abwarten.</p>}
      <fieldset disabled={locked||w.state==="unknown"}>
        <button onClick={()=>send({action:running(w.state)?"stop":"start",id:w.owner})}>{running(w.state)?"Stoppen":"Starten"}</button>
        <button className="danger" disabled={running(w.state)} onClick={()=>{
          const confirm=window.prompt(`Zum Löschen inklusive Spielwelt den Port ${w.port} eingeben.`);
          if(confirm)send({action:"delete",id:w.owner,confirm});
        }}>Server löschen</button>
      </fieldset></section>)}
  </>;
}
