import {Switch} from "./ui.tsx";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english,locale} from "./language.ts";
import {ActionBar,SettingCard} from "./ui.tsx";
import {toast} from "./toast.tsx";
import {confirmDialog} from "./confirm.tsx";

type Check={at:number;available:boolean|null;current:string;latest?:string;canUpdate?:boolean;detail?:string;error?:string};
type AutoState={attemptAt:number;target:string;ok:boolean;error?:string};
type Payload={check:Check|null;autoUpdate:boolean;checking:boolean;autoState:AutoState|null};
type Props={kind:string;owner:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onChanged?:()=>Promise<unknown>|void};

export function UpdateCard({kind,owner,locked,run,onChanged}:Props){
  const [data,setData]=useState<Payload>();
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const route=`my-servers/${kind}/${owner}/update`;
  async function read(){
    try{setData(await api(route));setError("");}
    catch(e){setError(e instanceof Error?e.message:"Update-Status nicht verfügbar.");}
  }
  useEffect(()=>{
    void read();
    const timer=setInterval(()=>{api(route).then(setData).catch(()=>{});},8000);
    return()=>clearInterval(timer);
  },[route]);
  async function checkNow(){
    setBusy("check");setError("");
    try{await run(async()=>{await api("my-servers/updates",{});});}
    finally{setBusy("");await read();}
  }
  async function updateNow(){
    if(!data?.check?.available||!data.check.canUpdate)return;
    const ok=await confirmDialog({
      tone:"warning",
      title:english?"Install update?":"Update installieren?",
      message:english?`Installed: ${data.check.current} · Available: ${data.check.latest??"latest version"}`:`Installiert: ${data.check.current} · Verfügbar: ${data.check.latest??"neueste Version"}`,
      detail:english?"The server will be stopped if needed, backed up automatically and restarted if it was running.":"Der Server wird bei Bedarf gestoppt, vorher automatisch gesichert und – falls er lief – danach neu gestartet.",
      confirmLabel:english?"Install update":"Update installieren",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    setBusy("update");setError("");
    try{
      await run(async()=>{
        const result=await api(route,{});
        toast(result.restarted?"Update installiert. Server neu gestartet.":`Update installiert: ${result.to}`);
      });
    }finally{setBusy("");await read();if(onChanged)await onChanged();}
  }
  async function toggleAuto(){
    if(!data)return;
    const next=!data.autoUpdate;
    setBusy("auto");setError("");
    try{
      await run(async()=>{
        await api(`my-servers/${kind}/${owner}/autoupdate`,{enabled:next});
        toast(next?"Automatische Updates aktiviert":"Automatische Updates ausgeschaltet");
      });
    }finally{setBusy("");await read();if(onChanged)await onChanged();}
  }
  const check=data?.check;
  const title=check?(check.available===true?"Update verfügbar":check.available===false?"Aktuell":"Update-Prüfung nicht verfügbar"):"Update-Status wird geladen …";
  const state=data?.autoState;
  return <SettingCard title="Updates" description="Vergleicht die installierte Version mit der offiziellen Quelle. Vor jedem Update wird automatisch gesichert; laufende Server werden kurz gestoppt und danach neu gestartet.">
    {error&&<p role="alert">{error}</p>}
    <div className="update-status">
      <div className="update-headline">
        <span className={`update-badge ${check?.available===true?"is-available":check?.available===false?"is-current":"is-unknown"}`}>{title}</span>
        {(busy==="check"||data?.checking)&&<span className="update-checking" role="status">Prüfung läuft …</span>}
      </div>
      <dl className="update-facts">
        <div><dt>Installiert</dt><dd>{check?.current??"–"}</dd></div>
        <div><dt>Verfügbar</dt><dd>{check?.latest??"–"}</dd></div>
        <div><dt>Zuletzt geprüft</dt><dd>{check?new Date(check.at).toLocaleString(locale):"–"}</dd></div>
      </dl>
      {check?.error&&<p className="form-error">{check.error}</p>}
      {check?.detail&&!check.error&&<p className="setting-note">{check.detail}</p>}
      {data?.autoUpdate&&state&&<p className="setting-note">Automatisches Update: {state.ok?`Zuletzt erfolgreich am ${new Date(state.attemptAt).toLocaleString(locale)} (Ziel: ${state.target}).`:`Letzter Versuch am ${new Date(state.attemptAt).toLocaleString(locale)} fehlgeschlagen${state.error?`: ${state.error}`:""}. Neuer Versuch frühestens nach 6 Stunden.`}</p>}
      <label className="option update-auto">
        <div>Automatisch aktualisieren
          <small>Wenn eine neue Version erkannt wird, stoppt das Panel den Server, erstellt eine Sicherung, installiert das Update und startet den Server – falls er lief – wieder. Fehlgeschlagene Versuche werden nach 6 Stunden wiederholt.</small>
        </div>
        <Switch help={["Sichert den Server und installiert neue Versionen automatisch.","Backs up the server and installs new versions automatically."]} disabled={locked||busy!==""||!data} checked={!!data?.autoUpdate} onChange={()=>void toggleAuto()}/>
      </label>
      <ActionBar align="start">
        <button disabled={locked||busy!==""||!data||data.check?.available!==true||!data.check?.canUpdate} onClick={()=>void updateNow()}>{busy==="update"?"Update läuft …":"Jetzt aktualisieren"}</button>
        <button className="quiet" disabled={locked||busy!==""} onClick={()=>void checkNow()}>{busy==="check"||data?.checking?"Prüfung läuft …":"Jetzt auf Updates prüfen"}</button>
      </ActionBar>
    </div>
  </SettingCard>;
}
