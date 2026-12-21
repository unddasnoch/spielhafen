import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";

export function GameConsole({owner,enabled,visible}:{owner:string;enabled:boolean;visible:boolean}){
  const [output,setOutput]=useState<{running:boolean;log:string}>();
  const [line,edit]=useState("");
  const [error,warn]=useState("");
  const [offline,disconnect]=useState(false);
  const [sending,send]=useState(false);
  const history=useRef<string[]>([]);
  const cursor=useRef(-1);
  const draft=useRef("");
  const log=useRef<HTMLPreElement>(null);
  const follow=useRef(true);
  const route=owner+"/console";
  useEffect(()=>{
    if(!visible)return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function refresh(){
      try{
        const result=await api(route);
        if(active){setOutput(result);disconnect(false);}
      }catch{if(active)disconnect(true);}
      finally{if(active)timer=setTimeout(refresh,1000);}
    }
    refresh();
    return ()=>{active=false;clearTimeout(timer);};
  },[visible,route]);
  useEffect(()=>{
    if(follow.current&&log.current)log.current.scrollTop=log.current.scrollHeight;
  },[output?.log,visible]);
  if(!visible)return null;
  const locked=!enabled||!output?.running||offline;
  async function submit(){
    if(locked||sending||!line.trim())return;
    send(true);warn("");
    try{
      await api(route,{line});
      if(history.current[0]!==line)history.current=[line,...history.current].slice(0,50);
      cursor.current=-1;draft.current="";edit("");follow.current=true;
    }catch(e){warn(e instanceof Error?e.message:"Befehl konnte nicht gesendet werden.");}
    finally{send(false);}
  }
  return <div className="console">
    <pre ref={log} role="log" aria-label="Live-Ausgabe" aria-live="off" tabIndex={0}
      onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<32;}}>
      {output?.log||"Noch keine Ausgabe."}
    </pre>
    <form onSubmit={e=>{e.preventDefault();void submit();}}>
      <input aria-label="Serverbefehl" disabled={locked} readOnly={sending} value={line} autoComplete="off" spellCheck={false}
        placeholder={locked?"Konsole nicht verfügbar":"Befehl eingeben, z. B. list"}
        onChange={e=>{edit(e.target.value);cursor.current=-1;}}
        onKeyDown={e=>{
          if(sending||!["ArrowUp","ArrowDown"].includes(e.key))return;
          e.preventDefault();
          if(cursor.current===-1)draft.current=line;
          cursor.current=Math.max(-1,Math.min(history.current.length-1,cursor.current+(e.key==="ArrowUp"?1:-1)));
          edit(history.current[cursor.current]??draft.current);
        }}/>
      <button aria-label="Befehl senden" title="Senden (Enter)" disabled={locked||sending||!line.trim()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3l18 9-18 9 3-9-3-9zm3 9h15"/>
        </svg>
      </button>
    </form>
    <p>{offline?"Verbindung unterbrochen. Versuche erneut …":!enabled?"Server starten, um Befehle zu senden.":"Spielkonsole · Enter zum Senden · ↑ ↓ für den Verlauf"}</p>
    {error&&<p role="alert">{error}</p>}
  </div>;
}
