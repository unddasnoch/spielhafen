import {SetupAction,SetupNameField,SetupReview,portSummary,setupPortBlocker} from "./setup-review.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {PortList,usePortCheck,SetupPortField} from "./port-check.tsx";
import {SecretField,type Entry} from "./secrets.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {useGameDraft} from "./creation-tools.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
type Edition="legacy"|"enhanced";
type Terms={url:string;revision:string};
type Draft={owner:string;name:string;port:number;edition:Edition;exposure:Exposure;cpuCores?:number|null;memoryMiB?:number|null};
type Status={pending:Draft|null;entry:Entry|null;list:unknown[]};
type Preflight={os:string;arch:string;port:number;artifactBytes:number;dataBytes:number;availableBytes:number;requiredBytes:number};
export function FiveMPanel({locked,error,run,onNavigate=()=>{}}:{locked:boolean;error:string;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const [status,setStatus]=useState<Status>(),[name,setName]=useState("Mein FiveM-Server"),[port,setPort]=useState(30120);
  const [slots,setSlots]=useState(8);
  const [edition,setEdition]=useState<Edition>("legacy"),[exposure,setExposure]=useState<Exposure>("network"),[terms,setTerms]=useState<Terms>(),[preflight,setPreflight]=useState<Preflight>();
  const [installing,setInstalling]=useState(false),dialog=useRef<HTMLDialogElement>(null),reopened=useRef(false);
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults("fivem");
  const [resources,setResources]=useState<ResourceChoice>();
  const draft=useGameDraft("fivem","",{name,port,exposure,resources,slots,mode:edition},d=>{
    setName(d.name);setPort(d.port??30120);setEdition(d.mode==="enhanced"?"enhanced":"legacy");setSlots(d.slots??8);
    setExposure(d.exposure??"local");setResources(d.resources??resourceDefaults);
  });
  const portCheck=usePortCheck({kind:"fivem",port,enabled:!locked&&!installing&&!!status,autoSelect:status?.pending?undefined:setPort});
  useEffect(()=>{
    if(resourceDefaults&&!resources){
      const p=status?.pending;
      setResources(p?{cpuCores:p.cpuCores===undefined?resourceDefaults.cpuCores:p.cpuCores,memoryMiB:p.memoryMiB===undefined?resourceDefaults.memoryMiB:p.memoryMiB}:resourceDefaults);
    }
  },[resourceDefaults,status]);
  const refresh=async()=>{const value:Status=await api("fivem");setStatus(value);return value;};
  useEffect(()=>{
    let alive=true;
    void refresh().then(value=>{
      if(!alive||!value.pending||reopened.current)return;
      reopened.current=true;
      setName(value.pending.name);setPort(value.pending.port);setEdition(value.pending.edition);setExposure(value.pending.exposure??"local");
      void api("fivem",{action:"prepare",name:value.pending.name,port:value.pending.port,edition:value.pending.edition,exposure:value.pending.exposure??"local",
        ...(value.pending.cpuCores!==undefined?{cpuCores:value.pending.cpuCores}:{}),...(value.pending.memoryMiB!==undefined?{memoryMiB:value.pending.memoryMiB}:{})})
        .then((prepared:{pending:Draft;entry:Entry;terms:Terms;preflight:Preflight})=>{if(alive){setStatus(s=>s?{...s,pending:prepared.pending,entry:prepared.entry}:s);setTerms(prepared.terms);setPreflight(prepared.preflight);dialog.current?.showModal();}})
        .catch(()=>{});
    }).catch(()=>{});
    const timer=setInterval(()=>void refresh().catch(()=>{}),5000);
    return()=>{alive=false;clearInterval(timer);};
  },[]);
  const pending=status?.pending;
  async function prepare(){
    await run(async()=>{
      const result=await api("fivem",{action:"prepare",name:name.trim(),port,edition,exposure,
        ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})});
      setStatus(await api("fivem"));setTerms(result.terms);setPreflight(result.preflight);dialog.current?.showModal();
    });
  }
  async function cancelDraft(){
    await run(async()=>{await api("fivem",{action:"decline"});await draft.clear();setStatus(await api("fivem"));setTerms(undefined);setPreflight(undefined);dialog.current?.close();reopened.current=false;});
  }
  async function install(){
    if(!pending||!terms)return;
    setInstalling(true);
    await run(async()=>{
      try{
        await api("fivem",{action:"install",owner:pending.owner,revision:terms.revision,maxClients:slots});
        await draft.clear();setStatus(await api("fivem"));setTerms(undefined);setPreflight(undefined);dialog.current?.close();reopened.current=false;onNavigate("Meine Server");
      }finally{setInstalling(false);}
    });
  }
  const keySaved=status?.entry?.status!=="fehlt"&&!!status?.entry;
  const busy=locked||installing;
  return <><small>GTA V · FXSERVER · LINUX-COURTESY-PORT</small><h1>FiveM-Server</h1>
    <p>Das Panel installiert nur den FXServer und offizielle Cfx-Serverdaten – keine GTA-Spielinstallation und keine GTA-Dateien.</p>
    <SetupGuide steps={[
      {title:"Legacy oder Enhanced wählen",details:"Die Auswahl muss zur GTA-V-Ausgabe deiner Mitspieler passen. Für den ersten Test ist Legacy vorausgewählt.",state:pending||installing?"done":"current"},
      {title:"Cfx-Schlüssel und Plattformlizenz",details:"Registrierungsschlüssel im Cfx Portal erstellen und im verschlüsselten Tresor speichern. Die Lizenz muss vor dem Download ausdrücklich angenommen werden.",state:installing?"done":pending?"current":"waiting"},
      {title:"FXServer installieren und starten",details:"Nur Cfx-Serverartefakte werden geladen. Containerstatus, FXServer-Bereitschaft und Schlüsselanmeldung werden getrennt angezeigt.",state:installing?"current":"waiting"},
    ]}/>
    <section><h2>Server einrichten</h2>
      <fieldset className="setup-form" disabled={busy||!status}>
        <div className="setup-fields">
          <SetupNameField value={name} onChange={setName}/>
          <label>Spielerplätze<input type="number" min={1} max={48} value={slots} onChange={e=>setSlots(+e.target.value)}/></label>
          <label>GTA-V-Ausgabe<select value={edition} onChange={e=>setEdition(e.target.value as Edition)}>
            <option value="legacy">GTA V Legacy · empfohlen für diesen Test</option><option value="enhanced">GTA V Enhanced · Early Access</option>
          </select></label>
          <SetupPortField label="TCP- und UDP-Port" check={portCheck} onChange={setPort}/>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
          <PortList check={portCheck} defs={[{protocol:"tcp"},{protocol:"udp"}]}/>
        </div>
        <p>Legacy und Enhanced verwenden verschiedene FXServer-Artefakte. Enhanced hat zusätzliche Änderungen und ist laut Cfx noch Early Access. Linux wird von Cfx als Courtesy-Port bereitgestellt.</p>
        {exposure==="network"&&<p>Der Server wird im lokalen Netzwerk erreichbar. Firewall prüfen; keine Router-Portweiterleitung einrichten.</p>}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={busy||!status}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        {draft.form}
        <SetupReview version={edition==="legacy"?"Legacy":"Enhanced"} exposure={exposure} ports={portSummary(portCheck,port+" TCP/UDP")} resources={resources}>
          <div><dt>Spielerlimit</dt><dd>{slots}</dd></div>
        </SetupReview>
        <SetupAction reason={(busy||!status?"Ein anderer Vorgang läuft oder die Daten werden geladen.":"")||(!name.trim()?"Gib einen Namen für den Server ein.":"")||setupPortBlocker(portCheck)||(!validResourceChoice(resources)?"Prüfe CPU und RAM.":"")} onClick={()=>void prepare()}>{pending?"Einrichtung fortsetzen":"Weiter zu Schlüssel und Lizenz"}</SetupAction>
      </fieldset>
    </section>
    <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)dialog.current?.close();}}>
      <h2>FiveM installieren</h2>
      {pending&&<SetupReview version={pending.edition==="legacy"?"Legacy":"Enhanced"} exposure={pending.exposure??"local"} ports={pending.port+" TCP/UDP"} resources={pending.cpuCores!==undefined&&pending.memoryMiB!==undefined?{cpuCores:pending.cpuCores,memoryMiB:pending.memoryMiB}:resources}/>}
      {preflight&&<p role="status">Vorab geprüft: Docker {preflight.os}/{preflight.arch}; TCP und UDP {preflight.port} frei. Arbeitslaufwerk: {(preflight.availableBytes/1073741824).toFixed(1)} GiB frei, für Downloads und Image-Build vorläufig mindestens {(preflight.requiredBytes/1073741824).toFixed(1)} GiB eingeplant. Docker-interner Speicher wird zusätzlich beim Image-Build geprüft.</p>}
      <p><strong>Cfx-Registrierungsschlüssel</strong> (kein API-Key):</p>
      <ol><li>Im <a href="https://portal.cfx.re/servers/registration-keys" target="_blank" rel="noreferrer">Cfx Portal</a> anmelden.</li>
        <li>Unter „Servers“ mit „+“ einen Server registrieren.</li><li>Name, Tagline, Beschreibung und Sprache ausfüllen und Schlüssel erzeugen.</li>
        <li>Den Schlüssel hier einfügen und speichern. Er gilt panelweit für FiveM-Server und bleibt beim Löschen eines Servers erhalten. Das Panel kann ihn nicht separat beim Anbieter testen; geprüft wird die Anmeldung beim FXServer-Start.</li></ol>
      {status?.entry&&<SecretField key={status.entry.scope} entry={status.entry} refresh={async()=>{await Promise.all([refresh(),api("secrets")]);}}/>}
      <p>Vor dem Download bitte die Plattformlizenz lesen. Erst „Lizenz annehmen und installieren“ startet Downloads und Docker-Einrichtung.</p>
      {terms&&<p><a href={terms.url} target="_blank" rel="noreferrer">Cfx Creator Platform License Agreement (PDF) vollständig lesen ↗</a></p>}
      <p className="setup-blocker" role="status">{!keySaved?"Speichere zuerst den Cfx-Registrierungsschlüssel.":!terms?"Die Lizenz muss geladen sein.":pending?.port!==port?"Bestätige die aktuellen Einstellungen erneut.":!busy?setupPortBlocker(portCheck):"Installation läuft …"}</p>
      <fieldset disabled={busy}><button type="button" className="quiet" onClick={()=>dialog.current?.close()}>Schließen</button><button className="quiet" onClick={()=>void cancelDraft()}>Ablehnen und Entwurf verwerfen</button>
        <button disabled={!keySaved||!terms||pending?.port!==port||portCheck.state!=="ok"} onClick={()=>void install()}>Lizenz annehmen und installieren</button></fieldset>
      {error&&<p role="alert">{error}</p>}
    </dialog>
  </>;
}
