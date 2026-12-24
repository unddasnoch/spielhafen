import { useState,useEffect,useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import {ServerPanel,type Server} from "./server.tsx";
import {Secrets,SecretField,type Entry} from "./secrets.tsx";
import {Catalog,Games,Hosting,Landscape,Packs,type StartPack} from "./catalog.tsx";
import type {Pack} from "../../../packages/sources/packs.ts";
import {OpenMP} from "./openmp.tsx";
import {SteamGame} from "./enshrouded.tsx";
import {ActivityBar} from "./activity.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {FiveMPanel} from "./fivem.tsx";
import {MyServers} from "./my-servers.tsx";
import {KeylessSteamGame,KEYLESS_GAMES} from "./steam-game.tsx";
import {Toaster,toast} from "./toast.tsx";
class ApiError extends Error{status:number;constructor(message:string,status:number){super(message);this.status=status;}}
const requestLabel=(path:string)=>`/api/${path.split("?")[0]}`;

type Release={version:string;build:number;java:number;kind?:string;loader?:string;pack?:Pack};
type Profile={id:string;label:string;content:"none"|"mods"|"plugins"};
type Status={profiles:Profile[];servers:Server[];contact:string;draft:null|{update?:string;secrets:Entry[];name:string;release:Release;revision:string;heap:number;accepted:boolean;exposure?:Exposure};
  instance:null|{release:Release;heap:number};step:string;status:string;termsUrl:string;
  heap:{label:string;min:number;max:number}};
export async function api(path:string,body?:object){
  const task=body instanceof File?"Datei hochladen und prüfen":body?"Anfrage wird bearbeitet":
    ({packs:"Modpacks suchen","pack-versions":"Pack-Versionen laden",versions:"Serverversionen laden",secrets:"Schlüsselstatus laden"} as Record<string,string>)[path.split("?")[0]];
  const id=Symbol(),method=body?"POST":"GET",target=`/api/${path}`;
  if(task)window.dispatchEvent(new CustomEvent("panel-task",{detail:{id,task}}));
  try{
    const res=await fetch(target,body instanceof File?{method:"POST",headers:{"Content-Type":"application/octet-stream"},body}:body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
    let result:Record<string,unknown>={};
    try{result=await res.json();}catch{}
    if(res.status===401) location.reload();
    if(!res.ok){
      const base=String(result.error??result.message??res.statusText??"Unbekannter Serverfehler");
      const detail=result.detail?`\nDetails: ${typeof result.detail==="string"?result.detail:JSON.stringify(result.detail)}`:"";
      throw new ApiError(`${base}${detail}\nAnfrage: ${method} ${requestLabel(path)} · HTTP ${res.status}`,res.status);
    }
    return result as any;
  }catch(error){
    if(error instanceof ApiError)throw error;
    throw Error(`Netzwerkfehler: ${error instanceof Error?error.message:"Verbindung fehlgeschlagen"}\nAnfrage: ${method} ${requestLabel(path)} · Panel nicht erreichbar`);
  }finally{if(task)window.dispatchEvent(new CustomEvent("panel-task",{detail:{id}}));}
}
function App(){
  const [page,go]=useState("Start");
  const hosting=page==="Battlefield 3";
  const keyless=KEYLESS_GAMES.find(g=>g.title===page);
  const inCatalog=hosting||["Katalog","Minecraft","Modpacks","open.mp","GTA V","Enshrouded","Counter-Strike 2",...KEYLESS_GAMES.map(g=>g.title)].includes(page);
  const path=page==="Modpacks"?["Katalog","Minecraft","Modpacks"]:["Katalog",page];
  const [loader,change]=useState("");
  const [uploaded,mark]=useState<string[]>([]);
  const [missing,need]=useState<{path:string;hash:string;manual:string;resume:()=>void}>();
  const uploadDialog=useRef<HTMLDialogElement>(null);
  const [auth,setAuth]=useState<{setup:boolean;authenticated:boolean}>();
  const [s,set]=useState<Status>();
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const [ram,edit]=useState(2048);
  const [exposure,setExposure]=useState<Exposure>("local");
  const [name,rename]=useState("");
  const [version,choose]=useState("");
  const [versions,list]=useState<string[]>([]);
  const contact=useRef<HTMLDialogElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  async function load(){
    const data:Status=await api("status");
    set(data);
    return data;
  }
  useEffect(()=>{api("auth").then(setAuth).catch(()=>warn("Panel nicht erreichbar."));},[]);
  useEffect(()=>{
    if(!auth?.authenticated)return;
    const refresh=()=>load().catch(()=>warn("Verbindung unterbrochen. Panel prüfen."));
    refresh();
    const timer=setInterval(refresh,3000);
    return ()=>clearInterval(timer);
  },[auth]);
  async function run(fn:()=>Promise<void>){
    wait(true);warn("");
    try {await fn();}catch(e){warn(e instanceof Error?e.message:"Bitte erneut versuchen.");}
    finally{wait(false);}
  }
  async function requestInstallCancel(){
    const res=await fetch("/api/install/cancel",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
    const result=await res.json();
    if(!res.ok)throw Error(result.error);
  }
  const d=s?.draft;
  const pack=d?.release.pack;
  const secretsReady=!d?.secrets.some(e=>e.status==="fehlt");
  const archiveInput=useRef<HTMLInputElement>(null);
  const importButton=<button className="quiet" disabled={busy||!!d} onClick={()=>archiveInput.current?.click()}>ZIP / .mrpack importieren</button>;
  const startPack:StartPack=(source,project,file,update)=>run(async()=>{
    const result=await api("pack",{source,project,file,update});
    if(result.missing){
      need({...result.missing,resume:()=>startPack(source,project,file,update)});
      uploadDialog.current?.showModal();return;
    }
    const draft=(await load()).draft!;
    edit(draft.heap);rename(draft.name);choose(draft.release.version);setExposure(draft.exposure??"local");list([]);mark([]);
    dialog.current?.showModal();
  });
  const invalid=!Number.isInteger(ram)||ram<(s?.heap.min??0)||ram>(s?.heap.max??0);
  const profile=(id?:string)=>s?.profiles.find(p=>p.id===(id??"paper"));
  function action(action:string,kind?:string){
    if(action==="prepare"&&!d&&!kind){go("Katalog");return;}
    if(action==="prepare"&&(kind??d?.release.kind??"paper")==="paper"&&!s?.contact){contact.current?.showModal();return;}
    run(async()=>{
      try{
        const result=await api("action",{action,kind,revision:d?.revision,
          name:d&&name.trim()?name:undefined,version:d&&version&&action!=="decline"?version:undefined,
          heap:["save","install","accept"].includes(action)?ram:undefined,
          exposure:d&&["save","install"].includes(action)?exposure:undefined});
        if(result.missing){
          need({...result.missing,resume:()=>dialog.current?.focus()});
          uploadDialog.current?.showModal();return;
        }
        if(["decline","save","install"].includes(action))dialog.current?.close();
      }finally{
        const fresh=await load();
        if(!fresh.draft)dialog.current?.close();
        if(action==="install"&&!fresh.draft)go("Meine Server");
        if(action==="prepare" && fresh.draft){
          edit(fresh.draft.heap);
          rename(fresh.draft.name);
          choose(fresh.draft.release.version);
          setExposure(fresh.draft.exposure??"local");
          list([]);
          if(!fresh.draft.release.pack)api("versions?kind="+(fresh.draft.release.kind??"paper")).then(list).catch(()=>list([]));
          dialog.current?.showModal();
        }
      }
    });
  }
  const message=error&&<p role="alert">{error}</p>;
  return <main>
    <ActivityBar busy={busy} authenticated={!!auth?.authenticated} onCancel={requestInstallCancel}/>
    <Toaster/>
    <input ref={archiveInput} className="archiveInput" type="file" accept=".zip,.mrpack" onChange={e=>{
      const file=e.target.files?.[0];e.target.value="";
      if(file)run(async()=>{
        if(file.size>134217728)throw Error("Archiv zu groß. Maximal 128 MiB hochladen.");
        await api("import",file);
        const draft=(await load()).draft!;
         edit(draft.heap);rename(draft.name);choose(draft.release.version);setExposure(draft.exposure??"local");list([]);mark([]);
        dialog.current?.showModal();
      });
    }}/>
    <dialog ref={uploadDialog}>
      <h2>Manueller Download</h2>
      {missing&&<><p>CurseForge gibt dieses Archiv nicht automatisch frei. Lade die Originaldatei beim Anbieter herunter und wähle sie hier aus.</p>
        <a target="_blank" rel="noreferrer" href={missing.manual}>{missing.path} ↗</a>
        <input type="file" accept=".zip" disabled={busy} onChange={e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(file)run(async()=>{
            await api("upload?hash="+missing.hash,file);
            uploadDialog.current?.close();need(undefined);missing.resume();
          });
        }}/></>}
      {message}<button className="quiet" onClick={()=>uploadDialog.current?.close()}>Schließen</button>
    </dialog>
    <header><strong><span>◈</span> Spielhafen</strong>
      {auth?.authenticated&&<nav className="top">{["Start","Meine Server","Katalog","Tresor"].map(v=>
        <button key={v} disabled={busy} aria-current={(inCatalog?"Katalog":page)===v?"page":undefined} onClick={()=>go(v)}>{v}</button>)}</nav>}
      {auth?.authenticated&&<button className="quiet" onClick={()=>run(async()=>{await api("logout",{});location.reload();})}>Abmelden</button>}
    </header>
    {auth?.authenticated&&inCatalog&&page!=="Katalog"&&<nav className="crumbs" aria-label="Katalogpfad">
      {path.map(v=>v===page?<span key={v} aria-current="page">{v}</span>:<button key={v} disabled={busy} onClick={()=>go(v)}>{v}</button>)}
    </nav>}
    {!auth?.authenticated ? <section className="login">
      <small>LOKALES PANEL</small><h1>{auth?.setup?"Panel einrichten":"Anmelden"}</h1>
      {auth&&<form onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        run(async()=>{await api("login",body);setAuth(await api("auth"));});}}>
        {auth.setup&&<label>Einrichtungscode aus dem Startfenster<input name="code" required autoComplete="off"/></label>}
        <label>{auth.setup?"Admin-Passwort festlegen":"Admin-Passwort"}
          <input type="password" name="password" required minLength={12} maxLength={256}
            autoComplete={auth.setup?"new-password":"current-password"}/></label>
        {auth.setup&&<p>Mindestens 12 Zeichen. Der Code ist 15 Minuten gültig.</p>}
        <button disabled={busy}>{auth.setup?"Zugang erstellen":"Anmelden"}</button>
      </form>}{message}
    </section>:page==="Tresor"?<Secrets/>:page==="open.mp"?<>{message}<OpenMP busy={busy} step={s?.step} run={run} onNavigate={go}/></>:<>
      {page==="Modpacks"?<>{importButton}<p>Lokales Serverpack oder Modrinth-Datei bis 128 MiB. Startskripte, Welt und Zugangsdaten vor dem Upload aus dem Archiv entfernen.</p>{message}<Packs loader={loader} change={change} locked={busy||!!d} start={startPack}/>
        {d&&<button onClick={()=>action("prepare")}>Installation fortsetzen</button>}</>:<>
      {page==="Start"&&<><div className="harbor"><Landscape id="home"/><div><small>SPIELHAFEN / ÜBERSICHT</small>
        <h1>Deine Spielwelten</h1>
        <p>{s?.servers.length??0} Minecraft-Server · {s?.servers.filter(v=>v.status.startsWith("Online")).length??0} online</p>
         <button onClick={()=>go("Meine Server")}>Serverübersicht →</button></div></div>
         <div className="shortcuts">{[["Katalog","Spiel auswählen und Server einrichten"],["Meine Server","Alle Spiele · Status und Verwaltung"]].map(([title,text])=>
          <button key={title} onClick={()=>go(title)}>{title} ↗<em>{text}</em></button>)}</div></>}
      {page==="Katalog"&&<Games go={go} busy={busy}/>}
      {hosting&&<Hosting page={page}/>}
      {page==="GTA V"&&<FiveMPanel locked={busy||!!s?.step} error={error} run={run} onNavigate={go}/>}
      {(page==="Enshrouded"||page==="Counter-Strike 2")&&<SteamGame key={page} title={page} locked={busy||!!s?.step} run={run} onNavigate={go}/>}
      {keyless&&<KeylessSteamGame key={keyless.id} id={keyless.id} title={keyless.title} locked={busy||!!s?.step} run={run} onNavigate={go}/>}
      {page==="Meine Server"&&s&&<><div className="server-page-heading"><div><small>SERVERVERWALTUNG</small><h2>Meine Server</h2>
          <p>Status und Live-Auslastung deiner installierten Spielserver auf einen Blick.</p></div>
        <button disabled={busy||!!s.step} onClick={()=>go("Katalog")}>+ Server anlegen</button></div>
        <MyServers locked={busy||!!s.step} error={error} run={run} minecraft={s.servers} navigate={go} minecraftDetails={server=><ServerPanel key={server.owner}
          i={server} startPack={startPack} run={run} busy={busy||!!s.step}
          action={action=>void run(async()=>{await api("action",{action,id:server.owner});await load();})}
          reload={load} contact={s.contact} terms={s.termsUrl}/>} /></>}
      {(page==="Minecraft"||d)&&<div className="row"><h2>{page==="Minecraft"?"Minecraft · Java Edition":"Offene Minecraft-Installation"}</h2><fieldset disabled={busy||!!s?.step||!s}>
        {page==="Minecraft"&&<><button className="quiet" onClick={()=>contact.current?.showModal()}>PaperMC-Kontakt</button>
        {!d&&<button onClick={()=>{change("");go("Modpacks");}}>Modpack wählen</button>}
        {!d&&importButton}</>}
        {d&&<button onClick={()=>action("prepare")}>Installation fortsetzen</button>}
      </fieldset></div>}
      {message}
      {page==="Minecraft"&&s&&<Catalog profiles={s.profiles} locked={busy||!!d||!!s.step} install={id=>action("prepare",id)} packs={id=>{change(id);go("Modpacks");}}/>}
      {s&&<dialog ref={contact}><form onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        run(async()=>{await api("contact",body);await load();contact.current?.close();});}}>
        <h2>PaperMC-Kontakt</h2><p>PaperMC verlangt eine Kontaktadresse für API-Anfragen. Sie wird lokal gespeichert und im User-Agent an PaperMC gesendet.</p>
        <a href="https://docs.papermc.io/misc/downloads-service/" target="_blank" rel="noreferrer">Vorgaben lesen ↗</a>
        <label>E-Mail oder HTTPS-Kontaktseite<input required name="contact" defaultValue={s.contact} maxLength={200} pattern="https://.+|[^@ ]+@[^@ ]+\..+"/></label>
        <button disabled={busy}>Speichern</button> <button type="button" className="quiet" onClick={()=>contact.current?.close()}>Abbrechen</button>{message}
      </form></dialog>}
      </>}
      <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)invalid?dialog.current?.close():action("save");}}>
        {d&&s&&<>
          <small>SCHRITT {d.accepted?"2":"1"} VON 2</small>
          <h2>{d.accepted?"Server einrichten":"Minecraft-EULA"}</h2>
          <SetupGuide steps={[
            {title:"Version und Laufzeit",details:`${profile(d.release.kind)?.label} ${d.release.version}, Java ${d.release.java}; Speicher und Heap vor dem Download prüfen.`,state:"done"},
            {title:"Lizenz und Zusatzanforderungen",details:d.secrets.length?"Lizenz lesen und benötigte API-Schlüssel im verschlüsselten Tresor speichern und prüfen.":"Minecraft-Lizenz lesen und ausdrücklich annehmen.",state:!d.accepted||!secretsReady?"current":"done"},
            {title:"Serverdateien installieren und starten",details:"Der Download beginnt erst nach Lizenzzustimmung und erfüllten Schlüssel-/Dateianforderungen. Während des Vorgangs kannst du ihn stoppen.",state:d.accepted&&secretsReady&&busy?"current":"waiting"},
            {title:"Verbinden und testen",details:"Nach erfolgreichem Start Adresse und TCP-Port in der Serverübersicht verwenden; der echte Clientbeitritt wird separat bestätigt.",state:"waiting"}
          ]}/>
          {pack&&<><strong>{pack.title} · {pack.version}</strong>
            <p>{pack.count} Dateien · {pack.ram?`RAM-Empfehlung: ${pack.ram} MiB`:"Keine RAM-Empfehlung im Manifest"} · Speicherprüfung: {(pack.space/1073741824).toFixed(1)} GiB</p>
            {pack.skipped.length>0&&<details><summary>Übersprungene Dateien ({pack.skipped.length})</summary>{pack.skipped.map(f=><p key={f}>{f}</p>)}</details>}
            {d.update&&<p>Vor dem Update wird eine vollständige Sicherung erstellt. Eigene Einstellungen haben bei Konflikten Vorrang. Der Server bleibt gestoppt.</p>}
            <p>Mods führen Code im Spielcontainer aus. Installiere nur vertrauenswürdige Packs.</p>
            {pack.missing.map(m=><label key={m.path}>Manueller Download: <a href={m.manual} target="_blank" rel="noreferrer">{m.path} ↗</a>
              {uploaded.includes(m.hash)?" ✓ geprüft":<input type="file" accept=".jar" disabled={busy} onChange={e=>{
                const file=e.target.files?.[0];if(file)run(async()=>{await api("upload?hash="+m.hash,file);mark(old=>[...old,m.hash]);});
              }}/>}</label>)}</>}
          <p>{profile(d.release.kind)?.label} {d.release.version}{d.release.build?` · Build ${d.release.build}`:""}{d.release.loader?` · Loader ${d.release.loader}`:""} · Java {d.release.java}</p>
          {!d.accepted?<><p>Für den Betrieb des Servers ist deine Zustimmung zur Minecraft-Lizenz erforderlich. Bei Ablehnung wird die Installation abgebrochen.</p>
            <a href={s.termsUrl} target="_blank" rel="noreferrer">Vollständige EULA lesen ↗</a>
            <fieldset disabled={busy}><button onClick={()=>action("decline")}>Ablehnen</button>
              <button onClick={()=>action("accept")}>Annehmen</button></fieldset></>:
            <>{d.secrets.map(e=><SecretField key={e.kind+e.scope} entry={e} refresh={load}/>)}
              <label>Servername<input disabled={!!d.update} value={name} onChange={e=>rename(e.target.value)} maxLength={48}/></label>
              {(d.release.kind==="forge"||d.release.kind==="neoforge")&&!d.update&&(!pack||pack.source==="Import")&&<div className="overlay-box">
                <div className="overlay-head"><div><h3>Modpack-ZIP hinzufügen <span>optional</span></h3>
                  <p>Das Panel installiert einen vollständigen Standard-{d.release.kind==="forge"?"Forge":"NeoForge"}-Server für Minecraft {d.release.version} und verschmilzt ihn mit deinem Modpack. Du musst keinen kompletten Server hochladen: Es werden nur <code>mods/</code>, <code>config/</code>, <code>defaultconfigs/</code>, <code>kubejs/</code>, <code>scripts/</code>, <code>serverconfig/</code>, <code>global_packs/</code>, <code>openloader/</code> und <code>datapacks/</code> übernommen. Alles andere wird verworfen. ZIP bis 512 MiB.</p></div>
                  {pack?.source==="Import"&&<button className="quiet" disabled={busy} onClick={()=>run(async()=>{await api("overlay/remove",{});await load();toast("Modpack-Overlay entfernt");})}>Overlay entfernen</button>}
                </div>
                {(!pack||pack.source==="Import")&&<label>{pack?.source==="Import"?"Anderes Modpack-ZIP wählen":"Modpack-ZIP auswählen (.zip)"}
                  <input type="file" accept=".zip,application/zip" disabled={busy} onChange={e=>{
                    const file=e.target.files?.[0];e.target.value="";
                    if(file)run(async()=>{
                      if(file.size>536870912)throw Error("Modpack-ZIP zu groß. Maximal 512 MiB hochladen. Tipp: Nur die Ordner mods, config, defaultconfigs, kubejs, scripts, serverconfig, global_packs, openloader und datapacks in das ZIP packen.");
                      const result=await api("overlay",file);
                      toast(`Modpack-ZIP geprüft: ${result.pack.count} Dateien werden übernommen, ${result.pack.skippedCount} übersprungen.`);
                      await load();
                    });
                  }}/>
                </label>}
                {pack?.source==="Import"&&<p className="overlay-ready"><strong>{pack.title}</strong><span>{pack.count} relevante Dateien{pack.skipped.length?` · ${pack.skipped.length} übersprungen`:""}</span></p>}
              </div>}
              <label>Minecraft-Version<select disabled={busy||!!pack} value={version} onChange={e=>{
                const next=e.target.value;
                run(async()=>{
                  await api("action",{action:"save",version:next});
                  await load();choose(next);
                });
              }}>
                {[...new Set([d.release.version,...versions])].map(v=><option key={v}>{v}</option>)}</select></label>
              <label>{s.heap.label}<input type="number" value={ram||""} min={s.heap.min} max={s.heap.max}
              onChange={e=>edit(Number(e.target.value))}/></label>
              <NetworkChoice value={exposure} onChange={setExposure}/>
              {exposure==="network"&&<p>Der Spielport ist aus dem lokalen Netzwerk erreichbar. Host-Firewall prüfen; keine Router-Portweiterleitung einrichten.</p>}
              <p>{invalid?`Bitte ${s.heap.min} bis ${s.heap.max} ganze MiB eingeben.`:"Docker benötigt zusätzlich 1024 MiB für die Laufzeit."}</p>
              <button disabled={busy||invalid||!name.trim()||pack?.missing.some(m=>!uploaded.includes(m.hash))||d.secrets.some(e=>e.status==="fehlt")} onClick={()=>action("install")}>{d.update?"Sichern und aktualisieren":"Installieren und starten"}</button></>}
          <button className="quiet" disabled={busy} onClick={()=>invalid?dialog.current?.close():action("save")}>Später fortsetzen</button>
          {d.accepted&&<button className="danger" disabled={busy} onClick={()=>action("decline")}>Installation abbrechen</button>}
          {message}
        </>}
      </dialog>
    </>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
