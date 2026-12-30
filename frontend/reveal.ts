// The caller passes a dedicated, initially empty text node. Never use a draft,
// persistent state, URL, clipboard or browser storage for this value.
export function showOnce(node:HTMLElement,value:string){
  const until=Date.now()+20000;
  const hide=()=>{
    node.textContent="";
    clearTimeout(timer);
    document.removeEventListener("visibilitychange",hide);
    window.removeEventListener("pagehide",hide);
    window.removeEventListener("blur",hide);
  };
  const timer=window.setTimeout(hide,Math.max(0,until-Date.now()));
  if(document.visibilityState==="visible")node.textContent=value;
  document.addEventListener("visibilitychange",hide);
  window.addEventListener("pagehide",hide);
  window.addEventListener("blur",hide);
  return hide;
}
