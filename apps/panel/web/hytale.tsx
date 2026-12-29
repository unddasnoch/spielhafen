import {useEffect,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";

type Status={url?:string;code?:string;connected?:boolean;profiles?:{username:string;uuid:string}[];error?:string};
export function HytaleLogin({owner,refresh,children}:{owner:string;refresh:()=>Promise<void>;children:ReactNode}){
  const [state,set]=useState<Status>({}),[manual,choose]=useState(false),[busy,lock]=useState(false);
  const text=(de:string,en:string)=>english?en:de;
  const failure=text("Anmeldung fehlgeschlagen oder abgelaufen. Bitte erneut verbinden.","Sign-in failed or expired. Please reconnect.");
  async function change(action:string,uuid?:string){
    lock(true);
    const tab=action==="begin"?window.open("about:blank","_blank"):null;
    if(tab)tab.opener=null;
    try{
      const next:Status=await api("hytale-login",{action,owner,uuid});
      if(tab&&next.url)tab.location.replace(next.url);else tab?.close();
      choose(action==="manual");set(next);
      if(action!=="status"||next.connected)await refresh();
    }catch{tab?.close();set({error:action==="begin"?"device":failure});}
    finally{lock(false);}
  }
  useEffect(()=>{void change("status");},[owner]);
  useEffect(()=>{
    if(!state.url||busy)return;
    const timer=setTimeout(()=>void change("status"),5000);
    return ()=>clearTimeout(timer);
  },[state,busy]);
  return <section>
    <h3>{state.connected?text("Verbunden ✓","Connected ✓"):text("Hytale-Anmeldung","Hytale sign-in")}</h3>
    <p>{text("Im Browser bestätigen oder zwei vorhandene Tokens eingeben. Nach längerer Pause (30 Tage) erneut verbinden.","Confirm in your browser or enter two existing tokens. Reconnect after a long break (30 days).")}</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={()=>change("begin")}>{text("Mit Hytale verbinden","Connect Hytale")}</button>
      <button type="button" className="quiet" onClick={()=>change("manual")}>{state.connected?text("Verbindung entfernen und Tokens nutzen","Disconnect and use tokens"):text("Tokens selbst eingeben","Enter tokens manually")}</button>
      {state.url&&<p><a href={state.url} target="_blank" rel="noreferrer">{text("Bestätigung öffnen","Open confirmation")} ↗</a> · {state.code}</p>}
      {state.profiles?.map(p=><button type="button" key={p.uuid} onClick={()=>change("select",p.uuid)}>{p.username}</button>)}
    </fieldset>
    {state.error&&<p role="alert">{state.error==="device"?text("Der Bestätigungslink konnte nicht abgerufen werden. Bitte erneut versuchen.","Could not retrieve the verification link. Please try again."):failure}</p>}
    {manual&&children}
  </section>;
}
