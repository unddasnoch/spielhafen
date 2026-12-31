import {SetupFlow,StatusBox,ActionBar,Switch} from "./ui.tsx";
import {AddressBox} from "./network.tsx";
import {SetupCodeHelp} from "./setup-code-help.tsx";
import {setupOutcome} from "../../../packages/setup/index.ts";
import {ModePicker,modes,PasswordEntry,Strength,takeSetupCode,type Mode} from "./first-run.tsx";
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from "react";
import {
  ACCESS_MODES,MAIN_SETUP_PATHS,MORE_SETUP_PATHS,isLocalPanelPath,isVpsPath,setupPathInfo,usesExternalServer,
  type AccessMode,type CheckReport,type SetupCheck,type SetupPath,type SetupPathInfo,type VpnProvider,
} from "../../../packages/setup/index.ts";
import {api} from "./main.tsx";
import {toast} from "./toast.tsx";
import {AccountSecurity} from "./account.tsx";
import {english} from "./language.ts";
import {MemberAdmin,type MemberIdentity} from "./members.tsx";
import {PortsOverview} from "./ports.tsx";
import {VpsTunnelBox} from "./vps-tunnel.tsx";
import {NetworkMap} from "./network-map.tsx";
import {Fleet} from "./fleet.tsx";

export type AuthState={setup:boolean;authenticated:boolean;onboarded?:boolean;member?:MemberIdentity};
type ProfileDetails={vpnProvider?:VpnProvider;vpnAddress?:string;vpnPanel?:boolean};
type Profile={path:SetupPath;access:AccessMode;publicHost?:string;vpsHost?:string;details?:ProfileDetails;completed:boolean;completedAt?:string;migrated?:boolean};
type UrlKind="local"|"lan"|"vpn"|"domain";
type UrlEntry={label:string;url:string;kind:UrlKind};
type CheckAction={label:string;explanation:string};
type CheckResponse=CheckReport&{path:SetupPath;access:AccessMode;detectedAccess:AccessMode;publicHost:string|null;vpsHost:string|null;
  vpnProvider:VpnProvider|null;vpnAddress:string|null;tailscaleIp:string|null;recommendedPath:SetupPath|null;urls:UrlEntry[];lanIps:string[];
  currentHost:string;actions:{startDocker?:CheckAction}};
type RelayStatus={dockerReachable:boolean;secretStored:boolean;container:string;running:boolean;started:boolean;logs:string;containerName:string;image:string};
type VpnStatus={automatic:boolean;dockerReachable:boolean;tailscale:{container:string;running:boolean;ip:string|null;keyStored:boolean;logs:string;containerName:string;image:string};zerotier:{automatic:boolean}};
type Step="account"|"path"|"configure";

