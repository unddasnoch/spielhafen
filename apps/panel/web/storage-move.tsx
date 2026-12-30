import {useEffect,useState} from "react";
import {ActionBar,StatusBox} from "./ui.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";
import {api} from "./main.tsx";

const t=(de:string,en:string)=>english?en:de;
type State={enabled:boolean;phase?:string;busy:boolean;progress?:string};
type Plan={id:string;running:boolean;bytes:number;count:number;free:number;required:number;ready:boolean};
const mb=(bytes:number)=>`${Math.ceil(bytes/1048576)} MiB`;
export function StorageMove({path,locked}:{path:string;locked:boolean}){
  const [state,set]=useState<State>(),[plan,show]=useState<Plan>(),[busy,wait]=useState(false),[error,fail]=useState("");
  useEffect(()=>{
    let active=true;
    const refresh=()=>api(path).then(v=>{if(active)set(v);}).catch(()=>{if(active)fail(t("Status erneut laden.","Reload status."));});
    void refresh();
    const timer=setInterval(()=>{if(busy||state?.busy)void refresh();},2000);
    return ()=>{active=false;clearInterval(timer);};
  },[path,busy,state?.busy]);
  const review=state?.phase==="review",interrupted=["staged","copying"].includes(state?.phase??"");
  const disabled=busy||locked||state?.busy;
  async function act(action:string,label:string){
    if(action!=="plan"&&!await confirmDialog({tone:"warning",title:label,
      message:action==="rollback"?t("Änderungen bleiben separat in der Kopie. Das Original wird wieder aktiv.","Changes remain in the separate copy. The original becomes active."):
        action==="confirm"?t("Damit endet die direkte Rückkehr. Das Original bleibt erhalten.","This ends one-click rollback. The original is retained."):
        t("Laufende Spiele werden auf diesem Server unterbrochen. Nur das Spielvolume wird übertragen. Externe Datenbanken bleiben unverändert.","This interrupts play on this server. Only the game volume moves. External databases stay unchanged."),
      detail:t("Das Panel behält das Original und die angelegten Kopien.","The panel keeps the original and copies."),
      confirmLabel:label,cancelLabel:t("Abbrechen","Cancel")}))return;
    wait(true);fail("");
    try{
      const result=await api(path,{action,id:plan?.id});
      show(action==="plan"?result:undefined);
    }catch(e){show(undefined);fail(e instanceof Error?e.message:t("Erneut prüfen.","Check again."));}
    finally{try{set(await api(path));}catch{fail(t("Status erneut laden.","Reload status."));}wait(false);}
  }
  const button=(action:string,label:string,quiet=false)=><button className={quiet?"quiet":undefined} disabled={disabled} onClick={()=>void act(action,label)}>{label}</button>;
  if(!state?.enabled&&!state?.phase&&!error)return null;
  return <section className="setup-block">
    <h3>{t("Serverspeicher","Server storage")}</h3>
    {error&&<StatusBox tone="bad" title={t("Speicher prüfen","Check storage")}>{error}</StatusBox>}
    {disabled?<StatusBox tone="neutral" title={t("Vorgang läuft. Bitte warten.","Operation in progress. Please wait.")}>{!english&&state?.progress}</StatusBox>:
    state?.phase==="confirmed"?<StatusBox tone="good" title={t("Speicherwechsel bestätigt","Storage switch confirmed")}/>:
    review?<><StatusBox tone="warning" title={t("Kopie aktiv","Copy active")}>{t("Prüfe Welt und Logs vor der Bestätigung. Behalte den ursprünglichen Startzustand bei. Ändere bis dahin keine Servereinstellungen.","Check the world and logs before confirming. Keep the original running state and avoid changing settings.")}</StatusBox>
      <ActionBar>{button("confirm",t("Kopie behalten","Keep copy"))}{button("rollback",t("Zurück zum Original","Return to original"),true)}</ActionBar></>:
    interrupted?<ActionBar>{button("recover",t("Abbruch prüfen und Original verwenden","Check interruption and use original"))}</ActionBar>:
    <>
      <StatusBox tone={plan&&!plan.ready?"bad":"neutral"} title={state?.phase==="reverted"?t("Original wieder aktiv","Original restored"):t("Freiwilliger Speicherwechsel","Optional storage switch")}>
        {plan?`${plan.count} ${t("Einträge","entries")} · ${mb(plan.bytes)} · ${mb(plan.required)} ${t("benötigt","required")} · ${mb(plan.free)} ${t("frei","free")}`:
          t("Prüfe Platz für Sicherung und Kopie. Erst der Wechsel unterbricht ein laufendes Spiel.","Check space for backup and copy. Switching interrupts a running game.")}
        {plan&&!plan.ready&&t(" Bitte Speicher freigeben."," Free up storage.")}
      </StatusBox>
      <ActionBar>{plan?.ready?button("move",t("Speicher wechseln","Switch storage")):button("plan",t("Speicher prüfen","Check storage"))}</ActionBar>
    </>}
  </section>;
}
