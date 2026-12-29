import {Switch} from "./ui.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {toast} from "./toast.tsx";
import {groupedPorts,planPorts,readPlan,type Blueprint,type StoredPlan} from "../../../packages/templates/blueprint.ts";
import {kits,makeKit} from "../../../packages/templates/server-kits.ts";
import {KEYLESS_GAMES} from "./steam-game.tsx";
import {english} from "./language.ts";
import {confirmDialog} from "./confirm.tsx";
import {HeapField} from "./resources.tsx";

const empty:Blueprint={version:1,title:"",launcher:"Windows",cpu:2,ram:4,disk:20,ports:[{port:27015,protocol:"udp"}],steps:"Serverdateien und Skript in einen eigenen Ordner legen. Danach das Skript prüfen und starten.",format:"ps1",script:""};
export function usePlans(){
  const [rows,set]=useState<StoredPlan[]>([]),[error,warn]=useState("");
  useEffect(()=>{api("plans").then(set).catch(e=>warn(e.message));},[]);
  return {rows,set,error};
}

function PortReview({ports}:{ports:Blueprint["ports"]}){
  const [state,set]=useState<{key:string;results:{ok:boolean;message:string}[]}>();
  const key=JSON.stringify(ports);
  useEffect(()=>{
    let active=true;
    if(!planPorts.safeParse(ports).success)return;
    const timer=setTimeout(()=>api("plans/check",ports).then(results=>{if(active)set({key,results});})
      .catch(e=>{if(active)set({key,results:[{ok:false,message:e.message}]});}),500);
    return ()=>{active=false;clearTimeout(timer);};
  },[key]);
  const valid=planPorts.safeParse(ports).success;
  return <div className="kit-review" role="status"><b>{groupedPorts(ports).join(" · ")}</b>
    {!valid?<p>Prüfe den Bereich 1024–65535 und doppelte Ports.</p>:state?.key!==key?" · Prüfung läuft …":
      state.results.every(r=>r.ok)?<span> · Auf dem Panel-Rechner frei</span>:state.results.filter(r=>!r.ok).map((r,i)=><p key={i} className="port-error-text">{r.message}</p>)}
  </div>;
}