function FinishWindow({children,back}:{children:ReactNode;back?:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="setup-dialog finish-window" aria-labelledby="finish-title"
    onCancel={e=>{e.preventDefault();back?.();}}>{children}</dialog>;
}
type IconName=SetupPathInfo["icon"]|"laptop"|"wifi"|"globe"|"check"|"alert"|"x"|"refresh"|"arrow"|"info"|"spark"|"chevron"|"copy";

const ICONS:Record<IconName,ReactNode>={
  desktop:<><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></>,
  server:<><rect x="3" y="3.5" width="18" height="7.5" rx="2"/><rect x="3" y="13" width="18" height="7.5" rx="2"/><path d="M7 7.25h.01M7 16.75h.01M11 7.25h6M11 16.75h6"/></>,
  signal:<><path d="M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4"/><circle cx="12" cy="12" r="2"/><path d="M12 14v7"/></>,
  router:<><rect x="2.5" y="13.5" width="19" height="7.5" rx="2"/><path d="M6.5 17.25h.01M10 17.25h.01M15 17.25h4.5"/><path d="M12 13.5v-3M8.5 10.5a5 5 0 0 1 7 0M5.5 7.5a9.5 9.5 0 0 1 13 0"/></>,
  stack:<><path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/></>,
  lock:<><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/></>,
  broadcast:<><circle cx="12" cy="12" r="2.2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8"/></>,
  network:<><rect x="9" y="3" width="6" height="4.5" rx="1.5"/><rect x="3" y="16.5" width="6" height="4.5" rx="1.5"/><rect x="15" y="16.5" width="6" height="4.5" rx="1.5"/><path d="M12 7.5v4.5M6 16.5v-4.5h12v4.5"/></>,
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
  chevron:<path d="m6 9 6 6 6-6"/>,
  copy:<><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5a1.5 1.5 0 0 0-1.5-1.5h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></>,
};

export function SetupIcon({name,size=20}:{name:IconName;size?:number}){
  return <svg className="setup-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ICONS[name]}</svg>;
}

const errorText=(error:unknown)=>error instanceof Error?error.message:"Bitte erneut versuchen.";

/** Für alle Wege außer LOKAL/EIGENE IPv4: Zugriff über Domain, wenn eine Domain gesetzt ist, sonst aktueller Zugriff (lokal/LAN). */
function effectiveAccess(path:SetupPath|undefined,access:AccessMode,publicHost:string,detected:AccessMode|undefined):AccessMode{
  if(!path||isLocalPanelPath(path)) return access;
  if(publicHost.trim()) return "domain";
  return !detected||detected==="domain"?"lan":detected;
}

async function copyToClipboard(text:string){
  try{ if(navigator.clipboard?.writeText){ await navigator.clipboard.writeText(text); return true; } }catch{}
  try{
    const area=document.createElement("textarea");
    area.value=text;area.setAttribute("readonly","");area.style.position="fixed";area.style.left="-9999px";area.style.top="0";area.style.opacity="0";
    document.body.appendChild(area);area.focus();area.select();area.setSelectionRange(0,text.length);
    const ok=document.execCommand("copy");area.remove();return ok;
  }catch{ return false; }
}

// ---------- Wiederverwendbare Bausteine ----------

function ConsentDialog({title,intro,points=[],confirmLabel,cancelLabel="Abbrechen",busy,error,onConfirm,onCancel,children}:{
  title:string;intro?:string;points?:string[];confirmLabel:string;cancelLabel?:string;busy:boolean;error?:string;
  onConfirm:()=>void;onCancel:()=>void;children?:ReactNode;
}){
  return <div className="modal-backdrop">
    <section className="consent-dialog" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <h3 id="consent-title">{title}</h3>
      {intro&&<p>{intro}</p>}
      {points.filter(Boolean).length>0&&<ul className="consent-points">{points.filter(Boolean).map((point,index)=><li key={index}>{point}</li>)}</ul>}
      {children}
      {error&&<p role="alert">{error}</p>}
      <div className="consent-actions">
        <button type="button" className="quiet" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
        <button type="button" disabled={busy} onClick={onConfirm}>{busy?"Bitte warten …":confirmLabel}</button>
      </div>
    </section>
  </div>;
}

function CommandBox({command,title}:{command:string;title?:string}){
  async function copy(){
    const ok=await copyToClipboard(command);
    toast(ok?"Befehl in die Zwischenablage kopiert":"Kopieren fehlgeschlagen – bitte den Befehl markieren und kopieren",ok?"success":"error");
  }
  return <div className="command-box">
    {title&&<small>{title}</small>}
    <pre><code>{command}</code></pre>
    <button type="button" className="quiet" onClick={()=>void copy()}><SetupIcon name="copy" size={16}/> Befehl kopieren</button>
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

function CheckRow({check,action}:{check:SetupCheck;action?:ReactNode}){
  const mark=check.status==="ok"?<SetupIcon name="check" size={14}/>:check.status==="missing"?<SetupIcon name="x" size={14}/>:<SetupIcon name="alert" size={14}/>;
  return <li className={`check-row status-${check.status}`}>
    <span className="check-mark" aria-hidden="true">{mark}</span>
    <div>
      <strong>{check.title}</strong>
      <p>{check.detail}</p>
      {check.hint&&<p className="check-hint"><b>So geht’s:</b> {check.hint}</p>}
      {action}
    </div>
  </li>;
}

export function CheckReportView({report,actions,onAction,hideMissing}:{report:CheckReport;actions?:CheckResponse["actions"];onAction?:(action:"start-docker")=>void;hideMissing?:boolean}){
  const dockerAction=actions?.startDocker&&onAction
    ? <button type="button" className="quiet check-fix" onClick={()=>onAction("start-docker")}>{actions.startDocker.label}</button>
    : null;
  return <div className="check-report">
    {!hideMissing&&report.missing.length>0&&<div className="check-group check-missing">
      <h3><SetupIcon name="x" size={18}/> Das fehlt</h3>
      <ul className="check-list">{report.missing.map(c=><CheckRow key={c.id} check={c} action={c.id==="docker"?dockerAction:undefined}/>)}</ul>
    </div>}
    {report.recommended.length>0&&<div className="check-group check-recommended">
      <h3><SetupIcon name="alert" size={18}/> Das wird empfohlen</h3>
      <ul className="check-list">{report.recommended.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
    </div>}
    {report.ready.length>0&&<div className="check-group check-ready">
      <h3><SetupIcon name="check" size={18}/> Das ist da</h3>
      <ul className="check-list">{report.ready.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
    </div>}
    {report.info.length>0&&<details className="setup-block"><summary>{english?"Technical details":"Technische Details"}</summary><div className="check-info">{report.info.map(i=><div key={i.id} className={`check-info-item tone-${i.tone}`}>
      <strong>{i.tone==="ok"?"✓":i.tone==="warn"?"!":"ⓘ"} {i.title}</strong><span>{i.detail}</span>
    </div>)}</div></details>}
    {report.ready.concat(report.missing).some(c=>c.id==="downloads")&&<details className="setup-block">
      <summary>{english?"Configure advanced storage locations":"Erweiterte Speicherorte konfigurieren"}</summary>
      <p>{english?"Set these paths in the startup environment and restart. Keep existing volume paths.":"Pfade in der Startumgebung setzen und neu starten. Pfade belegter Volumes beibehalten."}</p>
      <ul><li><code>PANEL_STORAGE_ROOT</code> · {english?"Game data":"Spielserverdaten"}</li>
        <li><code>PANEL_BACKUP_ROOT</code> · {english?"Separate backups":"Separate Sicherungen"}</li>
        <li><code>TMPDIR</code> / <code>TEMP</code> · {english?"Temporary downloads":"Temporäre Downloads"} (Linux / Windows)</li></ul>
      <a href="https://github.com/unddasnoch/spielhafen#daten-und-sicherung" target="_blank" rel="noreferrer">{english?"Mounts, host paths and migration":"Mounts, Hostpfade und Speicherwechsel"} ↗</a>
    </details>}
  </div>;
}

function useDockerFix(refresh:()=>Promise<unknown>){
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function confirm(){
    setBusy(true); setError("");
    try{
      const result:any=await api("system/fix",{action:"start-docker"});
      setOpen(false);
      toast(result?.message??"Docker wurde gestartet");
      await refresh();
    }catch(e){ setError(errorText(e)); }
    finally{ setBusy(false); }
  }
  return {open,setOpen,busy,error,setError,confirm};
}

function DockerFixDialog({check,fix}:{check?:CheckResponse;fix:ReturnType<typeof useDockerFix>}){
  if(!fix.open||!check?.actions?.startDocker) return null;
  const action=check.actions.startDocker;
  return <ConsentDialog title={action.label} intro="Docker antwortet nicht – ohne Docker können keine Spielserver laufen."
    points={[action.explanation]} confirmLabel={action.label} busy={fix.busy} error={fix.error}
    onCancel={()=>{if(!fix.busy){fix.setOpen(false);fix.setError("");}}} onConfirm={()=>void fix.confirm()}/>;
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

function VpsFields({path,publicHost,vpsHost,onPublicHost,onVpsHost,onCheck,checking,disabled,https=true}:{
  https?:boolean;
  path:"vps-panel"|"cgnat"|"server";publicHost:string;vpsHost:string;onPublicHost:(value:string)=>void;onVpsHost:(value:string)=>void;
  onCheck:()=>void;checking:boolean;disabled:boolean;
}){
  const server=path==="server";
  return <div className="wizard-box">
    <h3><SetupIcon name={server?"stack":"server"} size={20}/> {server?"Server (VPS oder Root-Server)":"VPS / Cloud-Server"}</h3>
    <p>{path==="cgnat"
      ? "Ein VPS mit öffentlicher IPv4 leitet ausgewählte Spielports verschlüsselt an den Heimserver weiter. Für das Panel kannst du zusätzlich HTTPS einrichten."
      : server
        ? "Panel und Spiele sollen auf einem Server laufen. Auf dem Server führst du ./install.sh aus (Befehl unten); hier planst du das Ziel und prüfst die Erreichbarkeit."
        : "Der VPS veröffentlicht die Panel-Anmeldung unter deiner HTTPS-Domain. Das Panel und seine Spielserver bleiben auf dem Heimserver und verbinden sich ausgehend mit dem VPS."}</p>
    <div className="setup-fields">
      <label>{server?"Server-Adresse (IP oder Hostname)":"VPS-Adresse (IP oder Hostname)"}
        <input value={vpsHost} onChange={e=>onVpsHost(e.target.value)} placeholder={server?"z. B. 203.0.113.10 oder server.meinedomain.de":"z. B. 203.0.113.10 oder vps.meinedomain.de"} autoComplete="off" spellCheck={false} disabled={disabled}/>
      </label>
      {https&&<label>Domain für HTTPS {path==="server"&&<em className="optional-tag">optional</em>}
        <input value={publicHost} onChange={e=>onPublicHost(e.target.value)} placeholder="z. B. panel.meinedomain.de" autoComplete="off" spellCheck={false} disabled={disabled}/>
      </label>}
    </div>
    <div className="vps-check-row">
      <button type="button" className="quiet" disabled={disabled||checking} onClick={onCheck}><SetupIcon name="refresh" size={16}/> {checking?"Prüfe …":"Adresse prüfen"}</button>
      <p className="setting-note">{server
        ? "Der Server braucht Linux x86_64 mit öffentlicher IPv4; ./install.sh installiert Docker bei Bedarf automatisch."
        : "Speichere das Zugriffsprofil. Danach kannst du die zusammengehörigen Docker-Pakete für den VPS und den Heimserver erstellen."}</p>
    </div>
  </div>;
}

function ServerCommandBox({publicHost}:{publicHost:string}){
  const host=publicHost.trim()||"panel.deinedomain.de";
  const command=`git clone https://github.com/unddasnoch/spielhafen.git\ncd spielhafen\n./install.sh --public-host ${host}`;
  return <div className="wizard-box">
    <h3><SetupIcon name="stack" size={20}/> So richtest du den Server ein</h3>
    <p>Melde dich per SSH auf dem Server an (Linux x86_64 mit öffentlicher IPv4) und führe diese Befehle aus. Das Installationsskript prüft den Server, installiert Docker bei Bedarf, startet das Panel und zeigt dort wieder einen Setup-Link – deine Spiele richtest du danach im Panel ein.</p>
    <CommandBox command={command}/>
    <p className="setting-note">Ohne Domain erreichst du das Panel später unter <code>http://Server-IP:Port</code>; mit Domain (A-Eintrag auf die Server-IP) wird <code>--public-host</code> gesetzt und HTTPS übernimmt ein Reverse Proxy.</p>
  </div>;
}

function StandardAccess(){
  return <section translate="no">
    <h3>{english?"Game access · Standard":"Spielzugriff · Standard"}</h3>
    <p>{english?"Home network: players use the host’s LAN IP and game port. Spielhafen binds game ports automatically when a new server starts.":"Heimnetz: Mitspieler nutzen die Host-IP und den Spielport. Spielhafen bindet die Spielports beim Start neuer Server automatisch."}</p>
    <p>{english?"Internet: forward the TCP/UDP ports shown under Ports to that IP in your router. Players use your public IPv4 and game port. Check the host firewall. Behind CGNAT, use a tunnel such as playit.gg.":"Internet: Leite im Router die unter Ports gezeigten TCP-/UDP-Spielports an diese IP weiter. Mitspieler nutzen deine öffentliche IPv4 und den Spielport. Prüfe die Host-Firewall. Bei CGNAT hilft ein Tunnel wie playit.gg."}</p>
  </section>;
}
function PortForwardBox({check}:{check?:CheckResponse}){
  const lan=check?.lanIps?.[0];
  const publicIp=check?.info.find(i=>i.id==="connection")?.detail.match(/(\d{1,3}(?:\.\d{1,3}){3})/)?.[1];
  return <div className="wizard-box">
    <h3><SetupIcon name="router" size={20}/> Portfreigabe im Router</h3>
    <p>Dein Router muss die Spielports an diesen PC weiterleiten. Das Panel kann das nicht bei jedem Router automatisch – diese Schritte führen dich durch:</p>
    <ol className="relay-steps">
      <li>Im Router eine <b>Portweiterleitung (Port Forwarding)</b> für die Spielports anlegen: Ziel ist die LAN-Adresse dieses PCs{lan?<> (<code>{lan}</code>)</>:null}, Protokoll TCP/UDP je nach Spiel. Die konkreten Ports stehen bei jedem Server unter „Meine Server“ (Beispiele: Minecraft 25565/TCP, FiveM 30120/UDP, Call of Duty 28960/UDP).</li>
      <li>Testen: Server starten und von außerhalb des Heimnetzes (z. B. Handy mit mobilen Daten) mit <code>{publicIp??"<öffentliche-IP>"}:Port</code> verbinden.</li>
      <li>Damit die Adresse gleich bleibt: Im Router <b>DynDNS</b> einrichten (z. B. kostenlose Subdomain).</li>
      <li>Das Panel selbst nicht im Router freigeben – für Fernzugriff auf das Panel besser <b>Domain / HTTPS</b> über einen Reverse Proxy wählen.</li>
    </ol>
  </div>;
}

function FleetNote(){
  return <div className="wizard-box">
    <h3><SetupIcon name="network" size={20}/> Nodes</h3>
    <p>Hosts unter System → Nodes koppeln. Für entfernte Hosts den bisherigen HTTPS-Zugriff beibehalten.</p>
  </div>;
}

function VpnBox({provider,onProvider,vpnAddress,onVpnAddress,disabled,onChanged}:{
  provider:VpnProvider;onProvider:(provider:VpnProvider)=>void;vpnAddress:string;onVpnAddress:(value:string)=>void;
  disabled:boolean;onChanged:(overrides?:{vpnProvider?:VpnProvider;vpnAddress?:string})=>void;
}){
  const [status,setStatus]=useState<VpnStatus>();
  const [error,setError]=useState("");
  const [dialog,setDialog]=useState<null|"connect"|"disconnect">(null);
  const [authKey,setAuthKey]=useState("");
  const [busy,setBusy]=useState(false);
  const [dialogError,setDialogError]=useState("");
  async function load(){
    try{ setStatus(await api("vpn/status") as VpnStatus); setError(""); }
    catch(e){ setError(errorText(e)); }
  }
  useEffect(()=>{ void load(); },[]);
  const ts=status?.tailscale;
  async function connect(){
    setBusy(true); setDialogError("");
    try{
      const result:any=await api("vpn/tailscale/connect",authKey.trim()?{authKey:authKey.trim()}:{});
      setAuthKey(""); setDialog(null);
      await load();
      const ip:string|null=result?.ip??result?.tailscale?.ip??null;
      if(ip&&!vpnAddress.trim()){ onVpnAddress(ip); toast(`Tailscale verbunden – Adresse ${ip} übernommen`); onChanged({vpnAddress:ip}); }
      else { toast("Tailscale verbunden"); onChanged(); }
    }catch(e){ setDialogError(errorText(e)); await load(); }
    finally{ setBusy(false); }
  }
  async function disconnect(){
    setBusy(true); setDialogError("");
    try{ await api("vpn/tailscale/disconnect",{}); setDialog(null); await load(); onChanged(); toast("Tailscale getrennt – Auth-Key bleibt gespeichert"); }
    catch(e){ setDialogError(errorText(e)); }
    finally{ setBusy(false); }
  }
  return <div className="wizard-box vpn-box">
    <h3><SetupIcon name="lock" size={20}/> Privates VPN (Tailscale / ZeroTier)</h3>
    <p>Nur Mitglieder im VPN erreichen Panel und Spiele – kein Port im Router, kein VPS nötig.</p>
    <div className="provider-choice" role="radiogroup" aria-label="VPN-Anbieter">
      {(["tailscale","zerotier"] as const).map(p=><label key={p} className={`provider-option${provider===p?" is-selected":""}`}>
        <input type="radio" name="vpn-provider" value={p} checked={provider===p} disabled={disabled||busy} onChange={()=>{onProvider(p); onChanged({vpnProvider:p});}}/>
        {p==="tailscale"?"Tailscale":"ZeroTier"}
      </label>)}
    </div>
    {provider==="tailscale"?<div className="vpn-panel">
      <div className="vpn-status">
        <span className={`status-dot${ts?.running?" is-on":""}`} aria-hidden="true"/>
        <span>{ts?.running?`Tailscale-Container läuft${ts.ip?` · IP ${ts.ip}`:""}`:ts?.container==="unknown"?"Container-Status unbekannt":"Tailscale-Container ist nicht gestartet"}{ts?.keyStored?" · Auth-Key gespeichert":" · kein Auth-Key gespeichert"}</span>
      </div>
      {status&&!status.dockerReachable&&<p className="setting-note">Docker ist nicht erreichbar – automatisch verbinden geht erst, wenn Docker läuft (Systemcheck unter „System“).</p>}
      {!ts?.running&&ts?.ip&&<p className="setting-note">Tailscale auf dem Host erkannt: <b>{ts.ip}</b></p>}
      <div className="vpn-actions">
        {ts?.running
          ? <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>{setDialogError("");setDialog("disconnect");}}>Tailscale trennen</button>
          : status?.automatic&&status.dockerReachable&&<button type="button" disabled={disabled||busy} onClick={()=>{setDialogError("");setDialog("connect");}}>Mit Tailscale verbinden</button>}
        <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>void load()}><SetupIcon name="refresh" size={15}/> Status aktualisieren</button>
        {ts?.ip&&ts.ip!==vpnAddress.trim()&&<button type="button" className="quiet" disabled={disabled} onClick={()=>{onVpnAddress(ts.ip!);onChanged({vpnAddress:ts.ip!});}}>Adresse übernehmen ({ts.ip})</button>}
      </div>
      {ts?.logs&&<details className="container-logs"><summary>Logs des Tailscale-Containers</summary><pre>{ts.logs}</pre></details>}
      <p className="setting-note">{status?.automatic?"Integration für Linux mit /dev/net/tun und NET_ADMIN. Docker Desktop: Host-App verwenden. ":"Manuelle Einrichtung: "}<a href="https://tailscale.com/download" target="_blank" rel="noreferrer">Tailscale</a> auf dem Host installieren, anmelden, das Gerät im Tailnet autorisieren und die zugewiesene Adresse eintragen.</p>
    </div>:<div className="vpn-guide">
      <p><b>ZeroTier:</b> Auf dem Host ZeroTier installieren, Netzwerk beitreten und den Rechner im ZeroTier-Central freischalten. Danach die angezeigte IPv4-Adresse unten eintragen.</p>
      <ol>
        <li>ZeroTier One auf dem Host installieren (zerotier.com/download).</li>
        <li>Auf dem Host: <code>zerotier-cli join &lt;Netzwerk-ID&gt;</code></li>
        <li>Im ZeroTier-Central das neue Mitglied freischalten.</li>
        <li>Die ZeroTier-IPv4-Adresse (z. B. 10.147.20.5) unten eintragen und Freunde einladen.</li>
      </ol>
    </div>}
    <label className="wizard-domain">VPN-Adresse dieses Rechners
      <input value={vpnAddress} onChange={e=>onVpnAddress(e.target.value)} placeholder={provider==="tailscale"?"z. B. 100.64.0.5":"z. B. 10.147.20.5"} autoComplete="off" spellCheck={false} disabled={disabled||busy}/>
    </label>
    <p className="setting-note">Lade Freunde beim Anbieter ein und prüfe die Tarifgrenzen. Jeder benötigt die VPN-App und eine Freigabe. Nur den Spielport erlauben und von einem zweiten Gerät testen: <code>{vpnAddress.trim()||"<VPN-Adresse>"}:Spielport</code>.</p>
    {error&&<p role="alert">{error}</p>}
    {dialog==="connect"&&<ConsentDialog title="Tailscale verbinden" intro="Das Panel startet einen Tailscale-Container und verbindet diesen Rechner mit deinem Tailnet." busy={busy} error={dialogError} confirmLabel="Verbinden"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void connect()}
      points={["Lädt bei Bedarf das Image tailscale/tailscale:latest (einmalig).","Startet den Container spielhafen-tailscale mit Host-Netzwerk (--network host) und den Rechten NET_ADMIN/NET_RAW – die Tailscale-IP wird dadurch direkt auf diesem Rechner erreichbar.","Der Auth-Key wird verschlüsselt im Tresor gespeichert und als TS_AUTHKEY an den Container übergeben (nicht in Prozessargumenten oder Logs).","Voraussetzung: Linux mit /dev/net/tun. Unter Windows/macOS (Docker Desktop) schlägt das meist fehl – dann Tailscale direkt auf dem Host installieren und die Adresse unten eintragen."]}>
      <label className="wizard-domain">Tailscale Auth-Key {ts?.keyStored&&"(leer lassen = gespeicherten Schlüssel nutzen)"}
        <input type="password" value={authKey} onChange={e=>setAuthKey(e.target.value)} placeholder="tskey-auth-…" autoComplete="off" disabled={busy}/>
      </label>
      <p className="setting-note">Kurzlebigen Einmalschlüssel erzeugen: <a href="https://login.tailscale.com/admin/settings/keys" target="_blank" rel="noreferrer">Tailscale-Admin → Settings → Keys ↗</a>.</p>
    </ConsentDialog>}
    {dialog==="disconnect"&&<ConsentDialog title="Tailscale trennen" intro="Die VPN-Verbindung dieses Rechners wird beendet." busy={busy} error={dialogError} confirmLabel="Trennen"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void disconnect()}
      points={["Der Container spielhafen-tailscale wird entfernt (docker rm -f) und beendet damit die VPN-Verbindung.","Der gespeicherte Auth-Key bleibt verschlüsselt im Tresor – du kannst dich ohne Neueingabe wieder verbinden.","Die Geräteidentität bleibt im Docker-Volume spielhafen-tailscale-state erhalten."]}/>}
  </div>;
}

function PanelVpn({value,change}:{value:boolean;change:(v:boolean)=>void}){
  return <label><Switch checked={value} onChange={e=>change(e.target.checked)}
    help={["Erlaubt die VPN-Adresse im Hostfilter des Panels. Netzwerkbindung und Firewall separat prüfen.","Allow the VPN address in the panel host filter. Check the network binding and firewall separately."]}/>
    {english?"Also allow panel access via VPN":"Panel zusätzlich per VPN öffnen"}</label>;
}
type RelayPort={id:string;name:string;port:number;protocol:string;address:string;game?:string;purpose?:string;selected:boolean;detected:string[];automatic?:string};
export function RelayTargets({servers=false,owner}:{servers?:boolean;owner?:string}){
  const t=(de:string,en:string)=>english?en:de;
  const [enabled,enable]=useState(false),[agent,setAgent]=useState("unknown");
  const [copyStatus,copied]=useState("");
  const [synced,sync]=useState(false),[pending,pend]=useState(false);
  const [ports,set]=useState<RelayPort[]>(),[error,fail]=useState(false),[busy,wait]=useState(false);
  const [edited,edit]=useState<Record<string,string>>({});
  async function load(port?:RelayPort){
    wait(true);fail(false);copied("");
    try{
      if(port)await api("relay/targets",{id:port.id,address:edited[port.id]});
      const result=await api("relay/targets");
      enable(result.enabled);setAgent(result.agentState);sync(result.synced);pend(result.pending);
      set(result.ports);
      if(port)window.dispatchEvent(new Event("relay-change"));
      if(port)edit(prev=>{const next={...prev};delete next[port.id];return next;});
    }catch{fail(true);}finally{wait(false);}
  }
  useEffect(()=>{void load();},[]);
  useEffect(()=>{
    if(!enabled||busy||!ports?.some(p=>p.selected)||Object.keys(edited).length)return;
    const timer=setTimeout(()=>void load(),synced&&ports.some(p=>p.selected&&!p.detected.length&&!p.address&&p.automatic!=="waiting")?3000:17000);
    return ()=>clearTimeout(timer);
  },[enabled,busy,ports,edited,synced]);
  if(servers&&!enabled)return null;
  const targets=ports?.filter(p=>(p.selected||!servers&&p.address)&&(!owner||p.id.startsWith(owner+":")));
  return <details className="setup-block relay-targets">
    <summary translate="no">playit.gg · {t("Spieltunnel und Adressen","Game tunnels and addresses")} ({targets?.length??0})</summary>
    {servers&&<p translate="no">{agent==="running"?t("Agent-Container läuft. Prüfe bei playit.gg, ob er online ist.","Agent container running. Check that it is online at playit.gg."):t("Agenten unter System → Netzwerk → playit.gg prüfen oder starten.","Check or start the agent under System → Network → playit.gg.")}</p>}
    {targets?.length===0&&<p translate="no">{t("Noch kein geeigneter Spielport. Erstelle zuerst deinen Spielserver.","No eligible game port yet. Create your game server first.")}</p>}
    {!!targets?.length&&<>
      <p translate="no">{pending?t("playit.gg verarbeitet eine Anfrage.","playit.gg is processing a request."):synced?t("Adressen werden automatisch zugeordnet.","Addresses are matched automatically."):t("Automatischer Abruf nicht verfügbar. Prüfe den Agenten.","Automatic lookup unavailable. Check your agent.")}</p>
      <a href="https://playit.gg/account/tunnels" target="_blank" rel="noreferrer" translate="no">playit.gg → Tunnels ↗</a>
    </>}
    {targets?.map(port=><div className="setup-block" key={port.id}>
      <strong translate="no">{port.name} · {port.game} {port.purpose}</strong>
      <p translate="no">{t("Lokales Ziel im Hostnetz","Local target on host network")}: <code>127.0.0.1:{port.port}</code> · {port.protocol.toUpperCase()}</p>
      {port.detected.map(address=><AddressBox key={address} address={address}/>)}
      <details><summary>{t("Adresse manuell hinterlegen","Save address manually")}</summary>
      <label translate="no">{t("Öffentliche Spieladresse","Public game address")}
        <input autoComplete="off" placeholder="example.playit.gg:12345" disabled={busy} maxLength={255} value={edited[port.id]??port.address} onChange={e=>{copied("");edit({...edited,[port.id]:e.target.value});}}/>
      </label>
      <ActionBar>
        {edited[port.id]!==undefined&&<button type="button" disabled={busy} onClick={()=>void load(port)}>{edited[port.id].trim()?t("Adresse speichern","Save address"):t("Adresse entfernen","Remove address")}</button>}
        {port.address&&edited[port.id]===undefined&&<button type="button" className="quiet" onClick={async()=>{
          try{await navigator.clipboard.writeText(port.address);copied(t("Adresse kopiert","Address copied"));}
          catch{copied(t("Bitte die Adresse im Feld markieren und kopieren.","Select and copy the address in the field."));}
        }}>{t("Adresse kopieren","Copy address")}</button>}
      </ActionBar>
      {port.address&&edited[port.id]===undefined&&<small translate="no">{t("Beitritt ungeprüft. Teste diese Adresse im Spiel über ein anderes Netzwerk.","Join unverified. Test this address in the game from another network.")}</small>}
      </details>
    </div>)}
    {copyStatus&&<p role="status">{copyStatus}</p>}
    {error&&<StatusBox tone="bad" title={english?"Check game port and address":"Spielport und Adresse prüfen"}>Host:Port</StatusBox>}
    <button type="button" className="quiet" disabled={busy} onClick={()=>void load()}>{english?"Refresh game ports":"Spielports aktualisieren"}</button>
  </details>;
}
function SetupProgress({title,steps,current,back}:{title:string;steps:string[];current:number;back?:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="setup-dialog setup-progress" aria-label={title} onCancel={e=>{e.preventDefault();back?.();}}>
    <div className="setup-orbit" aria-hidden="true"><SetupIcon name="globe" size={30}/></div>
    <h2 translate="no">{title}</h2>
    <p role="status" translate="no">{steps[current]}</p>
    <ol>{steps.map((text,i)=><li key={i} aria-current={i===current?"step":undefined} translate="no">
      <span aria-hidden="true">{i<current?"✓":i+1}</span>{text}
    </li>)}</ol>
    {back&&<button type="button" className="quiet" onClick={back}>{english?"Back to setup":"Zurück zur Einrichtung"}</button>}
  </dialog>;
}

function RelayBox({disabled,onChanged,onBusy,onReady}:{disabled:boolean;onChanged:()=>void;onBusy?:(value:boolean)=>void;onReady?:(value:boolean)=>void}){
  const [starting,setStarting]=useState<number>();
  const [claimLink,link]=useState(""),[claimError,failed]=useState(false),[manual,showManual]=useState(false);
  async function connect(begin:boolean){
    failed(false);
    // Reserve the tab during the click, before the asynchronous claim request.
    const tab=begin?window.open("about:blank","_blank"):null;
    if(tab)tab.opener=null;
    if(begin)setBusy(true);
    try{
      const result=await api("relay/claim",{begin});
      if(result.linked){tab?.close();link("");setSecret("");await load();onChanged();}
      else if(begin){
        if(!/^https:\/\/playit\.gg\/claim\/[a-f0-9]{16}$/i.test(result.url))throw Error("Invalid claim URL");
        link(result.url);
        if(tab&&!tab.closed)tab.location.replace(result.url);
      }
    }catch{tab?.close();failed(true);link("");}
    finally{if(begin)setBusy(false);}
  }
  useEffect(()=>{
    if(!claimLink)return;
    let active=true,timer:number;
    async function poll(){
      await connect(false);
      if(active)timer=window.setTimeout(poll,3000);
    }
    timer=window.setTimeout(poll,3000);
    return ()=>{active=false;clearTimeout(timer);};
  },[claimLink]);
  const t=(de:string,en:string)=>english?en:de;
  const [status,setStatus]=useState<RelayStatus>();
  const [secret,setSecret]=useState("");
  const [error,setError]=useState("");
  const [dialog,setDialog]=useState<null|"start"|"stop">(null);
  const [busy,setBusy]=useState(false);
  const [dialogError,setDialogError]=useState("");
  useEffect(()=>{onBusy?.(busy);return ()=>onBusy?.(false);},[busy,onBusy]);
  const generation=useRef(0);
  async function load(brief=false){
    const id=++generation.current;
    try{
      const next=await api(brief?"relay/status?brief=1":"relay/status") as RelayStatus;
      if(id!==generation.current)return;
      setStatus(old=>brief?{...next,logs:old?.logs??""}:next);setError("");
    }catch(e){if(id===generation.current){setStatus(undefined);setError(errorText(e));}}
  }
  useEffect(()=>{void load();return ()=>{generation.current++;onReady?.(false);};},[onReady]);
  useEffect(()=>{
    onReady?.(!!status?.started&&status.running&&status.dockerReachable&&!busy);
    if(!onReady||busy||!status?.running)return;
    const timer=window.setTimeout(()=>void load(true),5000);
    return ()=>clearTimeout(timer);
  },[status,busy,onReady]);
  async function saveSecret(){
    if(!secret.trim()) return;
    setBusy(true); setError("");
    try{ await api("setup/relay-secret",{secret:secret.trim()}); setSecret(""); toast("playit.gg Agent-Secret gespeichert"); await load(); onChanged(); }
    catch(e){ setError(errorText(e)); }
    finally{ setBusy(false); }
  }
  async function start(){
    setBusy(true); setDialogError("");setStarting(0);
    try{
      await api("relay/start",secret.trim()?{secret:secret.trim()}:{});
      setStarting(1);
      setSecret(""); setDialog(null); await load(); onChanged();
      toast(t("Agent gestartet. Prüfe den Online-Status bei playit.gg.","Agent started. Check its online status at playit.gg."));
    }catch(e){ setDialogError(errorText(e)); await load(); }
    finally{ setStarting(undefined);setBusy(false); }
  }
  async function stop(){
    setBusy(true); setDialogError("");
    try{ await api("relay/stop",{}); setDialog(null); await load(); onChanged(); toast("Relay-Agent gestoppt"); }
    catch(e){ setDialogError(errorText(e)); }
    finally{ setBusy(false); }
  }
  const invalid=!!secret.trim()&&(/SECRET_KEY=|:\/\//i.test(secret.trim())||!/^[\x21-\x7e]{8,4096}$/.test(secret.trim()));
  const canStart=!invalid&&!!status?.dockerReachable&&(!!status?.secretStored||!!secret.trim());
  return <div className="wizard-box relay-box">
    <h3><SetupIcon name="broadcast" size={20}/> playit.gg · Docker</h3>
    {status&&!status.secretStored&&!status.running&&<div className="setup-block" translate="no">
      <strong>{t("1. Automatische Spieltunnel","1. Automatic game tunnels")}</strong>
      <p>{t("Verbinde Spielhafen einmal mit playit.gg. Für neue Server mit „Heimnetz + playit.gg“ fordert Spielhafen beim Start öffentliche Spielports an. Tunnel bleiben bei playit.gg bestehen, auch bei Portwechsel oder Löschung.","Link Spielhafen once. New servers using Home network + playit.gg request public game ports on startup. Tunnels persist at playit.gg after port changes or deletion.")}</p>
      {claimLink?<><a href={claimLink} target="_blank" rel="noreferrer">{t("Falls kein Tab geöffnet wurde: playit.gg öffnen ↗","If no tab opened, open playit.gg ↗")}</a>
        <p role="status">{t("Warte auf Bestätigung … Danach hier den Agenten starten.","Waiting for approval… Then start the agent here.")}</p></>:
        <ActionBar><button type="button" disabled={disabled||busy} onClick={()=>{showManual(false);setSecret("");void connect(true);}}>{t("Mit playit.gg verbinden","Connect to playit.gg")}</button>
        <button type="button" className="quiet" disabled={busy||disabled} onClick={()=>showManual(!manual)}>{t("Manueller Docker-Schlüssel","Manual Docker key")}</button></ActionBar>}
      {claimError&&<StatusBox tone="bad" title={t("Verbindung fehlgeschlagen. Bitte erneut verbinden.","Connection failed. Please reconnect.")}/>}
    </div>}
    <div className="setup-block playit-guide" translate="no">
      {manual&&<>
      <strong translate="no">{t("1. Bei playit.gg einen Docker-Agenten anlegen","1. Create a Docker agent at playit.gg")}</strong>
      <p translate="no">{t("Melde dich bei playit.gg an. Wähle im Assistenten „Docker“ und gib dem Agenten einen Namen, z. B. Spielhafen.","Sign in to playit.gg. Choose “Docker” in the wizard and name your agent, for example Spielhafen.")}</p>
      <a href="https://playit.gg/account/setup/wizard/new-account/docker/docker-name" target="_blank" rel="noreferrer" translate="no">{t("Docker-Einrichtung bei playit.gg öffnen","Open Docker setup at playit.gg")} ↗</a>
      <p translate="no">{t("Im angezeigten Docker-Befehl steht der Schlüssel hinter ","In the Docker command, find ")}<code>SECRET_KEY=</code>{t(". Kopiere nur den Wert bis zum nächsten Leerzeichen, ohne Anführungszeichen. Führe den Befehl nicht aus.",". Copy only the value up to the next space, without quotes. Do not run the command.")}</p>
      <code className="playit-example" translate="no">-e SECRET_KEY=<mark>••••••••••••</mark> ghcr.io/…</code>
      <details><summary translate="no">{t("Ich sehe nur einen Link oder einen Code","I only see a link or a code")}</summary>
        <p translate="no">{t("Dieser Modus benötigt den Docker-Agenten von Spielhafen. Der Code der Windows-App funktioniert hier nicht. Wenn du die App separat verwaltest, wähle den lokalen Modus.","This mode requires the Docker agent managed by Spielhafen. A Windows app claim code will not work here. Choose local mode if you manage the app separately.")}</p>
        <a href="https://playit.gg/download/other#docker" target="_blank" rel="noreferrer">Other options → Docker → Start Docker setup ↗</a>
      </details>
      </>}
      <strong translate="no">{t("2. Hier in Spielhafen starten","2. Start the agent here in Spielhafen")}</strong>
      <p translate="no">{t("Debian, Ubuntu, CasaOS und Unraid: Spielhafen startet den Agenten im Host-Netzwerk der Linux Docker Engine. Das Panel kann im Bridge-Netz bleiben.","Debian, Ubuntu, CasaOS and Unraid: Spielhafen starts the agent on the Linux Docker Engine host network. The panel can stay on its bridge network.")}</p>
      <details translate="no"><summary>Docker Desktop (Windows / macOS)</summary><p>{t("Ab Version 4.34: Aktiviere „Settings → Resources → Network → Enable host networking“. Ein Docker-Neustart unterbricht laufende Server.","Version 4.34 or later: enable Settings → Resources → Network → Enable host networking. Restarting Docker interrupts running servers.")}</p></details>
    </div>
    <StatusBox tone={error?"bad":!status?.dockerReachable?"neutral":status.running?"good":"neutral"}
      title={error?t("Status erneut prüfen","Check status again"):!status?t("Status wird geprüft …","Checking status…"):!status.dockerReachable?t("Docker nicht erreichbar","Docker unavailable"):status.running?t("Agent-Container läuft","Agent container running"):status.container==="restarting"?t("Neustart – Schlüssel prüfen","Restarting – check key"):t("Agent-Container inaktiv","Agent container inactive")}>
      {error|| (status?.running&&t("Online-Status bei playit.gg prüfen.","Check online status at playit.gg."))}
    </StatusBox>
    {manual&&<div className="setup-fields">
      <label translate="no">Agent-Secret (SECRET_KEY) {status?.secretStored&&t("· gespeichert","· saved")}
        <input type="password" value={secret} onChange={e=>setSecret(e.target.value)} placeholder={t("Nur den Schlüssel einfügen","Paste only the key")} autoComplete="off" spellCheck={false} disabled={disabled||busy||status?.running} maxLength={4096}/>
      </label>
    </div>}
    {invalid&&<StatusBox tone="bad" title={t("Bitte nur den Schlüssel eingeben. Keine Befehle, Links oder Claim-Codes.","Enter the key only. Do not paste commands, links or claim codes.")}/>}
    {status&&!status.running&&!canStart&&!invalid&&<small translate="no">{!status.dockerReachable?t("Prüfe Docker im Systemcheck.","Check Docker in the system check."):t("Verbinde zuerst den Agenten.","Connect the agent first.")}</small>}
    <ActionBar>
      {manual&&!status?.running&&status?.container==="none"&&<button type="button" className="quiet" disabled={disabled||busy||invalid||!secret.trim()} onClick={()=>void saveSecret()}>Secret speichern</button>}
      {status?.running&&(!onReady||status.started||!status.secretStored)
        ? <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>{setDialogError("");setDialog("stop");}}>Relay-Agent stoppen</button>
        : <button type="button" translate="no" disabled={disabled||busy||!canStart} onClick={()=>{setDialogError("");setDialog("start");}}>{t("Relay-Agent starten","Start relay agent")}</button>}
      <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>void load()}><SetupIcon name="refresh" size={15}/> Status aktualisieren</button>
    </ActionBar>
    <strong translate="no">{t("3. Agent bei playit.gg prüfen","3. Check your agent at playit.gg")}</strong>
    <a href="https://playit.gg/account/agents" target="_blank" rel="noreferrer">playit.gg → Agents ↗</a>
      <p translate="no">{t("Wähle beim Erstellen „Heimnetz + playit.gg“. Unter „Meine Server“ findest du dann die Spieladresse oder kannst playit.gg ?ffnen.","Choose Home network + playit.gg when creating a server. Find its address or open playit.gg under My Servers.")}</p>
    <NetworkMap path="relay" agent={error||!status?.dockerReachable?"unknown":status.running?"running":status.container==="stopped"?"stopped":"unknown"}/>
    {!onBusy&&<RelayTargets/>}
    {status?.logs&&<details className="container-logs"><summary>Logs des Relay-Agenten</summary><pre>{status.logs}</pre></details>}
    {starting!==undefined&&<SetupProgress title={t("playit.gg wird eingerichtet","Setting up playit.gg")} current={starting} steps={[t("Docker-Image bei Bedarf laden und Agent starten","Download image if needed and start agent"),t("Containerstatus abrufen","Read container status")]}/>}
    {dialog==="start"&&starting===undefined&&<ConsentDialog title="Relay-Agent (playit.gg) starten" intro={t("Ein zusätzlicher Container verbindet sich mit playit.gg. Bereits eingerichtete Tunnel können sofort öffentlich erreichbar werden. Docker-Administratoren können den Schlüssel in der Containerumgebung lesen.","An additional container connects to playit.gg. Existing tunnels may become public immediately. Docker administrators can read the key in the container environment.")} busy={busy} error={dialogError} confirmLabel="Relay-Agent starten"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void start()}
      points={[t("Ein eingegebener Schlüssel ersetzt den bisherigen im verschlüsselten Tresor und der Agent wird neu erstellt.","Entering a key replaces the saved key in the encrypted vault and recreates the agent."),t("Docker lädt bei Bedarf ghcr.io/playit-cloud/playit-agent:latest und startet spielhafen-playit mit Hostnetzwerk und automatischem Neustart (unless-stopped).","Docker downloads ghcr.io/playit-cloud/playit-agent:latest if needed and starts spielhafen-playit with host networking and automatic restart (unless-stopped).")]}/>}
    {dialog==="stop"&&<ConsentDialog title="Relay-Agent (playit.gg) stoppen" intro="Die Tunnel-Verbindung zu playit.gg wird beendet." busy={busy} error={dialogError} confirmLabel="Relay-Agent stoppen"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void stop()}
      points={["Der Container spielhafen-playit wird gestoppt (docker stop).","Die playit.gg-Adressen funktionieren erst wieder, wenn du den Agenten erneut startest.","Secret und Einstellungen bleiben erhalten."]}/>}
  </div>;
}

