import {useCreation} from "./creation.tsx";
import {SetupNameField,SetupReview,portSummary,setupPortBlocker} from "./setup-review.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck,SetupPortField} from "./port-check.tsx";
import {SecretField,type Entry} from "./secrets.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
import {english} from "./language.ts";
type Term={label:string;url:string;revision:string};
type State={pending:{name?:string;port:number;owner:string;exposure?:Exposure;cpuCores?:number|null;memoryMiB?:number|null}|null;tokens:Entry[];list:{owner:string;name?:string;port:number;state:string;exposure?:Exposure}[]};
export function SteamGame({title,locked,run,onNavigate}:{title:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const cs=title==="Counter-Strike 2",path=cs?"cs2":"enshrouded",initialPort=cs?27015:15637;
  const defaultName=english?(cs?"My Counter-Strike 2 server":"My Enshrouded server"):(cs?"Mein Counter-Strike-2-Server":"Mein Enshrouded-Server");
  const [status,set]=useState<State>(),[name,rename]=useState(defaultName),[port,edit]=useState(initialPort),[terms,show]=useState<Term[]>([]);
  const [exposure,setExposure]=useState<Exposure>("local");
  const [installing,setInstalling]=useState(false);
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults(path);
  const [resources,setResources]=useState<ResourceChoice>();
  const creation=useCreation(path,false,{input:{name,port,exposure,resources},restore:d=>{
    rename(d.name);edit(d.port??initialPort);setExposure(d.exposure??"local");setResources(d.resources??resourceDefaults);
  }});
  const portCheck=usePortCheck({kind:path,port,enabled:!locked&&!!status,autoSelect:status?.pending?undefined:edit});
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
    run(async()=>{const initial:State=await api(path);set(initial);edit(initial.pending?.port??initialPort);rename(initial.pending?.name??defaultName);setExposure(initial.pending?.exposure??"local");});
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
        if(isInstall||(body as {action:string}).action==="decline")await creation.clear();
        if(result.terms){await refresh();show(result.terms);dialog.current?.showModal();}
        if(isInstall){installed=true;onNavigate?.("Meine Server");}
      }finally{
        if(!installed)try{await refresh();}finally{if(isInstall)setInstalling(false);}
      }
    });
  }
  return <><small>{cs?"LINUX · STEAMCMD · DUST II":"EXPERIMENTELL · WINDOWS ÜBER WINE"}</small><h1>{title}</h1>
    <SetupGuide steps={[
      {title:"Voraussetzungen und Verbindung",details:"Servername, freien Speicher, Docker-RAM und UDP-Port prüfen. Netzwerkzugriff bleibt standardmäßig lokal.",state:status?.pending||installing?"done":"current"},
      {title:cs?"Steam-Token und Verträge":"Verträge bestätigen",details:cs?"GSLT für App 730 im eigenen Steam-Konto erstellen, im verschlüsselten Tresor speichern und Steam-Nutzungsvertrag lesen.":"Keen-Games-Lizenz und Steam-Nutzungsvertrag vor dem Download lesen.",state:installing?"done":status?.pending?"current":"waiting"},
      {title:"Server installieren und starten",details:"Erst nach den Voraussetzungen und der ausdrücklichen Zustimmung startet SteamCMD. Während des Vorgangs kannst du die Installation stoppen.",state:installing?"current":"waiting"},
    ]}/>
    <section><h2>Server einrichten</h2>
      <p>{cs?100:30} GiB freier Docker-Speicher und 8 GiB Docker-RAM erforderlich. Standardmäßig nur lokal erreichbar. Der Server kann sich bei Steam anmelden und in der Serverliste erscheinen.</p>
      {cs&&<p>Für jeden Server einen eigenen Steam-Token für App 730 erstellen. Bei Docker Desktop auch den freien Platz auf dem Windows-Laufwerk prüfen.</p>}
      <fieldset className="setup-form" disabled={locked||!status}>
        <div className="setup-fields">
          <SetupNameField value={name} onChange={rename}/>
          <SetupPortField label="UDP-Port" check={portCheck} onChange={edit}/>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        {creation.form}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||!status}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <SetupReview exposure={exposure} ports={portSummary(portCheck,String(port))} resources={resources}/>
        <p className="setup-blocker" role="status">{setupPortBlocker(portCheck)||(!validResourceChoice(resources)?"Prüfe CPU und RAM.":"")}</p>
        <div className="form-actions">
          <button disabled={!!creation.reason||!name.trim()||portCheck.state!=="ok"||!validResourceChoice(resources)} onClick={()=>send({action:"prepare",name:name.trim(),port,exposure,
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
        <button disabled={!status?.pending||portCheck.state!=="ok"||status.pending.port!==port||(cs&&(!entry||entry.status==="fehlt"))} onClick={()=>{dialog.current?.close();send({action:"install",creation:creation.values,port:status?.pending?.port,owner:status?.pending?.owner,exposure:status?.pending?.exposure??"local",revisions:terms.map(t=>t.revision)});}}>{cs?"Annehmen":"Beide annehmen"}</button>
      </fieldset>
    </dialog>
  </>;
}
