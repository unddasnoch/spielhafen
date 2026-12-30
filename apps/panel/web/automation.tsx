import {Switch} from "./ui.tsx";
import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {ActionBar,EmptyState,InfoTile,SettingCard,TabHeader} from "./ui.tsx";
import {toast} from "./toast.tsx";

type Action="start"|"stop"|"restart"|"command";
type TaskStep={action:Action;command?:string;waitSeconds?:number};
type TaskSchedule={type:"interval";minutes:number}|{type:"daily";time:string;days:number[]}|{type:"once";at:number};
type TaskRun={at:number;ok:boolean;error?:string;durationMs?:number};
type Task={id:string;kind:string;owner:string;label:string;enabled:boolean;schedule:TaskSchedule;steps:TaskStep[];nextRun:number|null;createdAt:number;lastRun?:TaskRun};
type ConsoleInfo={supported:boolean;reason?:string;hint?:string};
type Props={kind:string;owner:string;locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>};

const actionLabels:Record<Action,string>={command:"Konsolenbefehl senden",start:"Server starten",stop:"Server stoppen",restart:"Server neu starten"};
const weekdays=[{day:1,label:"Mo"},{day:2,label:"Di"},{day:3,label:"Mi"},{day:4,label:"Do"},{day:5,label:"Fr"},{day:6,label:"Sa"},{day:0,label:"So"}] as const;
const MAX_STEPS=8;
const pad=(value:number)=>String(value).padStart(2,"0");
import {english,locale} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";
const dateTime=(value:number)=>new Date(value).toLocaleString(locale,{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
function toLocalInput(value:number){
  const d=new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function scheduleText(schedule:TaskSchedule){
  if(schedule.type==="interval"){
    if(schedule.minutes%1440===0)return `Alle ${schedule.minutes/1440} ${schedule.minutes===1440?"Tag":"Tage"}`;
    if(schedule.minutes%60===0)return `Alle ${schedule.minutes/60} ${schedule.minutes===60?"Stunde":"Stunden"}`;
    return `Alle ${schedule.minutes} ${schedule.minutes===1?"Minute":"Minuten"}`;
  }
  if(schedule.type==="once")return `Einmalig am ${dateTime(schedule.at)}`;
  const days=weekdays.filter(item=>schedule.days.includes(item.day)).map(item=>item.label);
  const all=days.length===7;
  return `${all?"Täglich":`${days.join(", ")}`} um ${schedule.time} Uhr`;
}
function stepText(step:TaskStep){
  const label=step.action==="command"?`Konsolenbefehl „${step.command??""}“`:actionLabels[step.action];
  return step.waitSeconds?`${label}, danach ${step.waitSeconds} s warten`:label;
}

type StepDraft={action:Action;command:string;waitSeconds:string};
type Draft={id?:string;label:string;scheduleType:"interval"|"daily"|"once";intervalValue:string;intervalUnit:"minutes"|"hours";time:string;days:number[];onceAt:string;enabled:boolean;steps:StepDraft[]};
function emptyDraft():Draft{
  const soon=Date.now()+60*60*1000;
  return {label:"",scheduleType:"interval",intervalValue:"60",intervalUnit:"minutes",time:"04:00",days:[1,2,3,4,5,6,0],onceAt:toLocalInput(soon),
    enabled:true,steps:[{action:"restart",command:"",waitSeconds:"0"}]};
}
function draftFromTask(task:Task):Draft{
  const schedule=task.schedule;
  const base=emptyDraft();
  return {
    id:task.id,label:task.label,enabled:task.enabled,
    scheduleType:schedule.type,
    intervalValue:schedule.type==="interval"?String(schedule.minutes):"60",
    intervalUnit:"minutes",
    time:schedule.type==="daily"?schedule.time:"04:00",
    days:schedule.type==="daily"?[...schedule.days]:[1,2,3,4,5,6,0],
    onceAt:schedule.type==="once"?toLocalInput(schedule.at):base.onceAt,
    steps:task.steps.map(step=>({action:step.action,command:step.command??"",waitSeconds:String(step.waitSeconds??0)}))
  };
}

export function AutomationTab({kind,owner,locked,run}:Props){
  const [tasks,setTasks]=useState<Task[]|undefined>();
  const [consoleInfo,setConsoleInfo]=useState<ConsoleInfo>({supported:false});
  const [error,setError]=useState("");
  const [draft,setDraft]=useState<Draft|undefined>();
  const [formError,setFormError]=useState("");
  const [busyId,setBusyId]=useState("");
  const route=`my-servers/${kind}/${owner}/automation`;
  async function refresh(){
    try{
      const result=await api(route);
      setTasks(result.tasks);setConsoleInfo(result.console??{supported:false});
    }catch(e){setError(e instanceof Error?e.message:"Aktionen konnten nicht geladen werden.");}
  }
  useEffect(()=>{void refresh();},[kind,owner]);
  useEffect(()=>{
    if(draft)return;
    const timer=setInterval(()=>{api(route).then(result=>{setTasks(result.tasks);setConsoleInfo(result.console??{supported:false});}).catch(()=>{});},10000);
    return ()=>clearInterval(timer);
  },[route,draft]);
  async function apply(body:object){
    const result=await api(route,body);
    if(Array.isArray(result.tasks))setTasks(result.tasks);
    return result;
  }
  function startNew(){
    setFormError("");setDraft(emptyDraft());
  }
  function edit(task:Task){setFormError("");setDraft(draftFromTask(task));}
  function changeStep(index:number,next:Partial<StepDraft>){
    if(!draft)return;
    setDraft({...draft,steps:draft.steps.map((step,i)=>i===index?{...step,...next}:step)});
  }
  function buildPayload(){
    if(!draft)throw Error("Kein Formular geöffnet.");
    let schedule:TaskSchedule;
    if(draft.scheduleType==="interval"){
      const value=Number(draft.intervalValue);
      if(!Number.isFinite(value)||!Number.isInteger(value)||value<1)throw Error("Intervall: Bitte eine ganze Zahl ab 1 eingeben.");
      const minutes=value*(draft.intervalUnit==="hours"?60:1);
      if(minutes>10080)throw Error("Intervall: Höchstens 7 Tage (168 Stunden).");
      schedule={type:"interval",minutes};
    }else if(draft.scheduleType==="daily"){
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time))throw Error("Täglich: Bitte eine Uhrzeit im Format HH:MM wählen.");
      if(!draft.days.length)throw Error("Täglich: Bitte mindestens einen Wochentag auswählen.");
      schedule={type:"daily",time:draft.time,days:[...new Set(draft.days)].sort()};
    }else{
      const at=new Date(draft.onceAt).getTime();
      if(!Number.isFinite(at)||toLocalInput(at)!==draft.onceAt)throw Error(english?"Enter a valid local date and time.":"Gültiges lokales Datum und Uhrzeit eingeben.");
      if(!Number.isFinite(at))throw Error("Einmalig: Bitte Datum und Uhrzeit wählen.");
      if(at<=Date.now()+1000)throw Error("Einmalig: Der Zeitpunkt muss in der Zukunft liegen.");
      schedule={type:"once",at:Math.floor(at)};
    }
    if(!draft.steps.length)throw Error("Bitte mindestens einen Schritt anlegen.");
    if(draft.steps.length>MAX_STEPS)throw Error(`Höchstens ${MAX_STEPS} Schritte pro Aktion.`);
    let totalWait=0;
    const steps:TaskStep[]=draft.steps.map((step,index)=>{
      const wait=step.waitSeconds.trim()===""?0:Number(step.waitSeconds);
      if(!Number.isInteger(wait)||wait<0||wait>600)throw Error(`Schritt ${index+1}: Wartezeit muss eine ganze Zahl zwischen 0 und 600 Sekunden sein.`);
      totalWait+=wait;
      if(step.action==="command"){
        if(!consoleInfo.supported)throw Error(consoleInfo.reason??"Konsolenbefehle sind für dieses Spiel nicht verfügbar.");
        const command=step.command.trim().replace(/^\//,"").trim();
        if(!command)throw Error(`Schritt ${index+1}: Bitte einen Konsolenbefehl eingeben.`);
        if(command.length>2048)throw Error(`Schritt ${index+1}: Der Konsolenbefehl ist zu lang.`);
        return {action:"command",command,waitSeconds:wait};
      }
      return {action:step.action,waitSeconds:wait};
    });
    if(totalWait>900)throw Error("Die gesamte Wartezeit darf höchstens 900 Sekunden (15 Minuten) betragen.");
    return {label:draft.label.trim()||undefined,enabled:draft.enabled,schedule,steps};
  }
  async function save(){
    setFormError("");
    let payload:ReturnType<typeof buildPayload>|undefined;
    try{payload=buildPayload();}catch(e){setFormError(e instanceof Error?e.message:"Eingaben prüfen.");return;}
    if(!draft||!payload)return;
    const id=draft.id;
    await run(async()=>{
      await apply(id?{action:"update",id,...payload}:{action:"create",...payload});
      setDraft(undefined);toast(id?"Aktion aktualisiert":"Aktion angelegt");
    });
  }
  async function toggle(task:Task){
    await run(async()=>{await apply({action:task.enabled?"disable":"enable",id:task.id});toast(task.enabled?"Aktion pausiert":"Aktion aktiviert");});
  }
  async function remove(task:Task){
    const ok=await confirmDialog({
      tone:"danger",title:english?"Delete action?":"Aktion löschen?",
      message:english?<>Permanently delete <strong translate="no">{task.label}</strong>?</>:<>Aktion <strong translate="no">{task.label}</strong> endgültig löschen?</>,
      detail:english?"The schedule and its steps are removed permanently.":"Zeitplan und Schritte werden dauerhaft gelöscht.",
      confirmLabel:english?"Delete":"Löschen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    await run(async()=>{await apply({action:"delete",id:task.id});if(draft?.id===task.id)setDraft(undefined);toast("Aktion gelöscht");});
  }
  async function execute(task:Task){
    const interrupts=task.steps.some(step=>step.action==="restart"||step.action==="stop");
    const ok=await confirmDialog({
      tone:"warning",title:english?"Run action now?":"Aktion jetzt ausführen?",
      message:english?<>Run <strong translate="no">{task.label}</strong> now?</>:<>Aktion <strong translate="no">{task.label}</strong> jetzt ausführen?</>,
      detail:interrupts?(english?"This may stop or restart the server.":"Der Server kann dabei gestoppt oder neu gestartet werden."):(english?"The configured steps run immediately.":"Die konfigurierten Schritte werden sofort ausgeführt."),
      confirmLabel:english?"Run now":"Jetzt ausführen",cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    setBusyId(task.id);
    try{
      await run(async()=>{
        await apply({action:"run",id:task.id});
        toast("Aktion ausgeführt");
      });
    }finally{setBusyId("");await refresh().catch(()=>{});}
  }
  const list=tasks??[];
  const active=list.filter(task=>task.enabled);
  const upcoming=active.filter(task=>task.nextRun!==null).sort((a,b)=>(a.nextRun??0)-(b.nextRun??0))[0];
  return <section className="server-tab-panel">
    <TabHeader title="Automation" description="Automatisierte Aktionen mit Zeitschaltuhr: Server starten, stoppen, neu starten oder Konsolenbefehle senden – auch als Ablauf mit Wartezeiten. Zeiten beziehen sich auf die Uhrzeit des Panel-Rechners." aside={
      <button disabled={locked||!!draft} onClick={startNew}>+ Neue Aktion</button>
    }/>
    {error&&<p role="alert">{error}</p>}
    <div className="info-grid">
      <InfoTile label="Aktive Aktionen" value={tasks===undefined?"…":String(active.length)} hint={`${list.length} insgesamt`} tone={active.length?"ok":"muted"}/>
      <InfoTile label="Nächste Ausführung" value={upcoming&&upcoming.nextRun!==null?new Date(upcoming.nextRun).toLocaleString(locale,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"Keine"} hint={upcoming?upcoming.label:"Keine aktive Aktion"} tone={upcoming?"ok":"muted"}/>
      <InfoTile label="Konsoleneingabe" value={consoleInfo.supported?"Verfügbar":"Nicht verfügbar"} hint={consoleInfo.supported?(consoleInfo.hint??""):(consoleInfo.reason??"")} tone={consoleInfo.supported?"ok":"muted"}/>
    </div>
    {draft&&<SettingCard title={draft.id?"Aktion bearbeiten":"Neue Aktion"} description="Zeitplan wählen und die Schritte festlegen. Schritte laufen von oben nach unten; die Wartezeit gilt jeweils nach einem Schritt.">
      <fieldset className="settings automation-form" disabled={locked}>
        <div className="automation-fields">
          <label>Aktionsname (optional)<input value={draft.label} maxLength={60} placeholder="z. B. Nächtlicher Neustart" onChange={e=>setDraft({...draft,label:e.target.value})}/></label>
          <label>Zeitplan<select value={draft.scheduleType} onChange={e=>setDraft({...draft,scheduleType:e.target.value as Draft["scheduleType"]})}>
            <option value="interval">Intervall (alle X Minuten/Stunden)</option>
            <option value="daily">Täglich / Wochentage</option>
            <option value="once">Einmalig</option>
          </select></label>
          {draft.scheduleType==="interval"&&<>
            <label>Alle<input type="number" min={1} max={draft.intervalUnit==="hours"?168:10080} value={draft.intervalValue} onChange={e=>setDraft({...draft,intervalValue:e.target.value})}/></label>
            <label>Einheit<select value={draft.intervalUnit} onChange={e=>setDraft({...draft,intervalUnit:e.target.value as Draft["intervalUnit"]})}>
              <option value="minutes">Minuten</option><option value="hours">Stunden</option>
            </select></label>
          </>}
          {draft.scheduleType==="daily"&&<>
            <label>Uhrzeit · HH:MM<input type="text" maxLength={5} placeholder="04:00" value={draft.time} onChange={e=>setDraft({...draft,time:e.target.value})}/></label>
            <div className="field-group weekday-group"><span>Wochentage</span>
              <small>{english?"Run the schedule on the selected days.":"Der Zeitplan läuft an den gewählten Tagen."}</small>
              <div className="weekday-picker">{weekdays.map(item=><label key={item.day} className={draft.days.includes(item.day)?"active":""}>
                <Switch help={["Führt den Zeitplan an diesem Wochentag aus.","Runs the schedule on this weekday."]} checked={draft.days.includes(item.day)} onChange={e=>setDraft({...draft,days:e.target.checked?[...draft.days,item.day]:draft.days.filter(day=>day!==item.day)})}/>{item.label}
              </label>)}</div>
            </div>
          </>}
          {draft.scheduleType==="once"&&<label>{english?"Local date and time · YYYY-MM-DD HH:MM":"Ortszeit · JJJJ-MM-TT HH:MM"}<input type="text" maxLength={16} placeholder="2030-01-31 18:00" value={draft.onceAt.replace("T"," ")} onChange={e=>setDraft({...draft,onceAt:e.target.value.replace(" ","T")})}/></label>}
          <label className="option automation-enabled"><div>Aktion nach dem Anlegen aktiv</div><Switch help={["Aus speichert die Aktion pausiert.","Off saves the action paused."]} checked={draft.enabled} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/></label>
        </div>
        <h3 className="section-title">Ablauf <span className="count-badge">{draft.steps.length}</span></h3>
        <div className="automation-steps">{draft.steps.map((step,index)=><div className="automation-step" key={index}>
          <label>Schritt {index+1}<select value={step.action} onChange={e=>changeStep(index,{action:e.target.value as Action})}>
            <option value="command" disabled={!consoleInfo.supported}>Konsolenbefehl senden</option>
            <option value="start">Server starten</option>
            <option value="stop">Server stoppen</option>
            <option value="restart">Server neu starten</option>
          </select></label>
          {step.action==="command"&&<label>Konsolenbefehl<input value={step.command} maxLength={2048} placeholder="z. B. say Neustart in 60 Sekunden" autoComplete="off" spellCheck={false} onChange={e=>changeStep(index,{command:e.target.value})}/></label>}
          <label>Wartezeit danach (Sek.)<input type="number" min={0} max={600} value={step.waitSeconds} onChange={e=>changeStep(index,{waitSeconds:e.target.value})}/></label>
          <button type="button" className="quiet" disabled={draft.steps.length<=1} onClick={()=>setDraft({...draft,steps:draft.steps.filter((_,i)=>i!==index)})}>Entfernen</button>
        </div>)}</div>
        <ActionBar align="start">
          <button type="button" className="quiet" disabled={draft.steps.length>=MAX_STEPS} onClick={()=>setDraft({...draft,steps:[...draft.steps,{action:"command",command:"",waitSeconds:"0"}]})}>+ Schritt hinzufügen</button>
        </ActionBar>
        <p className="setting-note">{consoleInfo.supported?consoleInfo.hint:consoleInfo.reason} Wartezeiten zwischen Schritten sind auf 600 Sekunden pro Schritt und 900 Sekunden insgesamt begrenzt.</p>
        {formError&&<p role="alert" className="form-error">{formError}</p>}
        <div className="form-actions automation-actions">
          <button type="button" disabled={locked} onClick={()=>void save()}>{draft.id?"Änderungen speichern":"Aktion speichern"}</button>
          <button type="button" className="quiet" disabled={locked} onClick={()=>{setDraft(undefined);setFormError("");}}>Abbrechen</button>
        </div>
      </fieldset>
    </SettingCard>}
    <h3 className="section-title">Geplante Aktionen <span className="count-badge">{list.length}</span></h3>
    {tasks===undefined?<p role="status">Aktionen werden geladen …</p>:!list.length?<EmptyState icon="⏱" title="Noch keine automatisierten Aktionen" text="Lege eine Aktion an, um den Server regelmäßig neu zu starten, zu stoppen oder Konsolenbefehle senden zu lassen. Die Ausführung läuft im Panel und wird in der Datenbank gespeichert."/>:
      <div className="automation-list">{list.map(task=><article className={`automation-task${task.enabled?"":" is-paused"}`} key={task.id}>
        <div className="automation-task-head">
          <div className="automation-task-title"><h3 translate="no">{task.label}</h3><span className={`task-badge ${task.enabled?"on":"off"}`}>{task.enabled?"Aktiv":"Pausiert"}</span></div>
          <div className="meta-chips"><span>{scheduleText(task.schedule)}</span>{task.enabled&&<span>Nächste Ausführung: {task.nextRun?dateTime(task.nextRun):"–"}</span>}</div>
        </div>
        <ol className="automation-task-steps">{task.steps.map((step,index)=><li key={index}>{stepText(step)}</li>)}</ol>
        <div className="automation-task-last">{task.lastRun?<>
          Zuletzt {dateTime(task.lastRun.at)}: <strong className={task.lastRun.ok?"task-ok":"task-fail"}>{task.lastRun.ok?"Erfolgreich":"Fehlgeschlagen"}</strong>
          {task.lastRun.durationMs!==undefined?<span> · {Math.max(1,Math.round(task.lastRun.durationMs/1000))} s</span>:null}
          {task.lastRun.error?<span className="task-error"> – {task.lastRun.error}</span>:null}
        </>:<span>Noch nicht ausgeführt.</span>}</div>
        <ActionBar align="start">
          <button className="quiet" disabled={locked||busyId===task.id} onClick={()=>void execute(task)}>{busyId===task.id?"Wird ausgeführt …":"Jetzt ausführen"}</button>
          <button className="quiet" disabled={locked} onClick={()=>edit(task)}>Bearbeiten</button>
          <button className="quiet" disabled={locked} onClick={()=>void toggle(task)}>{task.enabled?"Pausieren":"Aktivieren"}</button>
          <button className="danger" disabled={locked} onClick={()=>void remove(task)}>Löschen</button>
        </ActionBar>
      </article>)}</div>}
  </section>;
}
