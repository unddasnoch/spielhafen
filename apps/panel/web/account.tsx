import {useEffect,useState} from "react";
import QRCode from "qrcode";
import {api} from "./main.tsx";
import type {AuthState} from "./setup-wizard.tsx";
import {confirmDialog} from "./confirm.tsx";
import {toast} from "./toast.tsx";
import {english,locale} from "./language.ts";

function errorText(error:unknown){
  return error instanceof Error&&error.message?error.message:"Bitte erneut versuchen.";
}

// ---------- Anmeldung (Passwort, danach optional Zwei-Faktor-Code) ----------
export function LoginCard({onAuthenticated}:{onAuthenticated:(auth:AuthState)=>void}){
  const [challenge,setChallenge]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function submitPassword(form:HTMLFormElement){
    const body=Object.fromEntries(new FormData(form));
    if(!String(body.username??"").trim())delete body.username;
    setBusy(true);setError("");
    try{
      const result=await api("login",body);
      if(result.twoFactorRequired){
        form.reset();
        setChallenge(String(result.challenge));
      }else{
        onAuthenticated(await api("auth"));
      }
    }catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  }
  async function submitCode(form:HTMLFormElement){
    if(!challenge)return;
    const body=Object.fromEntries(new FormData(form));
    setBusy(true);setError("");
    try{
      await api("login/2fa",{challenge,code:String(body.code??"").trim()});
      onAuthenticated(await api("auth"));
    }catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  }
  if(challenge)return <section className="login">
    <small>SPIELHAFEN</small><h1>Zwei-Faktor-Code</h1>
    <p>Gib den 6-stelligen Code aus deiner Authenticator-App ein. Alternativ kannst du einen Wiederherstellungscode verwenden.</p>
    <form onSubmit={e=>{e.preventDefault();void submitCode(e.currentTarget);}}>
      <label>Code
        <input name="code" required minLength={6} maxLength={40} autoComplete="one-time-code" spellCheck={false}
          placeholder="123456 oder XXXXX-XXXXX" autoFocus disabled={busy}/></label>
      <div className="form-actions">
        <button type="button" className="quiet" disabled={busy} onClick={()=>{setChallenge(null);setError("");}}>Zurück</button>
        <button disabled={busy}>{busy?"Wird geprüft …":"Bestätigen"}</button>
      </div>
    </form>
    {error&&<p role="alert">{error}</p>}
  </section>;
  return <section className="login">
    <small>SPIELHAFEN</small><h1>Anmelden</h1>
    <form onSubmit={e=>{e.preventDefault();void submitPassword(e.currentTarget);}}>
      <label>Benutzername
        <input name="username" placeholder="admin" autoComplete="username" spellCheck={false} maxLength={32} disabled={busy}/></label>
      <label>Passwort
        <input type="password" name="password" required minLength={12} maxLength={256}
          autoComplete="current-password" disabled={busy}/></label>
      <button disabled={busy}>{busy?"Anmeldung läuft …":"Anmelden"}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
  </section>;
}

// ---------- Kontosicherheit im Reiter „System“ ----------
type AccountSession={id:string;created:number;expires:number;lastSeen:number;ip:string;userAgent:string;current:boolean};
type AccountState={passwordChangedAt:number|null;twoFactorEnabled:boolean;recoveryCodesRemaining:number;currentSessionId:string;sessions:AccountSession[]};
type TotpSetup={formatted:string;otpauth:string;qr:string};