function UrlList({urls}:{urls:UrlEntry[]}){
  return <div className="url-list">{urls.map(u=><div key={u.url} className="url-row"><span>{u.label}</span><code>{u.url}</code></div>)}</div>;
}

function NextSteps({path,profile,check}:{path:SetupPath;profile?:Profile;check?:CheckResponse}){
  if(path==="ipv4"){
    const lan=check?.lanIps?.[0];
    return <div className="wizard-next">
      <strong><SetupIcon name="router" size={17}/> So geht’s weiter: Portfreigabe im Router</strong>
      <p>Leite die Spielports in deinem Router an diesen PC{lan?<> (<code>{lan}</code>)</>:null} weiter (TCP/UDP je nach Spiel; die Ports stehen bei jedem Server unter „Meine Server“). Teste danach von außerhalb des Heimnetzes. Für dauerhaft gleiche Adressen DynDNS im Router einrichten; das Panel selbst nicht freigeben – dafür lieber Domain/Reverse Proxy nutzen.</p>
    </div>;
  }
  if(path==="server") return <ServerCommandBox publicHost={profile?.publicHost??""}/>;
  if(path==="vpn"){
    const address=profile?.details?.vpnAddress??"<VPN-Adresse>";
    return <div className="wizard-next">
      <strong><SetupIcon name="lock" size={17}/> So geht’s weiter: Freunde einladen</strong>
      <p>Jeder Spieler braucht {profile?.details?.vpnProvider==="zerotier"?"ZeroTier":"Tailscale"} und eine Einladung in dein Netz. Spieler verbinden sich mit <code>{address}:Spielport</code>. Prüfe die Firewall und den Zugriff von einem zweiten Gerät.</p>
    </div>;
  }
  if(path==="fleet") return <div className="wizard-next">
    <strong><SetupIcon name="network" size={17}/> So geht’s weiter</strong>
    <p>Hosts unter System → Nodes koppeln. Für entfernte Hosts den bisherigen HTTPS-Zugriff beibehalten.</p>
  </div>;
  if(path==="vps-panel"||path==="cgnat") return <div className="wizard-next">
    <strong><SetupIcon name="arrow" size={17}/> So geht’s weiter</strong>
    <p>Dein Weg ist gespeichert. Unter „System → Weg & Zugriff“ erstellst du die Pakete für den VPS und deinen Heimserver. Für HTTPS benötigst du eine Domain mit A-Eintrag auf die öffentliche VPS-IPv4.</p>
  </div>;
  return null;
}

