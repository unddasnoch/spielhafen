import {useEffect,useRef,useState,type ReactNode} from "react";

export type ConfirmTone="danger"|"kick"|"primary"|"warning";
export type ConfirmOptions={
  title:string;
  message:ReactNode;
  detail?:ReactNode;
  reasonLabel?:string;
  reason?:string;
  confirmLabel?:string;
  cancelLabel?:string;
  tone?:ConfirmTone;
  icon?:string;
};
type ConfirmRequest=ConfirmOptions&{resolve:(ok:boolean)=>void};
type ConfirmEventDetail=ConfirmOptions&{resolve:(ok:boolean)=>void};

/** Öffnet einen seiteninternen Bestätigungsdialog und liefert true/false zurück. */
export function confirmDialog(options:ConfirmOptions):Promise<boolean>{
  return new Promise(resolve=>{
    window.dispatchEvent(new CustomEvent<ConfirmEventDetail>("panel-confirm",{detail:{...options,resolve}}));
  });
}

const DEFAULT_ICON:Record<ConfirmTone,string>={danger:"!",kick:"↩",warning:"!",primary:"?"};

export function ConfirmHost(){
  const [active,setActive]=useState<ConfirmRequest>();
  const activeRef=useRef<ConfirmRequest|undefined>(undefined);
  activeRef.current=active;
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const receive=(event:Event)=>{
      const detail=(event as CustomEvent<ConfirmEventDetail>).detail;
      if(!detail?.resolve)return;
      activeRef.current?.resolve(false);
      setActive({...detail});
    };
    window.addEventListener("panel-confirm",receive as EventListener);
    return ()=>window.removeEventListener("panel-confirm",receive as EventListener);
  },[]);
  useEffect(()=>{
    const el=dialog.current;
    if(!el)return;
    if(active&&!el.open)el.showModal();
    else if(!active&&el.open)el.close();
  },[active]);
  function finish(ok:boolean){
    const current=activeRef.current;
    setActive(undefined);
    current?.resolve(ok);
  }
  const tone=active?.tone??"primary";
  return <dialog ref={dialog} className={`confirm-dialog action-confirm tone-${tone}`} aria-labelledby="action-confirm-title" onCancel={event=>{event.preventDefault();finish(false);}}
    onClick={event=>{
      if(event.target!==event.currentTarget)return;
      const rect=event.currentTarget.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)finish(false);
    }}>
    {active&&<>
      <div className="confirm-head">
        <span className="confirm-icon" aria-hidden="true">{active.icon??DEFAULT_ICON[tone]}</span>
        <div><small>BESTÄTIGUNG</small><h2 id="action-confirm-title">{active.title}</h2></div>
      </div>
      <div className="confirm-message">{active.message}</div>
      {active.reason!==undefined&&<div className="confirm-reason"><small>{active.reasonLabel??"Grund"}</small><p>{active.reason}</p></div>}
      {active.detail&&<div className="confirm-detail">{active.detail}</div>}
      <div className="confirm-actions">
        <button type="button" className="quiet" autoFocus onClick={()=>finish(false)}>{active.cancelLabel??"Abbrechen"}</button>
        <button type="button" className={tone==="danger"?"danger":tone==="kick"?"moderation-kick":""} onClick={()=>finish(true)}>{active.confirmLabel??"Bestätigen"}</button>
      </div>
    </>}
  </dialog>;
}
