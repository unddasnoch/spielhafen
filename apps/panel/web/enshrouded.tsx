import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck} from "./port-check.tsx";
import {SecretField,type Entry} from "./secrets.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
type Term={label:string;url:string;revision:string};
type State={pending:{port:number;owner:string;exposure?:Exposure;cpuCores?:number|null;memoryMiB?:number|null}|null;tokens:Entry[];list:{owner:string;port:number;state:string;exposure?:Exposure}[]};
export function SteamGame({title,locked,run,onNavigate}:{title:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const cs=title==="Counter-Strike 2",path=cs?"cs2":"enshrouded",initialPort=cs?27015:15637;
  const [status,set]=useState<State>(),[port,edit]=useState(initialPort),[terms,show]=useState<Term[]>([]);
  const [exposure,setExposure]=useState<Exposure>("local");
  const [installing,setInstalling]=useState(false);
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults(path);
  const [resources,setResources]=useState<ResourceChoice>();
  const portCheck=usePortCheck({kind:path,port,enabled:!locked&&!!status});
  useEffect(()=>{
    if(resourceDefaults&&!resources){
      const p=status?.pending;
      setResources(p?{cpuCores:p.cpuCores===undefined?resourceDefaults.cpuCores:p.cpuCores,memoryMiB:p.memoryMiB===undefined?resourceDefaults.memoryMiB:p.memoryMiB}:resourceDefaults);
    }
  },[resourceDefaults,status]);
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
      let installed=false;
      try{
        const result=await api(path,body);
        if(result.terms){await refresh();show(result.terms);dialog.current?.showModal();}
        if(isInstall){installed=true;onNavigate?.("Meine Server");}
      }finally{
        if(!installed)try{await refresh();}finally{if(isInstall)setInstalling(false);}
      }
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
          <label>UDP-Port<input type="number" inputMode="numeric" className={`port-input${portCheck.className?` ${portCheck.className}`:""}`} min={1024} max={65535} value={port||""} onChange={e=>edit(+e.target.value)} aria-invalid={portCheck.state==="bad"||undefined} title={portCheck.result?.message}/></label>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||!status}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <div className="form-actions">
          <button disabled={portCheck.state!=="ok"||!validResourceChoice(resources)} onClick={()=>send({action:"prepare",port,exposure,
            ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})})}>{status?.pending?"Installation fortsetzen":"Lizenzen prüfen"}</button>
          {status?.pending&&<button className="quiet" onClick={()=>send({action:"decline"})}>Entwurf verwerfen</button>}
        </div>
      </fieldset>
    </section>
    <dialog ref={dialog}><h2>{title} installieren</h2>
      {entry&&<SecretField key={entry.scope} entry={entry} refresh={refresh}/>}
      <p>Bitte lies die Bedingungen. Mit deiner Zustimmung startet der Download über SteamCMD.</p>
      {terms.map(t=><p key={t.url}><a href={t.url} target="_blank" rel="noreferrer">{t.label} ↗</a></p>)}
      <fieldset disabled={locked}>
        <button className="quiet" onClick={()=>{dialog.current?.close();send({action:"decline"});}}>Ablehnen</button>
        <button disabled={!status?.pending||(cs&&(!entry||entry.status==="fehlt"))} onClick={()=>{dialog.current?.close();send({action:"install",port,owner:status?.pending?.owner,exposure:status?.pending?.exposure??"local",revisions:terms.map(t=>t.revision)});}}>{cs?"Annehmen":"Beide annehmen"}</button>
      </fieldset>
    </dialog>
  </>;
}
