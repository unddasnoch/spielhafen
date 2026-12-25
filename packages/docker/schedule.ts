export const TASK_ACTIONS=["start","stop","restart","command"] as const;
export type TaskAction=typeof TASK_ACTIONS[number];
export type TaskStep={action:TaskAction;command?:string;waitSeconds?:number};
export type TaskSchedule=
  |{type:"interval";minutes:number}
  |{type:"daily";time:string;days:number[]}
  |{type:"once";at:number};
export type TaskRun={at:number;ok:boolean;error?:string;durationMs?:number};
export type ScheduledTask={
  id:string;kind:string;owner:string;label:string;enabled:boolean;
  schedule:TaskSchedule;steps:TaskStep[];nextRun:number|null;createdAt:number;lastRun?:TaskRun;
};
export const MAX_TASK_STEPS=8;
export const MAX_STEP_WAIT_SECONDS=600;
export const MAX_TOTAL_WAIT_SECONDS=900;
export const MAX_INTERVAL_MINUTES=7*24*60;
export const MAX_TASK_LABEL=60;

/** Kommandotext für Konsolen-Aktionen normalisieren (einzeilig, ohne führenden Slash). */
export function normalizeTaskCommand(text:string){
  if(typeof text!=="string")throw Error("Konsolenbefehl fehlt.");
  if(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text))throw Error("Nur ein einzeiliger Konsolenbefehl ist erlaubt.");
  const line=text.trim().replace(/^\//,"").trim();
  if(!line)throw Error("Bitte einen Konsolenbefehl eingeben.");
  if(Buffer.byteLength(line)>2048)throw Error("Der Konsolenbefehl darf höchstens 2048 Bytes lang sein.");
  return line;
}

export function normalizeTaskSteps(steps:TaskStep[]):TaskStep[]{
  if(!Array.isArray(steps)||!steps.length)throw Error("Mindestens ein Schritt ist erforderlich.");
  if(steps.length>MAX_TASK_STEPS)throw Error(`Höchstens ${MAX_TASK_STEPS} Schritte pro Aktion.`);
  let totalWait=0;
  const normalized=steps.map((step,index):TaskStep=>{
    if(!TASK_ACTIONS.includes(step?.action))throw Error(`Schritt ${index+1}: Unbekannte Aktion.`);
    const wait=step.waitSeconds??0;
    if(!Number.isInteger(wait)||wait<0||wait>MAX_STEP_WAIT_SECONDS)
      throw Error(`Schritt ${index+1}: Wartezeit muss zwischen 0 und ${MAX_STEP_WAIT_SECONDS} Sekunden liegen.`);
    totalWait+=wait;
    if(step.action==="command")return {action:"command",command:normalizeTaskCommand(step.command??""),waitSeconds:wait};
    return {action:step.action,waitSeconds:wait};
  });
  if(totalWait>MAX_TOTAL_WAIT_SECONDS)
    throw Error(`Die gesamte Wartezeit darf höchstens ${MAX_TOTAL_WAIT_SECONDS} Sekunden betragen.`);
  return normalized;
}

export function validateTaskSchedule(schedule:TaskSchedule){
  if(schedule.type==="interval"){
    if(!Number.isInteger(schedule.minutes)||schedule.minutes<1||schedule.minutes>MAX_INTERVAL_MINUTES)
      throw Error(`Intervall muss zwischen 1 Minute und ${MAX_INTERVAL_MINUTES/1440} Tagen liegen.`);
    return;
  }
  if(schedule.type==="daily"){
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.time))throw Error("Ungültige Uhrzeit. Bitte HH:MM angeben.");
    if(!Array.isArray(schedule.days)||!schedule.days.length||schedule.days.some(day=>!Number.isInteger(day)||day<0||day>6))
      throw Error("Bitte mindestens einen Wochentag auswählen.");
    return;
  }
  if(schedule.type==="once"){
    if(!Number.isInteger(schedule.at)||schedule.at<1)throw Error("Ungültiger Zeitpunkt für die einmalige Ausführung.");
    return;
  }
  throw Error("Unbekannter Zeitplan.");
}

export function validateTaskShape(schedule:TaskSchedule,steps:TaskStep[]){
  validateTaskSchedule(schedule);
  return normalizeTaskSteps(steps);
}

/**
 * Nächster Ausführungszeitpunkt strikt nach `after` (lokale Panel-Zeit).
 * Intervall: after + Intervall; täglich: nächster passender Wochentag/Uhrzeit; einmalig: fester Zeitpunkt oder null.
 */
export function nextOccurrence(schedule:TaskSchedule,after:number):number|null{
  validateTaskSchedule(schedule);
  if(schedule.type==="interval")return after+schedule.minutes*60000;
  if(schedule.type==="once")return schedule.at>after?schedule.at:null;
  const [hour,minute]=schedule.time.split(":").map(Number),days=new Set(schedule.days);
  for(let offset=0;offset<=7;offset++){
    const base=new Date(after);
    const candidate=new Date(base.getFullYear(),base.getMonth(),base.getDate()+offset,hour,minute,0,0);
    if(candidate.getTime()>after&&days.has(candidate.getDay()))return candidate.getTime();
  }
  return null;
}

export function isTaskDue(task:ScheduledTask,now:number){
  return task.enabled&&task.nextRun!==null&&task.nextRun<=now;
}

export function totalWaitSeconds(steps:TaskStep[]){
  return steps.reduce((sum,step)=>sum+(step.waitSeconds??0),0);
}
