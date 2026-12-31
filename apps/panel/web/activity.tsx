import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import type {Transfer} from "../../../packages/docker/progress.ts";

type Activity={step:string;elapsed:number;unchanged:number;transfer?:Transfer;cancelable?:boolean;cancelling?:boolean};
const clock=(ms:number)=>{
  const s=Math.floor(ms/1000);
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":");
};
import {english,locale} from "./language.ts";
const num=(n:number)=>n.toLocaleString(locale,{maximumFractionDigits:2});
function details(t:Transfer){
  const unit=t.total>=1024**3?3:t.total>=1024**2?2:t.total>=1024?1:0;
  return `${num(t.done/1024**unit)} von ${num(t.total/1024**unit)} ${["B","KiB","MiB","GiB"][unit]}`;
}
export function ActivityBar({busy,authenticated,onCancel}:{busy:boolean;authenticated:boolean;onCancel:()=>Promise<void>}){
  const [activity,set]=useState<Activity>(),[offline,disconnect]=useState(false);
  const [rate,setRate]=useState<number>();
  const [modal,target]=useState<Element|null>(null);
  const [local,track]=useState(0);
  const [task,describe]=useState("");
  const [canceling,requestCancel]=useState(false),[cancelError,showCancelError]=useState("");
  useEffect(()=>{
    const tasks=new Map<symbol,string>();
    function update(event:Event){
      const {id,task}=(event as CustomEvent).detail;
      if(task)tasks.set(id,task);else tasks.delete(id);
      describe(tasks.values().next().value??"");
    }
    window.addEventListener("panel-task",update);
    return ()=>window.removeEventListener("panel-task",update);
  },[]);
  const pending=busy||!!task;
  useEffect(()=>{
    if(!pending){track(0);return;}
    const start=Date.now();
    const timer=setInterval(()=>track(Date.now()-start),400);
    return ()=>clearInterval(timer);
  },[pending]);
  useEffect(()=>{
    if(!authenticated){set(undefined);disconnect(false);return;}
    let active=true,timer:ReturnType<typeof setTimeout>,previous:Activity|undefined;
    setRate(undefined);
    async function read(){
      let delay=busy?1000:3000;
      try{
        const res=await fetch("/api/activity",{signal:AbortSignal.timeout(5000)});
        if(!res.ok)throw Error();
        const data:Activity=await res.json();
        if(!active)return;
        if(data.step)delay=1000;
        const a=previous?.transfer,b=data.transfer,dt=data.elapsed-(previous?.elapsed??0);
        setRate(a&&b&&b.phase==="Download"&&a.phase===b.phase&&a.total===b.total&&
          previous?.step===data.step&&b.done>a.done&&dt>=500&&dt<=10000?(b.done-a.done)*1000/dt:undefined);
        previous=data;
        set(data);disconnect(false);
      }catch{if(active){disconnect(true);previous=undefined;setRate(undefined);}}
      finally{if(active)timer=setTimeout(read,delay);}
    }
    void read();
    return ()=>{active=false;clearTimeout(timer);};
  },[authenticated,busy]);
  useEffect(()=>{
    if(!activity?.step){requestCancel(false);showCancelError("");}
    else if(activity.cancelling)requestCancel(true);
  },[activity]);
  const visible=!!activity?.step||local>0;
  useEffect(()=>{
    if(!visible)return;
    const locate=()=>target(document.querySelector("dialog[open]"));
    locate();
    const observer=new MutationObserver(locate);
    observer.observe(document.body,{attributes:true,attributeFilter:["open"],childList:true,subtree:true});
    return ()=>observer.disconnect();
  },[visible]);
  if(!visible)return null;
  const stage=activity?.step||task||"Anfrage wird bearbeitet";
  const title=stage.startsWith("Installation · ")?(english?
    (stage.includes("stoppen")?"Installing · Saving and stopping server":"Installing · First start and world generation"):
    stage.replace("Installation · ","Wird installiert · ")):stage;
  const t=activity?.transfer&&activity.transfer.total>0?activity.transfer:undefined;
  const count=/:\s*(\d+) \/ (\d+)$/.exec(title);
  const percentage=t?.percent??(count&&+count[2]>0?100*Math.max(0,+count[1]-1)/+count[2]:undefined);
  const idle=activity?.unchanged??0;
  const box=<div className="activity">
    <div><b role="status">{title}</b>{t&&<span>{num(t.percent)} %</span>}</div>
    <progress aria-label={title} max={100} value={percentage}/>
    <div><span>{t?details(t):percentage===undefined?"In Arbeit …":"Dateien werden verarbeitet"}</span>
      <time>Laufzeit {clock(Math.max(local,activity?.elapsed??0))}</time></div>
    {!offline&&activity?.step&&<div><span>{english?"Last activity ":"Letzte Aktivität "}{clock(idle)} {english?"ago":"zuvor"}</span>
      {rate!==undefined&&<span>{num(rate/1024**2)} MiB/s</span>}</div>}
    {activity?.cancelling&&<p>Abbruch läuft · Temporäre Daten werden aufgeräumt; der Entwurf bleibt zur Fortsetzung erhalten.</p>}
    {activity?.cancelable&&<button className="danger" disabled={canceling} onClick={()=>{
      requestCancel(true);showCancelError("");
      void onCancel().catch(e=>{requestCancel(false);showCancelError(e instanceof Error?e.message:"Abbruch konnte nicht angefordert werden.");});
    }}>{canceling?"Abbruch läuft …":"Installation stoppen"}</button>}
    {cancelError&&<p role="alert">{cancelError}</p>}
    {offline?<p>Verbindung unterbrochen · Letzter bekannter Stand. Verbinde erneut …</p>:
      idle>=60000&&<p>Seit {clock(idle)} keine neue Fortschrittsmeldung. Der Vorgang ist weiterhin aktiv.</p>}
  </div>;
  return modal?.isConnected&&modal.hasAttribute("open")?createPortal(box,modal):box;
}
