import {Switch} from "./ui.tsx";
import {SetupReview} from "./setup-review.tsx";
import {useEffect,useState} from "react";
import {useGameDraft} from "./creation-tools.tsx";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {ActionBar,CheckList,SetupFlow,StatusBox} from "./ui.tsx";

type Host={linux:boolean;avx2:boolean|null;ram:number;free:number|null;ready:boolean};
type State={busy:boolean;world?:{name:string;region:string;address:string;state:string;health:string}};
const t=(de:string,en:string)=>english?en:de;
export function DuneSetup({compact=false}:{compact?:boolean}){
  const [host,setHost]=useState<Host>(),[status,set]=useState<State>();
  const [config,edit]=useState({name:"Arrakis",region:"Europe" as "Europe"|"Asia"|"North America"|"South America"|"Oceania",address:"",hours:24,keep:7,ram:20,cpus:4});
  const [terms,show]=useState<{url:string;revision:string}>(),[consent,agree]=useState(false);
  const [token,save]=useState(""),[busy,lock]=useState(false),[error,warn]=useState(""),[note,notify]=useState("");
  const world=status?.world,stopped=["created","exited"].includes(world?.state??"");
  const refresh=async()=>set(await api("dune"));
  const [checking,checkingNow]=useState(false);
  const {name,...dune}=config;
  const draft=useGameDraft("dune","",{name,dune},d=>{
    if(d.dune)edit({name:d.name,...d.dune});
    save("");agree(false);show(undefined);
  });
  const check=async()=>{checkingNow(true);warn("");try{setHost(await api("dune-host"));}catch{setHost(undefined);warn(t("Docker-Verbindung prüfen.","Check Docker connectivity."));}finally{checkingNow(false);}};
  useEffect(()=>{
    const load=()=>refresh().catch(()=>warn(t("Status nicht verfügbar.","Status unavailable.")));
    void load();
    const timer=setInterval(load,10000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{if(!compact&&status&&!world&&!host)void check();},[!!status,!!world,compact]);
  async function send(action:string){
    lock(true);warn("");notify("");
    try{
      if(action==="terms"){show(await api("dune/terms"));return;}
      await api("dune",action==="install"?{action,config,token,revision:terms?.revision,accepted:consent}:action==="token"?{action,token}:{action});
      if(action==="install")await draft.clear();
      save("");notify(t("Auftrag ausgeführt. Status wird aktualisiert.","Command completed. Refreshing status."));
    }catch(e){warn((e as Error).message);}
    finally{lock(false);await refresh().catch(()=>{});}
  }
  if(compact&&!world)return null;
  const secret=<label>Funcom Self-Hosting Token<input type="password" autoComplete="off" value={token} onChange={e=>save(e.target.value)}/><a target="_blank" rel="noreferrer" href="https://account.duneawakening.com/">Funcom Account ↗</a></label>;
  const unknown=t("Auf Linux prüfen","Check on Linux");
  const checks=host?[
    {label:t("Betriebssystem","Operating system"),ok:host.linux,detail:"Linux · x86_64"},
    {label:t("Prozessor","Processor"),ok:host.linux?host.avx2:null,detail:host.linux?"AVX2":unknown+" · AVX2"},
    {label:t("Arbeitsspeicher","Memory"),ok:host.ram>=config.ram,detail:`${host.ram} GiB / ${config.ram} GiB`},
    {label:t("Freier Speicher","Free space"),ok:host.free===null?null:host.free>=100,detail:host.free===null?t("100 GiB erforderlich","100 GiB required"):`${host.free} GiB / 100 GiB`},
  ]:[];
  const ready=host?.ready&&config.ram>=20&&config.ram<=host.ram&&config.cpus>=1&&config.cpus<=64;
  return <section><div className="setup-heading"><div><small>{t("EXPERIMENTELL","EXPERIMENTAL")} · DOCKER</small><h2>Dune: Awakening{world&&` · ${world.name}`}</h2></div>
    <a href="https://github.com/CubeCoders/AMPTemplates/blob/e3f0caa5cdfe7c97ab9dbdfb9e8df9e229f386bd/duneawakening-README.md" target="_blank" rel="noreferrer">CubeCoders ↗</a></div>
    <SetupFlow disabled={busy||status?.busy||checking}>
      {error&&<StatusBox tone="bad" title={error}/>}
      {(busy||status?.busy||note)&&<StatusBox tone={busy||status?.busy?"neutral":"good"} title={busy||status?.busy?t("Vorgang läuft. Das kann mehrere Minuten dauern.","Working. This can take several minutes."):note}/>}
      {world?<><StatusBox tone={world.health==="running"?"good":world.health==="error"||world.state==="unknown"?"bad":"neutral"} title={`${t("Welt","World")}: ${world.health||world.state}`}>{world.region} · {world.address} · Docker: {world.state}</StatusBox>
        <ActionBar>
          {world.health==="legacy"?<span>{t("Alte Installation: Migration erforderlich.","Legacy installation: migration required.")}</span>:stopped&&<button onClick={()=>send("start")}>Start</button>}
          {world.state==="running"&&<button onClick={()=>send("stop")}>{t("Stoppen","Stop")}</button>}
          <button disabled={world.health!=="running"} onClick={()=>send("backup")}>Backup</button>
          <button disabled={world.health!=="running"} onClick={()=>send("update")}>Backup + Update</button>
        </ActionBar>
        {stopped&&<details><summary>{t("Token ersetzen","Replace token")}</summary>{secret}<button disabled={!token} onClick={()=>send("token")}>{t("Speichern","Save")}</button></details>}
      </>:<>
        <StatusBox tone={checking||!host?"neutral":ready?"good":"bad"}
          title={checking||!host&&!error?t("System wird geprüft …","Checking system…"):ready?t("Alle Voraussetzungen erfüllt","All requirements met"):host?t("Voraussetzungen fehlen","Requirements missing"):t("Prüfung nicht verfügbar","Check unavailable")}
          action={<button className="quiet" onClick={check}>{t("Erneut prüfen","Check again")}</button>}>
          {host&&!checking&&(ready?t("Du kannst den Server jetzt einrichten.","You can now configure your server."):!host.linux?t("Docker auf Linux-Container umstellen.","Switch Docker to Linux containers."):t("Prüfe die markierten Punkte und die Ressourcen für Docker.","Check the highlighted items and Docker resources."))}
        </StatusBox>
        {host&&<CheckList items={checks}/>}
        <details className="setup-block"><summary>{t("Technische Voraussetzungen","Technical requirements")}</summary>
          <p>Docker · Linux x86_64 · AVX2 · 20 GiB RAM · 100 GiB SSD</p>
          <p>{t("PostgreSQL und die Verwaltung bleiben intern. Die Spielverbindung benötigt TCP 31982 und UDP 7777–7801.","PostgreSQL and management stay internal. Players need TCP 31982 and UDP 7777–7801.")}</p>
        </details>
        <div className="setup-block"><h3>{t("Server einrichten","Server setup")}</h3>
        <div className="setup-fields">
          <label>{t("Servername","Server name")}<input value={config.name} maxLength={48} onChange={e=>edit({...config,name:e.target.value})}/></label>
          <label>Region<select value={config.region} onChange={e=>edit({...config,region:e.target.value as typeof config.region})}>{["Europe","Asia","North America","South America","Oceania"].map(r=><option key={r}>{r}</option>)}</select></label>
          <label className="full-field">{t("IPv4-Adresse für Spieler","Player-facing IPv4 address")}<input placeholder="192.168.1.10" value={config.address} onChange={e=>edit({...config,address:e.target.value})}/></label>
        </div>
        <p>{t("Spieler erhalten diese IPv4-Adresse. Prüfe vor dem Start die Firewall für alle Netzwerkschnittstellen.","Players receive this IPv4 address. Check the firewall on all interfaces before starting.")} UDP 7777–7801 · TCP 31982</p></div>
        <div className="setup-block"><h3>{t("Ressourcen","Resources")}</h3><div className="setup-fields">
          <label>RAM (GiB)<input type="number" min={20} max={host?.ram} value={config.ram} onChange={e=>edit({...config,ram:+e.target.value})}/></label>
          <label>{t("CPU-Kerne für Spielwelt","World CPU cores")}<input type="number" min={1} max={64} value={config.cpus} onChange={e=>edit({...config,cpus:+e.target.value})}/></label>
        </div></div>
        <div className="setup-block"><h3>{t("Automatische Backups","Automatic backups")}</h3><div className="setup-fields">
          <label>{t("Intervall in Stunden","Hours between backups")}<input type="number" min={1} max={168} value={config.hours} onChange={e=>edit({...config,hours:+e.target.value})}/></label>
          <label>{t("Automatische Backups behalten","Automatic backups to keep")}<input type="number" min={1} max={100} value={config.keep} onChange={e=>edit({...config,keep:+e.target.value})}/></label>
        </div></div>
        {draft.form}
        {host?.ready&&<div className="setup-block">{secret}</div>}
        <SetupReview exposure="network" ports="UDP 7777–7801 · TCP 31982" resources={{cpuCores:config.cpus,memoryMiB:config.ram*1024}}>
          <div><dt>IPv4</dt><dd>{config.address}</dd></div>
          <div><dt>Backups</dt><dd>{config.hours} h · {config.keep} {t("behalten","retained")}</dd></div>
        </SetupReview>
        {terms&&<>
          <a target="_blank" rel="noreferrer" href={terms.url}>Steam Subscriber Agreement ↗</a>
          <label className="check-option"><Switch help={["Bestätigt den verlinkten Steam-Vertrag für die Installation.","Accepts the linked Steam agreement for installation."]} checked={consent} onChange={e=>agree(e.target.checked)}/>{t("Ich akzeptiere den Steam-Vertrag.","I accept the Steam agreement.")}</label>
        </>}
        <ActionBar align="between"><span className="setting-note">{!ready?t("Zuerst Systemprüfung abschließen","Complete system checks first"):!config.address||!token?t("IPv4-Adresse und Token eingeben","Enter IPv4 address and token"):""}</span>
          <button disabled={!ready||!token||!config.address||!!terms&&!consent} onClick={()=>send(terms?"install":"terms")}>{terms?t("Installieren und starten","Install and start"):t("Lizenz prüfen","Review license")}</button>
        </ActionBar>
      </>}
    </SetupFlow>
  </section>;
}
