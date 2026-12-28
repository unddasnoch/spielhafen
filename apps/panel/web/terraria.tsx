import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {usePortCheck} from "./port-check.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
import {english} from "./language.ts";

type State={template:{id:string;name:string;diskMiB:number|"auto";ports:{id:string;container:number;protocol:string}[]}};
type Edition="vanilla"|"tmodloader"|"tshock";

export function TerrariaPanel({locked,run,onNavigate,edition="vanilla"}:{locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void;edition?:Edition}){
  const tmod=edition==="tmodloader",tshock=edition==="tshock",label=tmod?"Terraria tModLoader":tshock?"Terraria TShock":"Terraria";
  const [status,set]=useState<State>(),[name,rename]=useState(tmod?(english?"My tModLoader server":"Mein tModLoader-Server"):tshock?(english?"My TShock server":"Mein TShock-Server"):(english?"My Terraria server":"Mein Terraria-Server")),[port,edit]=useState(7777);
  const [exposure,setExposure]=useState<Exposure>("local"),[installing,setInstalling]=useState(false),[error,warn]=useState("");
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults("terraria");
  const [resources,setResources]=useState<ResourceChoice>();
  const portCheck=usePortCheck({kind:"terraria",port,enabled:!locked&&!installing&&!!status,autoSelect:edit});
  useEffect(()=>{if(resourceDefaults&&!resources)setResources(resourceDefaults);},[resourceDefaults]);
  useEffect(()=>{
    api("terraria").then((value:State)=>{set(value);edit(value.template.ports[0]?.container??7777);}).catch(e=>warn(e instanceof Error?e.message:"Terraria-Status konnte nicht geladen werden."));
  },[]);
  async function install(){
    if(!name.trim()||port<1024||port>65535||locked||installing)return;
    setInstalling(true);warn("");
    await run(async()=>{
      try{
        await api("terraria",{action:"install",name:name.trim(),port,exposure,
          ...(edition!=="vanilla"?{edition}:{}),
          ...(resources?{cpuCores:resources.cpuCores,memoryMiB:resources.memoryMiB}:{})});
        onNavigate?.("Meine Server");
      }catch(e){
        warn(e instanceof Error?e.message:`${label} konnte nicht installiert werden.`);
        throw e;
      }finally{setInstalling(false);}
    });
  }
  const disk=status?.template.diskMiB;
  return <>
    <small>{tmod?"TMODLOADER · DEDICATED SERVER · LINUX · MIT MOD-VERWALTUNG":tshock?"TSHOCK · SERVERPLATTFORM FÜR TERRARIA · RECHTE, ANTI-CHEAT UND PLUGINS":"OFFIZIELLER DEDICATED SERVER · LINUX · OHNE API-KEY ODER TOKEN"}</small><h1>{label}</h1>
    <SetupGuide steps={tmod?[
      {title:"Voraussetzungen und Verbindung",details:"Freien Speicher und TCP-Port prüfen. Netzwerkzugriff bleibt standardmäßig lokal.",state:installing?"done":"current"},
      {title:"tModLoader installieren und starten",details:"Das Panel lädt das offizielle tModLoader-Release von GitHub mit geprüfter SHA-256-Prüfsumme, richtet eine neue Welt ein und startet den Server. Es ist kein Steam-Konto und kein Token nötig.",state:installing?"current":"waiting"},
      {title:"Mods und Einstellungen anpassen",details:"Unter „Meine Server“ → „Mods“ nimmst du .tmod-Dateien auf und aktivierst oder deaktivierst sie. Konfiguration, Dateien, Logs und Backups findest du ebenfalls dort. Die erste Weltgenerierung kann einen Moment dauern.",state:"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start die angezeigte Adresse und den TCP-Port in tModLoader unter Mehrspieler → Über IP beitreten verwenden. Spieler brauchen dieselbe tModLoader-Version und dieselben Mods. Ein echter Clientbeitritt wird separat bestätigt.",state:"waiting"}
    ]:tshock?[
      {title:"Voraussetzungen und Verbindung",details:"Freien Speicher und TCP-Port prüfen. Netzwerkzugriff bleibt standardmäßig lokal.",state:installing?"done":"current"},
      {title:"TShock installieren und starten",details:"Das Panel lädt das offizielle TShock-Linux-Release für die passende Terraria-Version von GitHub mit geprüfter SHA-256-Prüfsumme, legt eine neue Welt an und startet den Server. Kein Steam-Konto und kein Token nötig.",state:installing?"current":"waiting"},
      {title:"TShock einrichten und Plugins verwalten",details:"Beim ersten Start erscheint im Server-Log ein Setup-Code. In Terraria verbinden, mit /setup <Code> den Besitzer anlegen und die Einrichtung mit /setup abschließen. Plugins (.dll oder ZIP) kommen unter „Meine Server“ → „Erweiterungen“ in ServerPlugins; TShock-Serverdateien und Einstellungen liegen im Ordner server/. Die erste Weltgenerierung dauert etwa zwei Minuten.",state:"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start die angezeigte Adresse und den TCP-Port im normalen Terraria unter Mehrspieler → Über IP beitreten verwenden. Spieler brauchen keinen Mod-Client, nur dieselbe Terraria-Version. Ein echter Clientbeitritt wird separat bestätigt.",state:"waiting"}
    ]:[
      {title:"Voraussetzungen und Verbindung",details:"Freien Speicher und TCP-Port prüfen. Netzwerkzugriff bleibt standardmäßig lokal.",state:installing?"done":"current"},
      {title:"Server installieren und starten",details:"Das Panel lädt das offizielle Terraria-Serverpaket direkt von terraria.org, richtet eine neue Welt ein und startet den Server. Es ist kein API-Key und kein Token nötig.",state:installing?"current":"waiting"},
      {title:"Welt und Einstellungen anpassen",details:"Nach der Installation kannst du unter „Meine Server“ Konfiguration, Dateien, Logs und Backups verwalten. Die erste Weltgenerierung kann einen Moment dauern.",state:"waiting"},
      {title:"Verbinden und testen",details:"Nach dem Start die angezeigte Adresse und den TCP-Port im Spiel unter Mehrspieler → Über IP beitreten verwenden. Ein echter Clientbeitritt wird separat bestätigt.",state:"waiting"}
    ]}/>
    {error&&<p role="alert">{error}</p>}
    <section><h2>Server einrichten</h2>
      <p>{typeof disk==="number"?`${disk/1024} GiB freier Docker-Speicher und mindestens 2 GiB Docker-RAM erforderlich.`:"Speicherbedarf wird geprüft."} Standardmäßig nur lokal erreichbar.</p>
      <p className="setting-note">{tmod
        ?"tModLoader ist der offizielle Mod-Loader für Terraria (Basis Terraria 1.4.4) und benötigt kein Steam-Konto und keinen Token. Das Panel lädt das Release von GitHub; eigene Mods (.tmod), Welten, Konfiguration und Backups bleiben im Docker-Volume."
        :tshock?"TShock ist eine Serverplattform für normales Terraria mit Rechten, Anti-Cheat und Plugins; Spieler brauchen keinen Mod-Client. Das Panel lädt das offizielle Linux-Release von GitHub mit SHA-256-Prüfung. Eigene Welten, TShock-Datenbank, Plugins, Konfiguration und Backups bleiben im Docker-Volume."
        :"Terraria benötigt offiziell keinen API-Key und kein Server-Token. Der Download erfolgt ohne Steam-Anmeldung über das offizielle Paket von terraria.org. Eigene Welten, Konfiguration und Backups bleiben im Docker-Volume."}</p>
      <fieldset className="setup-form" disabled={locked||installing}>
        <div className="setup-fields">
          <label>Servername<input value={name} maxLength={48} onChange={e=>rename(e.target.value)}/></label>
          <label>TCP-Port<input type="number" inputMode="numeric" className={`port-input${portCheck.className?` ${portCheck.className}`:""}`} min={1024} max={65535} value={port||""} onChange={e=>{portCheck.manual();edit(+e.target.value);}} aria-invalid={portCheck.state==="bad"||undefined} title={portCheck.result?.message}/></label>
          <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
        </div>
        {exposure==="network"&&<p className="setting-note">Der Spielport ist aus dem lokalen Netzwerk erreichbar. Host-Firewall prüfen; keine Router-Portweiterleitung einrichten.</p>}
        {resourceDefaults&&resources?<ResourceFields defaults={resourceDefaults} value={resources} onChange={setResources} disabled={locked||installing}/>
          :<p className="setting-note">{resourceError||"Empfohlene CPU- und RAM-Werte werden geladen …"}</p>}
        <div className="form-actions">
          <button disabled={locked||installing||portCheck.state!=="ok"||!name.trim()||port<1024||port>65535||!validResourceChoice(resources)} onClick={()=>void install()}>{installing?"Wird installiert und gestartet …":"Installieren und starten"}</button>
        </div>
      </fieldset>
    </section>
  </>;
}