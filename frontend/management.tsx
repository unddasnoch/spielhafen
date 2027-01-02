/** @jsxImportSource react */
import {useEffect,useState} from "react";
import {games} from "./games.ts";
import type {ServerSnapshot} from "./server-cards.tsx";

type Details={
 limits?:{cpuCores:number|null;memoryMiB:number|null;autoRestart:boolean};
 log?:string;entries?:{name:string;enabled?:boolean;path?:string;type?:string}[];canToggle?:boolean;players?:{name:string;id:string}[];
 path?:string;text?:string;hash?:string;editable?:boolean;
 tasks?:{id:string;label:string;enabled:boolean;nextRun:number|null;schedule:{type:string;minutes?:number;time?:string;days?:number[];at?:number}}[];
canAddId?:boolean;
 backups?:{id:string;at:number}[];configs?:{path:string;hash:string;values:Record<string,string>;options:{type:string;key:string[];label:{de:string;en?:string}}[]}[];
};
export function Management({s,tab,en,state}:{s:ServerSnapshot;tab:string;en:boolean;state:string}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [busy,wait]=useState(false),[info,set]=useState<Details>(),[msg,say]=useState("");
 const [scheduleType,setScheduleType]=useState("once"),[taskAction,setTaskAction]=useState("start");
 const weekdays=en?["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]:["So","Mo","Di","Mi","Do","Fr","Sa"];
 const describe=(schedule:{type:string;minutes?:number;time?:string;days?:number[];at?:number})=>
  schedule.type==="interval"?t(`Alle ${schedule.minutes} Minuten`,`Every ${schedule.minutes} minutes`):
  schedule.type==="daily"?`${schedule.time} · ${(schedule.days??[]).map(day=>weekdays[day]).join(", ")}`:
  new Date(schedule.at??0).toLocaleString(en?"en-US":"de-DE");
 const section=({console:"logs",settings:"config",backup:"backups",players:"players",files:"files",mods:"mods",schedules:"automation"} as Record<string,string>)[tab];
 const target={game:s.game,id:s.id};
 async function run(action?:Record<string,unknown>){
  if(busy)return;
  wait(true);say("");
  try{
   if(action?.operation==="file"||action?.operation==="directory"){set(await games({...target,...action}));return}
   if(action)await games({...target,...action});
   if(section)set(await games({...target,operation:"details",section}));
   if(action)say(t("Auftrag abgeschlossen. Die Anzeige aktualisiert sich automatisch.","Action completed. Status will refresh automatically."));
  }catch{say(t("Aktion nicht verfügbar. Prüfe Spielunterstützung und Serverzustand.","Action unavailable. Check game support and server state."))}
  finally{wait(false)}
 }
 useEffect(()=>{if(section)void run()},[]);
 if(tab!=="overview"&&!section)return null;
 return <section className="game-actions">
  <div className="tools">{tab==="overview"?["start","stop","restart"].map((action,i)=>
   <button key={action} disabled={busy||state!==(i?"running":"stopped")} onClick={()=>void run({operation:"control",action})}>{(en?["Start","Stop","Restart"]:["Starten","Stoppen","Neustart"])[i]}</button>):
   <button disabled={busy} onClick={()=>void run()}>{t("Aktualisieren","Refresh")}</button>}
   {tab==="backup"&&<button disabled={busy||state!=="stopped"} onClick={()=>void run({operation:"backup"})}>{t("Sicherung erstellen","Create backup")}</button>}
  </div>
  {["backup","settings"].includes(tab)&&state!=="stopped"&&<p>{t("Für Änderungen zuerst den Server stoppen.","Stop the server before making changes.")}</p>}
  <p role="status">{busy?t("Bitte warten …","Please wait…"):msg}</p>
  {info?.log!==undefined&&<><pre>{info.log}</pre><form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;void run({operation:"console",line:new FormData(f).get("line")});f.reset()}}>
   <label>{t("Spielbefehl","Game command")}<input name="line" autoComplete="off" required maxLength={2048}/></label>
   <button disabled={busy||state!=="running"}>{t("Senden","Send")}</button></form></>}
  {tab==="overview"&&<button disabled={busy||state!=="stopped"} onClick={()=>{if(confirm(t("Spielserver aktualisieren? Sichere vorher deine Daten.","Update game server? Back up your data first.")))void run({operation:"upgrade"})}}>{t("Spielserver aktualisieren","Update game server")}</button>}
  {tab==="schedules"&&<>
   <form onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    const schedule=scheduleType==="once"?{type:"once" as const,at:new Date(String(f.get("at"))).getTime()}:
     scheduleType==="interval"?{type:"interval" as const,minutes:Number(f.get("minutes"))}:
     {type:"daily" as const,time:String(f.get("time")),days:f.getAll("days").map(Number)};
    const action=String(f.get("action"));
    void run({operation:"schedule",schedule,action,command:action==="command"?String(f.get("command")??""):undefined});
   }}>
    <label>{t("Zeitplan","Schedule")}<select value={scheduleType} onChange={e=>setScheduleType(e.target.value)}>
     <option value="once">{t("Einmalig","Once")}</option><option value="interval">{t("Intervall","Interval")}</option><option value="daily">{t("Täglich / wöchentlich","Daily / weekly")}</option>
    </select></label>
    {scheduleType==="once"&&<label>{t("Zeitpunkt · Ortszeit","Time · local")}<input type="datetime-local" name="at" required/></label>}
    {scheduleType==="interval"&&<label>{t("Alle … Minuten","Every … minutes")}<input type="number" name="minutes" min={1} max={10080} defaultValue={60} required/></label>}
    {scheduleType==="daily"&&<><label>{t("Uhrzeit","Time")}<input type="time" name="time" required/></label>
     <fieldset><legend>{t("Wochentage","Weekdays")}</legend>{weekdays.map((name,day)=>
      <label key={name}><input type="checkbox" name="days" value={day} defaultChecked/>{name}</label>)}</fieldset></>}
    <label>{t("Aktion","Action")}<select name="action" value={taskAction} onChange={e=>setTaskAction(e.target.value)}>
     <option value="start">Start</option><option value="stop">Stop</option><option value="restart">{t("Neustart","Restart")}</option><option value="command">{t("Konsolenbefehl","Console command")}</option>
    </select></label>
    {taskAction==="command"&&<label>{t("Befehl","Command")}<input name="command" required maxLength={2048} autoComplete="off"/></label>}
    <button disabled={busy}>{t("Planen","Schedule")}</button>
   </form>
  </>}
  {info?.tasks?.map(task=><div className="tools" key={task.id}>
   <span>{task.label} · {describe(task.schedule)} · {task.nextRun?new Date(task.nextRun).toLocaleString(en?"en-US":"de-DE"):"—"}{!task.enabled&&` · ${t("pausiert","paused")}`}</span>
   <button disabled={busy} onClick={()=>void run({operation:"task",task:task.id,action:task.enabled?"disable":"enable"})}>{task.enabled?t("Pausieren","Pause"):t("Aktivieren","Enable")}</button>
   <button disabled={busy||state==="unknown"} onClick={()=>void run({operation:"task",task:task.id,action:"run"})}>{t("Jetzt ausführen","Run now")}</button>
   <button disabled={busy} onClick={()=>void run({operation:"task",task:task.id,action:"delete"})}>{t("Entfernen","Remove")}</button>
  </div>)}
  {tab==="files"&&info?.path&&<p><button disabled={busy} onClick={()=>void run({operation:"directory",path:info.path!.split("/").slice(0,-1).join("/")})}>↑</button> {info.path}</p>}
  {info?.text!==undefined&&<form key={info.hash} onSubmit={e=>{e.preventDefault();void run({operation:"write",path:info.path,hash:info.hash,text:new FormData(e.currentTarget).get("text")})}}>
   <textarea name="text" aria-label={info.path} rows={15} readOnly={!info.editable} defaultValue={info.text}/>
   {info.editable&&<button disabled={busy||state!=="stopped"}>{t("Datei speichern","Save file")}</button>}
  </form>}
  {info?.entries?.map(item=><p key={item.name}>{tab==="files"?<button disabled={busy} onClick={()=>void run({operation:item.type==="directory"?"directory":"file",path:item.path})}>{item.name}{item.type==="directory"?"/":""}</button>:item.name} {info.canToggle&&typeof item.enabled==="boolean"&&<button disabled={busy||state!=="stopped"} onClick={()=>void run({operation:"toggle",name:item.name,enabled:!item.enabled})}>{item.enabled?t("Deaktivieren","Disable"):t("Aktivieren","Enable")}</button>} {tab==="mods"&&<button disabled={busy||state!=="stopped"} onClick={()=>{
    if(confirm(t(`${item.name} entfernen?`,`Remove ${item.name}?`)))void run({operation:"modRemove",name:item.name});
   }}>{t("Entfernen","Remove")}</button>}</p>)}
  {tab==="mods"&&info?.canAddId&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run({operation:"modId",modId:String(f.get("modId")??"").trim()});}}>
   <fieldset disabled={busy||state!=="stopped"}><label>{t("Mod-ID","Mod ID")}<input name="modId" required inputMode="numeric" pattern="[1-9][0-9]{0,11}" maxLength={12} autoComplete="off"/></label>
   <button>{t("Hinzufügen","Add")}</button></fieldset></form>}
  {info?.backups?.map(item=><p key={item.id}>{new Date(item.at).toLocaleString(en?"en":"de")} <button disabled={busy||state!=="stopped"} onClick={()=>{
    if(confirm(t("Aktuellen Stand sichern und danach mit dieser Sicherung überschreiben?","Back up current data and then replace it with this backup?")))void run({operation:"restore",backup:item.id});
  }}>{t("Wiederherstellen","Restore")}</button></p>)}
  {info?.players?.map(p=><div className="tools" key={p.id}>{p.name}
    {["kick","ban"].map(action=><button key={action} disabled={busy||state!=="running"} onClick={()=>{if(confirm(`${action}: ${p.name}?`))void run({operation:"player",player:p.id,action})}}>{action}</button>)}
  </div>)}
  {info?.limits&&<form key={JSON.stringify(info.limits)} onSubmit={e=>{
   e.preventDefault();const fields=new FormData(e.currentTarget);
   void run({operation:"resources",cpuCores:Number(fields.get("cpu"))||null,memoryMiB:Number(fields.get("ram"))||null,autoRestart:fields.has("restart")});
  }}><fieldset className="fields" disabled={busy||state!=="stopped"}>
   <label>CPU<input name="cpu" type="number" min=".1" step=".01" max="256" required={info.limits.cpuCores!==null} defaultValue={info.limits.cpuCores??""}/></label>
   <label>RAM (MiB)<input name="ram" type="number" min="128" max="1048576" readOnly={["minecraft","hytale","project-zomboid"].includes(s.game)} required={info.limits.memoryMiB!==null} defaultValue={info.limits.memoryMiB??""}/></label>
   <label><input type="checkbox" name="restart" defaultChecked={info.limits.autoRestart}/>{t("Automatischer Neustart","Automatic restart")}</label>
   <button>{t("Ressourcen speichern","Save resources")}</button>
  </fieldset></form>}
  {info?.configs?.map(c=><form key={c.path+c.hash} onSubmit={e=>{
   e.preventDefault();const changes=Object.fromEntries([...new FormData(e.currentTarget)].filter(([k,v])=>v!==(c.values[k]??"")));
   if(Object.keys(changes).length)void run({operation:"config",hash:c.hash,path:c.path,changes});
  }}><h4>{c.path}</h4><fieldset disabled={busy||state!=="stopped"} className="fields">{c.options.filter(o=>o.type!=="password").map(o=>{
    const key=o.key.join(".");
    return <label key={key}>{en?o.label.en??key:o.label.de}<input name={key} defaultValue={c.values[key]??""}/></label>
   })}<button>{t("Speichern","Save")}</button></fieldset></form>)}
 </section>
}
