import {useEffect,useState} from "react";

type ToastItem={id:number;message:string;tone:"success"|"error"};
export function toast(message:string,tone:"success"|"error"="success"){
  window.dispatchEvent(new CustomEvent("panel-toast",{detail:{message,tone}}));
}
export function Toaster(){
  const [items,set]=useState<ToastItem[]>([]);
  useEffect(()=>{
    function receive(event:Event){
      const detail=(event as CustomEvent<{message:string;tone:"success"|"error"}>).detail;
      if(!detail?.message)return;
      const id=Date.now()+Math.random();
      set(prev=>[...prev.slice(-3),{id,...detail}]);
      window.setTimeout(()=>set(prev=>prev.filter(item=>item.id!==id)),3800);
    }
    window.addEventListener("panel-toast",receive);
    return ()=>window.removeEventListener("panel-toast",receive);
  },[]);
  if(!items.length)return null;
  return <div className="toast-stack" aria-live="polite" aria-atomic="false">
    {items.map(item=><div key={item.id} className={`toast ${item.tone}`} role="status">
      <span aria-hidden="true" className="toast-icon">{item.tone==="success"?"✓":"!"}</span>
      <span>{item.message}</span>
    </div>)}
  </div>;
}
