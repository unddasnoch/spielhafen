import {useEffect,useMemo,useRef,useState,type FormEvent,type ReactNode} from "react";
import {ACCESS_MODES,SETUP_PATHS,isVpsPath,type AccessMode,type CheckReport,type SetupCheck,type SetupPath,type SetupPathInfo} from "../../../packages/setup/index.ts";
import {api} from "./main.tsx";

export type AuthState={setup:boolean;authenticated:boolean;onboarded?:boolean};
type Profile={path:SetupPath;access:AccessMode;publicHost?:string;vpsHost?:string;completed:boolean;completedAt?:string;migrated?:boolean};
type UrlEntry={label:string;url:string;kind:"local"|"lan"|"domain"};
type CheckResponse=CheckReport&{path:SetupPath;access:AccessMode;detectedAccess:AccessMode;publicHost:string|null;vpsHost:string|null;recommendedPath:SetupPath|null;urls:UrlEntry[];currentHost:string};
type Step="account"|"path"|"check"|"done";
type IconName=SetupPathInfo["icon"]|"laptop"|"wifi"|"globe"|"check"|"alert"|"x"|"refresh"|"arrow"|"info"|"spark";

const ICONS:Record<IconName,ReactNode>={
  desktop:<><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></>,
  server:<><rect x="3" y="3.5" width="18" height="7.5" rx="2"/><rect x="3" y="13" width="18" height="7.5" rx="2"/><path d="M7 7.25h.01M7 16.75h.01M11 7.25h6M11 16.75h6"/></>,
  signal:<><path d="M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4"/><circle cx="12" cy="12" r="2"/><path d="M12 14v7"/></>,
  laptop:<><rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19.5h20"/></>,
  wifi:<><path d="M2.5 9.2a15 15 0 0 1 19 0M5.5 12.6a10.5 10.5 0 0 1 13 0M8.6 16a6 6 0 0 1 6.8 0M12 19.5h.01"/></>,
  globe:<><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 0 19M12 2.5a14.5 14.5 0 0 0 0 19"/></>,
  check:<path d="m5 12.5 4.2 4.2L19 6.8"/>,
  alert:<><path d="M12 9v4.5M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></>,
  x:<path d="M18 6 6 18M6 6l12 12"/>,
  refresh:<><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></>,
  arrow:<><path d="M5 12h14M13 6l6 6-6 6"/></>,
  info:<><circle cx="12" cy="12" r="9.5"/><path d="M12 16.5V11M12 7.5h.01"/></>,
  spark:<><path d="m12 3 1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3Z"/><path d="M19 16v4M17 18h4"/></>,
};

export function SetupIcon({name,size=20}:{name:IconName;size?:number}){
  return <svg className="setup-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ICONS[name]}</svg>;
}

const errorText=(error:unknown)=>error instanceof Error?error.message:"Bitte erneut versuchen.";

/** Für VPS-Wege gilt: Mit Domain → Zugriff über Domain, sonst aktueller Zugriff (lokal/LAN). */
function effectiveAccess(path:SetupPath|undefined,access:AccessMode,publicHost:string,detected:AccessMode|undefined):AccessMode{
  if(!path||!isVpsPath(path)) return access;
  if(publicHost.trim()) return "domain";
  return !detected||detected==="domain"?"lan":detected;
}

// ---------- Wiederverwendbare Bausteine ----------

