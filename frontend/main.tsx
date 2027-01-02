/** @jsxImportSource react */
import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import pkg from "../package.json" with {type:"json"};
import {status,serverCards,login,logout,events,type Health,type Inventory} from "./client.ts";
import {Workspace} from "./workspace.tsx";
import {Welcome} from "./setup.tsx";
import {Join} from "./access.tsx";
import {cleanupPreview,type Candidate} from "./client.ts";
import "./style.css";
const messages:Record<Health["state"]|"offline",[string,string]>={
  starting:["Backend startet …","Starting backend…"],
  ready:["Docker erreichbar","Docker reachable"],
  engine_unavailable:["Docker nicht erreichbar. Prüfe die Engine und die Socket-Berechtigungen.","Docker unavailable. Check the engine and socket permissions."],
  maintenance:["Wartungsmodus aktiv","Maintenance mode enabled"],
  invalid_config:["Ungültige Konfiguration. Prüfe PANEL_HOST, PANEL_PORT und PANEL_MAINTENANCE.","Invalid configuration. Check PANEL_HOST, PANEL_PORT and PANEL_MAINTENANCE."],
  stopping:["Backend wird beendet","Shutting down"],
  offline:["Verbindung zum Panel unterbrochen","Panel connection lost"]
};
function CleanupView({en}:{en:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [items,set]=useState<Candidate[]>(),[busy,wait]=useState(false),[error,fail]=useState(false);
 const reasons:Record<string,string>={missing:t("Image fehlt","Missing image"),ownership:t("Besitzer abweichend","Ownership mismatch"),tags:t("Andere Tags","Different tags"),referenced:t("Container vorhanden","Used by a container"),rollback:t("Rückkehrimage","Rollback image"),busy:t("Auftrag aktiv","Task running"),active:t("In Verwendung","In use"),retention:t("Aufbewahrungsfrist","Retention period")};
 async function review(){
  wait(true);fail(false);set(undefined);
  try{set((await cleanupPreview()).items)}catch{fail(true)}finally{wait(false)}
 }
 return <section className="cleanup-preview">
  <button disabled={busy} onClick={review}>{busy?t("Prüfe …","Checking…"):t("Bereinigung prüfen","Preview cleanup")}</button>
  {error&&<p role="alert">{t("Vorschau nicht verfügbar.","Preview unavailable.")}</p>}
  {items&&<><h3>{t("Geschätzt freigebbar","Estimated reclaimable space")}: {items.some(i=>!i.Reason&&i.Bytes===null)?t("Unbekannt","Unknown"):items.reduce((sum,i)=>sum+(i.Bytes??0),0).toLocaleString(en?"en":"de")+" B"}</h3>
  <p>{t("Nur Vorschau. Gemeinsame Layer, Volumes und Build-Cache bleiben erhalten.","Preview only. Shared layers, volumes and build cache are preserved.")}</p>
  {items.map(i=><p key={i.ID}><strong>{i.Tag}</strong> · {i.ID.slice(7,19)}<br/>{i.Reason?reasons[i.Reason]??i.Reason:i.Bytes===null?t("Größe unbekannt","Size unknown"):`${i.Bytes} B`}</p>)}</>}
 </section>
}
function InventoryView({en}:{en:boolean}){
  const [inventory,set]=useState<Inventory>();
  const [error,fail]=useState("");
  const [attempt,retry]=useState(0);
  const [paused,pauseRetries]=useState(false),[round,count]=useState(0);
  const [busy,wait]=useState(false),[notice,notify]=useState("");
  async function authenticate(form?:HTMLFormElement){
    wait(true);notify("");
    try{
      if(form){
        const fields=new FormData(form);
        form.reset();
        const result=await login({login:String(fields.get("login")),password:String(fields.get("password")),code:String(fields.get("code"))});
        if(result.csrf)sessionStorage.setItem("panel-csrf",result.csrf);
      }else{
        await logout({},sessionStorage.getItem("panel-csrf")??"");
        sessionStorage.removeItem("panel-csrf");
      }
      set(undefined);fail("");retry(n=>n+1);
    }catch{notify(en?"Check your credentials and connection.":"Prüfe Zugangsdaten und Verbindung.")}
    finally{wait(false)}
  }
  useEffect(()=>{
    if(paused)return;
    let active=true,revision=0,timer:number,stream:EventSource|undefined,tries=0;
    function reconnect(){
      clearTimeout(timer);set(undefined);fail("unavailable");
      if(tries>=3){pauseRetries(true);return}
      count(++tries);timer=window.setTimeout(read,2500*2**(tries-1))
    }
    async function read(){
      stream?.close();
      clearTimeout(timer);
      const current=++revision;
      if(document.hidden){set(undefined);return}
      try{
        const data=await serverCards();
        if(!active||current!==revision)return;
        set(data);fail("");
      }catch(e){
        if(!active||current!==revision)return;
        set(undefined);
        fail((e as {code?:string})?.code==="forbidden"?"forbidden":"unavailable");
        if((e as {code?:string})?.code!=="forbidden")reconnect();
        return;
      }
      const source=stream=events();
      const reset=()=>{
        if(!active||current!==revision)return;
        clearTimeout(timer);
        timer=window.setTimeout(read,15000);
      };
      source.onmessage=event=>{
        if(!active||current!==revision)return;
        try{set(JSON.parse(event.data));tries=0;count(0);reset()}catch{source.close();reconnect()}
      };
      source.onerror=()=>{
        if(!active||current!==revision)return;
        source.close();clearTimeout(timer);set(undefined);
        reconnect();
      };
      reset();
    }
    document.addEventListener("visibilitychange",read);
    void read();
    return ()=>{active=false;stream?.close();clearTimeout(timer);document.removeEventListener("visibilitychange",read)};
  },[attempt,paused]);
  const refresh=()=>{set(undefined);fail("");retry(n=>n+1)};
  if(error==="forbidden")return <Welcome en={en} refresh={refresh}><form className="inventory-login" onSubmit={e=>{e.preventDefault();void authenticate(e.currentTarget)}}>
    <h2>{en?"Sign in":"Anmelden"}</h2>
    <label>{en?"Username":"Benutzername"}<input name="login" autoComplete="username" required maxLength={256}/></label>
    <label>{en?"Password":"Passwort"}<input name="password" autoComplete="current-password" type="password" required maxLength={1024}/></label>
    <label>{en?"Two-factor code (if enabled)":"Zwei-Faktor-Code (falls aktiviert)"}<input name="code" autoComplete="one-time-code" maxLength={40}/></label>
    {notice&&<p role="alert">{notice}</p>}
    <button disabled={busy}>{en?"Sign in":"Anmelden"}</button>
  </form><Join en={en}/></Welcome>;
  if(error)return <div className="surface"><p role="alert">SH-102 · {en?"Server inventory unavailable. Check the panel connection.":"Serverliste nicht verfügbar. Prüfe die Panelverbindung."}</p>
    <p>{paused?(en?"Automatic retries stopped.":"Automatische Versuche gestoppt."):`${en?"Reconnect":"Wiederverbindung"} ${round}/3`}</p>
    {!paused&&<button onClick={()=>pauseRetries(true)}>{en?"Cancel retries":"Versuche abbrechen"}</button>}
    <button onClick={()=>{pauseRetries(false);count(0);refresh()}}>{en?"Retry":"Erneut versuchen"}</button></div>;
  if(!inventory)return <p role="status">{en?"Loading servers…":"Server werden geladen …"}</p>;
  return <><button className="logout" disabled={busy} onClick={()=>void authenticate()}>{en?"Sign out":"Abmelden"}</button>
    {notice&&<p role="alert">{notice}</p>}
    <Welcome en={en} refresh={refresh}><Workspace en={en} inventory={inventory} cleanup={<CleanupView en={en}/>}/></Welcome></>;
}
function App(){
  useEffect(()=>{document.title=`Spielhafen ${pkg.version}`},[]);
  const [state,set]=useState<keyof typeof messages>("starting");
  const [en,language]=useState(()=>localStorage.getItem("sh19.lang")?localStorage.getItem("sh19.lang")==="en":navigator.language.startsWith("en"));
  const [paused,pause]=useState(()=>localStorage.getItem("sh19.motion")==="off"||matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(()=>{document.documentElement.lang=en?"en":"de";localStorage.setItem("sh19.lang",en?"en":"de")},[en]);
  useEffect(()=>{
    let active=true,timer:number;
    async function read(){
      try{const data=await status();if(active)set(Object.hasOwn(messages,data.state)?data.state:"offline")}
      catch{if(active)set("offline")}
      if(active)timer=window.setTimeout(read,5000);
    }
    void read();
    return ()=>{active=false;clearTimeout(timer)};
  },[]);
  return <section className={paused?"shell paused":"shell"}><header className="mast"><h1><svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 3v23M11 12h14M5 19q1 11 13 13 12-2 13-13M2 23l3-4 5 3m16 0 5-3 3 4"/><circle cx="18" cy="6" r="4"/></svg>Spielhafen</h1><small>{pkg.version}</small>
    <span role="status" data-online={state==="ready"}>{messages[state][en?1:0]}</span>
    <button aria-pressed={paused} aria-label={en?"Reduce motion":"Bewegung reduzieren"} onClick={()=>{localStorage.setItem("sh19.motion",paused?"on":"off");pause(!paused)}}>{paused?"▶":"Ⅱ"}</button>
    <button onClick={()=>language(!en)}>{en?"Deutsch":"English"}</button></header>
    {state==="ready"&&location.protocol==="https:"?<InventoryView en={en}/>:
      <p>{en?"Server inventory requires HTTPS and an authenticated session.":"Die Serverliste erfordert HTTPS und eine angemeldete Sitzung."}</p>}
    <footer><a href="https://github.com/unddasnoch/spielhafen/tree/v2">{en?"Source code":"Quellcode"}</a> · <a href="https://github.com/unddasnoch/spielhafen/blob/v2/LICENSE">AGPL-3.0-only</a> · {en?"No warranty":"Ohne Gewährleistung"}</footer></section>;
}
createRoot(document.getElementById("root")!).render(<App/>);
