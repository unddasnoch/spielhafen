import {useCreation} from "./creation.tsx";
import {english} from "./language.ts";
import {SetupAction,SetupNameField,SetupReview,setupPortBlocker} from "./setup-review.tsx";
import {SetupPortField,usePortCheck} from "./port-check.tsx";
import { useState,useEffect,useRef } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import "./christmas.css";
import {ChristmasDecor} from "./christmas.tsx";
import {ServerPanel,type Server} from "./server.tsx";
import {Secrets,SecretField,type Entry} from "./secrets.tsx";
import {Catalog,Games,Packs,type StartPack} from "./catalog.tsx";
import {startHeroGame} from "./start-games.ts";
import type {Pack} from "../../../packages/sources/packs.ts";
import {OpenMP} from "./openmp.tsx";
import {SteamGame} from "./enshrouded.tsx";
import {ActivityBar} from "./activity.tsx";
import {NetworkChoice,type Exposure} from "./network.tsx";
import {SetupGuide} from "./setup-guide.tsx";
import {FiveMPanel} from "./fivem.tsx";
import {MyServers,RecentServer} from "./my-servers.tsx";
import {DatabaseManager,databaseTitle} from "./database.tsx";
import {KeylessSteamGame,KEYLESS_GAMES} from "./steam-game.tsx";
import {DuneSetup} from "./dune.tsx";
import {TerrariaPanel} from "./terraria.tsx";
import {VenicePanel} from "./venice.tsx";
import {DirectGamePanel} from "./direct-game.tsx";
import {StartInfo} from "./start-info.tsx";
import {ConfirmHost} from "./confirm.tsx";
import {HomeDashboard} from "./dashboard.tsx";
import {SetupWizard,SystemPage,type AuthState} from "./setup-wizard.tsx";
import {HeapField,ResourceFields,useResourceDefaults,validResourceChoice,type ResourceChoice} from "./resources.tsx";
import {CallOfDutyPanel} from "./cod.tsx";
import {Toaster,toast} from "./toast.tsx";
import {FilePicker} from "./file-picker.tsx";
import {LoginCard} from "./account.tsx";
import {MemberPanel} from "./members.tsx";
// Temporäres Weihnachtstheme: läuft automatisch am 31.12.2026 ab.
// Sofort entfernen: Datum in die Vergangenheit setzen oder CSS-Import und christmas.css löschen.
const CHRISTMAS_THEME_UNTIL="2026-12-31T23:59:59";
const christmasActive=Date.now()<=Date.parse(CHRISTMAS_THEME_UNTIL);
if(christmasActive)document.documentElement.classList.add("christmas");
const startHero=startHeroGame();
class ApiError extends Error{status:number;constructor(message:string,status:number){super(message);this.status=status;}}
const requestLabel=(path:string)=>`/api/${path.split("?")[0]}`;

type Release={version:string;build:number;java:number;kind?:string;loader?:string;pack?:Pack};
type Profile={id:string;label:string;content:"none"|"mods"|"plugins"};
type Status={profiles:Profile[];servers:Server[];contact:string;draft:null|{update?:string;scope?:string;secrets:Entry[];name:string;port?:number;release:Release;revision:string;heap:number;accepted:boolean;exposure?:Exposure;cpuCores?:number|null};
  instance:null|{release:Release;heap:number};step:string;status:string;termsUrl:string;
  heap:{label:string;min:number;max:number;default?:number}};
