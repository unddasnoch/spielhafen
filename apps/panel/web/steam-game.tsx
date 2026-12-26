import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck} from "./port-check.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {SecretField,type Entry} from "./secrets.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";

type Term={label:string;url:string;revision:string};
type State={pending:{port:number;owner:string;exposure?:Exposure;cpuCores?:number|null;memoryMiB?:number|null}|null;token?:Entry|null;
  list:{owner:string;port:number;state:string;exposure?:Exposure}[];
  template:{id:string;name:string;diskMiB:number|"auto";ports:{id:string;container:number;protocol:string}[];requiresToken?:boolean}};
export const KEYLESS_GAMES=[
  {id:"palworld",title:"Palworld",port:8211},
  {id:"valheim",title:"Valheim",port:2456},
  {id:"satisfactory",title:"Satisfactory",port:7777},
  {id:"project-zomboid",title:"Project Zomboid",port:16261},
  {id:"seven-days-to-die",title:"7 Days to Die",port:26900},
  {id:"unturned",title:"Unturned",port:27015},
  {id:"core-keeper",title:"Core Keeper",port:7777},
  {id:"soulmask",title:"Soulmask",port:8777},
  {id:"rust",title:"Rust",port:28015},
  {id:"ark-se",title:"ARK: Survival Evolved",port:7777},
  {id:"conan-exiles",title:"Conan Exiles",port:7777},
  {id:"arma-reforger",title:"Arma Reforger",port:2001},
  {id:"csgo-legacy",title:"Counter-Strike: Global Offensive (Legacy)",port:27015},
  {id:"v-rising",title:"V Rising",port:9876},
  {id:"sons-of-the-forest",title:"Sons of the Forest",port:8766}
] as const;

