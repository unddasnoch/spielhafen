import {Switch} from "./ui.tsx";
import {useCreation} from "./creation.tsx";
import {SetupNameField,SetupReview,portSummary,setupPortBlocker} from "./setup-review.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {PortList,usePortCheck,SetupPortField} from "./port-check.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {SecretField,type Entry} from "./secrets.tsx";
import {HytaleLogin} from "./hytale.tsx";
import {StatusBox} from "./ui.tsx";
import {HeapField,ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
import {english} from "./language.ts";
import {isJavaGame,javaHeapDefault} from "../../../packages/templates/java-games.ts";
import {kits} from "../../../packages/templates/server-kits.ts";
import type {StoredPlan} from "../../../packages/templates/blueprint.ts";

type Term={label:string;url:string;revision:string};
type State={pending:{name?:string;port:number;owner:string;exposure?:Exposure;cpuCores?:number|null;memoryMiB?:number|null;heap?:number;options?:Record<string,string>;planId?:string}|null;credentials:Entry[];
  connected?:boolean;files?:{folder:string;missing:string[];files:string[]};
  list:{owner:string;port:number;state:string;exposure?:Exposure}[];
  template:{id:string;name:string;diskMiB:number|"auto";ports:{id:string;container:number;protocol:string}[];requiresToken?:boolean;options:{key:string[];label:{de:string};type:string;values?:string[];min?:number;max?:number}[]}};
export const KEYLESS_GAMES=[
  ...Object.entries(kits).map(([id,k])=>({id,title:k.title,port:k.udp[0]})),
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

const defaultServerName=(title:string)=>english?`My ${title} server`:`Mein ${title}-Server`;
export function KeylessSteamGame({id,title,locked,run,onNavigate,plan}:{id:string;title:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void;plan?:StoredPlan}){
  const kit=kits[id],editor=plan?.plan.editor,java=isJavaGame(id);
  const [advanced,expand]=useState(false);
  const [values,change]=useState({...kit?.options,...(editor?.type==="kit"?editor.options:{})});
  const [enabled,setEnabled]=useState<Record<string,boolean>>(()=>Object.fromEntries(Object.keys(kit?.options??{}).map(key=>[key,true])));
  const [status,set]=useState<State>(),[name,rename]=useState(defaultServerName(title)),[port,edit]=useState(8211),[terms,show]=useState<Term[]>([]);
  const [heap,setHeap]=useState(()=>{
    if(!java)return 0;
    const legacy=id==="hytale"?(values.HeapMiB?Number(values.HeapMiB):values.HeapGiB?Number(values.HeapGiB)*1024:undefined):undefined;
    return typeof legacy==="number"&&Number.isInteger(legacy)&&legacy>=1024?legacy:javaHeapDefault(id);
  });
  const [exposure,setExposure]=useState<Exposure>("local"),[installing,setInstalling]=useState(false);
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults(id);
  const [resources,setResources]=useState<ResourceChoice>();
  const creation=useCreation(id,!!kit);
  const portCheck=usePortCheck({kind:id,port,enabled:!locked&&!!status,autoSelect:status?.pending?undefined:edit});
  useEffect(()=>{
    if(resourceDefaults&&!resources&&status){
      const p=status.pending?.planId===plan?.id?status.pending:null;
      setResources(p?{cpuCores:p.cpuCores===undefined?resourceDefaults.cpuCores:p.cpuCores,memoryMiB:p.memoryMiB===undefined?resourceDefaults.memoryMiB:p.memoryMiB}:plan?{cpuCores:plan.plan.cpu,memoryMiB:plan.plan.ram*1024}:resourceDefaults);
    }
  },[resourceDefaults,status]);
  const dialog=useRef<HTMLDialogElement>(null);
  const path=`game/${id}`;
  const refresh=async()=>set(await api(path));
  useEffect(()=>{
    run(async()=>{const initial:State=await api(path);set(initial);
      const p=initial.pending?.planId===plan?.id?initial.pending:null;
      edit(p?.port??plan?.plan.ports[0].port??initial.template.ports[0].container);
       if(p?.options){change(p.options);setEnabled(Object.fromEntries(Object.keys(p.options).map(key=>[key,true])));}
      rename(p?.name??defaultServerName(title));
      if(java){
        const legacyHeap=id==="hytale"?(p?.options?.HeapMiB?Number(p.options.HeapMiB):p?.options?.HeapGiB?Number(p.options.HeapGiB)*1024:undefined):undefined;
        setHeap(p?.heap??(typeof legacyHeap==="number"&&Number.isInteger(legacyHeap)?legacyHeap:undefined)??javaHeapDefault(id));
      }
      setExposure(p?.exposure??"local");});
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
  const csgo=id==="csgo-legacy";
  const wine=["v-rising","sons-of-the-forest","space-engineers","ark-survival-ascended"].includes(id);
  const wineNote="Der Windows-Server läuft über Wine.";
  const requiresToken=!!status?.template.requiresToken;
  const tokenMissing=requiresToken&&!status?.connected&&(!status?.credentials.length||status.credentials.some(e=>["fehlt","abgelaufen"].includes(e.status)));
  const missing=!!status?.files?.missing.length;
  const selectedOptions=Object.fromEntries(Object.entries(values).filter(([key])=>enabled[key]!==false));
  const fileNote=id==="hytale"?"Mit dem offiziellen Hytale Downloader Server und Assets.zip laden. Die beiden kurzlebigen Server-Tokens über die Anbieteranmeldung beziehen.":id==="space-engineers"?"Eine vorbereitete Instanz mit Linux-Wine-Präfix (.NET 4.8, ohne Verknüpfungen) und Welt unter Instance bereitstellen. Pfade in der Konfiguration auf Z:\\data\\Instance anpassen.":<span>Die Linux-Serverdateien über SteamCMD mit deinem Steam-Konto und Steam Guard laden (App {kit?.app}). Nur den Serverordner kopieren, keine Steam-Anmeldedaten.</span>;
  const sourceInfo=status?.files&&<div className="setup-block"><h3>Serverdateien auf dem Panel-Rechner</h3>
    <StatusBox tone={missing?"bad":"good"} title={missing?(english?"Missing server files":"Serverdateien fehlen"):(english?"Required files found":"Pflichtdateien gefunden")} action={<button className="quiet" disabled={locked} onClick={()=>run(refresh)}>Dateien erneut prüfen</button>}>
      {status.files.missing.join(" · ")}
    </StatusBox>
    <p>{id==="hytale"?<><a href="https://downloader.hytale.com/hytale-downloader.zip" target="_blank" rel="noreferrer">Hytale Downloader ↗</a> · {english?"Sign in separately in the downloader. Extract Server and Assets.zip here. Connect your server in the license dialog.":"Im Downloader separat anmelden. Server und Assets.zip hier ablegen. Danach im Lizenzdialog den Server verbinden."}</>:fileNote}</p><code style={{overflowWrap:"anywhere"}}>{status.files.folder}</code>
    <p>{english?"The folder is copied during installation. Only use trusted files.":"Der Ordner wird bei der Installation kopiert. Nur vertrauenswürdige Dateien verwenden."}</p></div>;
  return <><small>EXPERIMENTELL · {wine?"WINE":id==="hytale"?"JAVA 25":"LINUX"} · {requiresToken?"TOKEN ERFORDERLICH":status?.files?"DATEIIMPORT":"STEAMCMD"}</small><h1>{title}</h1>
    {plan&&<p>Panel-Profil: {status?.template.name}. Das Panel verwendet die Docker-Laufzeit und ihre Portgruppe. Das externe Skript wird nicht ausgeführt.</p>}
    <SetupGuide steps={[
      {title:"Speicher und Ports",details:"Servername, Speicher und benötigte Ports prüfen. Der Server bleibt zunächst lokal erreichbar.",state:status?.pending||installing?"done":"current"},
      {title:requiresToken?"Token und Verträge":"Verträge bestätigen",details:requiresToken?"Benötigte Tokens im Lizenzdialog speichern und die Bedingungen lesen.":"Lies die Bedingungen vor der Installation.",state:installing?"done":status?.pending?"current":"waiting"},
      {title:"Installieren und starten",details:"Nach deiner Zustimmung wird der Server in Docker eingerichtet. Während des Vorgangs kannst du die Installation stoppen.",state:installing?"current":"waiting"},
    ]}/>
    <section><h2>Server einrichten</h2>
      <p>{typeof disk!=="number"?"Speicherbedarf wird vom Anbieter ermittelt.":`${disk/1024} GiB freier Docker-Speicher. ${kit?`Empfohlen: ${kit.cpu} Kerne und ${kit.ram} GiB RAM.`:"Mindestens 8 GiB Docker-RAM erforderlich."}`} Standardmäßig nur lokal erreichbar.{csgo?" CS:GO Legacy benötigt einen Steam-GSLT.":wine?" "+wineNote:id==="palworld"?" Palworld empfiehlt Docker Desktop wegen möglicher Schreib-/Leseprobleme mit Spielständen nicht; vor dem Spielen Backups sichern.":""}</p>
      {kit&&<p><a href={kit.url} target="_blank" rel="noreferrer">Serveranleitung ↗</a></p>}
      {id==="tf2"&&advanced&&<p>{english?"Use a map ID such as ctf_2fort. Map rotation, welcome text and file whitelists are separate files under tf/cfg. RCON is not published.":"Als Startkarte eine Karten-ID wie ctf_2fort eingeben. Kartenrotation, Begrüßung und Dateifreigaben liegen separat unter tf/cfg. RCON wird nicht freigegeben."}</p>}
      {sourceInfo}
      <fieldset className="setup-form" disabled={locked||!status}>
        {kit&&<h3>{english?"Game settings":"Spieleinstellungen"}</h3>}
        <div className="setup-fields">
          <SetupNameField value={name} onChange={rename}/>
          <SetupPortField label={(status?.template.ports.length??0)>1?"Grundport":"UDP-Port"} check={portCheck} onChange={edit}/>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
          {id==="tf2"&&<button type="button" className="quiet" aria-expanded={advanced} onClick={()=>expand(!advanced)}>{english?"Advanced game settings":"Erweiterte Spieleinstellungen"} {advanced?"−":"+"}</button>}
            {kit&&status?.template.options.filter((o,i)=>o.type!=="password"&&!(java&&(o.key[0]==="HeapGiB"||o.key[0]==="HeapMiB"))&&(id!=="tf2"||i<2||advanced)).map(o=>{
              const key=o.key.join("."),value=values[key]??"",active=enabled[key]===true;
              const update=(v:string)=>{change({...values,[key]:v});setEnabled({...enabled,[key]:true});};
              const toggle=()=>{if(!active&&value==="")update(o.values?.[0]??"");else setEnabled({...enabled,[key]:!active});};
              const control=o.values?<select aria-label={o.label.de} value={value||o.values[0]} disabled={!active} onChange={e=>update(e.target.value)}>{o.values.map(v=><option key={v}>{v}</option>)}</select>
                : <input type={o.type==="integer"||o.type==="number"?"number":"text"} disabled={!active} min={o.min} max={o.max} value={value} onChange={e=>update(e.target.value)}/>;
              return <div className="setup-option" key={key}><label className="check-option"><Switch help={["Aus verwendet die Vorgabe des Spielprofils.","Off uses the game profile default."]} checked={active} onChange={toggle}/><span>{o.label.de}</span></label>
                <small>{active?(english?"Use your own value":"Eigenen Wert verwenden"):(english?"Use profile default":"Profilvorgabe verwenden")}</small>{control}</div>;
            })}
          <PortList check={portCheck} defs={status?.template.ports}/>
        </div>
        {creation.form}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||!status} cpuOnly={java}
          leading={java?(host=><HeapField value={heap} onChange={setHeap} disabled={locked||!status} host={host} recommendedMiB={javaHeapDefault(id)}/>):undefined}/>
          :java?<div className="resource-fields"><HeapField value={heap} onChange={setHeap} disabled={locked||!status} recommendedMiB={javaHeapDefault(id)}/><p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p></div>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <SetupReview exposure={exposure} ports={portSummary(portCheck,String(port))} resources={resources?{cpuCores:resources.cpuCores,memoryMiB:java?heap+1024:resources.memoryMiB}:undefined}/>
        <p className="setup-blocker" role="status">{setupPortBlocker(portCheck)||(!validResourceChoice(resources)?"Prüfe CPU und RAM.":"")}</p>
        <div className="form-actions">
          <button disabled={!!creation.reason||!name.trim()||portCheck.state!=="ok"||!validResourceChoice(resources)} onClick={()=>send({action:"prepare",name:name.trim(),port,exposure,options:selectedOptions,planId:plan?.id,
            ...(java?{...(resources?{cpuCores:resources.cpuCores}:{}),heap}:resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})})}>{status?.pending?"Installation fortsetzen":"Lizenz prüfen"}</button>
          {status?.pending&&<button className="quiet" onClick={()=>send({action:"decline"})}>Entwurf verwerfen</button>}
        </div>
      </fieldset>
    </section>
    <dialog ref={dialog} className="setup-dialog"><h2>{title} installieren</h2>
      {id==="hytale"&&status?.pending?<HytaleLogin key={status.pending.owner} owner={status.pending.owner} refresh={refresh}>
        {status.credentials.map(e=><SecretField key={e.kind} entry={e} refresh={refresh}/>)}
      </HytaleLogin>:status?.credentials.map(e=><SecretField key={e.kind+e.scope} entry={e} refresh={refresh}/>)}
      {sourceInfo}
      <p>Bitte lies die Bedingungen. Mit deiner Zustimmung beginnt die Installation.</p>
      {terms.map(t=><p key={t.url}><a href={t.url} target="_blank" rel="noreferrer">{t.label} ↗</a></p>)}
      <fieldset disabled={locked} className="section-actions">
        <button className="quiet" onClick={()=>{dialog.current?.close();send({action:"decline"});}}>Ablehnen</button>
        <button disabled={status?.pending?.port!==port||portCheck.state!=="ok"||tokenMissing||missing} onClick={()=>{dialog.current?.close();send({action:"install",creation:creation.values,owner:status?.pending?.owner,revisions:terms.map(t=>t.revision)});}}>{tokenMissing?"Zuerst Tokens speichern":missing?"Zuerst Dateien bereitstellen":"Annehmen und installieren"}</button>
      </fieldset>
    </dialog>
  </>;
}