function deviceLabel(userAgent:string){
  if(!userAgent)return english?"Unknown device":"Unbekanntes Gerät";
  const browser=/Edg\//.test(userAgent)?"Microsoft Edge":/Firefox\//.test(userAgent)?"Firefox":/Chrome\//.test(userAgent)?"Chrome":/Safari\//.test(userAgent)?"Safari":"Browser";
  const system=/Windows/.test(userAgent)?"Windows":/Android/.test(userAgent)?"Android":/iPhone|iPad|iPod/.test(userAgent)?"iOS":/Mac OS X|Macintosh/.test(userAgent)?"macOS":/Linux/.test(userAgent)?"Linux":"";
  return system?`${browser} · ${system}`:browser;
}
function formatTime(value:number){
  return new Date(value).toLocaleString(locale,{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
}
function RecoveryCodes({codes,onClose}:{codes:string[];onClose:()=>void}){
  async function copyAll(){
    try{
      if(!navigator.clipboard?.writeText)throw Error("no clipboard");
      await navigator.clipboard.writeText(codes.join("\n"));
      toast("Kopiert.");
    }catch{toast("Kopieren nicht möglich – bitte die Codes markieren und von Hand kopieren.");}
  }
  return <div className="recovery-codes">
    <strong>Wiederherstellungscodes – nur jetzt sichtbar</strong>
    <p>Bewahre diese Codes sicher auf. Jeder Code funktioniert einmal, falls du keinen Zugriff auf deine Authenticator-App hast.</p>
    <ol className="recovery-code-list">{codes.map(code=><li key={code}><code>{code}</code></li>)}</ol>
    <div className="form-actions">
      <button type="button" className="quiet" onClick={()=>void copyAll()}>Alle kopieren</button>
      <button type="button" onClick={onClose}>Ich habe die Codes gespeichert</button>
    </div>
  </div>;
}

export function AccountSecurity(){
  const [data,setData]=useState<AccountState|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [setup,setSetup]=useState<TotpSetup|null>(null);
  const [recoveryCodes,setRecoveryCodes]=useState<string[]|null>(null);

  async function load(){
    const next=await api("account") as AccountState;
    setData(next);
    return next;
  }
  useEffect(()=>{load().catch(e=>setError(errorText(e)));},[]);
  async function perform(task:()=>Promise<void>){
    setBusy(true);setError("");setNotice("");
    try{await task();}
    catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  }
  async function copy(value:string){
    try{
      if(!navigator.clipboard?.writeText)throw Error("no clipboard");
      await navigator.clipboard.writeText(value);
      toast("Kopiert.");
    }catch{setError("Kopieren nicht möglich – bitte den Text markieren und von Hand kopieren.");}
  }

  function changePassword(form:HTMLFormElement){
    const values=Object.fromEntries(new FormData(form)) as Record<string,string>;
    if(values.newPassword!==values.repeat){setError("Die neuen Passwörter stimmen nicht überein.");return;}
    void perform(async()=>{
      await api("account/password",{currentPassword:values.currentPassword,newPassword:values.newPassword});
      form.reset();
      setNotice("Passwort geändert. Alle anderen Sitzungen wurden abgemeldet.");
      await load();
    });
  }
  function startTotp(form:HTMLFormElement){
    const values=Object.fromEntries(new FormData(form)) as Record<string,string>;
    void perform(async()=>{
      const result=await api("account/2fa/setup",{password:values.password});
      form.reset();
      setRecoveryCodes(null);
      const otpauth=String(result.otpauth);
      const qr=await QRCode.toDataURL(otpauth,{width:220,margin:1,errorCorrectionLevel:"M"});
      setSetup({formatted:String(result.formatted),otpauth,qr});
    });
  }
  function enableTotp(form:HTMLFormElement){
    const values=Object.fromEntries(new FormData(form)) as Record<string,string>;
    void perform(async()=>{
      const result=await api("account/2fa/enable",{code:String(values.code??"").trim()});
      setSetup(null);
      setRecoveryCodes(result.recoveryCodes as string[]);
      setNotice("Zwei-Faktor-Authentifizierung ist aktiv.");
      await load();
    });
  }
  async function disableTotp(form:HTMLFormElement){
    const values=Object.fromEntries(new FormData(form)) as Record<string,string>;
    const ok=await confirmDialog({tone:"warning",title:"Zwei-Faktor deaktivieren?",
      message:"Die Anmeldung ist danach nur noch mit dem Passwort möglich. Die bisherigen Wiederherstellungscodes werden ungültig.",confirmLabel:"Deaktivieren"});
    if(!ok)return;
    void perform(async()=>{
      await api("account/2fa/disable",{password:values.password,code:String(values.code??"").trim()});
      form.reset();setRecoveryCodes(null);setNotice("Zwei-Faktor wurde deaktiviert.");
      await load();
    });
  }
  async function regenerateRecovery(form:HTMLFormElement){
    const values=Object.fromEntries(new FormData(form)) as Record<string,string>;
    const ok=await confirmDialog({tone:"warning",title:"Neue Wiederherstellungscodes erzeugen?",
      message:"Die bisherigen Wiederherstellungscodes werden sofort ungültig. Der neue Satz wird nur einmal angezeigt.",confirmLabel:"Codes erzeugen"});
    if(!ok)return;
    void perform(async()=>{
      const result=await api("account/2fa/recovery",{password:values.password});
      form.reset();setRecoveryCodes(result.recoveryCodes as string[]);setNotice("Neue Wiederherstellungscodes erzeugt.");
      await load();
    });
  }
  async function revoke(session:AccountSession){
    const ok=await confirmDialog({
      tone:session.current?"primary":"warning",
      title:session.current?"Diese Sitzung abmelden?":"Sitzung abmelden?",
      message:session.current?"Du wirst auf diesem Gerät abgemeldet und musst dich neu anmelden.":"Die Sitzung auf diesem Gerät wird sofort beendet und muss sich neu anmelden.",
      confirmLabel:"Abmelden",
    });
    if(!ok)return;
    void perform(async()=>{
      const result=await api("account/sessions/revoke",{id:session.id});
      if(result.currentRevoked){location.reload();return;}
      setNotice("Sitzung wurde abgemeldet.");
      await load();
    });
  }
  async function revokeOthers(){
    const ok=await confirmDialog({tone:"warning",title:"Alle anderen Sitzungen abmelden?",
      message:"Alle Sitzungen außer dieser werden sofort beendet. Auf diesen Geräten ist eine neue Anmeldung nötig.",confirmLabel:"Andere abmelden"});
    if(!ok)return;
    void perform(async()=>{
      await api("account/sessions/revoke-others",{});
      setNotice("Alle anderen Sitzungen wurden abgemeldet.");
      await load();
    });
  }

  const enabled=Boolean(data?.twoFactorEnabled);
  return <section className="system-section account-security">
    <h2>Sicherheit &amp; Anmeldung</h2>
    <p>Passwort, Zwei-Faktor-Authentifizierung und aktive Sitzungen deines Kontos.</p>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status" className="inline-success">{notice}</p>}
    <div className="security-grid">
      <article className="setting-card">
        <header><h3>Passwort ändern</h3><p>Nach dem Ändern werden alle anderen Sitzungen abgemeldet. Diese Sitzung bleibt angemeldet.</p></header>
        <div className="setting-card-body">
          <form className="security-form" onSubmit={e=>{e.preventDefault();changePassword(e.currentTarget);}}>
            <label>Aktuelles Passwort<input type="password" name="currentPassword" required autoComplete="current-password" minLength={12} maxLength={256} disabled={busy}/></label>
            <label>Neues Passwort<input type="password" name="newPassword" required autoComplete="new-password" minLength={12} maxLength={256} disabled={busy}/></label>
            <label>Neues Passwort wiederholen<input type="password" name="repeat" required autoComplete="new-password" minLength={12} maxLength={256} disabled={busy}/></label>
            <p className="setting-note">Mindestens 12 Zeichen. Ein Satz oder vier Wörter eignen sich gut.</p>
            <div className="form-actions"><button disabled={busy}>Passwort ändern</button></div>
          </form>
        </div>
      </article>

      <article className="setting-card security-twofactor">
        <header><h3>Zwei-Faktor-Authentifizierung{enabled&&<> <span className="security-badge">Aktiv</span></>}</h3>
          <p>Schützt die Anmeldung zusätzlich mit einem 6-stelligen Code aus einer Authenticator-App (z. B. Aegis, Bitwarden, Google Authenticator).</p></header>
        <div className="setting-card-body">
          {recoveryCodes&&<RecoveryCodes codes={recoveryCodes} onClose={()=>setRecoveryCodes(null)}/>}
          {!enabled&&!setup&&<form className="security-form" onSubmit={e=>{e.preventDefault();startTotp(e.currentTarget);}}>
            <label>Passwort bestätigen<input type="password" name="password" required autoComplete="current-password" minLength={12} maxLength={256} disabled={busy}/></label>
            <p className="setting-note">Bestätige dein Kontopasswort, um den Schlüssel für deine Authenticator-App zu erhalten.</p>
            <div className="form-actions"><button disabled={busy}>Einrichtung starten</button></div>
          </form>}
          {!enabled&&setup&&<div className="security-setup">
            <p>Scanne den QR-Code mit deiner Authenticator-App (Konto hinzufügen → QR-Code scannen). Alternativ kannst du den Schlüssel oder Einrichtungs-Link manuell eintragen.</p>
            {setup.qr&&<img className="totp-qr" src={setup.qr} width={220} height={220} alt={english?"QR code for your authenticator app":"QR-Code für deine Authenticator-App"}/>}
            <dl className="security-secret">
              <div><dt>Schlüssel</dt><dd><code>{setup.formatted}</code><button type="button" className="quiet" onClick={()=>void copy(setup.formatted)}>Kopieren</button></dd></div>
              <div><dt>Einrichtungs-Link</dt><dd><code className="security-uri">{setup.otpauth}</code><button type="button" className="quiet" onClick={()=>void copy(setup.otpauth)}>Kopieren</button></dd></div>
            </dl>
            <p className="setting-note">Konto „Spielhafen“, zeitbasiert (TOTP), 6 Stellen, 30 Sekunden. Der Schlüssel wird erst mit der Bestätigung gespeichert.</p>
            <form className="security-form" onSubmit={e=>{e.preventDefault();enableTotp(e.currentTarget);}}>
              <label>Code aus der App<input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" spellCheck={false} placeholder="123456" disabled={busy}/></label>
              <div className="form-actions">
                <button type="button" className="quiet" disabled={busy} onClick={()=>setSetup(null)}>Abbrechen</button>
                <button disabled={busy}>Aktivieren</button>
              </div>
            </form>
          </div>}
          {enabled&&<>
            <p className="setting-note" translate="no">{english?`${data?.recoveryCodesRemaining??0} of 10 recovery codes remaining.`:`Noch ${data?.recoveryCodesRemaining??0} von 10 Wiederherstellungscodes übrig.`}</p>
            {!recoveryCodes&&<form className="security-form" onSubmit={e=>{e.preventDefault();void regenerateRecovery(e.currentTarget);}}>
              <label>Passwort<input type="password" name="password" required autoComplete="current-password" minLength={12} maxLength={256} disabled={busy}/></label>
              <p className="setting-note">Erzeugt zehn neue Wiederherstellungscodes. Die bisherigen Codes werden sofort ungültig.</p>
              <div className="form-actions"><button className="quiet" disabled={busy}>Neue Wiederherstellungscodes erzeugen</button></div>
            </form>}
            <form className="security-form security-disable" onSubmit={e=>{e.preventDefault();void disableTotp(e.currentTarget);}}>
              <label>Passwort<input type="password" name="password" required autoComplete="current-password" minLength={12} maxLength={256} disabled={busy}/></label>
              <label>Code oder Wiederherstellungscode<input name="code" required maxLength={40} autoComplete="one-time-code" spellCheck={false} disabled={busy}/></label>
              <div className="form-actions"><button className="danger" disabled={busy}>Zwei-Faktor deaktivieren</button></div>
            </form>
          </>}
        </div>
      </article>

      <article className="setting-card security-sessions">
        <header><h3>Aktive Sitzungen</h3><p>Jedes Gerät, das sich angemeldet hat, erscheint hier. Sitzungen laufen nach 12 Stunden ab; Abmelden widerruft sie sofort.</p></header>
        <div className="setting-card-body">
          {!data?<p className="setting-note">Sitzungen werden geladen …</p>:
            <ul className="session-list">{data.sessions.map(session=><li key={session.id} className={session.current?"is-current":""}>
              <div className="session-main">
                <strong translate="no">{deviceLabel(session.userAgent)}</strong>
                {session.current&&<span className="security-badge">Diese Sitzung</span>}
                <span className="session-meta" translate="no">{english
                  ?`${session.ip||"Unknown address"} · Signed in ${formatTime(session.created)} · Last active ${formatTime(session.lastSeen)} · Expires ${formatTime(session.expires)}`
                  :`${session.ip||"Unbekannte Adresse"} · Angemeldet ${formatTime(session.created)} · Zuletzt aktiv ${formatTime(session.lastSeen)} · Läuft ab ${formatTime(session.expires)}`}</span>
              </div>
              <button type="button" className="quiet" disabled={busy} onClick={()=>void revoke(session)}>{session.current?"Abmelden":"Sitzung abmelden"}</button>
            </li>)}</ul>}
          {data&&data.sessions.length>1&&<div className="form-actions security-session-actions">
            <button type="button" className="quiet" disabled={busy} onClick={()=>void revokeOthers()}>Alle anderen Sitzungen abmelden</button>
          </div>}
        </div>
      </article>
    </div>
  </section>;
}
