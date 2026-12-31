/** @jsxImportSource react */
import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {status,serverCards,login,logout,events,type Health,type Inventory} from "./client.ts";
import {ServerCards} from "./server-cards.tsx";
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
function InventoryView({en}:{en:boolean}){
  const [inventory,set]=useState<Inventory>();
  const [error,fail]=useState("");
  const [attempt,retry]=useState(0);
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
    let active=true,revision=0,timer:number,stream:EventSource|undefined;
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
        if((e as {code?:string})?.code!=="forbidden")timer=window.setTimeout(read,10000);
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
        try{set(JSON.parse(event.data));reset()}catch{source.close();void read()}
      };
      source.onerror=()=>{
        if(!active||current!==revision)return;
        source.close();clearTimeout(timer);set(undefined);
        timer=window.setTimeout(read,2500);
      };
      reset();
    }
    document.addEventListener("visibilitychange",read);
    void read();
    return ()=>{active=false;stream?.close();clearTimeout(timer);document.removeEventListener("visibilitychange",read)};
  },[attempt]);
  if(error==="forbidden")return <form className="inventory-login" onSubmit={e=>{e.preventDefault();void authenticate(e.currentTarget)}}>
    <h2>{en?"Sign in":"Anmelden"}</h2>
    <label>{en?"Username":"Benutzername"}<input name="login" autoComplete="username" required maxLength={256}/></label>
    <label>{en?"Password":"Passwort"}<input name="password" autoComplete="current-password" type="password" required maxLength={1024}/></label>
    <label>{en?"Two-factor code (if enabled)":"Zwei-Faktor-Code (falls aktiviert)"}<input name="code" autoComplete="one-time-code" maxLength={40}/></label>
    {notice&&<p role="alert">{notice}</p>}
    <button disabled={busy}>{en?"Sign in":"Anmelden"}</button>
  </form>;
  if(error)return <><p>{en?"Server inventory unavailable. Check the panel connection.":"Serverliste nicht verfügbar. Prüfe die Panelverbindung."}</p>
    <button onClick={()=>{fail("");retry(n=>n+1)}}>{en?"Retry":"Erneut versuchen"}</button></>;
  if(!inventory)return <p role="status">{en?"Loading servers…":"Server werden geladen …"}</p>;
  return <><button disabled={busy} onClick={()=>void authenticate()}>{en?"Sign out":"Abmelden"}</button>
    <h2>{en?"My servers":"Meine Server"}</h2>
    {notice&&<p role="alert">{notice}</p>}
    {!inventory.servers.length?<p>{en?"No servers assigned.":"Keine Server zugeordnet."}</p>:
      <ServerCards servers={inventory.servers} en={en} now={Date.now()}/>}</>;
}
function App(){
  const [state,set]=useState<keyof typeof messages>("starting");
  const [en,language]=useState(navigator.language.startsWith("en"));
  useEffect(()=>{document.documentElement.lang=en?"en":"de"},[en]);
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
  return <section><button onClick={()=>language(!en)}>{en?"Deutsch":"English"}</button><small>2.0 · DEV</small><h1>Spielhafen</h1>
    <p role="status">{messages[state][en?1:0]}</p>
    {state==="ready"&&location.protocol==="https:"?<InventoryView en={en}/>:
      <p>{en?"Development preview. Server inventory requires HTTPS and an authenticated session.":"Entwicklungsvorschau. Die Serverliste erfordert HTTPS und eine angemeldete Sitzung."}</p>}</section>;
}
createRoot(document.getElementById("root")!).render(<App/>);
