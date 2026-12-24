import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import type {Omp} from "../../../packages/docker/openmp.ts";
import {NetworkAddress,NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
type Status={list:(Omp&{running:boolean|null;players:number|null})[];version:string;terms:string};
export function OpenMP({busy,step,run}:{busy:boolean;step?:string;run:(fn:()=>Promise<void>)=>Promise<void>}){
  const [status,set]=useState<Status>(),[name,rename]=useState("Mein open.mp-Server"),[port,edit]=useState(7777),[exposure,setExposure]=useState<Exposure>("local"),[installing,setInstalling]=useState(false);
  const [license,show]=useState<{terms:string;revision:string}>();
  const [error,warn]=useState("");
  const popup=useRef<HTMLDialogElement>(null);
  const refresh=async()=>{set(await api("openmp"));warn("");};
  useEffect(()=>{
    const read=()=>refresh().catch(()=>warn("Serverstatus nicht erreichbar."));
    read();const timer=setInterval(read,5000);return ()=>clearInterval(timer);
  },[]);
  function send(body:object,query=""){
    const isInstall=(body as {action?:string}).action==="install";
    if(isInstall)setInstalling(true);
    run(async()=>{try{await api("openmp"+query,body);}finally{try{await refresh();}finally{if(isInstall)setInstalling(false);}}});
  }
  return <>
    <small>GTA SAN ANDREAS · MULTIPLAYER</small><h1>open.mp</h1>
    <p>Server {status?.version} · 32 Plätze · UDP · keine öffentliche Ankündigung</p>
    <SetupGuide steps={[
      {title:"Server und Port wählen",details:"Name, UDP-Port und nur lokal oder Netzwerkzugriff festlegen. Standard bleibt dieser PC.",state:status?.list.length?"done":"current"},
      {title:"Lizenz und optionale Dateien",details:"Mozilla Public License lesen. Es ist kein API-Key nötig; du kannst den mitgelieferten GunGame nutzen oder später eine vertrauenswürdige AMX-Datei hochladen.",state:status?.list.length||installing?"done":license?"current":"waiting"},
      {title:"Installieren und starten",details:"Der signierte open.mp-Server wird eingerichtet. Während des Vorgangs kannst du die Installation stoppen.",state:installing?"current":status?.list.length?"done":"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start die angezeigte Host-IP und UDP-Port 7777 (oder deinen gewählten Port) im Client verwenden.",state:status?.list.length?"current":"waiting"}
    ]}/>
    {error&&<p role="alert">{error}</p>}
    <section>
      <h2>Server anlegen</h2>
      <fieldset className="setup-form" disabled={busy||!!step}>
        <div className="setup-fields">
          <label>Servername<input value={name} maxLength={48} onChange={e=>rename(e.target.value)}/></label>
          <label>UDP-Port<input type="number" min={1024} max={65535} value={port} onChange={e=>edit(+e.target.value)}/></label>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        <div className="form-actions">
          <button disabled={busy||!!step||!name.trim()||port<1024||port>65535} onClick={()=>run(async()=>{
            show(await api("openmp/license"));popup.current?.showModal();
          })}>Mit GunGame einrichten →</button>
        </div>
      </fieldset>
    </section>
    <dialog ref={popup}>
      <h2>Mozilla Public License 2.0</h2>
      <p>Für {name} wird der offizielle open.mp-Server im Linux-Container installiert. Der erste Aufbau kann einige Minuten dauern.</p>
      <a href={license?.terms} target="_blank" rel="noreferrer">Vollständige Lizenz lesen ↗</a>
      {exposure==="network"&&<p>Der UDP-Port wird im lokalen Netzwerk erreichbar. Firewall prüfen, keine Router-Portweiterleitung einrichten.</p>}
      <fieldset><button className="quiet" onClick={()=>popup.current?.close()}>Ablehnen</button>
      <button disabled={!license} onClick={()=>{popup.current?.close();send({action:"install",name,port,exposure,revision:license?.revision});}}>Annehmen und starten</button></fieldset>
    </dialog>
    {status?.list.map(i=><section className="omp" key={i.owner}>
      <small>{i.running===null?"Docker nicht erreichbar":!i.running?"Gestoppt":i.players===null?"Warte auf UDP-Antwort":`Online · ${i.players} Spieler`}</small>
      <h2>{i.name}</h2><p>{i.exposure==="network"?"Netzwerkzugriff":"Nur lokal"} · Aktiv: {i.mode}</p>
      <NetworkAddress value={i.exposure??"local"} port={i.port} protocol="UDP"/>
      <NetworkChoice value={i.exposure??"local"} disabled={busy||!!step||i.running!==false}
        onChange={next=>{if(window.confirm("Der Server muss für diese Änderung gestoppt sein. Das Weltvolume bleibt erhalten. Fortfahren?"))send({action:"exposure",id:i.owner,exposure:next});}}/>
      <fieldset disabled={busy||!!step||i.running===null}>
        <button className={i.running?"danger":""} onClick={()=>send({action:i.running?"stop":"start",id:i.owner})}>{i.running?"Stoppen":"Starten"}</button>
        <button className="danger" disabled={i.running!==false} onClick={()=>{
          const confirm=window.prompt(`Zum endgültigen Löschen inklusive Spielerdaten „${i.name}“ eingeben.`);
          if(confirm)send({action:"delete",id:i.owner,confirm});
        }}>Server löschen</button>
      </fieldset>
      <h3>Gamemode wechseln</h3>
      <p>Zum Wechseln stoppen. Eigene .amx-Dateien führen Code im Container aus. Nur vertrauenswürdige Skripte ohne externe Plugins verwenden.</p>
      <fieldset disabled={busy||!!step||i.running!==false}>
        {["gungame","derby","simpletdm"].map(mode=><button className="quiet" key={mode} disabled={mode===i.mode} onClick={()=>send({action:"mode",mode,id:i.owner})}>{mode}</button>)}
        <label>Eigene .amx · bis 16 MiB<input type="file" accept=".amx" onChange={e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(file)send(file,"?id="+i.owner);
        }}/></label>
      </fieldset>
    </section>)}
  </>;
}
