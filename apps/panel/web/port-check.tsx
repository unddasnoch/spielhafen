import {useEffect,useId,useRef,useState} from "react";
import {api} from "./main.tsx";
import {toast} from "./toast.tsx";
import {english} from "./language.ts";
import {conflictMessage,type PortConflict} from "../../../packages/system/port-check.ts";

type PortDef={id?:string;protocol:string;hostOffset?:number;container?:number};
const purposes:Record<string,string>={
  query:"Serverabfrage",reliable:"Datenverbindung",direct:"Direktverbindung",peer:"Spielverbindung",
  pinger:"Statusabfrage",blob:"Datensynchronisation",harmony:"Harmony",rcon:"Fernverwaltung (RCON)",
  "game-query":"Spiel und Abfrage",master:"Oberfläche",caves:"Höhlen","master-steam":"Steam (Oberfläche)","caves-steam":"Steam (Höhlen)",
  "master-auth":"Anmeldung (Oberfläche)","caves-auth":"Anmeldung (Höhlen)",steam:"Steam","steam-extra":"Steam-Zusatzport",battleye:"BattlEye",voice:"Sprachchat"
};

export type PortCheckResponse={
  ok:boolean;
  port:number;
  code:"free"|"unchanged"|"server_conflict"|"host_conflict"|"range"|"error";
  protocols:string[];
  ports:{port:number;protocol:"tcp"|"udp"}[];
  message:string;
  definitions?:PortDef[];
  replaced?:{port:number;reason:string};
  conflicts?:PortConflict[];
  conflict?:{type:"server"|"panel"|"process";port:number;protocol:string;name?:string;kind?:string};
};

export function validPortNumber(port:number){ return Number.isInteger(port)&&port>=1024&&port<=65535; }

/**
 * Automatische Portprüfung für Eingabefelder:
 * - startet 500 ms nach der letzten Eingabe (Debounce), sobald mindestens 4 Ziffern eingegeben wurden (Port ≥ 1000)
 * - prüft echte Verfügbarkeit über POST /api/port-check (Panel-Reservierungen, TCP/UDP-Belegung, Panel-Port)
 * - zeigt das Ergebnis als Toast unten rechts („25565 ist frei …“ / „25565 ist nicht frei …“)
 * - liefert className für grünen (port-input-ok) bzw. roten (port-input-bad) Rahmen
 * Vorbelegte Ports werden ebenfalls geprüft.
 */
export function usePortCheck({kind,owner,port,enabled=true,debounceMs=500,autoSelect}:{kind:string;owner?:string;port:number;enabled?:boolean;debounceMs?:number;autoSelect?:(port:number)=>void}){
  const automatic=useRef(true);
  const selected=useRef<PortCheckResponse|undefined>(undefined);
  const [last,setResult]=useState<PortCheckResponse>();
  const [layout,setLayout]=useState<{kind:string;defs:PortDef[]}>();
  const result=enabled&&last?.port===port?last:undefined;
  const [checking,setChecking]=useState(false);
  const seq=useRef(0);
  const lastToast=useRef("");
  const fourDigits=Number.isInteger(port)&&port>=1000;

  useEffect(()=>{
    seq.current+=1;
    const id=seq.current;
    const suggestion=selected.current;
    selected.current=undefined;
    if(enabled&&suggestion?.port===port){setResult(suggestion);setChecking(false);return;}
    setResult(undefined);
    setChecking(false);
    if(!enabled||!fourDigits){ lastToast.current=""; return; }
    if(!validPortNumber(port)){
      // 4–5 Ziffern eingegeben, aber außerhalb 1024–65535 → sofort nach dem Debounce als ungültig melden.
      setChecking(true);
      const timer=window.setTimeout(()=>{
        if(seq.current!==id) return;
        const failed:PortCheckResponse={ok:false,port,code:"range",protocols:[],ports:[],message:`${port} ist nicht gültig – erlaubt sind Ports von 1024 bis 65535.`};
        setResult(failed); setChecking(false);
        const key=`${port}|range`;
        if(lastToast.current!==key){ lastToast.current=key; toast(failed.message,"error"); }
      },debounceMs);
      return ()=>{ window.clearTimeout(timer); };
    }
    setChecking(true);
    const timer=window.setTimeout(async()=>{
      try{
        const auto=!!autoSelect&&!owner&&automatic.current;
        const next=await api("port-check",{kind,owner:owner||undefined,port,auto}) as PortCheckResponse;
        if(seq.current!==id) return;
        if(auto&&automatic.current&&autoSelect){
          automatic.current=false;
          if(next.ok&&next.port!==port){selected.current=next;autoSelect(next.port);}
        }
        setResult(next);
        if(next.definitions)setLayout({kind,defs:next.definitions});
        const key=`${next.port}|${next.code}|${next.message}`;
        // „aktueller Port“ (unverändert in den Einstellungen) nicht als Toast melden – nur Rahmen/Status.
        if(next.code!=="unchanged"&&lastToast.current!==key){ lastToast.current=key; toast(next.message,next.ok?"success":"error"); }
      }catch(e){
        if(seq.current!==id) return;
        const message=e instanceof Error?e.message:"Portprüfung fehlgeschlagen.";
        const failed:PortCheckResponse={ok:false,port,code:"error",protocols:[],ports:[],message};
        setResult(failed);
        const key=`${port}|error|${message}`;
        if(lastToast.current!==key){ lastToast.current=key; toast(message,"error"); }
      }finally{
        if(seq.current===id) setChecking(false);
      }
    },debounceMs);
    return ()=>{ seq.current++; window.clearTimeout(timer); };
  },[kind,owner,port,enabled,fourDigits,debounceMs,autoSelect]);

  const state:"idle"|"checking"|"ok"|"bad"=result?(result.ok?"ok":"bad"):checking?"checking":"idle";
  return {port,result,checking,state,manual:()=>{automatic.current=false;},definitions:layout?.kind===kind?layout.defs:undefined,className:state==="ok"?"port-input-ok":state==="bad"?"port-input-bad":undefined};
}

