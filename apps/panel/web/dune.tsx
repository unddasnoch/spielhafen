import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";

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
  const check=async()=>{warn("");try{setHost(await api("dune-host"));}catch{warn(t("Docker-Verbindung prüfen.","Check Docker connectivity."));}};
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
  return <section><small>EXPERIMENTAL · LINUX · DOCKER + K3S</small><h2>Dune: Awakening{world&&` · ${world.name}`}</h2>
    {error&&<p role="alert">{error}</p>}
    <p role="status">{busy||status?.busy?t("Vorgang läuft. Das kann mehrere Minuten dauern.","Working. This can take several minutes."):note}</p>
    <fieldset disabled={busy||status?.busy}>
      {world?<><p>{world.region} · {world.address} · Docker: {world.state} · {t("Welt","World")}: {world.health||"—"}</p>
        <div className="row">
          {stopped&&<button onClick={()=>send("start")}>Start</button>}
          {world.state==="running"&&<button onClick={()=>send("stop")}>{t("Stoppen","Stop")}</button>}
          <button disabled={world.health!=="running"} onClick={()=>send("backup")}>Backup</button>
          <button disabled={world.health!=="running"} onClick={()=>send("update")}>Backup + Update</button>
        </div>
        {stopped&&<details><summary>{t("Token ersetzen","Replace token")}</summary>{secret}<button disabled={!token} onClick={()=>send("token")}>{t("Speichern","Save")}</button></details>}
      </>:<>
        <p>{t("Nur auf einem eigenen Linux-System für Dune verwenden. Der privilegierte Container hat Zugriff auf den gesamten Host. Verwende dafür eine separate Maschine oder VM.","Use a dedicated Linux host for Dune. The privileged container has full host access. Use a separate machine or VM.")}</p>
        <a href="https://github.com/Kurganprime/dune-awakening-on-docker/tree/6231d7b1f02c215f39fd0a5c5ab88ee0f10c4b17" target="_blank" rel="noreferrer">Community Runtime ↗</a>
        {host&&<><ul>
          <li>Linux x86_64 {host.linux?"✓":"✗"} · AVX2 {host.avx2?"✓":"✗"}</li>
          <li>RAM: {host.ram} / 20 GiB · SSD: {host.free??"?"} / 100 GiB {t("frei benötigt","free required")}</li>
          <li>inotify: {host.inotify?"✓":"max_user_instances ≥ 1024 · max_user_watches ≥ 524288"}</li>
          <li>{t("Lokale Freigabe","Local opt-in")}: {host.enabled?"✓":"PANEL_DUNE_DEDICATED=1"}</li>
        </ul><button className="quiet" onClick={check}>{t("Erneut prüfen","Check again")}</button></>}
        <p>{t("Der Start veröffentlicht UDP 7777–7810 und TCP 31982 auf allen Netzwerkschnittstellen. Firewall vorher prüfen. Die angegebene IPv4 wird den Spielern mitgeteilt.","Startup publishes UDP 7777–7810 and TCP 31982 on all interfaces. Check your firewall first. Players receive the IPv4 address entered below.")}</p>
        <div className="setup-fields">
          <label>{t("Servername","Server name")}<input value={config.name} maxLength={48} onChange={e=>edit({...config,name:e.target.value})}/></label>
          <label>IPv4<input placeholder="192.168.1.10" value={config.address} onChange={e=>edit({...config,address:e.target.value})}/></label>
          <label>Region<select value={config.region} onChange={e=>edit({...config,region:e.target.value})}>{["Europe","Asia","North America","South America","Oceania"].map(r=><option key={r}>{r}</option>)}</select></label>
          <label>{t("Backup alle … Stunden","Hours between backups")}<input type="number" min={1} max={168} value={config.hours} onChange={e=>edit({...config,hours:+e.target.value})}/></label>
          <label>{t("Automatische Backups behalten","Automatic backups to keep")}<input type="number" min={1} max={100} value={config.keep} onChange={e=>edit({...config,keep:+e.target.value})}/></label>
        </div>
        {host?.ready&&secret}
        {!terms?<button disabled={!host?.ready||!token||!config.address} onClick={()=>send("terms")}>{t("Lizenz prüfen","Review license")}</button>:<>
          <a target="_blank" rel="noreferrer" href={terms.url}>Steam Subscriber Agreement ↗</a>
          <label><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>{t("Ich akzeptiere den Steam-Vertrag und erlaube den privilegierten Betrieb auf diesem separaten Host.","I accept the Steam agreement and authorize privileged operation on this dedicated host.")}</label>
          <button disabled={!consent||!host?.ready||!token} onClick={()=>send("install")}>{t("Installieren und starten","Install and start")}</button>
        </>}
      </>}
    </fieldset>
  </section>;
}
