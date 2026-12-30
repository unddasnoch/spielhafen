/** @jsxImportSource react */
import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {status,type Health} from "./client.ts";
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
    <p>{en?"Development preview. Server management is not connected yet.":"Entwicklungsvorschau. Die Serververwaltung ist noch nicht angebunden."}</p></section>;
}
createRoot(document.getElementById("root")!).render(<App/>);
