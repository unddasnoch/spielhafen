import {Switch} from "./ui.tsx";
import {useEffect,useMemo,useRef,useState,type FormEvent,type ReactNode} from "react";
import {
  ACCESS_MODES,MAIN_SETUP_PATHS,MORE_SETUP_PATHS,isLocalPanelPath,isMorePath,isVpsPath,setupPathInfo,usesExternalServer,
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
type ProfileDetails={vpnProvider?:VpnProvider;vpnAddress?:string};
type Profile={path:SetupPath;access:AccessMode;publicHost?:string;vpsHost?:string;details?:ProfileDetails;completed:boolean;completedAt?:string;migrated?:boolean};
type UrlKind="local"|"lan"|"vpn"|"domain";
type UrlEntry={label:string;url:string;kind:UrlKind};
type CheckAction={label:string;explanation:string};
type CheckResponse=CheckReport&{path:SetupPath;access:AccessMode;detectedAccess:AccessMode;publicHost:string|null;vpsHost:string|null;
  vpnProvider:VpnProvider|null;vpnAddress:string|null;tailscaleIp:string|null;recommendedPath:SetupPath|null;urls:UrlEntry[];lanIps:string[];
  currentHost:string;actions:{startDocker?:CheckAction}};
type RelayStatus={dockerReachable:boolean;secretStored:boolean;container:string;running:boolean;logs:string;containerName:string;image:string};
type VpnStatus={dockerReachable:boolean;tailscale:{container:string;running:boolean;ip:string|null;keyStored:boolean;logs:string;containerName:string;image:string};zerotier:{automatic:boolean}};
type Step="account"|"path"|"check"|"done";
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
  if(!path||path==="local"||path==="ipv4") return access;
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

export function PathPicker({value,onChange,recommended,disabled=false}:{value?:SetupPath;onChange:(path:SetupPath)=>void;recommended?:SetupPath;disabled?:boolean}){
  const [showMore,setShowMore]=useState(()=>isMorePath(value));
  useEffect(()=>{ if(isMorePath(value)) setShowMore(true); },[value]);
  const card=(p:SetupPathInfo)=>{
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
  };
  return <div className="path-list" role="radiogroup" aria-label="Dein Weg">
    {MAIN_SETUP_PATHS.map(card)}
    {MORE_SETUP_PATHS.length>0&&<div className="path-more">
      <button type="button" className="path-more-toggle" aria-expanded={showMore} aria-controls="more-setup-paths" disabled={disabled} onClick={()=>setShowMore(open=>!open)}>
        <SetupIcon name="chevron" size={18}/> {showMore?"Weitere Optionen ausblenden":"Weitere Optionen anzeigen"}
        <span className="path-more-count">{MORE_SETUP_PATHS.length}</span>
      </button>
      {showMore&&<div id="more-setup-paths" className="path-list path-list-more">{MORE_SETUP_PATHS.map(card)}</div>}
    </div>}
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

export function CheckReportView({report,actions,onAction}:{report:CheckReport;actions?:CheckResponse["actions"];onAction?:(action:"start-docker")=>void}){
  const dockerAction=actions?.startDocker&&onAction
    ? <button type="button" className="quiet check-fix" onClick={()=>onAction("start-docker")}>{actions.startDocker.label}</button>
    : null;
  return <div className="check-report">
    {report.missing.length>0&&<div className="check-group check-missing">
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
    {report.info.length>0&&<div className="check-info">{report.info.map(i=><div key={i.id} className={`check-info-item tone-${i.tone}`}>
      <strong>{i.title}</strong><span>{i.detail}</span>
    </div>)}</div>}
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

function VpsFields({path,publicHost,vpsHost,onPublicHost,onVpsHost,onCheck,checking,disabled}:{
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
      <label>Domain für HTTPS {path!=="vps-panel"&&<em className="optional-tag">optional</em>}
        <input value={publicHost} onChange={e=>onPublicHost(e.target.value)} placeholder="z. B. panel.meinedomain.de" autoComplete="off" spellCheck={false} disabled={disabled}/>
      </label>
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
          : <button type="button" disabled={disabled||busy} onClick={()=>{setDialogError("");setDialog("connect");}}>Mit Tailscale verbinden</button>}
        <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>void load()}><SetupIcon name="refresh" size={15}/> Status aktualisieren</button>
        {ts?.ip&&ts.ip!==vpnAddress.trim()&&<button type="button" className="quiet" disabled={disabled} onClick={()=>{onVpnAddress(ts.ip!);onChanged({vpnAddress:ts.ip!});}}>Adresse übernehmen ({ts.ip})</button>}
      </div>
      {ts?.logs&&<details className="container-logs"><summary>Logs des Tailscale-Containers</summary><pre>{ts.logs}</pre></details>}
      <p className="setting-note">Automatisch: Das Panel startet einen Tailscale-Container (Linux mit <code>/dev/net/tun</code> und NET_ADMIN). Unter Windows/macOS klappt das meist nicht – dann Tailscale direkt auf dem Host installieren, mit dem Tailnet verbinden und die Adresse (100.x.y.z) unten eintragen.</p>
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
    <p className="setting-note">Spieler brauchen dieselbe VPN-App und eine Einladung in dein Netz. Sie verbinden sich mit <code>{vpnAddress.trim()||"<VPN-Adresse>"}:Spielport</code>; das Panel erreichst du unter <code>http://{vpnAddress.trim()||"<VPN-Adresse>"}:3000</code>.</p>
    {error&&<p role="alert">{error}</p>}
    {dialog==="connect"&&<ConsentDialog title="Tailscale verbinden" intro="Das Panel startet einen Tailscale-Container und verbindet diesen Rechner mit deinem Tailnet." busy={busy} error={dialogError} confirmLabel="Verbinden"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void connect()}
      points={["Lädt bei Bedarf das Image tailscale/tailscale:latest (einmalig).","Startet den Container spielhafen-tailscale mit Host-Netzwerk (--network host) und den Rechten NET_ADMIN/NET_RAW – die Tailscale-IP wird dadurch direkt auf diesem Rechner erreichbar.","Der Auth-Key wird verschlüsselt im Tresor gespeichert und als TS_AUTHKEY an den Container übergeben (nicht in Prozessargumenten oder Logs).","Voraussetzung: Linux mit /dev/net/tun. Unter Windows/macOS (Docker Desktop) schlägt das meist fehl – dann Tailscale direkt auf dem Host installieren und die Adresse unten eintragen."]}>
      <label className="wizard-domain">Tailscale Auth-Key {ts?.keyStored&&"(leer lassen = gespeicherten Schlüssel nutzen)"}
        <input type="password" value={authKey} onChange={e=>setAuthKey(e.target.value)} placeholder="tskey-auth-…" autoComplete="off" disabled={busy}/>
      </label>
      <p className="setting-note">Key erzeugen: <a href="https://login.tailscale.com/admin/settings/keys" target="_blank" rel="noreferrer">Tailscale-Admin → Settings → Keys ↗</a> (am besten wiederverwendbar).</p>
    </ConsentDialog>}
    {dialog==="disconnect"&&<ConsentDialog title="Tailscale trennen" intro="Die VPN-Verbindung dieses Rechners wird beendet." busy={busy} error={dialogError} confirmLabel="Trennen"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void disconnect()}
      points={["Der Container spielhafen-tailscale wird entfernt (docker rm -f) und beendet damit die VPN-Verbindung.","Der gespeicherte Auth-Key bleibt verschlüsselt im Tresor – du kannst dich ohne Neueingabe wieder verbinden.","Die Geräteidentität bleibt im Docker-Volume spielhafen-tailscale-state erhalten."]}/>}
  </div>;
}

function RelayBox({disabled,onChanged}:{disabled:boolean;onChanged:()=>void}){
  const [status,setStatus]=useState<RelayStatus>();
  const [secret,setSecret]=useState("");
  const [error,setError]=useState("");
  const [dialog,setDialog]=useState<null|"start"|"stop">(null);
  const [busy,setBusy]=useState(false);
  const [dialogError,setDialogError]=useState("");
  async function load(){
    try{ setStatus(await api("relay/status") as RelayStatus); setError(""); }
    catch(e){ setError(errorText(e)); }
  }
  useEffect(()=>{ void load(); },[]);
  async function saveSecret(){
    if(!secret.trim()) return;
    setBusy(true); setError("");
    try{ await api("setup/relay-secret",{secret:secret.trim()}); setSecret(""); toast("playit.gg Agent-Secret gespeichert"); await load(); onChanged(); }
    catch(e){ setError(errorText(e)); }
    finally{ setBusy(false); }
  }
  async function start(){
    setBusy(true); setDialogError("");
    try{
      await api("relay/start",secret.trim()?{secret:secret.trim()}:{});
      setSecret(""); setDialog(null); await load(); onChanged();
      toast("Relay-Agent gestartet – jetzt Tunnel im playit.gg-Dashboard anlegen");
    }catch(e){ setDialogError(errorText(e)); await load(); }
    finally{ setBusy(false); }
  }
  async function stop(){
    setBusy(true); setDialogError("");
    try{ await api("relay/stop",{}); setDialog(null); await load(); onChanged(); toast("Relay-Agent gestoppt"); }
    catch(e){ setDialogError(errorText(e)); }
    finally{ setBusy(false); }
  }
  const canStart=!!status?.dockerReachable&&(!!status?.secretStored||!!secret.trim());
  return <div className="wizard-box relay-box">
    <h3><SetupIcon name="broadcast" size={20}/> Relay-Host (playit.gg)</h3>
    <NetworkMap path="relay" agent={error||!status?.dockerReachable?"unknown":status.running?"running":status.container==="stopped"?"stopped":"unknown"}/>
    <p>Der Relay-Agent auf deinem PC baut eine Verbindung zu playit.gg auf. Spieler nutzen die playit.gg-Adresse; der Dienst leitet den Verkehr an deine Spielports weiter. <b>Drittanbieter:</b> kostenloser Tarif möglich, aber geteilte Adressen, Latenz und Limits beachten.</p>
    <div className="vpn-status">
      <span className={`status-dot${status?.running?" is-on":""}`} aria-hidden="true"/>
      <span>{status?.running?"Relay-Agent läuft":status?.container==="restarting"?"Relay-Agent startet neu – Secret und Logs prüfen":status?.container==="stopped"?"Relay-Agent ist gestoppt":status?.container==="none"?"Relay-Agent noch nicht gestartet":"Relay-Status unbekannt"}{status?.secretStored?" · Secret gespeichert":" · Secret fehlt"}</span>
    </div>
    <div className="setup-fields">
      <label>playit.gg Agent-Secret {status?.secretStored&&"(gespeichert – neues Secret nur zum Ersetzen)"}
        <input type="password" value={secret} onChange={e=>setSecret(e.target.value)} placeholder="Secret aus dem playit.gg-Konto" autoComplete="off" spellCheck={false} disabled={disabled||busy}/>
      </label>
    </div>
    <div className="vpn-actions">
      <button type="button" className="quiet" disabled={disabled||busy||!secret.trim()} onClick={()=>void saveSecret()}>Secret speichern</button>
      {status?.running
        ? <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>{setDialogError("");setDialog("stop");}}>Relay-Agent stoppen</button>
        : <button type="button" disabled={disabled||busy||!canStart} onClick={()=>{setDialogError("");setDialog("start");}}>Relay-Agent starten</button>}
      <button type="button" className="quiet" disabled={disabled||busy} onClick={()=>void load()}><SetupIcon name="refresh" size={15}/> Status aktualisieren</button>
    </div>
    <ol className="relay-steps">
      <li>Auf <a href="https://playit.gg/account/" target="_blank" rel="noreferrer">playit.gg ↗</a> anmelden und einen Agenten anlegen; das Secret kopieren und hier speichern (wird verschlüsselt abgelegt).</li>
      <li>„Relay-Agent starten“ – das Panel startet den Container <code>spielhafen-playit</code> (Image von ghcr.io, <code>--network host</code>).</li>
      <li>Im playit.gg-Dashboard einen Tunnel anlegen: z. B. TCP/25565 oder UDP/28960 auf die Adresse von playit.gg zeigen lassen.</li>
      <li>Spieler verbinden sich mit der playit.gg-Adresse und dem dort angezeigten Port.</li>
    </ol>
    {status?.logs&&<details className="container-logs"><summary>Logs des Relay-Agenten</summary><pre>{status.logs}</pre></details>}
    {error&&<p role="alert">{error}</p>}
    {dialog==="start"&&<ConsentDialog title="Relay-Agent (playit.gg) starten" intro="Das Panel startet einen kleinen Container, der sich mit playit.gg verbindet und deine Spielports erreichbar macht." busy={busy} error={dialogError} confirmLabel="Relay-Agent starten"
      onCancel={()=>{if(!busy)setDialog(null);}} onConfirm={()=>void start()}
      points={["Speichert das oben eingegebene Secret verschlüsselt im Tresor (falls noch keins gespeichert ist).","Lädt bei Bedarf das Image ghcr.io/playit-cloud/playit-agent:latest (einmalig) und startet den Container spielhafen-playit mit --network host und Wiederstart (unless-stopped).","Der Agent baut eine ausgehende Verbindung zu playit.gg auf – es wird kein Port im Router geöffnet.","Tunnel-Regeln (welcher Spielport veröffentlicht wird) legst du danach im playit.gg-Dashboard an.","Voraussetzung: Linux-Host mit Docker; unter Windows/macOS kann --network host abweichen."]}/>}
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
      <p>Jeder Spieler braucht {profile?.details?.vpnProvider==="zerotier"?"ZeroTier":"Tailscale (oder ZeroTier)"} und eine Einladung in dein Netz. Spieler verbinden sich mit <code>{address}:Spielport</code>; das Panel erreichst du unter <code>http://{address}:3000</code>. Nur Mitglieder im VPN sehen deine Dienste – kein Router-Port nötig.</p>
    </div>;
  }
  if(path==="relay") return <div className="wizard-next">
    <strong><SetupIcon name="broadcast" size={17}/> So geht’s weiter: Relay-Agent & Tunnel</strong>
    <p>Unter „System“ → „Relay-Host (playit.gg)“ das Agent-Secret speichern und den Relay-Agenten starten. Danach im playit.gg-Dashboard einen Tunnel für deine Spielports anlegen; Spieler verbinden sich mit der playit.gg-Adresse + Port. playit.gg ist ein Drittanbieter (Free-Tarif mit Limits).</p>
  </div>;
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
  const initialCode=useMemo(()=>/#setup=([A-Za-z0-9]+)/.exec(location.hash)?.[1]??"",[]);
  useEffect(()=>{ if(/#setup=/.test(location.hash)) history.replaceState(null,"",location.pathname+location.search); },[]);
  const [step,setStep]=useState<Step>(auth.authenticated?"path":"account");
  const [expired,setExpired]=useState(false);
  const [code,setCode]=useState(initialCode);
  const [codeNotice,setCodeNotice]=useState("");
  const [codeDialog,setCodeDialog]=useState(false);
  const [codeBusy,setCodeBusy]=useState(false);
  const [codeDialogError,setCodeDialogError]=useState("");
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
  const [vpnProvider,setVpnProvider]=useState<VpnProvider>("tailscale");
  const [vpnAddress,setVpnAddress]=useState("");
  const [check,setCheck]=useState<CheckResponse|undefined>();
  const [profile,setProfile]=useState<Profile|undefined>();
  const initialized=useRef(false);
  const dockerFix=useDockerFix(()=>refreshCheck());

  useEffect(()=>{ window.scrollTo(0,0); },[step]);
  useEffect(()=>{
    if(auth.authenticated) return;
    api("setup").then((data:any)=>{ if(data?.required) setExpired(Boolean(data.expired)); }).catch(()=>{});
  },[auth.authenticated]);

  async function fetchCheck(overrides:{path?:SetupPath;access?:AccessMode;publicHost?:string;vpsHost?:string;vpnProvider?:VpnProvider;vpnAddress?:string}={}):Promise<CheckResponse>{
    const p=overrides.path??path;
    const ph=overrides.publicHost??publicHost;
    const vh=overrides.vpsHost??vpsHost;
    const params=new URLSearchParams();
    if(p) params.set("path",p);
    params.set("access",overrides.access??effectiveAccess(p,access,ph,check?.detectedAccess));
    if(ph.trim()) params.set("publicHost",ph.trim());
    if(vh.trim()) params.set("vpsHost",vh.trim());
    if(p==="vpn"){
      params.set("vpnProvider",overrides.vpnProvider??vpnProvider);
      params.set("vpnAddress",(overrides.vpnAddress??vpnAddress).trim());
    }
    return await api("setup/check?"+params.toString()) as CheckResponse;
  }
  async function refreshCheck(overrides:{path?:SetupPath;access?:AccessMode;publicHost?:string;vpsHost?:string;vpnProvider?:VpnProvider;vpnAddress?:string}={}){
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
    if(password.length<12){ setError("Das Passwort braucht mindestens 12 Zeichen. Bitte ein längeres Passwort wählen (z. B. einen Satz oder vier Wörter)."); return; }
    if(password!==repeat){ setError("Die Passwörter stimmen nicht überein. Bitte beide Felder identisch ausfüllen."); return; }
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

  async function refreshCode(){
    setCodeBusy(true); setCodeDialogError("");
    try{
      const result:any=await api("setup/code/refresh",{});
      setCodeDialog(false); setExpired(false); setCode("");
      setCodeNotice(`Neuer Einrichtungscode wurde erzeugt (${Math.round((result?.expiresInSeconds??900)/60)} Minuten gültig). Er steht jetzt in data/SETUP-CODE.txt (im Container /data/SETUP-CODE.txt) und im Startfenster/Log des Panels. Bitte dort abschreiben und oben einfügen.`);
    }catch(e){ setCodeDialogError(errorText(e)); }
    finally{ setCodeBusy(false); }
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
      if(selected==="vpn"){ body.vpnProvider=vpnProvider; body.vpnAddress=vpnAddress.trim(); }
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
  const savedInfo=setupPathInfo(savedPath)!;
  const effective=effectiveAccess(path,access,publicHost,check?.detectedAccess);
  const pathInfo=setupPathInfo(path);
  const openPoints=check?[...check.missing,...check.recommended]:[];
  const external=usesExternalServer(path);
  const localPanel=isLocalPanelPath(path);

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
        <h1 id="wizard-title">Systemcheck: {pathInfo?.title??savedInfo.title}</h1>
        <p>Für deinen Weg „{pathInfo?.subtitle??savedInfo.subtitle}“: Das ist schon da, das wird empfohlen, das fehlt noch.</p>
      </>}
      {step==="done"&&<>
        <h1 id="wizard-title">Alles eingerichtet!</h1>
        <p>Dein Panel ist bereit. So sieht dein Aufbau aus – du kannst alles später unter <b>System</b> anpassen.</p>
      </>}
    </header>
    {error&&<p role="alert">{error}</p>}

    {step==="account"&&<form className="wizard-login-form" onSubmit={submitAccount}>
      {expired&&<div className="wizard-alert red" role="alert"><SetupIcon name="alert" size={18}/>
        <span>Der Einrichtungscode ist abgelaufen. Du kannst einen neuen Code erzeugen (der alte Link wird dann ungültig) – oder das Panel neu starten (<code>./install.sh</code> bzw. <code>docker compose restart panel</code>).{" "}
          <button type="button" className="quiet" disabled={codeBusy} onClick={()=>{setCodeDialogError("");setCodeDialog(true);}}>Neuen Code erzeugen</button></span></div>}
      {codeNotice&&<p role="status" className="inline-success">{codeNotice}</p>}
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
      <label className="wizard-check"><Switch help={["Zeigt beide Eingaben im Klartext.","Reveals both passwords."]} checked={showPassword} onChange={e=>setShowPassword(e.target.checked)}/> Passwörter anzeigen</label>
      <p className="setting-note">Mindestens 12 Zeichen. Der Einrichtungscode ist 15 Minuten gültig.</p>
      <div className="wizard-actions">
        <button type="submit" disabled={busy||!code.trim()||!password||!repeat}>{busy?"Konto wird erstellt …":"Zugang erstellen →"}</button>
      </div>
      {codeDialog&&<ConsentDialog title="Neuen Einrichtungscode erzeugen" intro="Der bisherige Code und alle alten Setup-Links werden ungültig." busy={codeBusy} error={codeDialogError} confirmLabel="Neuen Code erzeugen"
        onCancel={()=>{if(!codeBusy)setCodeDialog(false);}} onConfirm={()=>void refreshCode()}
        points={["Es wird ein neuer 15-Minuten-Code erzeugt und in data/SETUP-CODE.txt (im Container /data/SETUP-CODE.txt) sowie im Startfenster/Log des Panels gespeichert.","Der neue Code wird aus Sicherheitsgründen nicht im Browser angezeigt – lies ihn aus der Datei bzw. dem Log oder führe ./install.sh erneut aus.","Der alte Code und alte Setup-Links funktionieren danach nicht mehr."]}/>}
    </form>}

    {step==="path"&&<>
      <DetectionBanner report={check}/>
      <PathPicker value={path} onChange={setPath} recommended={check?.recommendedPath??undefined} disabled={busy}/>
      {path&&<NetworkMap path={path}/>}
      <div className="wizard-footer">
        <p className="setting-note">{checking&&!check?"Empfehlung wird geprüft …":"Die Box mit „Passt zu dir“ ist nur ein Vorschlag – du entscheidest. Weitere Wege findest du unter „Weitere Optionen anzeigen“."}</p>
        <div className="wizard-actions">
          <button type="button" disabled={!path||busy} onClick={()=>{setError("");setStep("check");}}>Weiter zum Systemcheck <SetupIcon name="arrow" size={17}/></button>
        </div>
      </div>
    </>}

    {step==="check"&&<>
      {path&&path!=="relay"&&<NetworkMap path={path}/>}
      {check?<CheckReportView report={check} actions={check.actions} onAction={()=>dockerFix.setOpen(true)}/>:<p className="setting-note">{checking?"System wird geprüft …":"Noch kein Prüfergebnis – klicke auf „Erneut prüfen“."}</p>}
      {external&&path?<VpsFields path={path as "vps-panel"|"cgnat"|"server"} publicHost={publicHost} vpsHost={vpsHost} onPublicHost={setPublicHost} onVpsHost={setVpsHost}
        onCheck={()=>void refreshCheck()} checking={checking} disabled={busy}/>:null}
      {path==="server"&&<ServerCommandBox publicHost={publicHost}/>}
      {path==="ipv4"&&<PortForwardBox check={check}/>}
      {path==="fleet"&&<FleetNote/>}
      {path==="vpn"&&<VpnBox provider={vpnProvider} onProvider={setVpnProvider} vpnAddress={vpnAddress} onVpnAddress={setVpnAddress} disabled={busy} onChanged={overrides=>void refreshCheck(overrides)}/>}
      {path==="relay"&&<RelayBox disabled={busy} onChanged={()=>void refreshCheck()}/>}
      {(path==="local"||path==="ipv4"||(localPanel&&!path))&&<div className="wizard-box">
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
          <p>{savedPath==="local"?"Weg gespeichert. Alles Weitere kannst du sofort starten.":"Weg gespeichert – die nächsten Schritte stehen unten."}</p></div>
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
      <NextSteps path={savedPath} profile={profile} check={check}/>
      <div className="wizard-footer">
        <p className="setting-note">Du kannst Weg und Zugriff jederzeit unter <b>System</b> ändern.</p>
        <div className="wizard-actions">
          <button type="button" className="quiet" onClick={()=>onDone(false)}>Zur Startseite</button>
          <button type="button" onClick={()=>onDone(true)}>Erstes Spiel einrichten <SetupIcon name="arrow" size={17}/></button>
        </div>
      </div>
    </div>}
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
type SystemTab="path"|"ports"|"check"|"security"|"members"|"language"|"nodes";
const SYSTEM_TABS:[SystemTab,string][]=[["path","Weg & Zugriff"],["nodes","Nodes"],["ports","Ports"],["check","Systemcheck"],["security","Sicherheit"],["members","Panel-Konten"],["language","Sprache"]];
export function SystemPage(){
  const [tab,setTab]=useState<SystemTab>("path");
  const [path,setPath]=useState<SetupPath>("local");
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
        setVpnProvider(profile?.details?.vpnProvider??"tailscale");
        setVpnAddress(profile?.details?.vpnAddress??"");
        setCheck(initialCheck);
      }catch(e){ if(active) setError(errorText(e)); }
      finally{ if(active) setLoading(false); }
    })();
    return ()=>{active=false;};
  },[]);

  function queryFor(p:SetupPath,a:AccessMode,ph:string,vh:string,vp:VpnProvider,va:string){
    const params=new URLSearchParams({path:p,access:a});
    if(ph.trim()) params.set("publicHost",ph.trim());
    if(vh.trim()) params.set("vpsHost",vh.trim());
    if(p==="vpn"){ params.set("vpnProvider",vp); params.set("vpnAddress",va.trim()); }
    return params.toString();
  }
  async function refresh(){
    if(!ready) return;
    setChecking(true); setError(""); setSaved("");
    try{ setCheck(await api("setup/check?"+queryFor(path,effectiveAccess(path,access,publicHost,detected),publicHost,vpsHost,vpnProvider,vpnAddress)) as CheckResponse); }
    catch(e){ setError(errorText(e)); }
    finally{ setChecking(false); }
  }
  useEffect(()=>{
    if(!ready) return;
    const timer=setTimeout(()=>{ void refresh(); },300);
    return ()=>clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[path,access,publicHost,vpsHost,vpnProvider,vpnAddress]);

  async function save(){
    setError(""); setSaved("");
    const effectiveNow=effectiveAccess(path,access,publicHost,detected);
    if(path==="local"&&effectiveNow==="domain"&&!publicHost.trim()){
      setError("Domain fehlt für den Zugriff über Domain / HTTPS. Bitte eine Domain eintragen (z. B. panel.deinedomain.de) oder Zugriff „Heimnetz (LAN)“ wählen.");
      return;
    }
    setBusy(true);
    try{
      const body:Record<string,string>={path,access:effectiveNow};
      if(publicHost.trim()) body.publicHost=publicHost.trim();
      if(vpsHost.trim()) body.vpsHost=vpsHost.trim();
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
      <button className="quiet" disabled={busy||loading||checking} onClick={()=>void refresh()}><SetupIcon name="refresh" size={16}/> {checking?"Prüfe …":"Prüfen"}</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    <nav className="server-tabs" aria-label="Systembereiche">
      {SYSTEM_TABS.map(([value,label])=><button key={value} type="button" className={tab===value?"current":"quiet"} aria-pressed={tab===value} onClick={()=>setTab(value)}>{label}</button>)}
    </nav>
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
    {tab==="path"&&(loading?<p className="setting-note">System wird geprüft …</p>:<div className="system-tab-panel">
      <section className="system-section">
        <h2>Dein Weg</h2>
        <p>Der Wechsel gilt sofort nach dem Speichern. Laufende Server, Daten und Backups bleiben erhalten. Weitere Wege findest du unter „Weitere Optionen anzeigen“.</p>
        <PathPicker value={path} onChange={value=>{setPath(value);setSaved("");}} recommended={check?.recommendedPath??undefined} disabled={busy}/>
        {path!=="relay"&&path!=="vps-panel"&&path!=="cgnat"&&<NetworkMap path={path}/>}
      </section>
      <section className="system-section">
        <h2>Zugriff</h2>
        {external&&<VpsFields path={path as "vps-panel"|"cgnat"|"server"} publicHost={publicHost} vpsHost={vpsHost} onPublicHost={value=>{setPublicHost(value);setSaved("");}} onVpsHost={value=>{setVpsHost(value);setSaved("");}}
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
        {path==="ipv4"&&<PortForwardBox check={check}/>}
        {path==="vpn"&&<VpnBox provider={vpnProvider} onProvider={setVpnProvider} vpnAddress={vpnAddress} onVpnAddress={value=>{setVpnAddress(value);setSaved("");}} disabled={busy} onChanged={()=>{}}/>}
        {path==="relay"&&<RelayBox disabled={busy} onChanged={()=>void refresh()}/>}
        {check&&<div className="system-urls">
          <small>ERREICHBAR UNTER</small>
          <UrlList urls={check.urls}/>
          <p className="setting-note">Der Host-Filter erlaubt nur Loopback{access!=="local"||!localPanel?", LAN-Adressen":""}{check.publicHost?", die Domain":""}{check.vpnAddress?", die VPN-Adresse":""} – fremde Host-Header werden mit 403 abgelehnt. Änderungen wirken sofort nach dem Speichern.</p>
        </div>}
      </section>
      <div className="wizard-footer system-footer">
        {saved?<p role="status" className="inline-success">{saved}</p>:<p className="setting-note">Weg oder Zugriff ändern und speichern – der Systemcheck aktualisiert sich automatisch.</p>}
        <div className="wizard-actions">
          <button type="button" disabled={busy} onClick={()=>void save()}>{busy?"Speichert …":"Speichern"}</button>
        </div>
      </div>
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
