import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck} from "./port-check.tsx";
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
  const [status,set]=useState<Status>(),[name,rename]=useState("Mein open.mp-Server"),[port,edit]=useState(7777),[exposure,setExposure]=useState<Exposure>("local"),[installing,setInstalling]=useState(false);
  const [rconPassword,setRconPassword]=useState("");
  const rconValid=/^[A-Za-z0-9]{8,32}$/.test(rconPassword)&&!/^change-?me\d*$/i.test(rconPassword);
  const [startMode,setStartMode]=useState<StartMode>("gungame"),[upload,selectUpload]=useState<File>(),[error,warn]=useState("");
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults("openmp");
  const [resources,setResources]=useState<ResourceChoice>();
  const portCheck=usePortCheck({kind:"openmp",port,enabled:!busy&&!installing&&!step,autoSelect:edit});
  const [choosing,setChoosing]=useState(false);
  useEffect(()=>{if(resourceDefaults&&!resources)setResources(resourceDefaults);},[resourceDefaults]);
  const refresh=async()=>{set(await api("openmp"));warn("");};
  useEffect(()=>{
    const read=()=>refresh().catch(()=>warn("Serverstatus nicht erreichbar."));
    read();const timer=setInterval(read,5000);return ()=>clearInterval(timer);
  },[]);
  function chooseMode(mode:StartMode){setChoosing(true);setStartMode(mode);selectUpload(undefined);warn("");}
  function chooseUpload(file:File|undefined){
    warn("");
    if(!file){selectUpload(undefined);return;}
    if(startMode==="amx"&&file.size>16*1048576){selectUpload(undefined);warn("Die AMX-Datei darf maximal 16 MiB groß sein.");return;}
    if(startMode==="package"&&file.size>128*1048576){selectUpload(undefined);warn("Das open.mp-Paket darf als ZIP maximal 128 MiB groß sein.");return;}
    selectUpload(file);
  }
  async function install(){
    if(!name.trim()||port<1024||port>65535)return;
    if(!rconValid){warn("Bitte ein gültiges RCON-Passwort festlegen: 8–32 Zeichen, nur Buchstaben und Zahlen, kein Standardplatzhalter.");return;}
    if(startMode!=="gungame"&&!upload){warn("Bitte zuerst eine Datei auswählen.");return;}
    setInstalling(true);warn("");
    await run(async()=>{
      try{
        let result:{id:string;packageInfo?:{imported:number;skipped:number;mode:string}};
        const limitParam=(value:number|null|undefined)=>value===null?"unlimited":value===undefined?"":String(value);
        if(startMode==="gungame"){
          result=await api("openmp",{action:"install",name:name.trim(),port,exposure,rconPassword,
            ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})});
        }else{
          const query=new URLSearchParams({action:"install",mode:startMode,name:name.trim(),port:String(port),exposure,
            cpuCores:limitParam(resources?.cpuCores),memoryMiB:limitParam(resources?.memoryMiB)});
          result=await api("openmp?"+query.toString(),upload!,{"X-OpenMP-Rcon-Password":rconPassword});
        }
        if(result.packageInfo){
          toast(`open.mp-Paket integriert: ${result.packageInfo.imported} Dateien übernommen, ${result.packageInfo.skipped} übersprungen.`);
        }else if(startMode==="amx")toast("AMX-Gamemode integriert und Server gestartet.");
        onNavigate?.("Meine Server");
      }finally{setInstalling(false);}
    });
  }
  const fileOk=startMode==="gungame"||!!upload;
  return <>
    <small>GTA SAN ANDREAS · MULTIPLAYER</small><h1>open.mp</h1>
    <p>Server {status?.version} · 32 Plätze · UDP · keine öffentliche Ankündigung</p>
    <SetupGuide steps={[
      {title:"Server und Port wählen",details:"Name, UDP-Port, RCON-Passwort und nur lokal oder Netzwerkzugriff festlegen. Standard bleibt dieser PC.",state:installing||choosing?"done":"current"},
      {title:"Startoption wählen",details:"GunGame mitgeliefert nutzen, eine einzelne kompilierte AMX-Datei hochladen oder ein komplettes open.mp-Serverpaket als ZIP integrieren.",state:installing?"done":choosing?"current":"waiting"},
      {title:"Installieren und starten",details:"Das offizielle open.mp-Release wird mit Prüfsumme geladen und eingerichtet. Eine Lizenzbestätigung ist nicht erforderlich.",state:installing?"current":"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start Adresse und UDP-Port in der Serverübersicht verwenden. Der echte Clientbeitritt wird separat bestätigt.",state:"waiting"}
    ]}/>
    {error&&<p role="alert">{error}</p>}
    <section>
      <h2>Server anlegen</h2>
      <fieldset className="omp-setup" disabled={busy||!!step||installing}>
        <div className="setup-fields">
          <label>Servername<input value={name} maxLength={48} onChange={e=>rename(e.target.value)}/></label>
          <label>UDP-Port<input type="number" inputMode="numeric" className={`port-input${portCheck.className?` ${portCheck.className}`:""}`} min={1024} max={65535} value={port||""} onChange={e=>{portCheck.manual();edit(+e.target.value);}} aria-invalid={portCheck.state==="bad"||undefined} title={portCheck.result?.message}/></label>
          <label>RCON-Passwort<input type="password" name="rconPassword" value={rconPassword} minLength={8} maxLength={32} autoComplete="new-password" spellCheck={false} placeholder="8–32 Zeichen, Buchstaben und Zahlen" onChange={e=>{setRconPassword(e.target.value);warn("");}} aria-invalid={rconPassword.length>0&&!rconValid||undefined} required/></label>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        <p className="setting-note">Pflicht: 8–32 Zeichen, nur Buchstaben und Zahlen (kein „changeme“). Wird lokal in der Server-Konfiguration gespeichert und von der Panel-Konsole verwendet.</p>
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
        <div className="form-actions">
          <button disabled={busy||!!step||installing||portCheck.state!=="ok"||!name.trim()||port<1024||port>65535||!fileOk||!rconValid||!validResourceChoice(resources)} onClick={()=>void install()}>{installing?"Wird installiert und gestartet …":"Installieren und starten"}</button>
        </div>
      </fieldset>
    </section>
  </>;
}