export function PathPicker({value,onChange,recommended,disabled=false}:{value?:SetupPath;onChange:(path:SetupPath)=>void;recommended?:SetupPath;disabled?:boolean}){
  return <div className="path-list" role="radiogroup" aria-label="Dein Weg">
    {SETUP_PATHS.map(p=>{
      const selected=value===p.id;
      return <label key={p.id} className={`path-card accent-${p.accent}${selected?" is-selected":""}${disabled?" is-disabled":""}`}>
        <input type="radio" name="setup-path" value={p.id} checked={selected} disabled={disabled} onChange={()=>onChange(p.id)}/>
        <span className="path-card-icon" aria-hidden="true"><SetupIcon name={p.icon} size={32}/></span>
        <span className="path-card-body">
          <span className="path-card-top">
            <span className="path-card-badge">{p.badge}</span>
            {recommended===p.id&&<span className="path-card-rec"><SetupIcon name="spark" size={12}/> Passt zu dir</span>}
          </span>
          <span className="path-card-title">{p.title}</span>
          <span className="path-card-sub">{p.subtitle}</span>
          <span className="path-card-for">{p.forYou}</span>
          <span className="path-card-desc">{p.description}</span>
          {p.highlight&&<span className="path-card-highlight"><SetupIcon name="info" size={17}/><span>{p.highlight}</span></span>}
          <span className="path-card-facts">{p.facts.map(f=><span key={f} className="path-fact"><SetupIcon name="check" size={13}/>{f}</span>)}</span>
        </span>
        <span className="path-card-radio" aria-hidden="true">{selected&&<SetupIcon name="check" size={18}/>}</span>
      </label>;
    })}
  </div>;
}

function AccessPicker({value,onChange,disabled=false}:{value:AccessMode;onChange:(value:AccessMode)=>void;disabled?:boolean}){
  return <div className="access-cards" role="radiogroup" aria-label="Zugriff auf das Panel">
    {ACCESS_MODES.map(m=><label key={m.id} className={`access-card${value===m.id?" is-selected":""}${disabled?" is-disabled":""}`}>
      <input type="radio" name="setup-access" value={m.id} checked={value===m.id} disabled={disabled} onChange={()=>onChange(m.id)}/>
      <span className="access-card-icon" aria-hidden="true"><SetupIcon name={m.icon} size={22}/></span>
      <span className="access-card-body"><strong>{m.title}</strong><span>{m.description}</span></span>
      <span className="access-card-check" aria-hidden="true">{value===m.id&&<SetupIcon name="check" size={15}/>}</span>
    </label>)}
  </div>;
}

function CheckRow({check}:{check:SetupCheck}){
  const mark=check.status==="ok"?<SetupIcon name="check" size={14}/>:check.status==="missing"?<SetupIcon name="x" size={14}/>:<SetupIcon name="alert" size={14}/>;
  return <li className={`check-row status-${check.status}`}>
    <span className="check-mark" aria-hidden="true">{mark}</span>
    <div>
      <strong>{check.title}</strong>
      <p>{check.detail}</p>
      {check.hint&&<p className="check-hint"><b>So geht’s:</b> {check.hint}</p>}
    </div>
  </li>;
}

