import {test} from "node:test";
import assert from "node:assert/strict";
import {isTaskDue,nextOccurrence,normalizeTaskCommand,normalizeTaskSteps,validateTaskShape,type ScheduledTask} from "../packages/docker/schedule.ts";

const local=(year:number,month:number,day:number,hour:number,minute:number)=>new Date(year,month-1,day,hour,minute,0,0).getTime();

test("Zeitplan: Intervall rechnet ab dem Bezugszeitpunkt",()=>{
  const after=local(2026,12,25,12,0);
  assert.equal(nextOccurrence({type:"interval",minutes:90},after),after+90*60000);
  assert.equal(nextOccurrence({type:"interval",minutes:1440},after),after+1440*60000);
  assert.throws(()=>nextOccurrence({type:"interval",minutes:0},after),/Intervall/);
  assert.throws(()=>nextOccurrence({type:"interval",minutes:10081},after),/Intervall/);
});

test("Zeitplan: täglich mit Wochentagen und lokaler Uhrzeit",()=>{
  const wednesdayMorning=local(2026,12,23,3,0),wednesdayNoon=local(2026,12,23,10,0);
  assert.equal(nextOccurrence({type:"daily",time:"04:00",days:[3]},wednesdayMorning),local(2026,12,23,4,0));
  assert.equal(nextOccurrence({type:"daily",time:"04:00",days:[3]},wednesdayNoon),local(2026,12,30,4,0));
  assert.equal(nextOccurrence({type:"daily",time:"04:00",days:[5]},wednesdayNoon),local(2026,12,25,4,0));
  assert.equal(nextOccurrence({type:"daily",time:"04:00",days:[0]},wednesdayNoon),local(2026,12,27,4,0));
  assert.equal(nextOccurrence({type:"daily",time:"23:59",days:[0,1,2,3,4,5,6]},wednesdayNoon),local(2026,12,23,23,59));
  assert.throws(()=>nextOccurrence({type:"daily",time:"24:00",days:[1]},wednesdayNoon),/Uhrzeit/);
  assert.throws(()=>nextOccurrence({type:"daily",time:"04:00",days:[]},wednesdayNoon),/Wochentag/);
});

test("Zeitplan: einmalige Ausführung liegt fest oder ist abgelaufen",()=>{
  const now=local(2026,12,25,12,0),at=local(2026,12,26,4,0);
  assert.equal(nextOccurrence({type:"once",at},now),at);
  assert.equal(nextOccurrence({type:"once",at},at),null);
  assert.equal(nextOccurrence({type:"once",at},at+1000),null);
});

test("Fälligkeit berücksichtigt Aktivierung und Zeitpunkt",()=>{
  const now=1000000;
  const task=(patch:Partial<ScheduledTask>):ScheduledTask=>({id:"t",kind:"terraria",owner:"o",label:"Test",enabled:true,schedule:{type:"interval",minutes:5},steps:[{action:"restart"}],nextRun:now-1,createdAt:0,...patch});
  assert.equal(isTaskDue(task({}),now),true);
  assert.equal(isTaskDue(task({enabled:false}),now),false);
  assert.equal(isTaskDue(task({nextRun:null}),now),false);
  assert.equal(isTaskDue(task({nextRun:now+1}),now),false);
});

test("Schritte: Konsolenbefehl normalisieren und Wartezeiten begrenzen",()=>{
  assert.equal(normalizeTaskCommand("  /say Hallo Welt  "),"say Hallo Welt");
  assert.throws(()=>normalizeTaskCommand("   "),/Konsolenbefehl/);
  assert.throws(()=>normalizeTaskCommand("say Hallo\nstop"),/einzeilig/);
  assert.throws(()=>normalizeTaskCommand("x".repeat(2049)),/2048/);
  const steps=normalizeTaskSteps([{action:"command",command:"/say Neustart",waitSeconds:60},{action:"restart"}]);
  assert.deepEqual(steps,[{action:"command",command:"say Neustart",waitSeconds:60},{action:"restart",waitSeconds:0}]);
  assert.throws(()=>normalizeTaskSteps([]),/Mindestens ein Schritt/);
  assert.throws(()=>normalizeTaskSteps(Array.from({length:9},()=>({action:"start" as const}))),/Höchstens 8/);
  assert.throws(()=>normalizeTaskSteps([{action:"restart",waitSeconds:601}]),/Wartezeit/);
  assert.throws(()=>normalizeTaskSteps([{action:"restart",waitSeconds:600},{action:"stop",waitSeconds:301}]),/gesamte Wartezeit/);
  assert.throws(()=>normalizeTaskSteps([{action:"command" as const,command:"list",waitSeconds:1.5}]),/Wartezeit/);
});

test("Kombinierte Validierung von Zeitplan und Schritten",()=>{
  assert.deepEqual(validateTaskShape({type:"interval",minutes:60},[{action:"command",command:"save",waitSeconds:5}]),[{action:"command",command:"save",waitSeconds:5}]);
  assert.throws(()=>validateTaskShape({type:"once",at:0},[{action:"restart"}]),/Zeitpunkt/);
});
