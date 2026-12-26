import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {toast} from "./toast.tsx";

export type PortCheckResponse={
  ok:boolean;
  port:number;
  code:"free"|"unchanged"|"server_conflict"|"host_conflict"|"range";
  protocols:string[];
  ports:{port:number;protocol:"tcp"|"udp"}[];
  message:string;
  conflict?:{type:"server"|"panel"|"process";port:number;protocol:string;name?:string;kind?:string};
};

export function validPortNumber(port:number){ return Number.isInteger(port)&&port>=1024&&port<=65535; }

/**
 * Automatische Portprüfung für Eingabefelder:
 * - startet 500 ms nach der letzten Eingabe (Debounce), sobald mindestens 4 Ziffern eingegeben wurden (Port ≥ 1000)
 * - prüft echte Verfügbarkeit über POST /api/port-check (Panel-Reservierungen, TCP/UDP-Belegung, Panel-Port)
 * - zeigt das Ergebnis als Toast unten rechts („25565 ist frei …“ / „25565 ist nicht frei …“)
 * - liefert className für grünen (port-input-ok) bzw. roten (port-input-bad) Rahmen
 * `enabled` wird von den Formularen erst gesetzt, nachdem der Nutzer den Port geändert hat (kein Toast beim Öffnen).
 */
export function usePortCheck({kind,owner,port,enabled=true,debounceMs=500}:{kind:string;owner?:string;port:number;enabled?:boolean;debounceMs?:number}){
  const [result,setResult]=useState<PortCheckResponse>();
  const [checking,setChecking]=useState(false);
  const seq=useRef(0);
  const lastToast=useRef("");
  const fourDigits=Number.isInteger(port)&&port>=1000;

  useEffect(()=>{
    seq.current+=1;
    const id=seq.current;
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
        const next=await api("port-check",{kind,owner:owner||undefined,port}) as PortCheckResponse;
        if(seq.current!==id) return;
        setResult(next);
        const key=`${next.port}|${next.code}|${next.message}`;
        // „aktueller Port“ (unverändert in den Einstellungen) nicht als Toast melden – nur Rahmen/Status.
        if(next.code!=="unchanged"&&lastToast.current!==key){ lastToast.current=key; toast(next.message,next.ok?"success":"error"); }
      }catch(e){
        if(seq.current!==id) return;
        const message=e instanceof Error?e.message:"Portprüfung fehlgeschlagen.";
        const failed:PortCheckResponse={ok:false,port,code:"host_conflict",protocols:[],ports:[],message};
        setResult(failed);
        const key=`${port}|error|${message}`;
        if(lastToast.current!==key){ lastToast.current=key; toast(message,"error"); }
      }finally{
        if(seq.current===id) setChecking(false);
      }
    },debounceMs);
    return ()=>{ window.clearTimeout(timer); };
  },[kind,owner,port,enabled,fourDigits,debounceMs]);

  const state:"idle"|"checking"|"ok"|"bad"=result?(result.ok?"ok":"bad"):checking?"checking":"idle";
  return {result,checking,state,className:state==="ok"?"port-input-ok":state==="bad"?"port-input-bad":undefined};
}