export function PlanEditor({kitId,row,close,update,install}:{kitId?:string;row?:StoredPlan;close:()=>void;update:(rows:StoredPlan[])=>void;install:(row:StoredPlan)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const saved=row?.plan.editor;
  const builder=saved?.type==="builder"?saved:undefined;
  const preset=saved?.type==="kit"&&Object.hasOwn(kits,saved.id)?saved:undefined;
  kitId??=preset?.id;
  const kit=kitId?kits[kitId]:undefined;
  const [profile,selectProfile]=useState(kitId??row?.integration??"");
  const [mode,tab]=useState(kit?"Spiel einrichten":row&&!builder?"Skript":"Baukasten");
  const [form,set]=useState<Blueprint>(()=>row?.plan??(kit&&kitId?makeKit(kitId,kit.options):empty));
  const [options,change]=useState({...kit?.options,...preset?.options}),[base,adjust]=useState(preset?.base??kit?.udp[0]??0);
  const [file,exe]=useState(builder?.file??"server.exe"),[args,parameters]=useState(builder?.args??""),[app,steam]=useState(builder?.app??"");
  const [raw,paste]=useState(""),[error,warn]=useState(""),[busy,wait]=useState(false),[share,show]=useState("");
  const [reviewed,review]=useState("");
  useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close();},[]);
  const importing=mode==="Importieren",building=mode==="Baukasten",guided=mode==="Spiel einrichten";
  function current():Blueprint{
    if(importing){
      try{return readPlan(JSON.parse(raw));}catch(e){if(e instanceof SyntaxError)throw Error("Ungültiges JSON. Kopiere den vollständigen Bauplan inklusive der geschweiften Klammern.");throw e;}
    }
    if(guided&&kit&&kitId){
      const generated=makeKit(kitId,options,base-kit.udp[0]);
      return {...form,ports:generated.ports,script:generated.script,editor:generated.editor};
    }
    if(!building)return {...form,editor:undefined};
    if(!/^[\w .-]+\.exe$/i.test(file)||file.includes(".."))throw Error("Bitte den Dateinamen der Server-EXE ohne Ordner angeben.");
    if(app&&!/^[1-9]\d{0,9}$/.test(app))throw Error("Steam-App-ID prüfen. Nur Ziffern eingeben.");
    if(/[‘’‚‛]/.test(args))throw Error("Bitte gerade Anführungszeichen in den Startparametern verwenden.");
    const quoted=args.split("\n").filter(Boolean).map(s=>`'${s.replaceAll("'","''")}'`).join(", ");
    const install=app?`$steam = if (Test-Path '.\\steamcmd.exe') { Join-Path $PSScriptRoot 'steamcmd.exe' } else { (Get-Command steamcmd.exe).Source }\n& $steam +force_install_dir $PSScriptRoot +login anonymous +app_update ${app} validate +quit\nif ($LASTEXITCODE -ne 0) { throw 'SteamCMD: Download fehlgeschlagen.' }\n`:"";
    return {...form,editor:{type:"builder",file,args,app},format:"ps1",script:`$ErrorActionPreference = 'Stop'\nSet-Location -LiteralPath $PSScriptRoot\n${install}$params = @(${quoted})\n& '.\\${file}' @params`};
  }
  let preview:Blueprint|undefined,problem="";
  try{preview=current();}catch(e){problem=(e as Error).message;}
  async function switchTo(next:string){
    if(mode==="Skript"&&next!=="Skript"&&form.script&&next!=="Importieren"){
      const ok=await confirmDialog({
        tone:"warning",title:english?"Return to form?":"Zurück zum Formular?",
        message:english?"Switching regenerates the script from the form values.":"Beim Wechsel wird das Skript aus den Formularwerten neu erzeugt.",
        detail:english?"Copy your custom script changes first; they will be discarded.":"Eigene Skriptänderungen vorher kopieren, sie gehen sonst verloren.",
        confirmLabel:english?"Return to form":"Zum Formular",cancelLabel:english?"Cancel":"Abbrechen"
      });
      if(!ok)return;
    }
    if(next==="Skript"&&preview&&!importing)set(preview);
    warn("");show("");tab(next);
  }
  async function act(action:"save"|"delete"|"share"|"download"|"integrate"){
    warn("");wait(true);
    try{
      if(action==="delete"){
        if(!row)return;
        const ok=await confirmDialog({
          tone:"danger",title:english?"Remove blueprint?":"Bauplan entfernen?",
          message:english?<>Remove <strong translate="no">{row.plan.title}</strong> from the catalog?</>:<>Den Bauplan <strong translate="no">{row.plan.title}</strong> aus dem Katalog entfernen?</>,
          detail:english?"Already downloaded server files and running servers stay untouched.":"Bereits heruntergeladene Serverdateien und laufende Server bleiben erhalten.",
          confirmLabel:english?"Remove":"Entfernen",cancelLabel:english?"Cancel":"Abbrechen"
        });
        if(!ok)return;
        update(await api("plans",{action,id:row.id}));close();return;
      }
      const plan=readPlan(current());
      if(action==="share"){
        const text=JSON.stringify(plan,null,2);show(text);
        try{await navigator.clipboard.writeText(text);toast("Bauplan kopiert.");}catch{toast("Bitte den Bauplan aus dem Textfeld kopieren.");}
      }else if(action==="download"){
        if(reviewed.trim()!==plan.script)throw Error("Bitte zuerst den Skriptinhalt prüfen.");
        const a=document.createElement("a");
        a.download=`Spielhafen-${plan.title.replace(/[^a-z0-9_-]/gi,"_")}.${plan.format}`;
        a.href=URL.createObjectURL(new Blob([plan.format==="ps1"?"\ufeff":"",plan.script+"\n"],{type:"text/plain"}));
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      }else{
        const next:StoredPlan[]=await api("plans",{action:"save",id:row?.id,plan,kind:action==="integrate"?profile:row?.integration});
        update(next);close();
        if(action==="integrate"){toast("Spiel integriert. Jetzt den Server einrichten.");install(next[0]);}
        else toast("Unter Baupläne gespeichert.");
      }
    }catch(e){warn((e as Error).message);}finally{wait(false);}
  }
  return <dialog className="plan-editor" ref={dialog} onCancel={close} aria-label="Spielbauplan" onChangeCapture={()=>{show("");warn("");}}>
    <div className="plan-heading"><h2>{kit?.title??(row?<span translate="no">{row.plan.title}</span>:"Neues Spiel hinzufügen")}</h2><button className="quiet" onClick={close} aria-label="Schließen">×</button></div>
    <div className="game-filters">{(kit?["Spiel einrichten","Skript"]:row?builder?["Baukasten","Skript"]:["Skript"]:["Baukasten","Skript","Importieren"]).map(m=>
      <button key={m} aria-pressed={mode===m} onClick={()=>void switchTo(m)}>{m}</button>)}</div>
    {!importing&&<div className="kit-review">
      <label>Docker-Profil für die Integration<select value={profile} disabled={!!kit} onChange={e=>selectProfile(e.target.value)}>
        <option value="">Passendes Spiel auswählen</option>
        {KEYLESS_GAMES.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}
      </select></label>
      <p>Übernimmt Grundport, CPU und RAM sowie passende Spieloptionen. Das Profil legt Startbefehl, Zusatzports und Pflichtzugänge fest. Eigene Skripte bleiben externe Downloads.</p>
      <button disabled={busy||!profile||!preview} onClick={()=>act("integrate")}>{row?.integration?"Speichern und Server einrichten":"Integrieren und Server einrichten"}</button>
    </div>}
    {kit&&<><b>{kit.launcher} · Windows-Export</b>
      <p>{kit.access}</p><p>{kit.steps}</p>
      <a target="_blank" rel="noreferrer" href={kit.url}>Serveranleitung ↗</a>
      <p>Empfohlener Startwert: {kit.cpu} Kerne · {kit.ram} GiB RAM · {kit.disk} GiB Speicher. Je nach Karte, Mods und Spielerzahl mehr einplanen.</p></>}
    {importing?<><label>Geteilten Bauplan einfügen<textarea rows={8} maxLength={200000} value={raw} onChange={e=>paste(e.target.value)}/></label>
      {preview&&<p>{preview.title} · {preview.launcher} · {preview.cpu} Kerne · {preview.ram} GiB RAM</p>}</>:<>
      <div className="plan-grid">
        <label>Spielname<input maxLength={100} value={form.title} onChange={e=>set({...form,title:e.target.value})}/></label>
        <label>Launcher / Laufzeit<input value={form.launcher} onChange={e=>set({...form,launcher:e.target.value})}/></label>
        {building&&<><label>Steam-App-ID (optional)<input placeholder="Anonymer Download" value={app} onChange={e=>steam(e.target.value)}/></label>
          <label>Startdatei<input value={file} onChange={e=>exe(e.target.value)}/></label></>}
        {guided&&Object.entries(options).filter(([key])=>!(kitId==="hytale"&&(key==="HeapGiB"||key==="HeapMiB"))).map(([key,v])=><label key={key}>{key==="Hoehlen"?"Höhlen":key==="BackupMinuten"?"Backup alle (Minuten)":key==="Workshop"?"Workshop-ID (optional)":key}
          {key==="Hoehlen"||key==="Plattform"?<select value={v} onChange={e=>change({...options,[key]:e.target.value})}>{(key==="Hoehlen"?["ja","nein"]:["Steam","EOS"]).map(option=><option key={option}>{option}</option>)}</select>:
          <input value={v} onChange={e=>change({...options,[key]:e.target.value})}/>}</label>)}
      </div>
      {guided&&kitId==="hytale"&&<div className="resource-fields heap-fields"><HeapField value={Number(options.HeapMiB)||6144} recommendedMiB={6144}
        onChange={mib=>{const {HeapGiB: _legacy,...rest}=options as Record<string,string>;change({...rest,HeapMiB:String(mib)});}}/></div>}
      {building&&<label>Startparameter (ein Argument pro Zeile, inklusive Spielport)<textarea rows={3} value={args} onChange={e=>parameters(e.target.value)}/></label>}
      <div className="plan-grid">{(["cpu","ram","disk"] as const).map((key,i)=><label key={key}>{["CPU-Kerne","RAM (GiB)","Speicher (GiB)"][i]}
        <input type="number" min={1} value={form[key]||""} onChange={e=>set({...form,[key]:+e.target.value})}/></label>)}</div>
      {guided?<label>Grundport<input className="port-input" type="number" value={base||""} onChange={e=>adjust(+e.target.value)}/></label>:<>
        <p>Ports für die Prüfung eintragen. Im Startskript oder in der Spielkonfiguration dieselben Werte verwenden.</p>
        {form.ports.map((p,i)=><div className="plan-port" key={i}>
          <input aria-label={`Port ${i+1}`} className="port-input" type="number" value={p.port||""} onChange={e=>set({...form,ports:form.ports.map((v,n)=>n===i?{...v,port:+e.target.value}:v)})}/>
          <select aria-label={`Protokoll ${i+1}`} value={p.protocol} onChange={e=>set({...form,ports:form.ports.map((v,n)=>n===i?{...v,protocol:e.target.value==="tcp"?"tcp":"udp"}:v)})}><option value="udp">UDP</option><option value="tcp">TCP</option></select>
          <button className="quiet" aria-label="Port entfernen" disabled={form.ports.length===1} onClick={()=>set({...form,ports:form.ports.filter((_,n)=>n!==i)})}>×</button></div>)}
        <button className="quiet" disabled={form.ports.length>=20} onClick={()=>set({...form,ports:[...form.ports,{port:form.ports.at(-1)!.port+1,protocol:"udp"}]})}>+ Port</button>
      </>}
      {!guided&&<label>Einrichtung und Voraussetzungen<textarea rows={3} value={form.steps} onChange={e=>set({...form,steps:e.target.value})}/></label>}
      {mode==="Skript"&&<label>Skriptsprache<select value={form.format} onChange={e=>set({...form,format:e.target.value==="sh"?"sh":"ps1"})}><option value="ps1">PowerShell</option><option value="sh">Shell (Linux)</option></select></label>}
    </>}
    {preview&&!importing&&<PortReview ports={preview.ports}/>}
    {preview&&<label>{mode==="Skript"?"Eigenes Skript":"Skriptvorschau"}<textarea spellCheck={false} rows={8} readOnly={mode!=="Skript"} value={preview.script} onChange={e=>set({...form,script:e.target.value})}/></label>}
    <p>Beim Import wird kein Skript gestartet. Keine Passwörter oder Tokens einfügen: Der gesamte Text wird geteilt.</p>
    {!importing&&preview&&<>
      <p>{kit?.app?"SteamCMD neben die Datei legen oder im PATH bereitstellen. ":""}Für jede Instanz einen eigenen Ordner verwenden. Bedingungen des Anbieters prüfen. Das Skript kann Programme starten und Dateien ändern. {preview.format==="ps1"?"Unter Windows im Zielordner mit PowerShell starten.":"Unter Linux mit der passenden Shell starten."}</p>
      <label className="plan-check"><Switch help={["Gibt das geprüfte Skript zur Verwendung frei.","Approves the reviewed script for use."]} checked={reviewed===preview.script&&!!reviewed} onChange={e=>review(e.target.checked?preview!.script:"")}/> Ich habe das Skript geprüft und vertraue der Quelle.</label>
    </>}
    {(error||problem&&(!importing||raw))&&<p role="alert">{error||problem}</p>}
    {share&&<label>Zum Teilen kopieren<textarea readOnly rows={5} value={share} onFocus={e=>e.target.select()}/></label>}
    <div className="plan-actions">
      <button disabled={busy||!preview} onClick={()=>act("save")}>{importing?"Jetzt importieren":row?"Änderungen speichern":"Bauplan speichern"}</button>
      {!importing&&<><button className="quiet" disabled={busy} onClick={()=>act("share")}>Bauplan kopieren</button>
        <button className="quiet" disabled={busy||!reviewed||reviewed!==preview?.script} onClick={()=>act("download")}>Skript herunterladen</button></>}
      {row&&<button className="danger" disabled={busy} onClick={()=>act("delete")}>Löschen</button>}
    </div>
  </dialog>;
}