export async function api(path:string,body?:object,extraHeaders?:Record<string,string>){
  const task=path==="setup/draft"||path==="setup/code/check"||path==="creation-draft"?undefined:body instanceof File?"Datei hochladen und prüfen":body?"Anfrage wird bearbeitet":
    ({packs:"Modpacks suchen","pack-versions":"Pack-Versionen laden",versions:"Serverversionen laden",secrets:"Schlüsselstatus laden"} as Record<string,string>)[path.split("?")[0]];
  const id=Symbol(),method=body?"POST":"GET",target=`/api/${path}`;
  const headers=(contentType?:string)=>({...(contentType?{"Content-Type":contentType}:{}),...(extraHeaders??{})});
  if(task)window.dispatchEvent(new CustomEvent("panel-task",{detail:{id,task}}));
  try{
    const res=await fetch(target,body instanceof File?{method:"POST",headers:headers("application/octet-stream"),body}:body?{method:"POST",headers:headers("application/json"),body:JSON.stringify(body)}:{headers:headers()});
    let result:Record<string,unknown>={};
    try{result=await res.json();}catch{}
    if(res.status===401) location.reload();
    if(!res.ok){
      const base=String(result.error??result.message??res.statusText??"Unbekannter Serverfehler");
      // Jede Fehlermeldung nennt Ursache, was zu tun ist (hint) und ggf. den konkreten Befund/Befehl (fix) – so versteht man sofort, was falsch ist.
      const hint=result.hint?`\nSo geht’s: ${String(result.hint)}`:"";
      const fix=result.fix?`\nLösung: ${String(result.fix)}`:"";
      const detailText=result.detail?typeof result.detail==="string"?result.detail:JSON.stringify(result.detail):"";
      const detail=detailText&&detailText!==base?`\nDetails: ${detailText}`:"";
      throw new ApiError(`${base}${hint}${fix}${detail}\nAnfrage: ${method} ${requestLabel(path)} · HTTP ${res.status}`,res.status);
    }
    return result as any;
  }catch(error){
    if(error instanceof ApiError)throw error;
    throw Error(`Netzwerkfehler: ${error instanceof Error?error.message:"Verbindung fehlgeschlagen"}\nAnfrage: ${method} ${requestLabel(path)} · Panel nicht erreichbar`);
  }finally{if(task)window.dispatchEvent(new CustomEvent("panel-task",{detail:{id}}));}
}
function App(){
  const [s,set]=useState<Status & {hasServers?:boolean}>();
  const [requested,go]=useState("Start");
  const page=requested==="Start"&&s?.hasServers?"Meine Server":requested;
  const [selected,selectPlan]=useState<import("../../../packages/templates/blueprint.ts").StoredPlan>();
  const plan=page===`plan:${selected?.id}`?selected:undefined;
  const keyless=KEYLESS_GAMES.find(g=>plan?g.id===plan.integration:g.title===page);
  const inCatalog=page==="Dune: Awakening"||page==="Battlefield 3"||page==="Terraria"||page==="Terraria tModLoader"||page==="Terraria TShock"||page==="Minecraft Bedrock"||page==="Factorio"||page==="Windrose"||page==="Call of Duty"||["Katalog","Minecraft","Modpacks","open.mp","GTA V","Enshrouded","Counter-Strike 2",...KEYLESS_GAMES.map(g=>g.title)].includes(page);
  const path=page==="Modpacks"?["Katalog","Minecraft","Modpacks"]:["Katalog",page];
  const [serverListRoute,setServerListRoute]=useState({key:"",visit:0});
  function showServers(key=""){
    setServerListRoute(route=>({key,visit:route.visit+1}));
    go("Meine Server");
  }
  const navigateAfterSetup=(page:string)=>page==="Meine Server"?showServers():go(page);
  const [loader,change]=useState("");
  const [uploaded,mark]=useState<string[]>([]);
  const [missing,need]=useState<{path:string;hash:string;manual:string;resume:()=>void}>();
  const uploadDialog=useRef<HTMLDialogElement>(null);
  const [auth,setAuth]=useState<AuthState>();
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const [ram,edit]=useState(2048);
  const {defaults:resourceDefaults,error:resourceError}=useResourceDefaults("minecraft",!!auth?.authenticated&&!auth.member);
  const [mcCpu,setMcCpu]=useState<ResourceChoice>();
  const [exposure,setExposure]=useState<Exposure>("network");
  const [name,rename]=useState("");
  const [version,choose]=useState("");
  const [versions,list]=useState<string[]>([]);
  const contact=useRef<HTMLDialogElement>(null);
  const syncedDraft=useRef("");
  async function load(){
    const data:Status=await api("status");
    set(data);
    return data;
  }
  useEffect(()=>{api("auth").then(setAuth).catch(()=>warn("Panel nicht erreichbar."));},[]);
  useEffect(()=>{
    if(!auth?.authenticated||!auth.onboarded||auth.member)return;
    const refresh=()=>load().catch(()=>warn("Verbindung unterbrochen. Panel prüfen."));
    refresh();
    const timer=setInterval(refresh,3000);
    return ()=>clearInterval(timer);
  },[auth]);
  const [reduceMotion,setReduceMotion]=useState(()=>localStorage.getItem("panel.reduceMotion")==="true");
  useEffect(()=>{
    document.documentElement.toggleAttribute("data-reduce-motion",reduceMotion);
    localStorage.setItem("panel.reduceMotion",String(reduceMotion));
  },[reduceMotion]);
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
  const [mcPort,setMcPort]=useState(25565);
  const mcCheck=usePortCheck({kind:"minecraft",port:mcPort,enabled:!!d?.accepted&&!d.update&&page==="Minecraft",autoSelect:setMcPort});
  const mc=useCreation(d?.accepted&&!d.update?"minecraft":"",false,{variant:d?.release.pack?.digest.slice(0,64)??d?.release.kind??"paper",input:{name,port:mcPort,heap:ram,resources:mcCpu,exposure,version},restore:saved=>{
    if(saved.port)mcCheck.manual();
    setMcPort(saved.port??25565);
    rename(saved.name);edit(saved.heap??ram);setMcCpu(saved.resources??resourceDefaults);setExposure(saved.exposure??"local");
    if(saved.version)choose(saved.version);
  }});
  useEffect(()=>{
    if(resourceDefaults&&!mcCpu&&d)setMcCpu({cpuCores:d.cpuCores===undefined?resourceDefaults.cpuCores:d.cpuCores,memoryMiB:resourceDefaults.memoryMiB});
  },[resourceDefaults,d]);
  const pack=d?.release.pack;
  const secretsReady=!d?.secrets.some(e=>e.status==="fehlt");
  useEffect(()=>{
    if(!d){syncedDraft.current="";return;}
    const key=d.scope??d.revision;
    if(syncedDraft.current===key)return;
    syncedDraft.current=key;
    edit(d.heap);rename(d.name);setMcPort(d.port??25565);choose(d.release.version);setExposure(d.exposure??"local");mark([]);
    if(!d.release.pack)api("versions?kind="+(d.release.kind??"paper")).then(list).catch(()=>list([]));
  },[d?.scope]);
  const archiveInput=useRef<HTMLInputElement>(null);
  const importButton=<button className="quiet" disabled={busy||!!d} onClick={()=>archiveInput.current?.click()}>ZIP / .mrpack importieren</button>;
  const startPack:StartPack=(source,project,file,update)=>run(async()=>{
    const result=await api("pack",{source,project,file,update});
    if(result.missing){
      need({...result.missing,resume:()=>startPack(source,project,file,update)});
      uploadDialog.current?.showModal();return;
    }
    await load();
    go("Minecraft");
  });
  const invalid=!Number.isInteger(ram)||ram<(s?.heap.min??0)||ram>(s?.heap.max??0);
  const profile=(id?:string)=>s?.profiles.find(p=>p.id===(id??"paper"));
  function action(action:string,kind?:string){
    if(action==="prepare"&&!d&&!kind){go("Katalog");return;}
    if(action==="prepare"&&(kind??d?.release.kind??"paper")==="paper"&&!s?.contact){contact.current?.showModal();return;}
    run(async()=>{
      try{
        const result=await api("action",{action,kind,revision:d?.revision,creation:action==="install"&&!d?.update?mc.values:undefined,
          name:d&&name.trim()?name:undefined,version:d&&version&&action!=="decline"?version:undefined,
          heap:["save","install","accept"].includes(action)?ram:undefined,
          cpuCores:["save","install"].includes(action)&&mcCpu?mcCpu.cpuCores:undefined,
          port:d&&!d.update&&["save","install"].includes(action)?mcPort:undefined,
          exposure:d&&["save","install"].includes(action)?exposure:undefined});
        if(result.missing){
          need({...result.missing,resume:()=>go("Minecraft")});
          uploadDialog.current?.showModal();return;
        }
      }finally{
        const fresh=await load();
        if((action==="install"||action==="decline")&&!fresh.draft&&!d?.update)await mc.clear();
        if(action==="install"&&!fresh.draft)showServers();
        if(action==="prepare"&&fresh.draft)go("Minecraft");
      }
    });
  }
  const message=error&&<p role="alert">{error}</p>;
  return <main>
    <ActivityBar busy={busy} authenticated={!!auth?.authenticated&&!auth.member} onCancel={requestInstallCancel}/>
    {christmasActive&&<ChristmasDecor reduced={reduceMotion}/>}
    <input ref={archiveInput} className="archiveInput" type="file" accept=".zip,.mrpack" onChange={e=>{
      const file=e.target.files?.[0];e.target.value="";
      if(file)run(async()=>{
        if(file.size>134217728)throw Error("Archiv zu groß. Maximal 128 MiB hochladen.");
        await api("import",file);
        await load();
        go("Minecraft");
      });
    }}/>
    <dialog ref={uploadDialog}>
      <h2>Manueller Download</h2>
      {missing&&<><p>CurseForge gibt dieses Archiv nicht automatisch frei. Lade die Originaldatei beim Anbieter herunter und wähle sie hier aus.</p>
        <a target="_blank" rel="noreferrer" href={missing.manual}>{missing.path} ↗</a>
        <FilePicker accept=".zip" disabled={busy} title="Archivdatei auswählen" hint="Heruntergeladene ZIP-Datei hier ablegen oder auswählen" onSelect={file=>run(async()=>{
          await api("upload?hash="+missing.hash,file);
          uploadDialog.current?.close();need(undefined);missing.resume();
        })}/></>}
      {message}<button className="quiet" onClick={()=>uploadDialog.current?.close()}>Schließen</button>
    </dialog>
    <header><strong><span>◈</span> Spielhafen</strong>
      {auth?.authenticated&&auth.onboarded&&!auth.member&&(s||error)&&<nav className="top" aria-label="Hauptnavigation">{[...(s&&!s.hasServers?["Start"]:[]),"Meine Server","Katalog",databaseTitle,"Tresor","System","Patch Notes"].map(v=>
        <button key={v} disabled={busy} aria-current={(inCatalog?"Katalog":page)===v?"page":undefined} onClick={()=>v==="Meine Server"?showServers():go(v)}>{v}</button>)}</nav>}
      <button type="button" className="quiet motion-preference" aria-pressed={reduceMotion}
        aria-label={english?"Reduce motion":"Bewegung reduzieren"} title={reduceMotion?(english?"Enable animations":"Animationen einschalten"):(english?"Reduce motion":"Bewegung reduzieren")} onClick={()=>setReduceMotion(!reduceMotion)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {reduceMotion?<><circle cx="12" cy="12" r="9"/><path d="M10 9v6m4-6v6"/></>:<><path d="M3 8h5m-6 4h4m-3 4h5"/><path d="M11 5l10 7-10 7z"/></>}
        </svg>
      </button>
      {auth?.authenticated&&(auth.onboarded||auth.member)&&<button className="quiet" onClick={()=>run(async()=>{await api("logout",{});location.reload();})}>Abmelden</button>}
    </header>
    {auth?.authenticated&&(inCatalog||plan)&&page!=="Katalog"&&<nav className="crumbs" aria-label="Katalogpfad">
      {path.map(v=>v===page?<span key={v} aria-current="page" translate={plan?"no":undefined}>{plan?.plan.title??v}</span>:<button key={v} disabled={busy} onClick={()=>go(v)}>{v}</button>)}
    </nav>}
    {auth?.member?<MemberPanel member={auth.member}/>:auth&&!auth.onboarded&&(auth.setup||auth.authenticated) ? <SetupWizard auth={auth} onAuth={setAuth} onDone={goCatalog=>{setAuth({setup:false,authenticated:true,onboarded:true});go(goCatalog?"Katalog":"Start");}}/> :
     !auth?.authenticated ? <LoginCard onAuthenticated={setAuth}/>:page==="System"?<SystemPage/>:page==="Patch Notes"?<><div className="server-page-heading"><div><small>AKTUELLES</small><h2>Patch Notes</h2><p>Was ist neu im Panel? Alle Änderungen seit Version 0.1.0 – die neueste Version steht oben.</p></div><button className="quiet" onClick={()=>s?.hasServers?showServers():go("Start")}>{s?.hasServers?"Meine Server":"Zur Startseite"}</button></div><StartInfo/></>:page==="Tresor"?<Secrets/>:page==="open.mp"?<>{message}<OpenMP busy={busy} step={s?.step} run={run} onNavigate={navigateAfterSetup}/></>:<>
      {page==="Modpacks"?<>{importButton}<p>Lokales Serverpack oder Modrinth-Datei bis 128 MiB. Startskripte, Welt und Zugangsdaten vor dem Upload aus dem Archiv entfernen.</p>{message}<Packs loader={loader} change={change} locked={busy||!!d} start={startPack}/>
        {d&&<button onClick={()=>go("Minecraft")}>Installation fortsetzen</button>}</>:<>
      {page===databaseTitle&&<DatabaseManager locked={busy||!!s?.step}/>}
      {page==="Start"&&!s&&message}
      {page==="Start"&&s&&<>{message}<HomeDashboard go={go} hero={<div className="harbor" data-game={startHero.title}>
        <img className="harbor-bg" src={`/brands/${startHero.image}`} alt="" aria-hidden="true" draggable={false}/>
        <div className="harbor-content"><small>SPIELHAFEN / ÜBERSICHT</small>
        <h1>Deine Spielwelten</h1>
        <p>Alle Server, Auslastung und Systemwerte auf einen Blick.</p>
         <button onClick={()=>showServers()}>Serverübersicht →</button></div></div>
         }><div className="shortcuts"><button onClick={()=>go("Katalog")}>Katalog ↗<em>Spiel auswählen und Server einrichten</em></button>
          <RecentServer locked={busy||!!s?.step} run={run} open={showServers}/></div></HomeDashboard></>}
      {page==="Katalog"&&<Games go={go} busy={busy} install={row=>{selectPlan(row);go(`plan:${row.id}`);}}/>}
      {page==="Terraria"&&<TerrariaPanel locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Terraria tModLoader"&&<TerrariaPanel edition="tmodloader" locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Terraria TShock"&&<TerrariaPanel edition="tshock" locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Call of Duty"&&<CallOfDutyPanel locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Battlefield 3"&&<VenicePanel locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Minecraft Bedrock"&&<DirectGamePanel id="bedrock" title="Minecraft Bedrock" kicker="OFFIZIELLER BEDROCK DEDICATED SERVER · UBUNTU LINUX · RELEASE ODER PREVIEW"
        intro="Der offizielle Minecraft-Bedrock-Server von Mojang als eigenes Linux-Paket. Kein API-Key und kein Token nötig." defaultName="Mein Bedrock-Server"
        notes={["Benötigt mindestens 4 GiB Docker-RAM. Der gewählte Port wird für TCP und UDP verwendet. Bei aktiver Zulassungsliste Spieler über die Konsole mit „allowlist add Name“ hinzufügen.","Die Welten, Allowlist und Permissions liegen im Server-Volume. Eigene Behavior-/Resource-Packs können im Dateimanager abgelegt werden."]}
        locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Factorio"&&<DirectGamePanel id="factorio" title="Factorio" kicker="OFFIZIELLER HEADLESS-SERVER · LINUX · STABLE ODER EXPERIMENTAL"
        intro="Der offizielle Factorio-Headless-Server von Wube. Für private, LAN- und Direktverbindungen ist kein Factorio-Konto und kein Token nötig." defaultName="Mein Factorio-Server"
        notes={["Benötigt mindestens 2 GiB Docker-RAM und etwas Geduld beim ersten Erzeugen der Welt.","Die öffentliche Serverliste ist standardmäßig deaktiviert, da sie Factorio-Konto und Token verlangt. Konfiguration, Karte und Autosaves liegen im Server-Volume."]}
        locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Windrose"&&<DirectGamePanel id="windrose" title="Windrose" kicker="OFFIZIELLES LINUX-IMAGE · DIREKTVERBINDUNG · OHNE API-KEY"
        intro="Der offizielle Windrose-Dedicated-Server läuft als Linux-Container mit TCP und UDP auf demselben Port. Kein API-Key und kein Token nötig." defaultName="Mein Windrose-Server"
        notes={["Benötigt mindestens 8 GiB Docker-RAM (12 GiB für 4 Spieler, 16 GiB für 10 Spieler) und 35 GiB freien Speicher.","Das Panel aktiviert die Direktverbindung auf Port 7777 im Container und bildet den gewählten Startport für TCP und UDP darauf ab. Serverbeschreibung und Saves liegen im Volume."]}
        locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="GTA V"&&<FiveMPanel locked={busy||!!s?.step} error={error} run={run} onNavigate={navigateAfterSetup}/>}
      {(page==="Enshrouded"||page==="Counter-Strike 2")&&<>{message}<SteamGame key={page} title={page} locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/></>}
      {page==="Dune: Awakening"&&<DuneSetup/>}
      {keyless&&<KeylessSteamGame key={page} plan={plan} id={keyless.id} title={plan?.plan.title??keyless.title} locked={busy||!!s?.step} run={run} onNavigate={navigateAfterSetup}/>}
      {page==="Meine Server"&&s&&<MyServers key={serverListRoute.visit} initialDetail={serverListRoute.key} locked={busy||!!s.step} error={error} run={run} minecraft={s.servers} navigate={go}
        listHeading={<div className="server-page-heading"><div><small>SERVERVERWALTUNG</small><h2>Meine Server</h2>
          <p>Status und Live-Auslastung deiner installierten Spielserver auf einen Blick.</p></div>
          <button disabled={busy||!!s.step} onClick={()=>go("Katalog")}>+ Server anlegen</button></div>}
        minecraftDetails={server=><ServerPanel key={server.owner}
          i={server} startPack={startPack} run={run} busy={busy||!!s.step}
          action={action=>void run(async()=>{await api("action",{action,id:server.owner});await load();})}
          reload={load} contact={s.contact} terms={s.termsUrl}/>} />}
      {page==="Minecraft"&&<>
        {!d&&<>
          <div className="row"><h2>Minecraft · Java Edition</h2><fieldset disabled={busy||!!s?.step||!s}>
            <button className="quiet" onClick={()=>contact.current?.showModal()}>PaperMC-Kontakt</button>
            <button onClick={()=>{change("");go("Modpacks");}}>Modpack wählen</button>
            {importButton}
          </fieldset></div>
          {message}
          {s&&<Catalog profiles={s.profiles} locked={busy||!!s.step} install={id=>action("prepare",id)} packs={id=>{change(id);go("Modpacks");}}/>}
        </>}
        {d&&s&&<div className="minecraft-setup-page">
          <div className="server-detail-heading"><div><small>MINECRAFT · EINRICHTUNG</small><h1>{profile(d.release.kind)?.label}</h1></div></div>
          <div className="setup-page-meta">
            <span className="meta-chip">Minecraft {d.release.version}</span>
            {d.release.loader&&<span className="meta-chip">Loader {d.release.loader}</span>}
            <span className="meta-chip">Java {d.release.java}</span>
            {d.update&&<span className="meta-chip">Aktualisierung</span>}
          </div>
          <SetupGuide steps={[
            {title:"Version und Laufzeit",details:`${profile(d.release.kind)?.label} ${d.release.version}, Java ${d.release.java}; Speicher und Heap vor dem Download prüfen.`,state:"done"},
            {title:"Lizenz und Zusatzanforderungen",details:d.secrets.length?"Lizenz lesen und benötigte API-Schlüssel im verschlüsselten Tresor speichern und prüfen.":"Minecraft-Lizenz lesen und ausdrücklich annehmen.",state:!d.accepted||!secretsReady?"current":"done"},
            {title:"Server einrichten und installieren",details:"Der Download beginnt erst nach Lizenzzustimmung und erfüllten Schlüssel-/Dateianforderungen. Während des Vorgangs kannst du ihn stoppen.",state:d.accepted&&secretsReady?"current":"waiting"},
          ]}/>
          {d.accepted&&pack&&<section className="setup-summary-card">
            <h3>{pack.title} · {pack.version}</h3>
            <p>{pack.count} Dateien · {pack.ram?`RAM-Empfehlung: ${pack.ram} MiB`:"Keine RAM-Empfehlung im Manifest"} · Speicherprüfung: {(pack.space/1073741824).toFixed(1)} GiB</p>
            {pack.skipped.length>0&&<details><summary>Übersprungene Dateien ({pack.skipped.length})</summary>{pack.skipped.map(f=><p key={f}>{f}</p>)}</details>}
            {d.update&&<p>Vor dem Update wird eine vollständige Sicherung erstellt. Eigene Einstellungen haben bei Konflikten Vorrang. Der Server bleibt gestoppt.</p>}
            <p>Mods führen Code im Spielcontainer aus. Installiere nur vertrauenswürdige Packs.</p>
            {pack.missing.map(m=><div key={m.path} className="missing-download">
              <p>Manueller Download: <a href={m.manual} target="_blank" rel="noreferrer">{m.path} ↗</a></p>
              {uploaded.includes(m.hash)?<p className="inline-success">Datei geprüft und hochgeladen.</p>:<FilePicker compact accept=".jar" disabled={busy} title="JAR-Datei auswählen" hint="Heruntergeladene Datei hier ablegen oder auswählen" onSelect={file=>run(async()=>{await api("upload?hash="+m.hash,file);mark(old=>[...old,m.hash]);})}/>}
            </div>)}
          </section>}
          {!d.accepted?<section className="minecraft-setup-card">
            <h2>Minecraft-Lizenz</h2>
            <p>Für den Betrieb des Servers ist deine Zustimmung zur Minecraft-Lizenz erforderlich. Bei Ablehnung wird die Installation abgebrochen.</p>
            <p><a href={s.termsUrl} target="_blank" rel="noreferrer">Vollständige EULA lesen ↗</a></p>
            <div className="form-actions"><button className="quiet" disabled={busy} onClick={()=>action("decline")}>Ablehnen</button><button disabled={busy} onClick={()=>action("accept")}>Annehmen</button></div>
          </section>:<section className="minecraft-setup-card">
            <h2>Server einrichten</h2>
            <div className="setup-fields">
              <SetupNameField disabled={!!d.update} value={name} onChange={rename}/>
              {!d.update&&<SetupPortField label="TCP-Port" check={mcCheck} onChange={setMcPort}/>}
              {mc.basicFields}
            </div>
            <div className="setup-fields">
              <label>Minecraft-Version<select disabled={busy||!!pack} value={version} onChange={e=>{
                const next=e.target.value;
                run(async()=>{await api("action",{action:"save",version:next});await load();choose(next);});
              }}>
                {[...new Set([d.release.version,...versions])].map(v=><option key={v}>{v}</option>)}</select></label>
              <div className="field-group"><NetworkChoice value={exposure} onChange={setExposure}/></div>
            </div>
            {d.secrets.map(e=><SecretField key={e.kind+e.scope} entry={e} refresh={load}/>)}
            {mc.form}
            {resourceDefaults&&mcCpu?<ResourceFields cpuOnly defaults={resourceDefaults} value={mcCpu} onChange={setMcCpu} disabled={busy}
              leading={<HeapField value={ram} onChange={edit} disabled={busy} recommendedMiB={s?.heap.default}/>}/>
              :<div className="resource-fields"><HeapField value={ram} onChange={edit} disabled={busy} recommendedMiB={s?.heap.default}/><p className="setting-note">{resourceError||"CPU-Auswahl wird geladen …"}</p></div>}
            {!d.update&&<SetupReview version={version||d.release.version} exposure={exposure} ports={`${mcPort} TCP`} resources={mcCpu&&{...mcCpu,memoryMiB:ram+1024}}/>}
            {exposure==="network"&&<p className="setting-note">Der Spielport wird an alle IPv4-Schnittstellen gebunden. Firewall prüfen. Erreichbarkeit ungeprüft.</p>}
            {(d.release.kind==="forge"||d.release.kind==="neoforge")&&!d.update&&(!pack||pack.source==="Import")&&<div className="overlay-box">
              <div className="overlay-head"><div><h3>Optional: Modpack-Auswahl</h3>
                <p>Das Panel installiert einen vollständigen Standard-{d.release.kind==="forge"?"Forge":"NeoForge"}-Server für Minecraft {d.release.version} und verschmilzt ihn mit deinem Modpack. Du musst keinen kompletten Server hochladen: Es werden nur <code>mods/</code>, <code>config/</code>, <code>defaultconfigs/</code>, <code>kubejs/</code>, <code>scripts/</code>, <code>serverconfig/</code>, <code>global_packs/</code>, <code>openloader/</code> und <code>datapacks/</code> übernommen. Alles andere wird verworfen. ZIP bis 512 MiB.</p></div>
                {pack?.source==="Import"&&<button className="quiet" disabled={busy} onClick={()=>run(async()=>{await api("overlay/remove",{});await load();toast("Modpack-Overlay entfernt");})}>Overlay entfernen</button>}
              </div>
              <FilePicker accept=".zip,application/zip" disabled={busy} title={pack?.source==="Import"?"Anderes Modpack-ZIP anwenden":"Modpack-ZIP auswählen"} hint="ZIP hier ablegen oder auswählen · nur serverrelevante Ordner, bis 512 MiB" onSelect={file=>run(async()=>{
                if(file.size>536870912)throw Error("Modpack-ZIP zu groß. Maximal 512 MiB hochladen. Tipp: Nur die Ordner mods, config, defaultconfigs, kubejs, scripts, serverconfig, global_packs, openloader und datapacks in das ZIP packen.");
                const result=await api("overlay",file);
                toast(`Modpack-ZIP geprüft: ${result.pack.count} Dateien werden übernommen, ${result.pack.skippedCount} übersprungen.`);
                await load();
              })}/>
              {pack?.source==="Import"&&<p className="overlay-ready"><strong>{pack.title}</strong><span>{pack.count} relevante Dateien{pack.skipped.length?` · ${pack.skipped.length} übersprungen`:""}</span></p>}
            </div>}
            <p className="setting-note">{invalid?`Bitte ${s.heap.min} bis ${s.heap.max} ganze MiB eingeben.`:"Docker benötigt zusätzlich 1024 MiB für die Laufzeit."}</p>
            <div className="form-actions">
              <button className="quiet" disabled={busy||invalid||!validResourceChoice(mcCpu)} onClick={()=>action("save")}>Fortschritt speichern</button>
              <button disabled={!!mc.reason||!d.update&&!!setupPortBlocker(mcCheck)||busy||invalid||!validResourceChoice(mcCpu)||!name.trim()||pack?.missing.some(m=>!uploaded.includes(m.hash))||d.secrets.some(e=>e.status==="fehlt")} onClick={()=>action("install")}>{d.update?"Sichern und aktualisieren":"Installieren"}</button>
              <button className="danger" disabled={busy} onClick={()=>action("decline")}>Installation abbrechen</button>
            </div>
            {mc.draftForm}
          </section>}
          {message}
        </div>}
      </>}
      {s&&<dialog ref={contact}><form onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
        run(async()=>{await api("contact",body);await load();contact.current?.close();});}}>
        <h2>PaperMC-Kontakt</h2><p>PaperMC verlangt eine Kontaktadresse für API-Anfragen. Sie wird lokal gespeichert und im User-Agent an PaperMC gesendet.</p>
        <a href="https://docs.papermc.io/misc/downloads-service/" target="_blank" rel="noreferrer">Vorgaben lesen ↗</a>
        <label>E-Mail oder HTTPS-Kontaktseite<input required name="contact" defaultValue={s.contact} maxLength={200} pattern="https://.+|[^@ ]+@[^@ ]+\..+"/></label>
        <button disabled={busy}>Speichern</button> <button type="button" className="quiet" onClick={()=>contact.current?.close()}>Abbrechen</button>{message}
      </form></dialog>}
      </>}
    </>}
    <footer className="project-license" translate="no">
      <a href="https://github.com/unddasnoch/spielhafen/tree/v1.25.0" target="_blank" rel="noreferrer">{english?"Source code":"Quellcode"}</a>
      {" · "}<a href="https://github.com/unddasnoch/spielhafen/blob/v1.25.0/LICENSE" target="_blank" rel="noreferrer">AGPL-3.0-only</a>
      {" · "}{english?"No warranty":"Ohne Gewährleistung"}
    </footer>
  </main>;
}
// Preserve HTML constraint checks and direct focus to the first invalid field.
let firstInvalid:HTMLElement|undefined;
document.addEventListener("invalid",event=>{
  const field=event.target;
  if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement))return;
  event.preventDefault();
  field.setAttribute("aria-invalid","true");
  field.addEventListener("input",()=>field.removeAttribute("aria-invalid"),{once:true});
  if(firstInvalid)return;
  firstInvalid=field;
  queueMicrotask(()=>{
    firstInvalid=undefined;
    field.focus();
    toast(field.validity.valueMissing?(english?"Fill in the highlighted field.":"Bitte das markierte Feld ausfüllen."):
      (english?"Check the format and limits of the highlighted field.":"Bitte Format und Grenzen des markierten Felds prüfen."),"error");
  });
},true);
createRoot(document.getElementById("root")!).render(<><App/><ConfirmHost/><Toaster/></>);