// ---------- Ersteinrichtungs-Assistent ----------

export function SetupWizard({auth,onAuth,onDone}:{auth:AuthState;onAuth:(next:AuthState)=>void;onDone:(goCatalog:boolean)=>void}){
  const [en,language]=useState(()=>auth.authenticated?english:(sessionStorage.getItem("setup.language")??(english?"en":"de"))==="en");
  const t=(de:string,eng:string)=>en?eng:de;
  const [step,setStep]=useState<Step>(auth.authenticated?"path":"account");
  const [relayBusy,setRelayBusy]=useState(false);
  const [relayReady,setRelayReady]=useState(false);
  const [phase,setPhase]=useState<"confirm"|"draft"|"check"|"save"|"failed"|"done">();
  const [expired,setExpired]=useState(false);
  const [clock,setClock]=useState<{end:number;ttl:number}>();
  const [remaining,tick]=useState<number>();
  const [code,setCode]=useState(takeSetupCode);
  const [fromLink,markLink]=useState(!!code);
  const [verification,verify]=useState<"idle"|"checking"|"valid"|"failed">("idle");
  const [codeNotice,setCodeNotice]=useState("");
  const [codeDialog,setCodeDialog]=useState(false);
  const [codeBusy,setCodeBusy]=useState(false);
  const [codeDialogError,setCodeDialogError]=useState("");
  const [password,setPassword]=useState("");
  const [repeat,setRepeat]=useState("");
  const [busy,setBusy]=useState(false);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState("");
  const [path,setPath]=useState<Mode>("local");
  const needsRelay=path==="relay"&&!relayReady;
  const [vpnPanel,allowVpn]=useState(false),[https,allowHttps]=useState(false);
  const [access,setAccess]=useState<AccessMode>("local");
  const [publicHost,setPublicHost]=useState("");
  const [vpsHost,setVpsHost]=useState("");
  const [vpnProvider,setVpnProvider]=useState<VpnProvider>("tailscale");
  const [vpnAddress,setVpnAddress]=useState("");
  const [check,setCheck]=useState<CheckResponse|undefined>();
  const [profile,setProfile]=useState<Profile|undefined>();
  const [loaded,ready]=useState(false),[saveError,failed]=useState(false);
  const writes=useRef(Promise.resolve());
  const requestId=useRef(0);
  const dockerFix=useDockerFix(()=>refreshCheck());
  useEffect(()=>{
    if(step==="account")sessionStorage.setItem("setup.language",en?"en":"de");
    else sessionStorage.removeItem("setup.language");
  },[step,en]);

  useEffect(()=>{ window.scrollTo(0,0); },[step]);
  useEffect(()=>{
    if(auth.authenticated||codeBusy)return;
    let active=true,request=0;
    const sync=async()=>{
      const current=++request;
      const info=await api("setup").catch(()=>null);
      if(!active||current!==request||!info?.required)return;
      setExpired(info.expired);
      if(Number.isFinite(info.expiresInMs)&&info.ttlMs>0){
        tick(info.expiresInMs);
        setClock({end:Date.now()+info.expiresInMs,ttl:info.ttlMs});
      }
    };
    void sync();
    window.addEventListener("focus",sync);
    return ()=>{active=false;window.removeEventListener("focus",sync);};
  },[auth.authenticated,expired,codeBusy]);
  useEffect(()=>{
    if(!clock||auth.authenticated||expired||codeBusy)return;
    let timer:number;
    function update(){
      const ms=Math.max(0,clock!.end-Date.now());
      tick(ms);
      if(ms===0){setExpired(true);setCodeNotice("");return;}
      timer=window.setTimeout(update,ms%1000||1000);
    }
    update();
    return ()=>clearTimeout(timer);
  },[clock,auth.authenticated,expired,codeBusy]);
  useEffect(()=>{
    if(auth.authenticated)return;
    let active=true,timer:number|undefined;
    verify("idle");
    if(code.length===16){
      timer=window.setTimeout(async()=>{
        if(expired){
          const info=await api("setup").catch(()=>null);
          if(active&&info?.required&&info.expired===false)setExpired(false);
          return;
        }
        verify("checking");
        try{
          const result=await api("setup/code/check",{code});
          if(active){verify("valid");timer=window.setTimeout(()=>setExpired(true),result.expiresInMs);}
        }catch{
          if(active)verify("failed");
          const info=await api("setup").catch(()=>null);
          if(active&&info?.expired)setExpired(true);
        }
      },350);
    }
    return ()=>{active=false;clearTimeout(timer);};
  },[auth.authenticated,code,expired]);

  useEffect(()=>{
    if(!auth.authenticated)return;
    let active=true;
    void api("setup/draft").then(({draft,detected})=>{
      if(!active)return;
      if(draft){
        allowVpn(!!draft.vpnPanel);allowHttps(draft.https??!!draft.publicHost);
        setStep(draft.step==="check"?"configure":draft.step);setPath(draft.path);setVpnProvider(draft.vpnProvider);setVpnAddress(draft.vpnAddress);
        setVpsHost(draft.vpsHost);setPublicHost(draft.publicHost);
      }
      setAccess(detected==="local"?draft?.access??"local":"lan");
      ready(true);
    }).catch(()=>{if(active)setError(t("Fortschritt konnte nicht geladen werden. Seite neu laden.","Could not load progress. Reload the page."));});
    return ()=>{active=false;};
  },[auth.authenticated]);
  useEffect(()=>{
    if(!loaded||step==="account")return;
    const host=(value:string)=>/^[a-zA-Z0-9.-]{0,255}$/.test(value)?value:"";
    const body={step,path,access,https,vpnPanel,publicHost:host(publicHost),vpsHost:host(vpsHost),vpnProvider,vpnAddress:/^[0-9.]{0,15}$/.test(vpnAddress)?vpnAddress:""};
    const invalid=path==="cgnat"&&(body.publicHost!==publicHost||body.vpsHost!==vpsHost)||path==="vpn"&&body.vpnAddress!==vpnAddress;
    writes.current=writes.current.then(async()=>{
      try{await api("setup/draft",body);failed(invalid);}catch{failed(true);}
    });
  },[loaded,step,path,access,publicHost,vpsHost,vpnProvider,vpnAddress,vpnPanel,https]);

  async function fetchCheck(overrides:{path?:SetupPath;access?:AccessMode;publicHost?:string;vpsHost?:string;vpnProvider?:VpnProvider;vpnAddress?:string}={}):Promise<CheckResponse>{
    const p=overrides.path??path;
    const ph=p==="cgnat"&&https?overrides.publicHost??publicHost:"";
    const vh=p==="cgnat"?overrides.vpsHost??vpsHost:"";
    const params=new URLSearchParams();
    if(p) params.set("path",p);
    params.set("access",overrides.access??(ph.trim()?"domain":access));
    if(![ph,vh].every(v=>/^[a-zA-Z0-9.-]{0,255}$/.test(v)))throw Error(t("Nur Hostname oder IP-Adresse eingeben.","Enter a hostname or IP address only."));
    if(ph.trim()) params.set("publicHost",ph.trim());
    if(vh.trim()) params.set("vpsHost",vh.trim());
    if(p==="vpn"){
      params.set("vpnPanel",String(vpnPanel));
      params.set("vpnProvider",overrides.vpnProvider??vpnProvider);
      const address=(overrides.vpnAddress??vpnAddress).trim();
      if(!/^[0-9.]{0,15}$/.test(address))throw Error(t("VPN-Adresse prüfen.","Check the VPN address."));
      params.set("vpnAddress",address);
    }
    return await api("setup/check?"+params.toString()) as CheckResponse;
  }
  async function refreshCheck(overrides:{path?:SetupPath;access?:AccessMode;publicHost?:string;vpsHost?:string;vpnProvider?:VpnProvider;vpnAddress?:string}={}){
    const id=++requestId.current;
    setChecking(true); setError("");
    try{ const data=await fetchCheck(overrides); if(id===requestId.current)setCheck(data); return data; }
    catch(e){ if(id===requestId.current)setError(errorText(e)); return undefined; }
    finally{ if(id===requestId.current)setChecking(false); }
  }

  useEffect(()=>{
    requestId.current++;setChecking(false);
  },[step]);

  async function submitAccount(event:FormEvent){
    event.preventDefault();
    setError("");
    if(password.length<12){ setError("Das Passwort braucht mindestens 12 Zeichen. Bitte ein längeres Passwort wählen (z. B. einen Satz oder vier Wörter)."); return; }
    if(password!==repeat){ setError("Die Passwörter stimmen nicht überein. Bitte beide Felder identisch ausfüllen."); return; }
    setBusy(true);
    try{
      await api("setup/account",{code:code.trim(),password,language:en?"en":"de"});
      setCode("");
      if(en!==english){location.reload();return;}
      onAuth({setup:false,authenticated:true,onboarded:false});
      setPassword(""); setRepeat("");
      setStep("path");
    }catch(e){
      const message=errorText(e);
      setError(message);
      if(/abgelaufen/i.test(message)) setExpired(true);
    }finally{ setBusy(false); }
  }

  async function refreshCode(){
    setCodeBusy(true); setCodeDialogError("");
    try{
      await api("setup/code/refresh",{});
      setClock(undefined);tick(undefined);setCodeDialog(false); setExpired(false); setCode(""); verify("idle");
      markLink(false);setError("");
      setCodeNotice(t("Neuer Code erstellt. Bitte erneut abrufen.","New code generated. Retrieve it again."));
    }catch(e){ setCodeDialogError(errorText(e)); }
    finally{ setCodeBusy(false); }
  }

  async function finish(){
    const selected=path;
    const effective=selected==="cgnat"&&https&&publicHost.trim()?"domain":access;
    setBusy(true); setError("");
    try{
      const body:Record<string,string|boolean>={path:selected,access:effective};
      if(selected==="vpn")body.vpnPanel=vpnPanel;
      if(selected==="cgnat"&&https&&publicHost.trim()) body.publicHost=publicHost.trim();
      if(selected==="cgnat"&&vpsHost.trim()) body.vpsHost=vpsHost.trim();
      if(selected==="vpn"){ body.vpnProvider=vpnProvider; body.vpnAddress=vpnAddress.trim(); }
      setPhase("draft");setCheck(undefined);
      await writes.current;
      setPhase("check");
      const report=await fetchCheck();
      setCheck(report);
      if(setupOutcome(selected,report)==="blocked"){setPhase("failed");return;}
      setPhase("save");
      const result:any=await api("setup/profile",body);
      setProfile(result.profile);
      setPhase("done");
    }catch(e){ setError(errorText(e));setPhase("failed"); }
    finally{ setBusy(false); }
  }

  const steps:[Step,string][]=[["account",t("Konto","Account")],["path",t("Modus","Mode")],["configure",t("Einrichtung","Setup")]];
  const editSetup=()=>{setPhase(undefined);setError("");};
  const preparing=phase==="draft"||phase==="check"||phase==="save";
  const currentIndex=steps.findIndex(([id])=>id===step);
  const savedPath=profile?.path??path??"local";
  const savedInfo=setupPathInfo(savedPath)!;
  const openPoints=check?[...check.missing,...check.recommended]:[];
  const outcome=check?setupOutcome(path,check):"blocked";
  const canCreate=outcome==="ready"||outcome==="local"||outcome==="relay";
  const agentRunning=check?.ready.some(c=>c.id==="relayAgent");
  const summary=outcome==="blocked"?t("Einrichtung noch offen","Setup incomplete"):outcome==="ready"?t("Spielhafen ist bereit","Spielhafen is ready"):
    outcome==="relay"?t("Spielhafen ist eingerichtet","Spielhafen is set up"):
    outcome==="local"?t("Standard ist eingerichtet","Standard is set up"):
    outcome==="fleet"?t("Fleet ist verbunden","Fleet is connected"):
    t("Deine Einstellungen wurden gespeichert","Your settings have been saved");
  const seconds=Math.ceil((remaining??0)/1000);
  const countdown=remaining===undefined?"--:--":`${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
  const blocker=expired?t("Neuen Code anfordern.","Request a new code."):verification!=="valid"?t("Gültigen Einrichtungscode eingeben.","Enter a valid setup code."):
    password.length<12||password.length>256?t("12 bis 256 Zeichen verwenden.","Use 12 to 256 characters."):password!==repeat?t("Beide Passwörter müssen übereinstimmen.","Passwords must match."):"";
  if(auth.authenticated&&!loaded)return <StatusBox tone={error?"bad":"neutral"} title={error||t("Lade Fortschritt …","Loading progress…")}/>;

  return <section className="wizard" aria-labelledby="wizard-title">
    <header className="wizard-head" translate={step==="account"?"no":undefined}>
      <small>SPIELHAFEN · {t("ERSTEINRICHTUNG","FIRST SETUP")}</small>
      <ol className="wizard-steps" aria-label={t("Fortschritt","Progress")}>
        {steps.map(([id,label],index)=><li key={id} className={index<currentIndex?"is-done":index===currentIndex?"is-current":""} aria-current={index===currentIndex?"step":undefined}>
          <span className="step-num" aria-hidden="true">{index<currentIndex?<SetupIcon name="check" size={14}/>:index+1}</span>
          <span className="step-label">{label}</span>
        </li>)}
      </ol>
      {step==="account"&&<>
        <h1 id="wizard-title">{t("Willkommen bei Spielhafen","Welcome to Spielhafen")}</h1>
        <p>{t("Erstelle dein Administratorkonto, um deine Spielserver einzurichten und zu verwalten.","Create your administrator account to set up and manage your game servers.")}</p>
      </>}
      {step==="path"&&<>
        <h1 id="wizard-title">{t("Wie möchtest du Spielhafen nutzen?","How would you like to use Spielhafen?")}</h1>
        <p>{t("Wähle die Einrichtung, die zu deinem Vorhaben passt. Du kannst später weitere Verbindungsmöglichkeiten hinzufügen.","Choose the setup that fits your plans. You can add other connection methods later.")}</p>
      </>}
      {step==="configure"&&
        <ActionBar>
          <button type="button" className="quiet" disabled={busy||relayBusy} translate="no"
            onClick={()=>{requestId.current++;setChecking(false);setCheck(undefined);setError("");setStep("path");}}>
            ← {t("Modus ändern","Change mode")}
          </button>
        </ActionBar>}
      {step==="configure"&&<h1 id="wizard-title">{modes[path].name}</h1>}
    </header>
    {error&&!phase&&<p role="alert">{error}</p>}

    {saveError&&<StatusBox tone="warning" title={t("Fortschritt nicht gespeichert. Adressen und Verbindung prüfen.","Progress not saved. Check addresses and connection.")}/>}
    {step==="account"&&<form className="wizard-login-form first-account setup-block" translate="no" onSubmit={submitAccount}>
      <SetupFlow disabled={busy}>
      <div className="first-languages" role="group" aria-label={t("Sprache","Language")}>
        <button type="button" className="quiet" lang="de" aria-pressed={!en} onClick={()=>language(false)}>Deutsch</button>
        <button type="button" className="quiet" lang="en" aria-pressed={en} onClick={()=>language(true)}>English</button>
      </div>
      <div className="setup-code-entry">
        <div className="setup-code-row">
          <label htmlFor="first-code" translate="no">{t("Einrichtungscode","Setup code")}</label>
          <button type="button" className="quiet setup-code-timer" disabled={!expired||codeBusy}
            title={expired?t("Neuen Code erzeugen","Generate new code"):t("Nach Ablauf kannst du einen neuen Code erzeugen.","You can generate a new code when this one expires.")}
            onClick={()=>{setCodeDialogError("");setCodeDialog(true);}} translate="no">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {expired?<path d="M17 9a7 7 0 1 0-1 5M17 3v6h-6"/>:<>
                <circle cx="10" cy="10" r="8" opacity=".22"/>
                <circle cx="10" cy="10" r="8" transform="rotate(-90 10 10)" pathLength="100" strokeDasharray="100" strokeDashoffset={100-100*Math.min(1,(remaining??0)/(clock?.ttl||1))}/>
              </>}
            </svg>
            {expired?t("Neuen Code erzeugen","Generate new code"):t("Neuer Code in","New code in")}
            {!expired&&<span role="timer">{countdown}</span>}
          </button>
        </div>
        <input id="first-code" type="password" value={code} onChange={e=>{verify("idle");markLink(false);setCodeNotice("");setCode(e.target.value.trim());}} required autoComplete="one-time-code" spellCheck={false} maxLength={16} placeholder={t("16 Zeichen","16 characters")}/>
        {expired?<small role="status">{t("Code abgelaufen. Bitte einen neuen erzeugen.","Code expired. Generate a new one.")}</small>:codeNotice&&<small role="status" className="inline-success">{codeNotice}</small>}
      </div>
      <SetupCodeHelp en={en} expired={expired}/>
      {!expired&&code.length===16&&<StatusBox tone={verification==="valid"?"good":verification==="failed"?"bad":"neutral"} title={
        verification==="valid"?t("Code geprüft","Code verified"):verification==="failed"?t("Prüfung fehlgeschlagen. Aktuellen Code prüfen und erneut eingeben.","Verification failed. Check and re-enter the current code."):
        fromLink?t("Aus Link übernommen · Prüfung läuft","Imported from link · Checking"):t("Code wird geprüft …","Checking code…")}/>}
      <input type="text" name="username" value="admin" autoComplete="username" readOnly hidden/>
      <PasswordEntry label={t("Admin-Passwort","Admin password")} value={password} edit={setPassword} en={en}/>
      <p className="setting-note">{t("12–256 Zeichen. Nur für die Panel-Anmeldung. Spielpasswörter vergibst du später separat.","12–256 characters. For panel sign-in only. Set game passwords separately later.")}</p>
      <Strength value={password} en={en}/>
      <PasswordEntry repeat label={t("Passwort wiederholen","Repeat password")} value={repeat} edit={setRepeat} en={en}/>
      {blocker&&<small role="status">{blocker}</small>}
      <ActionBar><button type="submit" disabled={busy||!!blocker}>{busy?t("Konto wird erstellt …","Creating account…"):t("Konto erstellen","Create account")}</button></ActionBar>
      </SetupFlow>
      {codeDialog&&<ConsentDialog title={t("Neuen Code erzeugen","Generate new code")} intro={t("Bisherige Links werden ungültig.","Existing links will expire.")} busy={codeBusy} error={codeDialogError} confirmLabel={t("Neuen Code erzeugen","Generate new code")}
        onCancel={()=>{if(!codeBusy)setCodeDialog(false);}} onConfirm={()=>void refreshCode()}
        points={[t("Lies den neuen Code in data/SETUP-CODE.txt. Er wird hier nicht angezeigt.","Read the new code in data/SETUP-CODE.txt. It will not be shown here.")]}/>}
    </form>}

    {step==="path"&&<ModePicker value={path} choose={value=>{setCheck(undefined);setPath(value);}} next={()=>setStep("configure")}/>}
    {step==="configure"&&<>
      {path==="cgnat"&&<div className="setup-block">
        <p>{t("Du brauchst Administratorzugriff auf einen Linux-VPS mit öffentlicher IPv4. Prüfe Firewall, Bandbreite, Wartung und laufende Kosten.","You need admin access to a Linux VPS with public IPv4. Check firewall, bandwidth, maintenance and recurring costs.")}</p>
        <label><Switch checked={https} onChange={e=>{allowHttps(e.target.checked);setCheck(undefined);requestId.current++;setChecking(false);}}
          help={["Erst die bestätigte Bereitstellung des Caddy-Pakets veröffentlicht das Panel.","Only deploying the confirmed Caddy package publishes the panel."]}/>
          {t("Panel-HTTPS vorbereiten","Prepare panel HTTPS")}</label>
      </div>}
      {path==="cgnat"?<VpsFields path={path} https={https} publicHost={publicHost} vpsHost={vpsHost} onPublicHost={v=>{setPublicHost(v);requestId.current++;setCheck(undefined);setChecking(false);}} onVpsHost={v=>{setVpsHost(v);requestId.current++;setCheck(undefined);setChecking(false);}}
        onCheck={()=>void refreshCheck()} checking={checking} disabled={busy}/>:null}
      {path==="fleet"&&<Fleet/>}
      {path==="vpn"&&<><VpnBox provider={vpnProvider} onProvider={v=>{if(v!==vpnProvider){setVpnAddress("");allowVpn(false);}setVpnProvider(v);}} vpnAddress={vpnAddress} onVpnAddress={setVpnAddress} disabled={busy} onChanged={()=>{}}/><PanelVpn value={vpnPanel} change={allowVpn}/></>}
      {path==="relay"&&<RelayBox disabled={busy} onBusy={setRelayBusy} onReady={setRelayReady} onChanged={()=>{}}/>}
      {path==="local"&&<div className="setup-block">
        <StandardAccess/>
        <h3>{t("Zugriff auf das Panel","Panel access")}</h3>
        <p>{t("Spielports wählst du bei der Servererstellung. Bestehende Weiterleitungen, IPv6 und öffentliche Hosts können Zugriffe von außen ermöglichen.","Choose game ports during server creation. Existing forwarding, IPv6 and public hosts can allow external access.")}</p>
        <label>{t("Panel öffnen","Open the panel")}<select value={access} onChange={e=>setAccess(e.target.value as AccessMode)}>
          <option value="local" disabled={!["localhost","127.0.0.1","[::1]"].includes(location.hostname)}>{t("Nur dieses Gerät","This device only")}</option>
          <option value="lan">{t("Heimnetz (LAN)","Local network (LAN)")}</option>
        </select></label>
        <small>{t("Bei Zugriff über ein NAS oder einen anderen Rechner bleibt der Netzwerkzugang ausgewählt. Downloads und Spielkonten hängen vom Spiel ab.","When connecting to a NAS or another computer, network access stays selected. Downloads and accounts depend on the game.")}</small>
      </div>}
      {check&&path==="cgnat"&&<CheckReportView report={check} actions={check.actions} onAction={()=>dockerFix.setOpen(true)}/>}
      {needsRelay&&<StatusBox tone="neutral" title={t("Starte zuerst den Relay-Agenten. Sobald er läuft, kannst du die Einrichtung abschließen.","Start the relay agent first. You can finish setup once it is running.")}/>}
      <ActionBar><button className="quiet" type="button" disabled={relayBusy} onClick={()=>{setError("");setStep("path");}}>{t("Zurück","Back")}</button>
        <button type="button" disabled={relayBusy||checking||needsRelay} onClick={()=>{setError("");setPhase("confirm");}}>{t("Einrichtung abschließen","Finish setup")}</button></ActionBar>
    </>}
    {phase&&<FinishWindow back={phase==="done"?()=>onDone(false):preparing?undefined:editSetup}>
      <div className={preparing?"setup-orbit":"finish-symbol"} aria-hidden="true"><SetupIcon name={phase==="done"?"check":phase==="failed"?"alert":"globe"} size={30}/></div>
      <h2 id="finish-title" role="status" translate="no">{phase==="confirm"?t("Bist du sicher, dass du fertig bist?","Ready to finish setup?"):phase==="done"?summary:phase==="failed"?t("Einrichtung noch offen","Setup incomplete"):t("Spielhafen wird eingerichtet","Setting up Spielhafen")}</h2>
      {phase==="confirm"&&<>
        <p translate="no">{modes[path].name} · {modes[path].short}</p>
        <p translate="no">{t("Spielhafen prüft dein System und speichert deine Einstellungen. Den Modus kannst du später unter „System“ ändern.","Spielhafen will check your system and save your settings. You can change modes later under System.")}</p>
        {path==="relay"?<p translate="no">{t("Dein Spieltunnel folgt nach der Servererstellung. Das Panel bleibt außerhalb des Tunnels.","Set up your game tunnel after creating a server. The panel stays outside the tunnel.")}</p>:path!=="local"&&<p translate="no">{t("Du kannst lokal starten, auch wenn der externe Zugang noch ungeprüft ist.","You can start locally even if external access is unverified.")}</p>}
        {needsRelay&&<StatusBox tone="warning" title={t("Zurück zur Einrichtung und Relay-Agent erneut starten.","Go back and restart the relay agent.")}/>}
        <ActionBar><button type="button" className="quiet" onClick={editSetup}>{t("Zurück","Back")}</button><button type="button" disabled={needsRelay} onClick={()=>void finish()}>{t("Ja, einrichten","Yes, finish setup")}</button></ActionBar>
      </>}
      {preparing&&<ol className="finish-list" aria-live="polite">
        {([["draft",t("Auf ausstehende Änderungen warten","Wait for pending changes")],["check",t("Docker, Speicher und Netzwerk prüfen","Check Docker, storage and network")],["save",t("Modus und Zugriff speichern","Save mode and access settings")]]).map(([id,label],i)=>
          <li key={id} translate="no" aria-current={phase===id?"step":undefined}><span>{i<["draft","check","save"].indexOf(phase)?"✓":i+1}</span>{label}</li>)}
      </ol>}
      {phase==="failed"&&<>
        <StatusBox tone={error||check?.missing.length?"bad":"neutral"} title={error||t("Voraussetzungen prüfen und erneut versuchen.","Review the prerequisites and retry.")}/>
        {check&&<CheckReportView report={check} actions={check.actions} onAction={()=>{editSetup();dockerFix.setOpen(true);}}/>}
        <ActionBar><button type="button" className="quiet" onClick={editSetup}>{t("Zurück","Back")}</button>{!needsRelay&&<button type="button" onClick={()=>void finish()}>{t("Erneut versuchen","Retry")}</button>}</ActionBar>
      </>}
    {phase==="done"&&<div className="wizard-success">
      {outcome==="relay"?<>
        <StatusBox tone="good" title={t("Panel eingerichtet · playit.gg ausgewählt","Panel set up · playit.gg selected")}/>
        <StatusBox tone={agentRunning?"good":"neutral"} title={agentRunning?t("playit.gg-Container läuft","playit.gg container running"):t("Agentenstart nicht bestätigt","Agent startup unconfirmed")}>
          {!agentRunning&&<p translate="no">{t("Den Agenten findest du unter System → Netzwerk → playit.gg. Bei der Windows-App prüfst du den Status direkt beim Anbieter.","Manage the agent under System → Network → playit.gg. For the Windows app, check the provider directly.")}</p>}
          <a translate="no" href="https://playit.gg/account/agents" target="_blank" rel="noreferrer">{t("Online-Status bei playit.gg prüfen","Check online status at playit.gg")} ↗</a>
        </StatusBox>
        <StatusBox tone="neutral" title={t("Als Nächstes: Spielserver erstellen","Next: create a game server")}>
          <p translate="no">{t("Wähle „Heimnetz + playit.gg“. Erkannte Adressen erscheinen unter „Meine Server“ und „Ports“.","Choose Home network + playit.gg. Detected addresses appear in My Servers and Ports.")}</p>
        </StatusBox>
        <details className="setup-block"><summary>{t("Panel-Prüfdetails","Panel check details")}</summary>{check&&<CheckReportView report={check}/>}</details>
      </>:<>
      {outcome==="local"&&<StatusBox tone="warning" title={t("Externe Erreichbarkeit noch ungeprüft","External access is still unverified")}/>}
      <details className="setup-block" open={outcome==="blocked"||undefined}>
      <summary translate="no">{t("Zugriff und Prüfdetails","Access and check details")} · {openPoints.length} {t("offen","open")}</summary>
      <div className="wizard-summary">
        <div className="summary-tile"><small>DEIN WEG</small><strong><SetupIcon name={savedInfo.icon} size={20}/> {modes[path].name}</strong><p>{modes[path].short}</p></div>
        <div className="summary-tile"><small>ZUGRIFF</small><strong><SetupIcon name="globe" size={20}/> {check?.urls.length===1?"1 Adresse":`${check?.urls.length??0} Adressen`}</strong>
          <UrlList urls={check?.urls??[]}/>
        </div>
        <div className="summary-tile"><small>SYSTEMCHECK</small><strong><SetupIcon name={openPoints.length||check?.unverified?"alert":"check"} size={20}/> {check?.unverified?t("Prüfung offen","Check pending"):openPoints.length?`${openPoints.length} offen`:summary}</strong>
          <p>{check?.missing.length?`${check.missing.length} Pflichtpunkt${check.missing.length===1?"":"e"} fehlt${check.missing.length===1?"":"en"}.`:"Keine Pflichtpunkte offen."}{check?.recommended.length?` ${check.recommended.length} Empfehlung${check.recommended.length===1?"":"en"} offen.`:""}</p>
        </div>
      </div>
      {openPoints.length>0&&<div className="wizard-open">
        <h3><SetupIcon name="info" size={18}/> Noch offen – später unter „System“ erledigen</h3>
        <ul className="check-list">{openPoints.map(c=><CheckRow key={c.id} check={c}/>)}</ul>
      </div>}
      </details>
      {outcome!=="blocked"&&<NextSteps path={savedPath} profile={profile} check={check}/>}
      {outcome!=="blocked"&&savedPath==="cgnat"&&<VpsTunnelBox path="cgnat"/>}
      {outcome==="pair"&&<Fleet/>}
      </>}
      <div className="wizard-footer">
        {outcome!=="relay"&&<p className="setting-note" translate="no">{t("Modus und Zugriff kannst du unter System ändern.","You can change mode and access settings under System.")}</p>}
        <div className="wizard-actions">
          <button type="button" className={canCreate?"quiet":""} onClick={()=>onDone(false)}>{t("Zum Panel","Open panel")}</button>
          {canCreate&&<button type="button" translate="no" onClick={()=>onDone(true)}>{t("Ersten Spielserver erstellen","Create first game server")} <SetupIcon name="arrow" size={17}/></button>}
        </div>
      </div>
    </div>}
    </FinishWindow>}
    <DockerFixDialog check={check} fix={dockerFix}/>
  </section>;
}

// ---------- System & Zugriff (nach der Ersteinrichtung) ----------

function LanguageSettings(){
  const current=document.documentElement.lang;
  const [language,choose]=useState(current);
  const [saving,wait]=useState(false);
  const [error,warn]=useState(false);
  const de=current==="de";
  async function save(){
    wait(true);warn(false);
    try{
      await api("language",{language});
      location.reload();
    }catch{warn(true);wait(false);}
  }
  const choices=[{code:"en",name:"English"},{code:"de",name:"Deutsch"}];
  return <section className="system-section language-settings" translate="no">
    <h2>{de?"Sprachen":"Languages"}</h2>
    <p>{de?"Die Sprache gilt für das gesamte Panel, einschließlich Anmeldung. Beim Speichern wird die Seite neu geladen.":"This language applies to the entire panel, including sign-in. Saving reloads the page."}</p>
    <div className="language-settings-control">
      <div className="language-options" role="radiogroup" aria-label={de?"Sprache":"Language"}>
        {choices.map(option=><label key={option.code} className={`language-option${language===option.code?" is-selected":""}`}>
          <input type="radio" name="panel-language" value={option.code} checked={language===option.code} disabled={saving} onChange={()=>choose(option.code)}/>
          <span className="language-option-name" lang={option.code}>{option.name}</span>
          <small>{option.code.toUpperCase()}</small>
        </label>)}
      </div>
      <button type="button" className="language-save" disabled={saving||language===current} onClick={()=>void save()}>
        {saving?(de?"Wird gespeichert…":"Saving…"):(de?"Sprache speichern":"Save language")}
      </button>
    </div>
    {error&&<p role="alert">{de?"Sprache konnte nicht gespeichert werden. Verbindung prüfen und erneut versuchen.":"Could not save the language. Check your connection and try again."}</p>}
  </section>;
}
type SystemTab="network"|"path"|"ports"|"check"|"security"|"members"|"language"|"nodes";
const SYSTEM_TABS:[SystemTab,string][]=[["network",english?"Network":"Netzwerk"],["path","Weg & Zugriff"],["nodes","Nodes"],["ports","Ports"],["check","Systemcheck"],["security","Sicherheit"],["members","Panel-Konten"],["language","Sprache"]];
type Snapshot={profile?:Profile;at:number;servers:{total:number;online:number;unknown:number};relay:string;tailscale:string;
  panel:{bind:string;port:number;container:boolean;publishedBind:string|null;publishedPort:string|null};fleet:number;targets:number};
function NetworkStatus({open}:{open:(tab:SystemTab)=>void}){
  const t=(de:string,en:string)=>english?en:de;
  const [data,set]=useState<Snapshot>(),[error,fail]=useState(false),[revision,reload]=useState(0),[pending,wait]=useState(true);
  const [service,select]=useState<"vpn"|"relay"|"vps">();
  const [provider,change]=useState<VpnProvider>("tailscale"),[address,edit]=useState("");
  useEffect(()=>{
    let active=true;
    fail(false);
    wait(true);
    api("setup/network").then(snapshot=>{if(active)set(snapshot);}).catch(()=>{if(active){fail(true);set(undefined);}})
      .finally(()=>{if(active)wait(false);});
    return ()=>{active=false;};
  },[revision]);
  const refresh=()=>reload(v=>v+1);
  const path=data?.profile?.path??"local",panel=data?.panel;
  const status=(state:string)=>state==="running"?t("Container läuft","Container running"):state==="none"?t("Kein Container","No container"):
    state==="unknown"?t("Unbekannt","Unknown"):state;
  const access=data?.profile?.access;
  return <section className="network-summary" translate="no">
    <h2>{t("Netzwerk","Network")}</h2>
    {!data&&!error&&<p role="status">{t("Verbindungen werden geprüft …","Checking connections…")}</p>}
    {error&&<p role="alert">{t("Status nicht verfügbar.","Status unavailable.")}</p>}
    {data&&panel&&<>
      <small>{t("GESPEICHERTES PROFIL","SAVED PROFILE")} · {new Date(data.at).toLocaleTimeString()}</small>
      <h3>{path in modes?modes[path as Mode].name:setupPathInfo(path)?.title}</h3>
      <p>{t("Die Grafik erklärt den Aufbau. Die Messwerte stehen darunter.","The diagram illustrates the setup. Measurements are listed below.")}</p>
      <NetworkMap path={path} vpnPanel={data.profile?.details?.vpnPanel??!!data.profile?.details?.vpnAddress} https={!!data.profile?.publicHost} agent={path==="relay"?data.relay==="running"?"running":["exited","created"].includes(data.relay)?"stopped":"unknown":undefined}/>
      <dl>
        <dt>{t("Panelzugriff","Panel access")}</dt><dd>{access==="domain"?data.profile?.publicHost:access==="lan"?"LAN":t("Lokal","Local")}
          {data.profile?.details?.vpnPanel!==false&&data.profile?.details?.vpnAddress&&` · VPN ${data.profile.details.vpnAddress}`}</dd>
        <dt>{panel.container?t("Im Container","Inside container"):t("Panel-Bindung","Panel binding")}</dt><dd>{panel.bind} · TCP {panel.port}</dd>
        {panel.container&&<><dt>{t("Host laut Konfiguration","Configured host")}</dt><dd>{panel.publishedBind??"?"} · TCP {panel.publishedPort??"?"}</dd></>}
        <dt>{t("Lokale Spielserver","Local servers")}</dt><dd>{data.servers.total?`${data.servers.online}/${data.servers.total} online · ${data.servers.unknown} ${t("unbekannt","unknown")}`:t("Noch kein Spielserver","No game server yet")}</dd>
        <dt>Tailscale</dt><dd>{status(data.tailscale)}</dd>
        <dt>playit.gg</dt><dd>{status(data.relay)} · {data.targets} {t("gespeicherte Spieladressen","saved game addresses")}</dd>
        <dt>Fleet</dt><dd>{data.fleet} {t("aktive Verbindungen","active connections")}</dd>
      </dl>
      <p>{t("Externe Erreichbarkeit ungeprüft. Ein laufender Container bestätigt keinen Beitritt. Prüfe Firewall, IPv6, Router und spielinterne Relays. 0.0.0.0 und :: lauschen auf allen Schnittstellen der jeweiligen Adressfamilie.","External access unverified. A running container does not confirm players can join. Check firewall, IPv6, router and game relays. 0.0.0.0 and :: listen on all interfaces of their address family.")}</p>
    </>}
    <div className="welcome-actions">
      <button disabled={pending} onClick={refresh}>{pending?t("Prüfe …","Checking…"):t("Status aktualisieren","Refresh status")}</button>
      {(["path","ports","check","nodes"] as const).map((tab,i)=><button key={tab} className="quiet" onClick={()=>open(tab)}>{(english?["Profile and access","Port bindings","System check","Manage sites"]:["Profil und Zugriff","Portbindungen","Systemprüfung","Standorte verwalten"])[i]}</button>)}
    </div>
    <h3>{t("Netzwerkdienste","Network services")}</h3>
    <p>{t("Dienste lassen sich unabhängig vom Profil kombinieren. Ein Profilwechsel beendet keine laufenden Dienste. Externe Tunnel auf beiden Hosts bzw. im Anbieter-Dashboard deaktivieren.","Combine services independently of the profile. Changing profiles leaves running services intact. Disable external tunnels on both hosts or in the provider dashboard.")}</p>
    <div className="welcome-actions">{(["vpn","relay","vps"] as const).map((key,i)=><button key={key} className="quiet" aria-pressed={service===key} onClick={()=>select(service===key?undefined:key)}>{["Tailscale / ZeroTier","playit.gg","FRP / Caddy"][i]}</button>)}</div>
    {service==="relay"&&<RelayBox disabled={false} onChanged={refresh}/>}
    {service==="vpn"&&<>
      <p>{t("Die Adresse hier dient zum Testen. Für den Panelzugriff unter Profil und Zugriff speichern.","This address is for testing. Save it under Profile and access for panel access.")}</p>
      <VpnBox provider={provider} onProvider={v=>{change(v);edit("");}} vpnAddress={address} onVpnAddress={edit} disabled={false} onChanged={refresh}/>
    </>}
    {service==="vps"&&(path==="cgnat"||path==="vps-panel"?<VpsTunnelBox path={path}/>:<p>{t("Zuerst den VPS unter Profil und Zugriff einrichten.","Configure a VPS under Profile and access first.")}</p>)}
  </section>;
}
function ResetSetup({disabled,factor}:{disabled:boolean;factor:boolean}){
  const t=(de:string,en:string)=>english?en:de;
  const dialog=useRef<HTMLDialogElement>(null);
  const [busy,wait]=useState(false),[error,fail]=useState(""),[text,type]=useState("");
  const title=t("Auf Ersteinrichtung zurücksetzen","Reset to first install");
  async function reset(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy||disabled||text!=="RESET")return;
    const form=event.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    wait(true);fail("");
    try{
      await api("setup/reset",body);
      form.reset();
      location.replace(location.pathname);
    }catch(e){fail(errorText(e));wait(false);}
  }
  return <section className="system-section" translate="no">
    <h2>{title}</h2>
    <p>{t("Startet die Einrichtung mit einem neuen Code und einem neuen Admin-Konto. Spielserver, Welten, Backups und Spielzugangsdaten bleiben erhalten.","Restart setup with a new code and admin account. Game servers, worlds, backups and game credentials are kept.")}</p>
    <ActionBar><button className="danger" type="button" disabled={disabled||busy} onClick={()=>dialog.current?.showModal()}>{title}</button></ActionBar>
    <dialog className="setup-dialog" ref={dialog} aria-labelledby="reset-heading" onCancel={e=>{if(busy)e.preventDefault();}}
      onClose={()=>{dialog.current?.querySelector("form")?.reset();type("");fail("");}}>
      <form onSubmit={reset}>
        <h2 id="reset-heading">{title}?</h2>
        <StatusBox tone="warning" title={t("Alle Panel-Konten werden entfernt.","All panel accounts will be removed.")}>
          {t("Alle Sitzungen enden. Zwei-Faktor-Einstellungen, Kontakt und Zugriffsprofil werden zurückgesetzt. Spielhafen sichert vorher die Panel-Datenbank. Laufende Server, Agenten und öffentliche Tunnel bleiben aktiv.","All sessions end. Two-factor settings, contact and access profile are reset. Spielhafen backs up the panel database first. Running servers, agents and public tunnels stay active.")}
        </StatusBox>
        <p>{t("Du brauchst Zugriff auf die neue SETUP-CODE.txt auf dem Host. Gib zur Bestätigung RESET ein.","You need access to the new SETUP-CODE.txt on the host. Type RESET to confirm.")}</p>
        <div className="setup-fields">
          <label>{t("Admin-Passwort","Admin password")}<input type="password" name="password" autoComplete="current-password" required maxLength={256}/></label>
          {factor&&<label>{t("Zwei-Faktor-Code","Two-factor code")}<input name="factor" autoComplete="one-time-code" required maxLength={40}/></label>}
          <label>{t("Bestätigung","Confirmation")}<input name="confirm" value={text} onChange={e=>type(e.target.value)} autoComplete="off" required placeholder="RESET"/></label>
        </div>
        {error&&<p role="alert">{error}</p>}
        <ActionBar><button type="button" className="quiet" disabled={busy} onClick={()=>dialog.current?.close()}>{t("Abbrechen","Cancel")}</button>
          <button type="submit" className="danger" disabled={disabled||busy||text!=="RESET"}>{t("Jetzt zurücksetzen","Reset now")}</button></ActionBar>
      </form>
    </dialog>
  </section>;
}
export function SystemPage(){
  const [https,allowHttps]=useState(false);
  const [factor,setFactor]=useState(false),[relayBusy,setRelayBusy]=useState(false),[relayReady,setRelayReady]=useState(false);
  const [tab,setTab]=useState<SystemTab>("network");
  const generation=useRef(0);
  const [path,setPath]=useState<SetupPath>("local");
  const [vpnPanel,allowVpn]=useState(false);
  const [access,setAccess]=useState<AccessMode>("local");
  const [publicHost,setPublicHost]=useState("");
  const [vpsHost,setVpsHost]=useState("");
  const [vpnProvider,setVpnProvider]=useState<VpnProvider>("tailscale");
  const [vpnAddress,setVpnAddress]=useState("");
  const [check,setCheck]=useState<CheckResponse|undefined>();
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState("");
  const ready=!loading&&!!check;
  const detected=check?.detectedAccess??"local";
  const effective=effectiveAccess(path,access,publicHost,detected);
  const dockerFix=useDockerFix(()=>refresh());
  const needsProfile=tab==="path"||tab==="check";

  useEffect(()=>{
    if(!needsProfile)return;
    setChecking(false);setLoading(true);setError("");setSaved("");
    let active=true;
    (async()=>{
      try{
        const [profileResult,initial]=await Promise.all([api("setup/profile"),api("setup/check")]);
        if(!active) return;
        const profile:Profile|null=profileResult?.profile??null;
        setFactor(!!profileResult.resetRequiresFactor);
        const initialCheck=initial as CheckResponse;
        setPath(profile?.path??initialCheck.path??"local");
        setAccess(profile?.access??(initialCheck.detectedAccess==="domain"?"lan":initialCheck.detectedAccess));
        setPublicHost(profile?.publicHost??"");
        allowHttps(Boolean(profile?.publicHost));
        setVpsHost(profile?.vpsHost??"");
        setVpnProvider(profile?.details?.vpnProvider??"tailscale");
        setVpnAddress(profile?.details?.vpnAddress??"");
        allowVpn(profile?.details?.vpnPanel??!!profile?.details?.vpnAddress);
        setCheck(initialCheck);
      }catch(e){ if(active) setError(errorText(e)); }
      finally{ if(active) setLoading(false); }
    })();
    return ()=>{active=false;generation.current++;};
  },[needsProfile]);

  function queryFor(p:SetupPath,a:AccessMode,ph:string,vh:string,vp:VpnProvider,va:string){
    const params=new URLSearchParams({path:p,access:a});
    if(![ph,vh].every(v=>/^[a-z0-9.-]*(?::\d{1,5})?$/i.test(v.trim()))||p==="vpn"&&!/^[\d.]{0,15}$/.test(va.trim()))
      throw Error(english?"Check the host or IP address.":"Hostname oder IP-Adresse prüfen.");
    if(ph.trim()) params.set("publicHost",ph.trim());
    if(vh.trim()) params.set("vpsHost",vh.trim());
    if(p==="vpn"){params.set("vpnPanel",String(vpnPanel)); params.set("vpnProvider",vp); params.set("vpnAddress",va.trim()); }
    return params.toString();
  }
  async function refresh(){
    if(!ready||!needsProfile) return;
    const id=++generation.current;
    setChecking(true); setError(""); setSaved("");
    try{ const result=await api("setup/check?"+queryFor(path,effectiveAccess(path,access,publicHost,detected),publicHost,vpsHost,vpnProvider,vpnAddress));
      if(id===generation.current)setCheck(result); }
    catch(e){ if(id===generation.current)setError(errorText(e)); }
    finally{ if(id===generation.current)setChecking(false); }
  }
  useEffect(()=>{
    if(!ready||!needsProfile) return;
    generation.current++;
    const timer=setTimeout(()=>{ void refresh(); },300);
    return ()=>clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[path,access,publicHost,vpsHost,vpnProvider,vpnAddress,vpnPanel]);

  async function save(){
    setError(""); setSaved("");
    const effectiveNow=effectiveAccess(path,access,publicHost,detected);
    if(path==="local"&&effectiveNow==="domain"&&!publicHost.trim()){
      setError("Domain fehlt für den Zugriff über Domain / HTTPS. Bitte eine Domain eintragen (z. B. panel.deinedomain.de) oder Zugriff „Heimnetz (LAN)“ wählen.");
      return;
    }
    setBusy(true);
    try{
      const body:Record<string,string|boolean>={path,access:effectiveNow};
      if(path==="vpn")body.vpnPanel=vpnPanel;
      if(effectiveNow==="domain"&&publicHost.trim()) body.publicHost=publicHost.trim();
      if(usesExternalServer(path)&&vpsHost.trim()) body.vpsHost=vpsHost.trim();
      if(path==="vpn"){ body.vpnProvider=vpnProvider; body.vpnAddress=vpnAddress.trim(); }
      await api("setup/profile",body);
      setAccess(effectiveNow);
      setCheck(await api("setup/check?"+queryFor(path,effectiveNow,publicHost,vpsHost,vpnProvider,vpnAddress)) as CheckResponse);
      setSaved("Gespeichert – Weg und Zugriff gelten sofort.");
    }catch(e){ setError(errorText(e)); }
    finally{ setBusy(false); }
  }

  const external=usesExternalServer(path);
  const localPanel=isLocalPanelPath(path);

  return <>
    <div className="server-page-heading">
      <div><small>SYSTEM & ZUGRIFF</small><h2>System</h2>
        <p>Dein Weg, Zugriff, Ports, Systemstatus und Sicherheit – in Reitern sortiert und jederzeit änderbar, ohne Server oder Daten zu verlieren.</p></div>
      {needsProfile&&<button className="quiet" disabled={busy||loading||checking} onClick={()=>void refresh()}><SetupIcon name="refresh" size={16}/> {checking?"Prüfe …":"Prüfen"}</button>}
    </div>
    {error&&<p role="alert">{error}</p>}
    <nav className="server-tabs" aria-label="Systembereiche">
      {SYSTEM_TABS.map(([value,label])=><button key={value} type="button" className={tab===value?"current":"quiet"} aria-pressed={tab===value} onClick={()=>setTab(value)}>{label}</button>)}
    </nav>
    {tab==="network"&&<NetworkStatus open={setTab}/>}
    {tab==="language"&&<LanguageSettings/>}
    {tab==="ports"&&<PortsOverview/>}
    {tab==="security"&&<><AccountSecurity/><PanelUpdateCard/><section className="system-section">
      <details><summary>{english?"Reset access or uninstall the panel":"Zugriff zurücksetzen oder Panel entfernen"}</summary>
        <p>{english?"Run locally in the project folder. Each command requires confirmation. Keep your panel key, server data and backups.":"Lokal im Projektordner ausführen. Jeder Befehl fragt nach einer Bestätigung. Panel-Schlüssel, Serverdaten und Sicherungen aufbewahren."}</p>
        <p>{english?"Reset accounts, sessions, two-factor authentication, contact and setup after backing up the database. Servers and the vault remain registered.":"Konten, Sitzungen, Zwei-Faktor-Anmeldung, Kontakt und Ersteinrichtung nach einer Datenbanksicherung zurücksetzen. Server und Tresor bleiben registriert."}</p>
        <code>bash maintenance.sh reset</code>
        <p>{english?"Native Node installation: stop the panel first, then run:":"Bei nativer Node-Installation zuerst das Panel stoppen, dann:"}</p>
        <code>node scripts/reset-panel.mjs</code>
        <p>{english?"Remove the Docker panel and unused panel image. Server containers, volumes and network rules remain. Scheduled panel tasks stop.":"Docker-Panel und ungenutztes Panel-Image entfernen. Servercontainer, Volumes und Netzwerkregeln bleiben. Zeitpläne des Panels enden."}</p>
        <code>bash maintenance.sh uninstall</code>
      </details>
    </section></>}
    {tab==="members"&&<MemberAdmin/>}
    {tab==="nodes"&&<Fleet/>}
    {tab==="check"&&<section className="system-section">
      <h2>Systemcheck</h2>
      {loading?<p className="setting-note">System wird geprüft …</p>:check?<CheckReportView report={check} actions={check.actions} onAction={()=>dockerFix.setOpen(true)}/>:<p className="setting-note">Noch kein Prüfergebnis.</p>}
    </section>}
    {tab==="path"&&(loading?<p className="setting-note">System wird geprüft …</p>:!check?null:<div className="system-tab-panel">
      <section className="system-section">
        <h2 id="wizard-title">{english?"Choose a mode":"Modus auswählen"}</h2>
        <p translate="no">{english?"Save to switch modes. Existing servers and tunnels stay active. Choose game access separately for each server.":"Der Wechsel gilt nach dem Speichern. Bestehende Server und Tunnel bleiben aktiv. Den Spielzugriff wählst du pro Server."}</p>
        <ModePicker value={path in modes?path as Mode:undefined} choose={value=>{setPath(value);setSaved("");}} disabled={busy||relayBusy}/>
        <details open={!(path in modes)}>
          <summary>{english?"Additional hosting options":"Weitere Hosting-Optionen"}</summary>
          <ActionBar>{[...MAIN_SETUP_PATHS,...MORE_SETUP_PATHS].filter(p=>!(p.id in modes)&&(p.id!=="ipv4"||path==="ipv4")).map(p=>
            <button key={p.id} type="button" disabled={busy||relayBusy} aria-pressed={path===p.id} className={path===p.id?"":"quiet"} onClick={()=>{setPath(p.id);setSaved("");}}>{p.title}</button>)}</ActionBar>
        </details>
      </section>
      <section className="system-section">
        <h2>Zugriff</h2>
        {path==="cgnat"&&<label translate="no"><Switch checked={https} disabled={busy} onChange={e=>{allowHttps(e.target.checked);if(!e.target.checked)setPublicHost("");setSaved("");}}
          help={["Erst die Bereitstellung des Caddy-Pakets veröffentlicht das Panel.","Only deploying the Caddy package publishes the panel."]}/>
          {english?"Prepare panel HTTPS":"Panel-HTTPS vorbereiten"}</label>}
        {external&&<VpsFields path={path as "vps-panel"|"cgnat"|"server"} https={path!=="cgnat"||https} publicHost={publicHost} vpsHost={vpsHost} onPublicHost={value=>{setPublicHost(value);setSaved("");}} onVpsHost={value=>{setVpsHost(value);setSaved("");}}
          onCheck={()=>void refresh()} checking={checking} disabled={busy}/>}
        {path==="server"&&<ServerCommandBox publicHost={publicHost}/>}
        {(path==="vps-panel"||path==="cgnat")&&<VpsTunnelBox path={path} key={`${path}:${saved}`}/>}
        {path==="fleet"&&<FleetNote/>}
        {localPanel&&<>
          <p>Wie möchtest du das Panel öffnen?</p>
          <AccessPicker value={effectiveAccess(path,access,publicHost,detected)} onChange={value=>{setAccess(value);setSaved("");}} disabled={busy}/>
          {effectiveAccess(path,access,publicHost,detected)==="domain"&&<label className="wizard-domain">Domain
            <input value={publicHost} onChange={e=>setPublicHost(e.target.value)} placeholder="z. B. panel.meinedomain.de" autoComplete="off" spellCheck={false} disabled={busy}/>
          </label>}
        </>}
        {path==="local"&&<StandardAccess/>}
        {path==="ipv4"&&<PortForwardBox check={check}/>}
        {path==="vpn"&&<VpnBox provider={vpnProvider} onProvider={v=>{if(v!==vpnProvider){setVpnAddress("");allowVpn(false);}setVpnProvider(v);setSaved("");}} vpnAddress={vpnAddress} onVpnAddress={value=>{setVpnAddress(value);setSaved("");}} disabled={busy} onChanged={()=>void refresh()}/>}
        {path==="vpn"&&<PanelVpn value={vpnPanel} change={allowVpn}/>}
        {path==="relay"&&<>
          <RelayBox disabled={busy} onChanged={()=>void refresh()} onReady={setRelayReady} onBusy={setRelayBusy}/>
          {!relayReady&&<StatusBox tone="neutral" title={english?"Start the relay agent before saving.":"Starte vor dem Speichern den Relay-Agenten."}/>}
          <RelayTargets servers/>
        </>}
        {check&&<div className="system-urls">
          <small>{english?"CONFIGURED ADDRESSES":"KONFIGURIERTE ADRESSEN"}</small>
          <UrlList urls={check.urls}/>
          <p className="setting-note">Die Adressen folgen dem Hostfilter. Ob sie von anderen Geräten erreichbar sind, hängt zusätzlich von Bindung und Firewall ab.</p>
        </div>}
      </section>
      <div className="wizard-footer system-footer">
        {saved?<p role="status" className="inline-success">{saved}</p>:<p className="setting-note">Weg oder Zugriff ändern und speichern – der Systemcheck aktualisiert sich automatisch.</p>}
        <div className="wizard-actions">
          <button type="button" disabled={busy||relayBusy||path==="relay"&&!relayReady||path==="cgnat"&&https&&!publicHost.trim()} onClick={()=>void save()}>{busy?"Speichert …":"Speichern"}</button>
        </div>
      </div>
      <ResetSetup disabled={busy||relayBusy} factor={factor}/>
    </div>)}
    <DockerFixDialog check={check} fix={dockerFix}/>
  </>;
}
function PanelUpdateCard(){
  const [info,setInfo]=useState<{supported:boolean;currentImage?:string|null}>(),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{api("panel-update").then(setInfo).catch(()=>setInfo({supported:false}));},[]);
  async function update(){
    setBusy(true);setMessage("Neues Panel wird geladen und geprüft …");
    try{await api("panel-update",{});setMessage("Update läuft. Die Verbindung wird gleich wiederhergestellt.");setTimeout(()=>location.reload(),5000);}
    catch(e){setMessage(errorText(e));setBusy(false);}
  }
  return <section className="system-section">
    <h2>Panel aktualisieren</h2>
    {!info?<p className="setting-note">Panel-Status wird geprüft …</p>:
      !info.supported?<p className="setting-note">Selbstupdate ist nur verfügbar, wenn dieses Panel aus `ghcr.io/unddasnoch/spielhafen:latest` läuft. Bei einer Quellcode-Installation bitte Git und Docker Compose manuell aktualisieren.</p>:
      <><p>Das Panel lädt das neue GHCR-Image, übernimmt Volumes, Ports und Einstellungen, prüft den neuen Container und entfernt erst danach die alte Version. Spielserver und Datenvolumes laufen weiter.</p>
        <div className="form-actions"><button disabled={busy} onClick={()=>void update()}>{busy?"Wird aktualisiert …":"Panel-Update starten"}</button></div></>}
    {message&&<p role="status" className="setting-note">{message}</p>}
  </section>;
}