export function PortList({check,defs=check.definitions}:{check:ReturnType<typeof usePortCheck>;defs?:PortDef[]}){
  if(!defs||defs.length<2)return null;
  const {port,result}=check;
  const linked=defs.some(d=>d.hostOffset);
  return <div className="port-list" aria-live="polite">
    <div>{linked?"Zusatzports ändern sich mit dem Grundport.":"Beide Protokolle müssen frei sein."}</div>
    {defs.map(({id,protocol,hostOffset=0,container})=>{
      const number=port+hostOffset;
      const conflict=result?.conflicts?.find(c=>c.port===number&&c.protocol===protocol);
      const invalid=!!port&&(!validPortNumber(number)||!validPortNumber(port));
      const checked=result?.ports.some(p=>p.port===number&&p.protocol===protocol);
      const state=conflict||invalid?"bad":checked?"ok":"idle";
      const text=!port?"Offen":invalid?"Ungültig":conflict?"Belegt":result?.code==="unchanged"?"Aktuell":
        checked?"Frei":check.checking?"Prüfe …":"Ungeprüft";
      return <div className="port-row" key={`${hostOffset}/${protocol}`}>
        <b>{port?number:"–"} {protocol.toUpperCase()}</b>
        <div>{purposes[id??""]??"Spiel"}{container&&port>0&&container!==number?` · intern ${container}`:""}</div>
        <span data-state={state}>{text}</span>
        {conflict&&<div className="port-error-text">{conflictMessage(conflict)}</div>}
      </div>;
    })}
    {result&&!result.ok&&!result.conflicts?.length&&<div className="port-error-text">{result.message}</div>}
  </div>;
}

export function portFeedback(check:ReturnType<typeof usePortCheck>){
  const {result,port,state}=check;
  if(result?.replaced)return "Automatisch von "+result.replaced.port+" auf "+port+" gewechselt. "+result.replaced.reason;
  if(result)return result.message;
  if(!validPortNumber(port))return "Bitte einen ganzen Port von 1024 bis 65535 eingeben.";
  if(state==="checking")return "Port wird geprüft …";
  return "Port noch ungeprüft.";
}

export function SetupPortField({label,check,onChange}:{label:string;check:ReturnType<typeof usePortCheck>;onChange:(port:number)=>void}){
  const hint=useId();
  return <div className="setup-field"><label htmlFor={hint+"-input"}>{label} <span translate="no">{english?"(Required)":"(Pflichtfeld)"}</span></label>
    <input id={hint+"-input"} type="number" inputMode="numeric" className={["port-input",check.className].filter(Boolean).join(" ")}
      min={1024} max={65535} value={check.port||""} required aria-invalid={check.state==="bad"||undefined} aria-describedby={hint}
      onChange={event=>{check.manual();onChange(Number(event.target.value));}}/>
    <span id={hint} className="port-feedback" data-state={check.state} role="status">{portFeedback(check)}</span>
  </div>;
}
