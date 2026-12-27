import {useEffect,useId,useRef,useState} from "react";
import {api} from "./main.tsx";

export type CommandInfo={name:string;usage:string;description:string;danger?:boolean};
type ConsoleState={running:boolean;log:string;console?:{supported:boolean;reason?:string;hint?:string;commands:CommandInfo[]}};

function completionFor(usage:string){
  const parts:string[]=[];
  for(const token of usage.trim().split(/\s+/)){
    if(/[<\[|]/.test(token))break;
    parts.push(token);
  }
  return parts.join(" ")+" ";
}

export function ConsoleInput({commands=[],disabled,sending,placeholder,label,onSend}:{
  commands?:CommandInfo[];disabled:boolean;sending:boolean;placeholder:string;label:string;
  onSend:(line:string)=>Promise<boolean>;
}){
  const [line,edit]=useState(""),[active,setActive]=useState(-1),[dismissed,setDismissed]=useState(false);
  const history=useRef<string[]>([]),cursor=useRef(-1),draft=useRef("");
  const input=useRef<HTMLInputElement>(null);
  const listId=useId();
  const typed=line.trimStart();
  const query=typed.replace(/^\//,"").toLowerCase();
  const word=query&&!/\s/.test(query);
  const suggestions=!disabled&&!sending&&!dismissed&&word
    ? commands.filter(command=>{
      const name=command.name.replace(/^\//,"").toLowerCase();
      const usage=command.usage.replace(/^\//,"").toLowerCase();
      return name.startsWith(query)||usage.startsWith(query);
    }).slice(0,8)
    : [];
  const visible=active>=suggestions.length?-1:active;
  useEffect(()=>{setActive(-1);},[line]);
  function choose(command:CommandInfo){
    edit(completionFor(command.usage));
    setDismissed(true);cursor.current=-1;setActive(-1);
    requestAnimationFrame(()=>input.current?.focus());
  }
  async function submit(){
    if(disabled||sending||!line.trim())return;
    const value=line;
    const sent=await onSend(value);
    if(sent){
      if(history.current[0]!==value.trim())history.current=[value.trim(),...history.current].slice(0,50);
      cursor.current=-1;draft.current="";edit("");setDismissed(false);setActive(-1);
    }
  }
  return <form className="console-input-form" onSubmit={event=>{event.preventDefault();void submit();}}>
    <div className="console-input-wrap">
      {suggestions.length>0&&<div className="command-suggestions" id={listId} role="listbox" aria-label="Befehlsvorschläge">
        {suggestions.map((command,index)=><button type="button" role="option" aria-selected={visible===index} id={`${listId}-${index}`} key={`${command.usage}-${index}`}
          className={`command-suggestion${visible===index?" is-active":""}${command.danger?" is-danger":""}`} onMouseDown={event=>{event.preventDefault();choose(command);}}>
          <code>{command.usage}</code><span>{command.description}</span>
        </button>)}
      </div>}
      <input ref={input} aria-label={label} aria-autocomplete="list" aria-expanded={suggestions.length>0} aria-controls={suggestions.length?listId:undefined}
        aria-activedescendant={visible>=0?`${listId}-${visible}`:undefined}
        disabled={disabled} readOnly={sending} value={line} autoComplete="off" spellCheck={false} maxLength={2048}
        placeholder={placeholder}
        onChange={event=>{edit(event.target.value);setDismissed(false);cursor.current=-1;}}
        onKeyDown={event=>{
          if(event.key==="Escape"&&suggestions.length){event.preventDefault();setDismissed(true);setActive(-1);return;}
          if(suggestions.length&&(event.key==="ArrowDown"||event.key==="ArrowUp")){
            event.preventDefault();
            const next=visible+(event.key==="ArrowDown"?1:-1);
            setActive(next<0?suggestions.length-1:next>=suggestions.length?0:next);return;
          }
          if(suggestions.length&&event.key==="Tab"){
            event.preventDefault();choose(suggestions[visible>=0?visible:0]);return;
          }
          if(suggestions.length&&event.key==="Enter"&&visible>=0){
            event.preventDefault();choose(suggestions[visible]);return;
          }
          if(sending||event.key!=="ArrowUp"&&event.key!=="ArrowDown"||suggestions.length)return;
          event.preventDefault();
          if(cursor.current===-1)draft.current=line;
          cursor.current=Math.max(-1,Math.min(history.current.length-1,cursor.current+(event.key==="ArrowUp"?1:-1)));
          edit(history.current[cursor.current]??draft.current);
        }}/>
      <button aria-label="Befehl senden" title="Senden (Enter)" disabled={disabled||sending||!line.trim()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3l18 9-18 9 3-9-3-9zm3 9h15"/>
        </svg>
      </button>
    </div>
  </form>;
}

export function GameConsole({owner,enabled,visible}:{owner:string;enabled:boolean;visible:boolean}){
  const [output,setOutput]=useState<ConsoleState>();
  const [error,warn]=useState("");
  const [offline,disconnect]=useState(false);
  const [sending,send]=useState(false);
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
  const commands=output?.console?.commands??[];
  return <div className="console">
    <pre ref={log} role="log" aria-label="Live-Ausgabe" aria-live="off" tabIndex={0}
      onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<32;}}>
      {output?.log||"Noch keine Ausgabe."}
    </pre>
    <ConsoleInput key={route} commands={commands} disabled={locked} sending={sending} label="Serverbefehl"
      placeholder={locked?"Konsole nicht verfügbar":"Befehl eingeben, z. B. list"} onSend={async line=>{
        if(locked||sending||!line.trim())return false;
        send(true);warn("");
        try{
          await api(route,{line});
          follow.current=true;return true;
        }catch(e){warn(e instanceof Error?e.message:"Befehl konnte nicht gesendet werden.");return false;}
        finally{send(false);}
      }}/>
    <p>{offline?"Verbindung unterbrochen. Versuche erneut …":!enabled?"Server starten, um Befehle zu senden.":"Spielkonsole · Tab vervollständigt Befehle · ↑/↓ für den Verlauf"}</p>
    {error&&<p role="alert">{error}</p>}
  </div>;
}
