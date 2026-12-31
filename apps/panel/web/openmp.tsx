import {Switch} from "./ui.tsx";
import {GamePassword,useGameDraft} from "./creation-tools.tsx";
import {SetupAction,SetupNameField,SetupReview,portSummary,setupPortBlocker} from "./setup-review.tsx";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck,SetupPortField} from "./port-check.tsx";
import type {Omp} from "../../../packages/docker/openmp.ts";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {toast} from "./toast.tsx";
import {FilePicker} from "./file-picker.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
type Status={list:(Omp&{running:boolean|null;players:number|null})[];version:string};
type StartMode="gungame"|"amx"|"package";
const mib=(bytes:number)=>(bytes/1048576).toFixed(1)+" MiB";
export function OpenMP({busy,step,run,onNavigate}:{busy:boolean;step?:string;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const [status,set]=useState<Status>(),[name,rename]=useState("Mein open.mp-Server"),[port,edit]=useState(7777),[exposure,setExposure]=useState<Exposure>("network"),[installing,setInstalling]=useState(false);
  const [join,setJoin]=useState<string>();
  const [slots,setSlots]=useState(32);
  const validSlots=Number.isInteger(slots)&&slots>=1&&slots<=1000;
  const joinHeaders:Record<string,string>={"X-OpenMP-Slots":String(slots),...join?{"X-OpenMP-Join-Password":join}:{}};
  const [rconPassword,setRconPassword]=useState("");
  const rconValid=/^[A-Za-z0-9]{8,32}$/.test(rconPassword)&&!/^change-?me\d*$/i.test(rconPassword);
  const [startMode,setStartMode]=useState<StartMode>("gungame"),[upload,selectUpload]=useState<File>(),[error,warn]=useState("");
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults("openmp");
  const [resources,setResources]=useState<ResourceChoice>();
  const draft=useGameDraft("openmp","",{name,port,exposure,resources,slots,mode:startMode,enabled:join===undefined?[]:["password"]},d=>{
    setSlots(d.slots??32);
    rename(d.name);edit(d.port??7777);setExposure(d.exposure??"local");setResources(d.resources??resourceDefaults);
    chooseMode(d.mode==="package"||d.mode==="amx"?d.mode:"gungame");setJoin(d.enabled.includes("password")?"":undefined);setRconPassword("");
  });
  const portCheck=usePortCheck({kind:"openmp",port,enabled:!busy&&!installing&&!step,autoSelect:edit});
  useEffect(()=>{if(resourceDefaults&&!resources)setResources(resourceDefaults);},[resourceDefaults]);
  const refresh=async()=>{set(await api("openmp"));warn("");};
  useEffect(()=>{
    const read=()=>refresh().catch(()=>warn("Serverstatus nicht erreichbar."));
    read();const timer=setInterval(read,5000);return ()=>clearInterval(timer);
  },[]);
  function chooseMode(mode:StartMode){setStartMode(mode);selectUpload(undefined);warn("");}
  function chooseUpload(file:File|undefined){
    warn("");
    if(!file){selectUpload(undefined);return;}
    if(startMode==="amx"&&file.size>16*1048576){selectUpload(undefined);warn("Die AMX-Datei darf maximal 16 MiB groß sein.");return;}
    if(startMode==="package"&&file.size>128*1048576){selectUpload(undefined);warn("Das open.mp-Paket darf als ZIP maximal 128 MiB groß sein.");return;}
    selectUpload(file);
  }
  async function install(){
    if(!validSlots||!name.trim()||port<1024||port>65535)return;
    if(!rconValid){warn("Bitte ein gültiges RCON-Passwort festlegen: 8–32 Zeichen, nur Buchstaben und Zahlen, kein Standardplatzhalter.");return;}
    if(startMode!=="gungame"&&!upload){warn("Bitte zuerst eine Datei auswählen.");return;}
    setInstalling(true);warn("");
    await run(async()=>{
      try{
        let result:{id:string;packageInfo?:{imported:number;skipped:number;mode:string}};
        const limitParam=(value:number|null|undefined)=>value===null?"unlimited":value===undefined?"":String(value);
        if(startMode==="gungame"){
          result=await api("openmp",{action:"install",name:name.trim(),port,exposure,rconPassword,
            ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})},joinHeaders);
        }else{
          const query=new URLSearchParams({action:"install",mode:startMode,name:name.trim(),port:String(port),exposure,
            cpuCores:limitParam(resources?.cpuCores),memoryMiB:limitParam(resources?.memoryMiB)});
          result=await api("openmp?"+query.toString(),upload!,{...joinHeaders,"X-OpenMP-Rcon-Password":rconPassword});
        }
        if(result.packageInfo){
          toast(`open.mp-Paket integriert: ${result.packageInfo.imported} Dateien übernommen, ${result.packageInfo.skipped} übersprungen.`);
        }else if(startMode==="amx")toast("AMX-Gamemode integriert und Server gestartet.");
        await draft.clear();setRconPassword("");setJoin(undefined);onNavigate?.("Meine Server");
      }finally{setInstalling(false);}
    });
  }
  const fileOk=startMode==="gungame"||!!upload;
  return <>
    <small>GTA SAN ANDREAS · MULTIPLAYER</small><h1>open.mp</h1>
    <p>Server {status?.version} · UDP · keine öffentliche Ankündigung</p>
    <SetupGuide steps={[
      {title:"Server einrichten",details:"Name, Port, Zugriff, RCON-Passwort und Startoption festlegen.",state:installing||startMode!=="gungame"?"done":"current"},
      ...(startMode!=="gungame"?[{title:startMode==="amx"?"AMX-Datei auswählen":"Serverpaket auswählen",details:"Die Datei auswählen. Das Panel prüft und übernimmt sie bei der Installation.",state:installing?"done" as const:"current" as const}]:[]),
      {title:"Installieren und starten",details:"Das offizielle open.mp-Release wird mit Prüfsumme geladen und eingerichtet. Eine Lizenzbestätigung ist nicht erforderlich.",state:installing?"current":"waiting"},
    ]}/>
    {error&&<p role="alert">{error}</p>}
    <section>
      <h2>Server anlegen</h2>
      <fieldset className="omp-setup" disabled={busy||!!step||installing}>
        <div className="setup-fields">
          <SetupNameField value={name} onChange={rename}/>
          <label>Maximale Spielerzahl<input type="number" min={1} max={1000} required value={slots||""} onChange={e=>setSlots(Number(e.target.value))}/></label>
          <SetupPortField label="UDP-Port" check={portCheck} onChange={edit}/>
          <div className="setup-option">
            <label className="check-option"><Switch help={["Spieler benötigen dieses Passwort zum Beitreten.","Players need this password to join."]} checked={join!==undefined} onChange={e=>setJoin(e.target.checked?"":undefined)}/>Beitrittspasswort</label>
            {join!==undefined&&<GamePassword label="Beitrittspasswort" required maxLength={32} value={join} update={setJoin}/>}
          </div>
          <div>RCON-Passwort (Pflichtfeld)<GamePassword label="RCON-Passwort" name="rconPassword" value={rconPassword} maxLength={32} required update={v=>{setRconPassword(v);warn("");}}/></div>
          {draft.form}
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        <p id="omp-rcon-hint" className="setting-note">Pflicht: 8–32 Zeichen, nur Buchstaben und Zahlen (kein „changeme“). Wird lokal in der Server-Konfiguration gespeichert und von der Panel-Konsole verwendet.</p>
        <div className="start-options">
          <h3>Startoption</h3>
          <div className="choice-cards" role="radiogroup" aria-label="Startoption für open.mp">
            <label className={`choice-card${startMode==="gungame"?" is-selected":""}`}>
              <input type="radio" name="omp-start" checked={startMode==="gungame"} onChange={()=>chooseMode("gungame")}/>
              <span className="choice-icon" aria-hidden="true">🎮</span>
              <strong>GunGame</strong>
              <p>Der mitgelieferte, sofort spielbare Standard-Gamemode.</p>
            </label>
            <label className={`choice-card${startMode==="amx"?" is-selected":""}`}>
              <input type="radio" name="omp-start" checked={startMode==="amx"} onChange={()=>chooseMode("amx")}/>
              <span className="choice-icon" aria-hidden="true">📜</span>
              <strong>AMX hochladen</strong>
              <p>Eine einzelne kompilierte <code>.amx</code>-Datei bis 16 MiB.</p>
            </label>
            <label className={`choice-card${startMode==="package"?" is-selected":""}`}>
              <input type="radio" name="omp-start" checked={startMode==="package"} onChange={()=>chooseMode("package")}/>
              <span className="choice-icon" aria-hidden="true">📦</span>
              <strong>open.mp-Paket</strong>
              <p>Ganzen Serverordner als ZIP bis 128 MiB sicher integrieren.</p>
            </label>
          </div>
        </div>
        {startMode!=="gungame"&&<div className="upload-box">
          <FilePicker compact key={startMode} accept={startMode==="amx"?".amx":".zip,application/zip"} title={startMode==="amx"?"Kompilierte AMX-Datei auswählen":"open.mp-Serverpaket auswählen"}
            hint={startMode==="amx"?"Kompilierte .amx bis 16 MiB · hier ablegen oder auswählen":"Serverpaket als ZIP bis 128 MiB · hier ablegen oder auswählen"}
            file={upload??null} onSelect={file=>chooseUpload(file)}/>
          {startMode==="amx"
            ?<p className="setting-note">Die Datei wird als eigener Gamemode unter <code>gamemodes/custom-…amx</code> eingebunden.</p>
            :<p className="setting-note">Übernommen werden nur Laufzeitdateien: <code>gamemodes/*.amx</code>, <code>filterscripts/*.amx</code>, <code>npcmodes/*.amx</code>, Linux-<code>plugins/*.so</code> und <code>components/*.so</code> sowie Daten unter <code>scriptfiles/</code>. Quellcode (<code>.pwn</code>, <code>.inc</code>), Compiler und Tooling (<code>qawno</code>, <code>pawno</code>), Windows-DLLs, versteckte Dateien und sonstiger Ballast werden gar nicht erst entpackt. Eine enthaltene <code>config.json</code> wird nur zur Ermittlung der Startskripte gelesen; Netzwerk und Ports setzt das Panel selbst.</p>}
        </div>}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={busy||!!step||installing}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <SetupReview version={status?.version} exposure={exposure} ports={portSummary(portCheck,port+" UDP")} resources={resources}>
          <div><dt>Gamemode</dt><dd>{startMode}</dd></div>
          <div><dt>Maximale Spielerzahl</dt><dd>{validSlots?slots:"1–1000"}</dd></div>
          <div><dt>Beitrittspasswort</dt><dd>{join===undefined?"Aus":join?"Eingegeben":"Fehlt"}</dd></div>
          <div><dt>RCON</dt><dd>{rconValid?"Eingegeben":"Pflichtfeld prüfen"}</dd></div>
        </SetupReview>
        <SetupAction reason={(!validSlots?"Maximale Spielerzahl: 1–1000":"")||(join!==undefined&&!/^[A-Za-z0-9_.@!-]{1,32}$/.test(join)?"Beitrittspasswort: A–Z, a–z, 0–9, _.@!-":"")||(busy||!!step||installing?"Ein anderer Vorgang läuft oder die Daten werden geladen.":"")||(!name.trim()?"Gib einen Namen für den Server ein.":"")||setupPortBlocker(portCheck)||(!fileOk?"Wähle die erforderliche Datei für diese Startoption.":"")||(!rconValid?"Gib ein gültiges RCON-Passwort ein.":"")||(!validResourceChoice(resources)?"Prüfe CPU und RAM.":"")} onClick={()=>void install()}>{installing?"Wird installiert und gestartet …":"Installieren und starten"}</SetupAction>
      </fieldset>
    </section>
  </>;
}