export function KeylessSteamGame({id,title,locked,run,onNavigate}:{id:string;title:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const [status,set]=useState<State>(),[port,edit]=useState(8211),[terms,show]=useState<Term[]>([]);
  const [exposure,setExposure]=useState<Exposure>("local"),[installing,setInstalling]=useState(false);
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults(id);
  const [resources,setResources]=useState<ResourceChoice>();
  const portCheck=usePortCheck({kind:id,port,enabled:!locked&&!!status});
  useEffect(()=>{
    if(resourceDefaults&&!resources){
      const p=status?.pending;
      setResources(p?{cpuCores:p.cpuCores===undefined?resourceDefaults.cpuCores:p.cpuCores,memoryMiB:p.memoryMiB===undefined?resourceDefaults.memoryMiB:p.memoryMiB}:resourceDefaults);
    }
  },[resourceDefaults,status]);
  const dialog=useRef<HTMLDialogElement>(null);
  const path=`game/${id}`;
  const refresh=async()=>set(await api(path));
  useEffect(()=>{
    run(async()=>{const initial:State=await api(path);set(initial);edit(initial.pending?.port??initial.template.ports[0].container);setExposure(initial.pending?.exposure??"local");});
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
  const disk=status?.template.diskMiB;
  const gamePort=status?.template.ports[0].container??8211;
  const csgo=id==="csgo-legacy";
  const wine=id==="v-rising"||id==="sons-of-the-forest";
  const wineNote=id==="v-rising"
    ?"Der Windows-Server läuft über Wine. Ports: UDP 9876 Spiel, UDP 9877 Query und optional TCP 25575 RCON (Startport + 1/+2)."
    :"Der Windows-Server läuft über Wine. Ports: UDP 8766 Spiel, UDP 8767 Query und UDP 8768 BlobSync (Startport + 1/+2).";
  const requiresToken=!!status?.template.requiresToken;
  const tokenEntry=status?.token;
  const tokenMissing=requiresToken&&(!tokenEntry||tokenEntry.status==="fehlt");
  return <><small>{wine?"EXPERIMENTELL · WINE · STEAMCMD · OHNE API-KEY":"EXPERIMENTELL AUF DOCKER DESKTOP · LINUX · STEAMCMD · "+(csgo?"STEAM-TOKEN ERFORDERLICH":"OHNE EXTERNEN API-KEY")}</small><h1>{title}</h1>
    <SetupGuide steps={[
      {title:"Voraussetzungen und Verbindung",details:`Freien Speicher und UDP-Port ${gamePort} prüfen. Netzwerkzugriff bleibt standardmäßig lokal.`,state:status?.pending||status?.list.length?"done":"current"},
      {title:csgo?"Token und Verträge":"Verträge bestätigen",details:csgo?"Steam-GSLT für die Legacy-Clientvariante im Tresor speichern und den Steam-Nutzungsvertrag vor dem Download lesen.":"Steam-Nutzungsvertrag vor dem Download lesen. Es ist kein API-Key und kein Server-Token nötig.",state:status?.list.length||installing?"done":status?.pending?"current":"waiting"},
      {title:"Server installieren und starten",details:"Erst nach ausdrücklicher Zustimmung startet SteamCMD. Während des Vorgangs kannst du die Installation stoppen.",state:installing?"current":status?.list.length?"done":"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start die angezeigte Adresse im Spiel verwenden. Ein echter Beitritt ist durch den Status allein nicht bestätigt.",state:status?.list.length?"current":"waiting"}
    ]}/>
    <section><h2>Server einrichten</h2>
      <p>{typeof disk!=="number"?"Speicherbedarf wird vom Anbieter ermittelt.":`${disk/1024} GiB freier Docker-Speicher und mindestens 8 GiB Docker-RAM erforderlich.`} Standardmäßig nur lokal erreichbar.{csgo?" CS:GO Legacy ist eingefroren und benötigt zur öffentlichen Anmeldung einen Steam-GSLT. Für direkte Verbindungen muss die passende Legacy-Clientvariante verwendet werden; der Stand wird ausdrücklich als experimentell behandelt.":wine?" "+wineNote:" Palworld empfiehlt Docker Desktop wegen möglicher Schreib-/Leseprobleme mit Spielständen nicht; vor dem Spielen Backups sichern."}</p>
      <fieldset className="setup-form" disabled={locked||!status}>
        <div className="setup-fields">
          <label>UDP-Port<input type="number" inputMode="numeric" className={`port-input${portCheck.className?` ${portCheck.className}`:""}`} min={1024} max={65535} value={port||""} onChange={e=>edit(+e.target.value)} aria-invalid={portCheck.state==="bad"||undefined} title={portCheck.result?.message}/></label>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||!status}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <div className="form-actions">
          <button disabled={portCheck.state!=="ok"||!validResourceChoice(resources)} onClick={()=>send({action:"prepare",port,exposure,
            ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})})}>{status?.pending?"Installation fortsetzen":"Lizenz prüfen"}</button>
          {status?.pending&&<button className="quiet" onClick={()=>send({action:"decline"})}>Entwurf verwerfen</button>}
        </div>
      </fieldset>
    </section>
    <dialog ref={dialog}><h2>{title} installieren</h2>
      {tokenEntry&&<SecretField key={tokenEntry.scope} entry={tokenEntry} refresh={refresh}/>}
      <p>Bitte lies die Bedingungen. Mit deiner Zustimmung startet der Download über SteamCMD.</p>
      {terms.map(t=><p key={t.url}><a href={t.url} target="_blank" rel="noreferrer">{t.label} ↗</a></p>)}
      <fieldset disabled={locked}>
        <button className="quiet" onClick={()=>{dialog.current?.close();send({action:"decline"});}}>Ablehnen</button>
        <button disabled={!status?.pending||tokenMissing} onClick={()=>{dialog.current?.close();send({action:"install",owner:status?.pending?.owner,revisions:terms.map(t=>t.revision)});}}>{requiresToken&&tokenMissing?"Token speichern, dann installieren":"Annehmen und installieren"}</button>
      </fieldset>
    </dialog>
  </>;
}
