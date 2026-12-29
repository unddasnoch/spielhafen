import {SetupAction,SetupNameField,SetupReview,portSummary,setupPortBlocker} from "./setup-review.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {PortList,usePortCheck,SetupPortField} from "./port-check.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide,type SetupStage} from "./setup-guide.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";

type Term={id:string;label:string;url:string;revision:string};
type Version={id:string;label:string;version:string};
type Pending={name:string;owner:string;port:number;exposure?:Exposure;versionId?:string;cpuCores?:number|null;memoryMiB?:number|null;options?:Record<string,string>};
type State={pending:Pending|null;versions:Version[];terms:Term[];
  template:{id:string;name:string;diskMiB:number|"auto";ports:{id:string;container:number;protocol:string;hostOffset?:number}[];options:{key:string[];label:{de:string};type:string;values?:string[];min?:number;max?:number}[]}};
type Props={id:string;title:string;kicker:string;intro:string;notes?:string[];facts?:{label:string;value:string}[];defaultName?:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void};

export function DirectGamePanel({id,title,kicker,intro,notes=[],facts=[],defaultName,locked,run,onNavigate}:Props){
  const [status,set]=useState<State>(),[name,rename]=useState(defaultName??`Mein ${title}-Server`),[port,edit]=useState(0);
  const [versionId,choose]=useState(""),[exposure,setExposure]=useState<Exposure>("local");
  const [values,change]=useState<Record<string,string>>({});
  const [enabled,setEnabled]=useState<Record<string,boolean>>({});
  const [installing,setInstalling]=useState(false),[error,warn]=useState("");
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults(id);
  const [resources,setResources]=useState<ResourceChoice>();
  const portCheck=usePortCheck({kind:id,port,enabled:!locked&&!installing&&!!status,autoSelect:status?.pending?undefined:edit});
  const initialized=useRef(false);
  useEffect(()=>{
    if(resourceDefaults&&!resources){
      const p=status?.pending;
      setResources(p?{cpuCores:p.cpuCores===undefined?resourceDefaults.cpuCores:p.cpuCores,memoryMiB:p.memoryMiB===undefined?resourceDefaults.memoryMiB:p.memoryMiB}:resourceDefaults);
    }
  },[resourceDefaults,status]);
  async function refresh(){
    const next:State=await api(id);
    set(next);
    if(!initialized.current){
      initialized.current=true;
      rename(next.pending?.name??defaultName??`Mein ${title}-Server`);
      edit(next.pending?.port??next.template.ports[0]?.container??0);
      choose(next.pending?.versionId??next.versions[0]?.id??"");
       setExposure(next.pending?.exposure??"local");
        change(next.pending?.options??{});
        setEnabled(Object.fromEntries(Object.keys(next.pending?.options??{}).map(key=>[key,true])));
    }
    return next;
  }
  useEffect(()=>{refresh().catch(e=>warn(e instanceof Error?e.message:`${title}-Status konnte nicht geladen werden.`));},[]);
  async function prepare(){
    if(!name.trim()||port<1024||port>65535)return;
    await run(async()=>{
      try{
         await api(id,{action:"prepare",name:name.trim(),port,exposure,versionId:versionId||undefined,options:Object.fromEntries(Object.entries(values).filter(([key])=>enabled[key]!==false)),
          ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})});
        await refresh();
      }catch(e){warn(e instanceof Error?e.message:"Bedingungen konnten nicht geladen werden.");throw e;}
    });
  }
  async function decline(){
    await run(async()=>{
      try{await api(id,{action:"decline"});await refresh();}
      catch(e){warn(e instanceof Error?e.message:"Entwurf konnte nicht verworfen werden.");throw e;}
    });
  }
  async function install(){
    const pending=status?.pending,terms=status?.terms??[];
    if(!pending||!terms.length||locked||installing)return;
    setInstalling(true);warn("");
    await run(async()=>{
      try{
        await api(id,{action:"install",owner:pending.owner,revisions:terms.map(t=>t.revision)});
        onNavigate?.("Meine Server");
      }catch(e){warn(e instanceof Error?e.message:`${title} konnte nicht installiert werden.`);throw e;}
      finally{setInstalling(false);}
    });
  }
  const pending=status?.pending??null,terms=status?.terms??[],versions=status?.versions??[];
  const disk=status?.template.diskMiB;
  const selectedVersion=versions.find(v=>v.id===versionId)??versions[0];
  const steps:SetupStage[]=[
    {title:"Voraussetzungen und Version wählen",details:`Servername, Port und Version festlegen. ${typeof disk==="number"?`${disk/1024} GiB freier Docker-Speicher werden benötigt.`:"Speicherbedarf wird geprüft."}`,state:pending?"done":"current"},
    {title:"Lizenz bestätigen",details:"Die aktuelle Lizenzfassung wird vor dem Download geladen und muss ausdrücklich angenommen werden.",state:installing?"done":pending?"current":"waiting"},
    {title:"Server installieren und starten",details:"Nach Zustimmung lädt das Panel die offiziellen Serverdateien, richtet die Standardkonfiguration ein und startet den Server.",state:installing?"current":"waiting"},
  ];
  return <>
    <small>{kicker}</small><h1>{title}</h1>
    <SetupGuide steps={steps}/>
    {error&&<p role="alert">{error}</p>}
    <section><h2>Server einrichten</h2>
      <p>{intro}</p>
      {facts.length>0&&<dl className="cod-facts setup-facts">{facts.map(fact=><div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>}
      {notes.map(note=><p key={note} className="setting-note">{note}</p>)}
      <fieldset className="setup-form" disabled={locked||installing}>
        <div className="setup-fields">
          <SetupNameField value={name} onChange={rename}/>
          <SetupPortField label="Spielport" check={portCheck} onChange={edit}/>
          {versions.length>1&&<label>Version<select value={versionId} onChange={e=>choose(e.target.value)}>
            {versions.map(version=><option key={version.id} value={version.id}>{version.label}</option>)}
          </select></label>}
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        {!!status?.template.options?.length&&<div className="setup-fields">
          {status.template.options?.map(option=>{
            const key=option.key.join("."),value=values[key]??"",active=enabled[key]===true;
            const update=(v:string)=>{change({...values,[key]:v});setEnabled({...enabled,[key]:true});};
            const toggle=()=>setEnabled({...enabled,[key]:!active});
            const control=option.type==="boolean"
              ? <select value={value||"false"} disabled={!active} onChange={e=>update(e.target.value)}><option value="true">Ein</option><option value="false">Aus</option></select>
              : option.values?<select value={value||option.values[0]} disabled={!active} onChange={e=>update(e.target.value)}>{option.values.map(v=><option key={v}>{v}</option>)}</select>
              : <input type={option.type==="integer"||option.type==="number"?"number":option.type==="password"?"password":"text"} disabled={!active} min={option.min} max={option.max} value={value} onChange={e=>update(e.target.value)}/>;
            return <div className="setup-option" key={key}><label className="check-option"><input type="checkbox" checked={active} onChange={toggle}/><span>{option.label.de}</span></label>{control}</div>;
          })}
        </div>}
        {selectedVersion&&versions.length===1&&<p className="setting-note">Version: {selectedVersion.label}</p>}
        <PortList check={portCheck} defs={status?.template.ports}/>
        {exposure==="network"&&<p className="setting-note">Der Server ist aus dem lokalen Netzwerk erreichbar. Host-Firewall prüfen; keine Router-Portweiterleitung einrichten.</p>}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||installing}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <SetupReview version={selectedVersion?.label} exposure={exposure} ports={portSummary(portCheck,String(port))} resources={resources}/>
        <SetupAction reason={(locked||installing?"Ein anderer Vorgang läuft.":"")||(!name.trim()?"Gib einen Namen für den Server ein.":"")||setupPortBlocker(portCheck)||(versions.length>0&&!versionId?"Wähle eine Version.":"")||(!validResourceChoice(resources)?"Prüfe CPU und RAM.":"")} onClick={()=>void prepare()}>{pending?"Entwurf aktualisieren":"Weiter zur Lizenz"}</SetupAction>
      </fieldset>
      {pending&&<div className="license-box">
        <h3>Lizenz und Installation</h3>
        <SetupReview version={versions.find(v=>v.id===pending.versionId)?.label} exposure={pending.exposure??"local"} ports={portSummary(portCheck,String(pending.port),pending.port)} resources={pending.cpuCores!==undefined&&pending.memoryMiB!==undefined?{cpuCores:pending.cpuCores,memoryMiB:pending.memoryMiB}:undefined}/>
        {!terms.length?<p>Die Lizenzbedingungen konnten nicht geladen werden. Bitte oben erneut versuchen.</p>:
          <><p>Mit der Installation bestätigst du die aktuelle Fassung der folgenden Bedingungen.</p>
            {terms.map(term=><p key={term.id}><a href={term.url} target="_blank" rel="noreferrer">{term.label} vollständig lesen ↗</a></p>)}
            <div className="form-actions">
              <button className="quiet" disabled={locked||installing} onClick={()=>void decline()}>Ablehnen</button>
              <button disabled={locked||installing||pending.port!==port||portCheck.state!=="ok"} onClick={()=>void install()}>{installing?"Wird installiert und gestartet …":"Annehmen und installieren"}</button>
            </div>
          </>}
      </div>}
    </section>
  </>;
}
