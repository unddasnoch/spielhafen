import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {ActionBar,CheckList,SetupFlow,StatusBox} from "./ui.tsx";

type Host={linux:boolean;avx2:boolean;ram:number;free:number|null;inotify:boolean;enabled:boolean;ready:boolean};
type State={busy:boolean;world?:{name:string;region:string;address:string;state:string;health:string}};
const t=(de:string,en:string)=>english?en:de;
export function DuneSetup({compact=false}:{compact?:boolean}){
  const [host,setHost]=useState<Host>(),[status,set]=useState<State>();
  const [config,edit]=useState({name:"Arrakis",region:"Europe",address:"",hours:24,keep:7});
  const [terms,show]=useState<{url:string;revision:string}>(),[consent,agree]=useState(false);
  const [token,save]=useState(""),[busy,lock]=useState(false),[error,warn]=useState(""),[note,notify]=useState("");
  const world=status?.world,stopped=["created","exited"].includes(world?.state??"");
  const refresh=async()=>set(await api("dune"));
  const [checking,checkingNow]=useState(false);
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
      await api("dune",action==="install"?{action,config,token,revision:terms?.revision,dedicated:consent}:action==="token"?{action,token}:{action});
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
    {label:t("Arbeitsspeicher","Memory"),ok:host.ram>=20,detail:`${host.ram} GiB / 20 GiB`},
    {label:t("Freier Speicher","Free space"),ok:host.free===null?null:host.free>=100,detail:host.free===null?t("100 GiB erforderlich","100 GiB required"):`${host.free} GiB / 100 GiB`},
    {label:t("Dateiüberwachung","File monitoring"),ok:host.linux?host.inotify:null,detail:host.linux?"Linux · inotify":unknown},
    {label:t("Lokale Freigabe","Host permission"),ok:host.enabled,detail:t("Separater Dune-Host","Dedicated Dune host")}
  ]:[];
  return <section><div className="setup-heading"><div><small>{t("EXPERIMENTELL","EXPERIMENTAL")} · LINUX · DOCKER + K3S</small><h2>Dune: Awakening{world&&` · ${world.name}`}</h2></div>
    <a href="https://github.com/Kurganprime/dune-awakening-on-docker/tree/6231d7b1f02c215f39fd0a5c5ab88ee0f10c4b17" target="_blank" rel="noreferrer">Community Runtime ↗</a></div>
    <SetupFlow disabled={busy||status?.busy||checking}>
      {error&&<StatusBox tone="bad" title={error}/>}
      {(busy||status?.busy||note)&&<StatusBox tone={busy||status?.busy?"neutral":"good"} title={busy||status?.busy?t("Vorgang läuft. Das kann mehrere Minuten dauern.","Working. This can take several minutes."):note}/>}
      {world?<><StatusBox tone={world.health==="running"?"good":world.health==="error"||world.state==="unknown"?"bad":"neutral"} title={`${t("Welt","World")}: ${world.health||world.state}`}>{world.region} · {world.address} · Docker: {world.state}</StatusBox>
        <ActionBar>
          {stopped&&<button onClick={()=>send("start")}>Start</button>}
          {world.state==="running"&&<button onClick={()=>send("stop")}>{t("Stoppen","Stop")}</button>}
          <button disabled={world.health!=="running"} onClick={()=>send("backup")}>Backup</button>
          <button disabled={world.health!=="running"} onClick={()=>send("update")}>Backup + Update</button>
        </ActionBar>
        {stopped&&<details><summary>{t("Token ersetzen","Replace token")}</summary>{secret}<button disabled={!token} onClick={()=>send("token")}>{t("Speichern","Save")}</button></details>}
      </>:<>
        <StatusBox tone={checking||!host?"neutral":host.ready?"good":"bad"}
          title={checking||!host&&!error?t("System wird geprüft …","Checking system…"):host?.ready?t("Alle Voraussetzungen erfüllt","All requirements met"):host?t("Voraussetzungen fehlen","Requirements missing"):t("Prüfung nicht verfügbar","Check unavailable")}
          action={<button className="quiet" onClick={check}>{t("Erneut prüfen","Check again")}</button>}>
          {host&&!checking&&(host.ready?t("Du kannst den Server jetzt einrichten.","You can now configure your server."):!host.linux?t("Starte die Einrichtung auf einem separaten Linux-Rechner oder einer Linux-VM.","Open setup on a dedicated Linux machine or Linux VM."):t("Prüfe die markierten Punkte vor der Installation.","Review the highlighted items before installing."))}
        </StatusBox>
        {host&&<CheckList items={checks}/>}
        <details className="setup-block"><summary>{t("Technische Voraussetzungen","Technical requirements")}</summary>
          <p>Docker · Linux x86_64 · AVX2 · 20 GiB RAM · 100 GiB SSD</p>
          <p>inotify: max_user_instances ≥ 1024 · max_user_watches ≥ 524288</p>
          <p>{t("Nur auf einem separaten Host aktivieren","Only enable on a dedicated host")}: <code>PANEL_DUNE_DEDICATED=1</code></p>
        </details>
        <StatusBox tone="warning" title={t("Separates System erforderlich","Dedicated system required")}>{t("Der privilegierte Dune-Container erhält vollständigen Zugriff auf den Host. Verwende einen eigenen Rechner oder eine VM.","The privileged Dune container has full host access. Use a dedicated machine or VM.")}</StatusBox>
        <div className="setup-block"><h3>{t("Server einrichten","Server setup")}</h3>
        <div className="setup-fields">
          <label>{t("Servername","Server name")}<input value={config.name} maxLength={48} onChange={e=>edit({...config,name:e.target.value})}/></label>
          <label>Region<select value={config.region} onChange={e=>edit({...config,region:e.target.value})}>{["Europe","Asia","North America","South America","Oceania"].map(r=><option key={r}>{r}</option>)}</select></label>
          <label className="full-field">{t("IPv4-Adresse für Spieler","Player-facing IPv4 address")}<input placeholder="192.168.1.10" value={config.address} onChange={e=>edit({...config,address:e.target.value})}/></label>
        </div>
        <p>{t("Spieler erhalten diese IPv4-Adresse. Prüfe vor dem Start die Firewall für alle Netzwerkschnittstellen.","Players receive this IPv4 address. Check the firewall on all interfaces before starting.")} UDP 7777–7810 · TCP 31982</p></div>
        <div className="setup-block"><h3>{t("Automatische Backups","Automatic backups")}</h3><div className="setup-fields">
          <label>{t("Intervall in Stunden","Hours between backups")}<input type="number" min={1} max={168} value={config.hours} onChange={e=>edit({...config,hours:+e.target.value})}/></label>
          <label>{t("Automatische Backups behalten","Automatic backups to keep")}<input type="number" min={1} max={100} value={config.keep} onChange={e=>edit({...config,keep:+e.target.value})}/></label>
        </div></div>
        {host?.ready&&<div className="setup-block">{secret}</div>}
        {terms&&<>
          <a target="_blank" rel="noreferrer" href={terms.url}>Steam Subscriber Agreement ↗</a>
          <label className="check-option"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>{t("Ich akzeptiere den Steam-Vertrag und erlaube den privilegierten Betrieb auf diesem separaten Host.","I accept the Steam agreement and authorize privileged operation on this dedicated host.")}</label>
        </>}
        <ActionBar align="between"><span className="setting-note">{!host?.ready?t("Zuerst Systemprüfung abschließen","Complete system checks first"):!config.address||!token?t("IPv4-Adresse und Token eingeben","Enter IPv4 address and token"):""}</span>
          <button disabled={!host?.ready||!token||!config.address||!!terms&&!consent} onClick={()=>send(terms?"install":"terms")}>{terms?t("Installieren und starten","Install and start"):t("Lizenz prüfen","Review license")}</button>
        </ActionBar>
      </>}
    </SetupFlow>
  </section>;
}
