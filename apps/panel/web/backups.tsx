import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import type {Server} from "./server.tsx";

type Summary={name:string;at:number;reason:"manual"|"scheduled"|"upgrade";version:string;build:number};
type Overview={policy:{hours:number;keep:number;due:number;error?:string};backups:Summary[]};
const labels={manual:"Manuell",scheduled:"Zeitplan",upgrade:"Vor Upgrade"};
import {english,locale} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";
const date=(t:number)=>new Date(t).toLocaleString(locale);
export function Backups({i,busy,run,reload}:{i:Server;busy:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;reload:()=>Promise<unknown>}){
  const path=i.owner+"/backups";
  const [state,set]=useState<Overview>();
  const [note,notify]=useState("");
  const [hours,interval]=useState(0);
  const [keep,limit]=useState(5);
  useEffect(()=>{
    let active=true;
    const get=async(first=false)=>{
      try{
        const result:Overview=await api(path);
        if(!active)return;
        set(result);
        if(first){interval(result.policy.hours);limit(result.policy.keep);}
      }catch{if(active)notify("Sicherungen konnten nicht geladen werden.");}
    };
    get(true);
    const timer=setInterval(()=>get(),10000);
    return ()=>{active=false;clearInterval(timer);};
  },[path]);
  async function send(action:string,name?:string){
    if(action==="schedule"&&state&&keep<state.backups.length){
      const ok=await confirmDialog({
        tone:"danger",title:english?"Delete old backups?":"Alte Sicherungen löschen?",
        message:english?"The oldest excess backups will be deleted permanently.":"Die ältesten überzähligen Sicherungen werden jetzt endgültig gelöscht.",
        detail:english?"The newest backups within the new limit are kept.":"Die neuesten Sicherungen innerhalb des neuen Limits bleiben erhalten.",
        confirmLabel:english?"Delete backups":"Sicherungen löschen",cancelLabel:english?"Cancel":"Abbrechen"
      });
      if(!ok)return;
    }
    if(action==="clone"){
      const ok=await confirmDialog({
        tone:"primary",title:english?"Copy backup to new server?":"Sicherung in neuen Server kopieren?",
        message:english?"Copy the complete backup, including the world, to a new stopped server?":"Die vollständige Sicherung einschließlich Welt in einen neuen, gestoppten Server kopieren?",
        detail:english?"The original server and its files stay unchanged.":"Der ursprüngliche Server und seine Dateien bleiben unverändert.",
        confirmLabel:english?"Copy backup":"Sicherung kopieren",cancelLabel:english?"Cancel":"Abbrechen"
      });
      if(!ok)return;
    }
    run(async()=>{
      notify("");
      await api(path,action==="schedule"?{action,hours,keep}:{action,name});
      set(await api(path));await reload();
      notify(action==="manual"?"Sicherung geprüft und gespeichert.":action==="clone"?"Kopie in der Serverliste angelegt.":action==="rollback"?"Version und server.properties zurückgesetzt. Die Welt ist unverändert.":"Zeitplan gespeichert.");
    });
  }
  return <>
    <h3>Sicherungen</h3>
    <p>Die vollständige Kopie liegt in einem eigenen Docker-Volume auf diesem Rechner. Laufende Server werden zum Sichern kurz gestoppt und anschließend wieder gestartet. Dabei werden Spieler getrennt.</p>
    <fieldset disabled={busy||!state} className="settings">
      <button onClick={()=>void send("manual")}>Jetzt sichern</button>
      <form onSubmit={e=>{e.preventDefault();void send("schedule");}}>
        <div className="grid">
          <label>Intervall in Stunden (0 = aus)<input required type="number" min={0} max={720} value={hours} onChange={e=>interval(+e.target.value)}/></label>
          <label>Maximale Anzahl<input required type="number" min={1} max={100} value={keep||""} onChange={e=>limit(+e.target.value)}/></label>
        </div>
        <p>Das Limit umfasst auch manuelle und Upgrade-Sicherungen. Die ältesten werden zuerst entfernt.</p>
        <button className={state&&keep<state.backups.length?"danger":"quiet"}>Zeitplan speichern</button>
      </form>
      <p>{state?.policy.due?`Nächste Sicherung: ${date(state.policy.due)}`:"Zeitplan ausgeschaltet"}</p>
      {state?.policy.error&&<p role="alert">{state.policy.error}</p>}
      <p role="status">{note}</p>
      <h3>Verlauf · {state?.backups.length??0}</h3>
      <p>Rollback ersetzt beim gestoppten Server die Serverdatei und server.properties. Für die vollständige Welt und Loader-Dateien eine separate Kopie anlegen.</p>
      {state?.backups.map(b=><div key={b.name} className="backup">
        <strong>{labels[b.reason]} · {date(b.at)}</strong>
        <p>Minecraft {b.version}{b.build?` · Build ${b.build}`:""}</p>
        {!i.release.pack&&<button className="danger" disabled={i.status!=="Gestoppt"} onClick={()=>void send("rollback",b.name)}>Rollback</button>}{" "}
        <button className="quiet" onClick={()=>void send("clone",b.name)}>Als neuen Server kopieren</button>
      </div>)}
    </fieldset>
  </>;
}