export function CheckReportView({report}:{report:CheckReport}){
  return <div className="check-report">
    {report.missing.length>0&&<div className="check-group check-missing">
      <h3><SetupIcon name="x" size={18}/> Das fehlt</h3>
      <ul className="check-list">{report.missing.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
    </div>}
    {report.recommended.length>0&&<div className="check-group check-recommended">
      <h3><SetupIcon name="alert" size={18}/> Das wird empfohlen</h3>
      <ul className="check-list">{report.recommended.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
    </div>}
    {report.ready.length>0&&<div className="check-group check-ready">
      <h3><SetupIcon name="check" size={18}/> Das ist da</h3>
      <ul className="check-list">{report.ready.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
    </div>}
    {report.info.length>0&&<div className="check-info">{report.info.map(i=><div key={i.id} className={`check-info-item tone-${i.tone}`}>
      <strong>{i.title}</strong><span>{i.detail}</span>
    </div>)}</div>}
  </div>;
}

function DetectionBanner({report}:{report?:CheckReport}){
  if(!report) return <div className="wizard-detection"><SetupIcon name="refresh" size={18}/><span>Anschluss und Empfehlung werden geprüft …</span></div>;
  const connection=report.info.find(i=>i.id==="connection");
  const tone=connection?.tone??"neutral";
  return <div className={`wizard-detection tone-${tone}`}>
    <SetupIcon name={tone==="ok"?"check":tone==="warn"?"alert":"info"} size={18}/>
    <span><b>{connection?.title??"Internetanschluss"}:</b> {connection?.detail??""}</span>
  </div>;
}

function VpsFields({path,publicHost,vpsHost,onPublicHost,onVpsHost,onCheck,checking,disabled}:{
  path:SetupPath;publicHost:string;vpsHost:string;onPublicHost:(value:string)=>void;onVpsHost:(value:string)=>void;
  onCheck:()=>void;checking:boolean;disabled:boolean;
}){
  return <div className="wizard-box">
    <h3><SetupIcon name="server" size={20}/> VPS / Cloud-Server</h3>
    <p>{path==="cgnat"
      ? "Du kannst keine Ports freigeben – dein VPS mit öffentlicher IPv4 übernimmt die öffentliche Adresse und leitet nur die Spielports verschlüsselt an deinen PC weiter. Trage die Adresse ein, wenn du schon einen VPS hast."
      : "Das Panel läuft später auf dem VPS und ist von überall erreichbar. Deine Spielserver bleiben auf diesem PC und verbinden sich per Tunnel. Trage die VPS-Adresse ein, wenn du schon einen hast."}</p>
    <div className="setup-fields">
      <label>VPS-Adresse (IP oder Hostname)
        <input value={vpsHost} onChange={e=>onVpsHost(e.target.value)} placeholder="z. B. 203.0.113.10 oder vps.meinedomain.de" autoComplete="off" spellCheck={false} disabled={disabled}/>
      </label>
      <label>Domain für HTTPS <em className="optional-tag">optional</em>
        <input value={publicHost} onChange={e=>onPublicHost(e.target.value)} placeholder="z. B. panel.meinedomain.de" autoComplete="off" spellCheck={false} disabled={disabled}/>
      </label>
    </div>
    <div className="vps-check-row">
      <button type="button" className="quiet" disabled={disabled||checking} onClick={onCheck}><SetupIcon name="refresh" size={16}/> {checking?"Prüfe …":"Adresse prüfen"}</button>
      <p className="setting-note">Die automatische VPS-Einrichtung (Panel + Tunnel) folgt in Etappe 2 – dein Profil wird gespeichert.</p>
    </div>
  </div>;
}

function UrlList({urls}:{urls:UrlEntry[]}){
  return <div className="url-list">{urls.map(u=><div key={u.url} className="url-row"><span>{u.label}</span><code>{u.url}</code></div>)}</div>;
}

// ---------- Ersteinrichtungs-Assistent ----------

export function SetupWizard({auth,onAuth,onDone}:{auth:AuthState;onAuth:(next:AuthState)=>void;onDone:(goCatalog:boolean)=>void}){
  const initialCode=useMemo(()=>/#setup=([A-Za-z0-9]+)/.exec(location.hash)?.[1]??"",[]);
  useEffect(()=>{ if(/#setup=/.test(location.hash)) history.replaceState(null,"",location.pathname+location.search); },[]);
  const [step,setStep]=useState<Step>(auth.authenticated?"path":"account");
  const [expired,setExpired]=useState(false);
  const [code,setCode]=useState(initialCode);
  const [password,setPassword]=useState("");
  const [repeat,setRepeat]=useState("");
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState("");
  const [path,setPath]=useState<SetupPath|undefined>();
  const [access,setAccess]=useState<AccessMode>("local");
  const [publicHost,setPublicHost]=useState("");
  const [vpsHost,setVpsHost]=useState("");
  const [check,setCheck]=useState<CheckResponse|undefined>();
  const [profile,setProfile]=useState<Profile|undefined>();
  const initialized=useRef(false);

  useEffect(()=>{ window.scrollTo(0,0); },[step]);
  useEffect(()=>{
    if(auth.authenticated) return;
    api("setup").then((data:any)=>{ if(data?.required) setExpired(Boolean(data.expired)); }).catch(()=>{});
  },[auth.authenticated]);

  async function fetchCheck(overrides:{path?:SetupPath;access?:AccessMode;publicHost?:string;vpsHost?:string}={}):Promise<CheckResponse>{
    const p=overrides.path??path;
    const ph=overrides.publicHost??publicHost;
    const vh=overrides.vpsHost??vpsHost;
    const params=new URLSearchParams();
    if(p) params.set("path",p);
    params.set("access",overrides.access??effectiveAccess(p,access,ph,check?.detectedAccess));
    if(ph.trim()) params.set("publicHost",ph.trim());
    if(vh.trim()) params.set("vpsHost",vh.trim());
    return await api("setup/check?"+params.toString()) as CheckResponse;
  }
  async function refreshCheck(overrides:{path?:SetupPath;access?:AccessMode;publicHost?:string;vpsHost?:string}={}){
    setChecking(true); setError("");
    try{ const data=await fetchCheck(overrides); setCheck(data); return data; }
    catch(e){ setError(errorText(e)); return undefined; }
    finally{ setChecking(false); }
  }

  useEffect(()=>{
    if(step!=="path"||check) return;
    let active=true;
    setChecking(true);
    fetchCheck().then(data=>{
      if(!active) return;
      setCheck(data);
      if(!initialized.current){
        initialized.current=true;
        setPath(previous=>previous??data.recommendedPath??undefined);
        setAccess(data.detectedAccess==="domain"?"lan":data.detectedAccess);
      }
    }).catch(e=>{ if(active) setError(errorText(e)); }).finally(()=>{ if(active) setChecking(false); });
    return ()=>{active=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[step,check]);

  useEffect(()=>{
    if(step!=="check") return;
    void refreshCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[step]);

  async function submitAccount(event:FormEvent){
    event.preventDefault();
    setError("");
    if(password.length<12){ setError("Das Passwort braucht mindestens 12 Zeichen."); return; }
    if(password!==repeat){ setError("Die Passwörter stimmen nicht überein."); return; }
    setBusy(true);
    try{
      await api("setup/account",{code:code.trim(),password});
      onAuth({setup:false,authenticated:true,onboarded:false});
      setPassword(""); setRepeat("");
      setStep("path");
    }catch(e){
      const message=errorText(e);
      setError(message);
      if(/abgelaufen/i.test(message)) setExpired(true);
    }finally{ setBusy(false); }
  }

  async function finish(){
    const selected=path??"local";
    const effective=effectiveAccess(selected,access,publicHost,check?.detectedAccess);
    if(selected==="local"&&effective==="domain"&&!publicHost.trim()){
      setError("Bitte eine Domain eintragen (z. B. panel.deinedomain.de) oder Zugriff „Heimnetz (LAN)“ wählen.");
      return;
    }
    setBusy(true); setError("");
    try{
      const body:Record<string,string>={path:selected,access:effective};
      if(publicHost.trim()) body.publicHost=publicHost.trim();
      if(vpsHost.trim()) body.vpsHost=vpsHost.trim();
      const result:any=await api("setup/profile",body);
      setProfile(result.profile);
      const fresh=await fetchCheck({path:selected,access:effective});
      setCheck(fresh);
      setStep("done");
    }catch(e){ setError(errorText(e)); }
    finally{ setBusy(false); }
  }

  const steps:[Step,string][]=[["account","Konto"],["path","Dein Weg"],["check","Systemcheck"],["done","Fertig"]];
  const currentIndex=steps.findIndex(([id])=>id===step);
  const savedPath=profile?.path??path??"local";
  const savedInfo=SETUP_PATHS.find(p=>p.id===savedPath)!;
  const effective=effectiveAccess(path,access,publicHost,check?.detectedAccess);
  const vps=isVpsPath(path);
  const openPoints=check?[...check.missing,...check.recommended]:[];

  return <section className="wizard" aria-labelledby="wizard-title">
    <header className="wizard-head">
      <small>SPIELHAFEN · ERSTEINRICHTUNG</small>
      <ol className="wizard-steps" aria-label="Fortschritt">
        {steps.map(([id,label],index)=><li key={id} className={index<currentIndex?"is-done":index===currentIndex?"is-current":""} aria-current={index===currentIndex?"step":undefined}>
          <span className="step-num" aria-hidden="true">{index<currentIndex?<SetupIcon name="check" size={14}/>:index+1}</span>
          {label}
        </li>)}
      </ol>
      {step==="account"&&<>
        <h1 id="wizard-title">Willkommen bei Spielhafen!</h1>
        <p>In drei kurzen Schritten ist dein Panel eingerichtet: Konto anlegen, deinen Weg wählen und den Systemcheck ansehen.</p>
      </>}
      {step==="path"&&<>
        <h1 id="wizard-title">Wo sollen deine Spiele laufen?</h1>
        <p>Wähle die Box, die auf den ersten Blick zu dir passt. Du kannst den Weg später jederzeit unter <b>System</b> ändern – Server, Daten und Backups bleiben dabei erhalten.</p>
      </>}
      {step==="check"&&<>
        <h1 id="wizard-title">Systemcheck: {SETUP_PATHS.find(p=>p.id===path)?.title??savedInfo.title}</h1>
        <p>Für deinen Weg „{SETUP_PATHS.find(p=>p.id===path)?.subtitle??savedInfo.subtitle}“: Das ist schon da, das wird empfohlen, das fehlt noch.</p>
      </>}
      {step==="done"&&<>
        <h1 id="wizard-title">Alles eingerichtet!</h1>
        <p>Dein Panel ist bereit. So sieht dein Aufbau aus – du kannst alles später unter <b>System</b> anpassen.</p>
      </>}
    </header>
    {error&&<p role="alert">{error}</p>}

    {step==="account"&&<form className="wizard-login-form" onSubmit={submitAccount}>
      {expired&&<div className="wizard-alert red" role="alert"><SetupIcon name="alert" size={18}/><span>Der Einrichtungscode ist abgelaufen. Starte das Panel neu (z. B. <code>./install.sh</code> oder <code>docker compose restart panel</code>) und öffne den neuen Link.</span></div>}
      <label>Einrichtungscode
        <input value={code} onChange={e=>setCode(e.target.value)} required autoComplete="off" spellCheck={false} placeholder="16-stelliger Code aus dem Installationslink" disabled={busy}/>
      </label>
      <p className="setting-note">Der Code steckt im Link vom Installationsskript, im Startfenster des Panels und in der Datei <code>data/SETUP-CODE.txt</code>.</p>
      <label>Admin-Passwort festlegen
        <input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} required minLength={12} maxLength={256} autoComplete="new-password" disabled={busy}/>
      </label>
      <label>Passwort wiederholen
        <input type={showPassword?"text":"password"} value={repeat} onChange={e=>setRepeat(e.target.value)} required minLength={12} maxLength={256} autoComplete="new-password" disabled={busy}/>
      </label>
      <label className="wizard-check"><input type="checkbox" checked={showPassword} onChange={e=>setShowPassword(e.target.checked)}/> Passwörter anzeigen</label>
      <p className="setting-note">Mindestens 12 Zeichen. Der Einrichtungscode ist 15 Minuten gültig.</p>
      <div className="wizard-actions">
        <button type="submit" disabled={busy||!code.trim()||!password||!repeat}>{busy?"Konto wird erstellt …":"Zugang erstellen →"}</button>
      </div>
    </form>}

    {step==="path"&&<>
      <DetectionBanner report={check}/>
      <PathPicker value={path} onChange={setPath} recommended={check?.recommendedPath??undefined} disabled={busy}/>
      <div className="wizard-footer">
        <p className="setting-note">{checking&&!check?"Empfehlung wird geprüft …":"Die Box mit „Passt zu dir“ ist nur ein Vorschlag – du entscheidest."}</p>
        <div className="wizard-actions">
          <button type="button" disabled={!path||busy} onClick={()=>{setError("");setStep("check");}}>Weiter zum Systemcheck <SetupIcon name="arrow" size={17}/></button>
        </div>
      </div>
    </>}

    {step==="check"&&<>
      {check?<CheckReportView report={check}/>:<p className="setting-note">{checking?"System wird geprüft …":"Noch kein Prüfergebnis – klicke auf „Erneut prüfen“."}</p>}
      {vps&&path?<VpsFields path={path} publicHost={publicHost} vpsHost={vpsHost} onPublicHost={setPublicHost} onVpsHost={setVpsHost}
        onCheck={()=>void refreshCheck()} checking={checking} disabled={busy}/>:
      <div className="wizard-box">
        <h3><SetupIcon name="globe" size={20}/> Zugriff auf das Panel</h3>
        <p>Wie möchtest du das Panel öffnen? Die Auswahl gilt sofort nach dem Speichern.</p>
        <AccessPicker value={effective} onChange={value=>{setAccess(value); void refreshCheck({access:value});}} disabled={busy}/>
        {effective==="domain"&&<label className="wizard-domain">Domain
          <input value={publicHost} onChange={e=>setPublicHost(e.target.value)} placeholder="z. B. panel.meinedomain.de" autoComplete="off" spellCheck={false} disabled={busy}/>
        </label>}
        {effective==="local"&&check?.detectedAccess&&check.detectedAccess!=="local"&&<div className="wizard-alert">
          <SetupIcon name="alert" size={18}/><span>Du öffnest das Panel gerade über <code>{check.currentHost}</code>. Mit „Nur dieser PC“ erreichst du es danach nur noch lokal unter <code>{check.urls.find(u=>u.kind==="local")?.url??"http://127.0.0.1:3000"}</code>.</span>
        </div>}
      </div>}
      <div className="wizard-footer">
        <p className="setting-note">Der Systemcheck läuft live – „Erneut prüfen“ aktualisiert alle Punkte.</p>
        <div className="wizard-actions">
          <button type="button" className="quiet" disabled={busy} onClick={()=>{setError("");setStep("path");}}>Zurück</button>
          <button type="button" className="quiet" disabled={busy||checking} onClick={()=>void refreshCheck()}><SetupIcon name="refresh" size={16}/> {checking?"Prüfe …":"Erneut prüfen"}</button>
          <button type="button" disabled={busy||checking} onClick={()=>void finish()}>{busy?"Speichert …":check?.missing.length?"Trotzdem weiter →":"Weiter →"}</button>
        </div>
      </div>
    </>}

    {step==="done"&&<div className="wizard-success">
      <div className="wizard-hero">
        <span className="wizard-hero-icon" aria-hidden="true"><SetupIcon name="check" size={34}/></span>
        <div><strong>{savedInfo.title} · {savedInfo.subtitle}</strong>
          <p>{isVpsPath(savedPath)?"Weg gespeichert. Die VPS-Verbindung wird in der nächsten Etappe automatisch eingerichtet.":"Weg gespeichert. Alles Weitere kannst du sofort starten."}</p></div>
      </div>
      <div className="wizard-summary">
        <div className="summary-tile"><small>DEIN WEG</small><strong><SetupIcon name={savedInfo.icon} size={20}/> {savedInfo.title}</strong><p>{savedInfo.subtitle}</p></div>
        <div className="summary-tile"><small>ZUGRIFF</small><strong><SetupIcon name="globe" size={20}/> {check?.urls.length===1?"1 Adresse":`${check?.urls.length??0} Adressen`}</strong>
          <UrlList urls={check?.urls??[]}/>
        </div>
        <div className="summary-tile"><small>SYSTEMCHECK</small><strong><SetupIcon name={openPoints.length?"alert":"check"} size={20}/> {openPoints.length?`${openPoints.length} offen`:"Alles bereit"}</strong>
          <p>{check?.missing.length?`${check.missing.length} Pflichtpunkt${check.missing.length===1?"":"e"} fehlt${check.missing.length===1?"":"en"}.`:"Keine Pflichtpunkte offen."}{check?.recommended.length?` ${check.recommended.length} Empfehlung${check.recommended.length===1?"":"en"} offen.`:""}</p>
        </div>
      </div>
      {openPoints.length>0&&<div className="wizard-open">
        <h3><SetupIcon name="info" size={18}/> Noch offen – später unter „System“ erledigen</h3>
        <ul className="check-list">{openPoints.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
      </div>}
      {isVpsPath(savedPath)&&<div className="wizard-next">
        <strong><SetupIcon name="arrow" size={17}/> So geht’s weiter</strong>
        <p>Dein Weg ist gespeichert. Die automatische VPS-Einrichtung – {savedPath==="cgnat"?"VPS als Türöffner für deine Spielports inklusive HTTPS":"Panel auf dem VPS plus Tunnel zu deinen Spielen"} – folgt in der nächsten Etappe. Halte dafür einen VPS mit öffentlicher IPv4{profile?.vpsHost?` (${profile.vpsHost})`:" und deine Domain"} bereit. Dein Panel und deine Spiele laufen bis dahin ganz normal lokal.</p>
      </div>}
      <div className="wizard-footer">
        <p className="setting-note">Du kannst Weg und Zugriff jederzeit unter <b>System</b> ändern.</p>
        <div className="wizard-actions">
          <button type="button" className="quiet" onClick={()=>onDone(false)}>Zur Startseite</button>
          <button type="button" onClick={()=>onDone(true)}>Erstes Spiel einrichten <SetupIcon name="arrow" size={17}/></button>
        </div>
      </div>
    </div>}
  </section>;
}

// ---------- System & Zugriff (nach der Ersteinrichtung) ----------

export function SystemPage(){
  const [path,setPath]=useState<SetupPath>("local");
  const [access,setAccess]=useState<AccessMode>("local");
  const [publicHost,setPublicHost]=useState("");
  const [vpsHost,setVpsHost]=useState("");
  const [check,setCheck]=useState<CheckResponse|undefined>();
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState("");
  const ready=!loading&&!!check;
  const detected=check?.detectedAccess??"local";
  const effective=effectiveAccess(path,access,publicHost,detected);

  useEffect(()=>{
    let active=true;
    (async()=>{
      try{
        const [profileResult,initial]=await Promise.all([api("setup/profile"),api("setup/check")]);
        if(!active) return;
        const profile:Profile|null=profileResult?.profile??null;
        const initialCheck=initial as CheckResponse;
        setPath(profile?.path??initialCheck.path??"local");
        setAccess(profile?.access??(initialCheck.detectedAccess==="domain"?"lan":initialCheck.detectedAccess));
        setPublicHost(profile?.publicHost??"");
        setVpsHost(profile?.vpsHost??"");
        setCheck(initialCheck);
      }catch(e){ if(active) setError(errorText(e)); }
      finally{ if(active) setLoading(false); }
    })();
    return ()=>{active=false;};
  },[]);

  function queryFor(p:SetupPath,a:AccessMode,ph:string,vh:string){
    const params=new URLSearchParams({path:p,access:a});
    if(ph.trim()) params.set("publicHost",ph.trim());
    if(vh.trim()) params.set("vpsHost",vh.trim());
    return params.toString();
  }
  async function refresh(){
    if(!ready) return;
    setChecking(true); setError(""); setSaved("");
    try{ setCheck(await api("setup/check?"+queryFor(path,effectiveAccess(path,access,publicHost,detected),publicHost,vpsHost)) as CheckResponse); }
    catch(e){ setError(errorText(e)); }
    finally{ setChecking(false); }
  }
  useEffect(()=>{
    if(!ready) return;
    const timer=setTimeout(()=>{ void refresh(); },300);
    return ()=>clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[path,access,publicHost,vpsHost]);

  async function save(){
    setError(""); setSaved("");
    const effectiveNow=effectiveAccess(path,access,publicHost,detected);
    if(path==="local"&&effectiveNow==="domain"&&!publicHost.trim()){
      setError("Bitte eine Domain eintragen (z. B. panel.deinedomain.de) oder Zugriff „Heimnetz (LAN)“ wählen.");
      return;
    }
    setBusy(true);
    try{
      const body:Record<string,string>={path,access:effectiveNow};
      if(publicHost.trim()) body.publicHost=publicHost.trim();
      if(vpsHost.trim()) body.vpsHost=vpsHost.trim();
      await api("setup/profile",body);
      setAccess(effectiveNow);
      setCheck(await api("setup/check?"+queryFor(path,effectiveNow,publicHost,vpsHost)) as CheckResponse);
      setSaved("Gespeichert – Weg und Zugriff gelten sofort.");
    }catch(e){ setError(errorText(e)); }
    finally{ setBusy(false); }
  }

  return <>
    <div className="server-page-heading">
      <div><small>SYSTEM & ZUGRIFF</small><h2>System</h2>
        <p>Dein Weg, Zugriff und Systemstatus – jederzeit änderbar, ohne Server oder Daten zu verlieren.</p></div>
      <button className="quiet" disabled={busy||loading||checking} onClick={()=>void refresh()}><SetupIcon name="refresh" size={16}/> {checking?"Prüfe …":"Prüfen"}</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {loading?<p className="setting-note">System wird geprüft …</p>:<>
      <section className="system-section">
        <h2>Dein Weg</h2>
        <p>Der Wechsel gilt sofort nach dem Speichern. Laufende Server, Daten und Backups bleiben erhalten.</p>
        <PathPicker value={path} onChange={value=>{setPath(value);setSaved("");}} recommended={check?.recommendedPath??undefined} disabled={busy}/>
      </section>
      <section className="system-section">
        <h2>Zugriff</h2>
        {isVpsPath(path)
          ? <VpsFields path={path} publicHost={publicHost} vpsHost={vpsHost} onPublicHost={setPublicHost} onVpsHost={setVpsHost} onCheck={()=>void refresh()} checking={checking} disabled={busy}/>
          : <>
            <p>Wie möchtest du das Panel öffnen?</p>
            <AccessPicker value={access} onChange={value=>{setAccess(value);setSaved("");}} disabled={busy}/>
            {access==="domain"&&<label className="wizard-domain">Domain
              <input value={publicHost} onChange={e=>setPublicHost(e.target.value)} placeholder="z. B. panel.meinedomain.de" autoComplete="off" spellCheck={false} disabled={busy}/>
            </label>}
          </>}
        {check&&<div className="system-urls">
          <small>ERREICHBAR UNTER</small>
          <UrlList urls={check.urls}/>
          <p className="setting-note">Der Host-Filter erlaubt nur Loopback{access!=="local"||isVpsPath(path)?", LAN-Adressen":""}{check.publicHost?", die Domain":""} – fremde Host-Header werden mit 403 abgelehnt. Änderungen wirken sofort nach dem Speichern.</p>
        </div>}
      </section>
      <section className="system-section">
        <h2>Systemcheck</h2>
        {check?<CheckReportView report={check}/>:<p className="setting-note">Noch kein Prüfergebnis.</p>}
      </section>
      <div className="wizard-footer system-footer">
        {saved?<p role="status" className="inline-success">{saved}</p>:<p className="setting-note">Weg oder Zugriff ändern und speichern – der Systemcheck aktualisiert sich automatisch.</p>}
        <div className="wizard-actions">
          <button type="button" disabled={busy} onClick={()=>void save()}>{busy?"Speichert …":"Speichern"}</button>
        </div>
      </div>
    </>}
  </>;
}
