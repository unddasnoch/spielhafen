import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {SecretField,type Entry} from "./secrets.tsx";
import {NetworkAddress,NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
type Term={label:string;url:string;revision:string};
type State={pending:{port:number;owner:string;exposure?:Exposure}|null;tokens:Entry[];list:{owner:string;port:number;state:string;exposure?:Exposure}[]};
const running=(state:string)=>state==="running"||state==="ready";
export function SteamGame({title,locked,run}:{title:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>}){
  const cs=title==="Counter-Strike 2",path=cs?"cs2":"enshrouded",initialPort=cs?27015:15637;
  const [status,set]=useState<State>(),[port,edit]=useState(initialPort),[terms,show]=useState<Term[]>([]);
  const [exposure,setExposure]=useState<Exposure>("local");
  const [installing,setInstalling]=useState(false);
  const entry=status?.tokens.find(e=>e.scope===status.pending?.owner);
  const dialog=useRef<HTMLDialogElement>(null);
  const refresh=async()=>set(await api(path));
  useEffect(()=>{
    run(async()=>{const initial:State=await api(path);set(initial);edit(initial.pending?.port??initialPort);setExposure(initial.pending?.exposure??"local");});
    const timer=setInterval(()=>refresh().catch(()=>set(undefined)),6000);
    return ()=>clearInterval(timer);
  },[]);
  function send(body:object){
    const isInstall=(body as {action?:string}).action==="install";
    if(isInstall)setInstalling(true);
    run(async()=>{
      try{
        const result=await api(path,body);
        if(result.terms){await refresh();show(result.terms);dialog.current?.showModal();}
      }finally{try{await refresh();}finally{if(isInstall)setInstalling(false);}}
    });
  }
  return <><small>{cs?"LINUX · STEAMCMD · DUST II":"EXPERIMENTELL · WINDOWS ÜBER WINE"}</small><h1>{title}</h1>
    <SetupGuide steps={[
      {title:"Voraussetzungen und Verbindung",details:`Freien Speicher, Docker-RAM und UDP-Port ${initialPort} prüfen. Netzwerkzugriff bleibt standardmäßig lokal.`,state:status?.pending||status?.list.length?"done":"current"},
      {title:cs?"Steam-Token und Verträge":"Verträge bestätigen",details:cs?"GSLT für App 730 im eigenen Steam-Konto erstellen, im verschlüsselten Tresor speichern und Steam-Nutzungsvertrag lesen.":"Keen-Games-Lizenz und Steam-Nutzungsvertrag vor dem Download lesen.",state:status?.list.length||installing?"done":status?.pending?"current":"waiting"},
      {title:"Server installieren und starten",details:"Erst nach den Voraussetzungen und der ausdrücklichen Zustimmung startet SteamCMD. Während des Vorgangs kannst du die Installation stoppen.",state:installing?"current":status?.list.length?"done":"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start die angezeigte Adresse im Spiel verwenden. Ein echter Beitritt ist noch nicht durch den Status allein bestätigt.",state:status?.list.length?"current":"waiting"}
    ]}/>
    <section><h2>Server einrichten</h2>
      <p>{cs?100:30} GiB freier Docker-Speicher und 8 GiB Docker-RAM erforderlich. Standardmäßig nur lokal erreichbar. Der Server kann sich bei Steam anmelden und in der Serverliste erscheinen.</p>
      {cs&&<p>Für jeden Server einen eigenen Steam-Token für App 730 erstellen. Bei Docker Desktop auch den freien Platz auf dem Windows-Laufwerk prüfen.</p>}
      <fieldset className="setup-form" disabled={locked||!status}>
        <div className="setup-fields">
          <label>UDP-Port<input type="number" min={1024} max={65535} value={port} onChange={e=>edit(+e.target.value)}/></label>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        <div className="form-actions">
          <button onClick={()=>send({action:"prepare",port,exposure})}>{status?.pending?"Installation fortsetzen":"Lizenzen prüfen"}</button>
          {status?.pending&&<button className="quiet" onClick={()=>send({action:"decline"})}>Entwurf verwerfen</button>}
        </div>
      </fieldset>
    </section>
    <dialog ref={dialog}><h2>{title} installieren</h2>
      {entry&&<SecretField key={entry.scope} entry={entry} refresh={refresh}/>}
      <p>Bitte lies die Bedingungen. Mit deiner Zustimmung startet der Download über SteamCMD.</p>
      {terms.map(t=><p key={t.url}><a href={t.url} target="_blank" rel="noreferrer">{t.label} ↗</a></p>)}
      <fieldset disabled={locked}>
        <button onClick={()=>{dialog.current?.close();send({action:"decline"});}}>Ablehnen</button>
        <button disabled={!status?.pending||(cs&&(!entry||entry.status==="fehlt"))} onClick={()=>{dialog.current?.close();send({action:"install",port,owner:status?.pending?.owner,exposure:status?.pending?.exposure??"local",revisions:terms.map(t=>t.revision)});}}>{cs?"Annehmen":"Beide annehmen"}</button>
      </fieldset>
    </dialog>
    {status?.list.map(w=><section key={w.owner}><h2>{title} · {w.exposure==="network"?"LAN":"127.0.0.1"}:{w.port}</h2>
      <p>{w.state==="ready"?"Server meldet HostOnline":w.state==="running"?cs?"Container läuft · Steam-Anmeldung unbestätigt":"Container läuft · Keine aktuelle Startbestätigung":w.state==="unknown"?"Docker nicht erreichbar":"Gestoppt"}</p>
      <NetworkAddress value={w.exposure??"local"} port={w.port} protocol="UDP"/>
      <NetworkChoice value={w.exposure??"local"} disabled={locked||running(w.state)||w.state==="unknown"}
        onChange={next=>{if(window.confirm("Der Server muss gestoppt sein. Das Volume bleibt erhalten; der Container wird mit neuer Portbindung ersetzt. Fortfahren?"))send({action:"exposure",id:w.owner,exposure:next});}}/>
      {cs&&<p>Im Spiel über die Konsole verbinden: <code>connect {w.exposure==="network"?"&lt;Host-IP&gt;":"127.0.0.1"}:{w.port}</code></p>}
      {!cs&&running(w.state)&&<p>Die Welt wird alle fünf Minuten gespeichert. Vor dem Stoppen den nächsten Speicherstand abwarten.</p>}
      <fieldset disabled={locked||w.state==="unknown"}>
        <button onClick={()=>send({action:running(w.state)?"stop":"start",id:w.owner})}>{running(w.state)?"Stoppen":"Starten"}</button>
        <button className="danger" disabled={running(w.state)} onClick={()=>{
          const confirm=window.prompt(`Zum Löschen inklusive Spielwelt den Port ${w.port} eingeben.`);
          if(confirm)send({action:"delete",id:w.owner,confirm});
        }}>Server löschen</button>
      </fieldset></section>)}
  </>;
}
