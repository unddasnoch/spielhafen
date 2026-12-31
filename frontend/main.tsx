/** @jsxImportSource react */
import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {status,serverCards,type Health,type Inventory} from "./client.ts";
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
  useEffect(()=>{
    let active=true,revision=0,timer:number;
    async function read(){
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
        return;
      }
      timer=window.setTimeout(read,15000);
    }
    document.addEventListener("visibilitychange",read);
    void read();
    return ()=>{active=false;clearTimeout(timer);document.removeEventListener("visibilitychange",read)};
  },[attempt]);
  if(error==="forbidden")return <p>{en?"Sign in to view your servers.":"Melde dich an, um deine Server zu sehen."}</p>;
  if(error)return <><p>{en?"Server inventory unavailable. Check the panel connection.":"Serverliste nicht verfügbar. Prüfe die Panelverbindung."}</p>
    <button onClick={()=>{fail("");retry(n=>n+1)}}>{en?"Retry":"Erneut versuchen"}</button></>;
  if(!inventory)return <p role="status">{en?"Loading servers…":"Server werden geladen …"}</p>;
  if(!inventory.servers.length)return <p>{en?"No servers assigned.":"Keine Server zugeordnet."}</p>;
  return <ServerCards servers={inventory.servers} en={en} now={Date.now()}/>;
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
