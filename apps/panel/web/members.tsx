import {Switch} from "./ui.tsx";
import {useEffect,useState,type FormEvent} from "react";
import {AccountSecurity} from "./account.tsx";
import {api} from "./main.tsx";
import {confirmDialog} from "./confirm.tsx";
import {english} from "./language.ts";

export type MemberIdentity={login:string;role:"viewer"|"operator"};
type Member=MemberIdentity&{id:string;servers:string[]};
type ServerChoice={id:string;name:string;game:string};
type MemberServer=ServerChoice&{state:"running"|"stopped"|"unknown"};
type MemberList={members:Member[];servers:ServerChoice[]};
const t=(de:string,en:string)=>english?en:de;
const roleName=(role:MemberIdentity["role"])=>role==="operator"?t("Betrieb","Operator"):t("Lesen","Viewer");
const errorText=(error:unknown)=>error instanceof Error?error.message:t("Vorgang fehlgeschlagen.","Operation failed.");

export function MemberAdmin(){
  const [data,setData]=useState<MemberList>();
  const [id,select]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const selected=data?.members.find(member=>member.id===id);
  useEffect(()=>{
    let active=true;
    api("members").then(next=>{if(active)setData(next);}).catch(error=>{if(active)setError(errorText(error));});
    return()=>{active=false;};
  },[]);
  async function save(form:HTMLFormElement,action:string){
    const values=new FormData(form);
    const adminPassword=values.get("adminPassword");
    if(action==="delete"&&!await confirmDialog({
      tone:"danger",title:t("Panel-Konto löschen?","Delete panel account?"),
      message:t("Das Konto wird entfernt und alle seine Sitzungen werden abgemeldet.","The account will be removed and its sessions signed out."),
      confirmLabel:t("Konto löschen","Delete account"),cancelLabel:t("Abbrechen","Cancel")
    }))return;
    setBusy(true);setError("");setNotice("");
    try{
      const payload=action==="create"||action==="access"?
        {role:values.get("role"),servers:values.getAll("servers"),...(action==="create"?{login:values.get("login"),password:values.get("password")}:{id})}:
        {id,...(action==="password"?{password:values.get("password")}:{})};
      const result=await api("members",{action,adminPassword,...payload});
      if(action==="create")select(result.id);
      if(action==="delete")select("");
      setData(await api("members"));
      setNotice(t("Änderung gespeichert.","Changes saved."));
    }catch(error){setError(errorText(error));}
    finally{
      for(const field of form.querySelectorAll<HTMLInputElement>('input[type="password"]'))field.value="";
      setBusy(false);
    }
  }
  function submit(event:FormEvent<HTMLFormElement>,action:string){
    event.preventDefault();
    void save(event.currentTarget,action);
  }
  return <section className="account-security">
    <h2>{t("Panel-Konten","Panel accounts")}</h2>
    <p>{t("Lesen zeigt zugewiesene Server. Betrieb kann diese zusätzlich starten, stoppen und neu starten. Geänderte Rechte gelten ab der nächsten Anmeldung.","Viewers see assigned servers. Operators can also start, stop and restart them. Changes take effect at the next sign-in.")}</p>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    {!data&&!error&&<p role="status">{t("Konten werden geladen …","Loading accounts …")}</p>}
    {data&&<>
      <label>{t("Panel-Konto","Panel account")}<select value={selected?.id??""} disabled={busy} onChange={event=>{select(event.target.value);setError("");setNotice("");}}>
        <option value="">{t("Neues Konto","New account")}</option>
        {data.members.map(member=><option key={member.id} value={member.id}>{member.login} · {roleName(member.role)}</option>)}
      </select></label>
      <form className="security-form" key={selected?.id??"new"} onSubmit={event=>submit(event,selected?"access":"create")}>
        <fieldset disabled={busy} className="member-form">
          {!selected&&<>
            <label>{t("Benutzername","Username")}<input name="login" autoComplete="off" spellCheck={false} minLength={3} maxLength={32} pattern="[a-zA-Z][a-zA-Z0-9._\-]{2,31}" required/></label>
            <label>{t("Startpasswort","Initial password")}<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required/></label>
          </>}
          <label>{t("Rolle","Role")}<select name="role" defaultValue={selected?.role??"viewer"}>
            <option value="viewer">{roleName("viewer")}</option><option value="operator">{roleName("operator")}</option>
          </select></label>
          <fieldset className="member-server-choices">
            <legend>{t("Zugewiesene Server","Assigned servers")}</legend>
            {data.servers.length===0&&<p>{t("Es gibt noch keine Server zur Zuweisung.","There are no servers to assign yet.")}</p>}
            {data.servers.map(server=><label key={server.id}>
              <Switch help={["Erteilt dem Konto Zugriff auf diesen Server.","Gives the account access to this server."]} name="servers" value={server.id} defaultChecked={selected?.servers.includes(server.id)}/>
              <span translate="no">{server.name} · {server.game}</span>
            </label>)}
          </fieldset>
          <AdminPassword/>
          <div className="form-actions"><button>{selected?t("Zugriff speichern","Save access"):t("Konto anlegen","Create account")}</button></div>
        </fieldset>
      </form>
      {selected&&<details key={selected.id}>
        <summary>{t("Passwort zurücksetzen oder Konto löschen","Reset password or delete account")}</summary>
        <form className="security-form" onSubmit={event=>submit(event,"password")}>
          <fieldset className="member-form" disabled={busy}>
            <label>{t("Neues Kontopasswort","New account password")}<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required/></label>
            <AdminPassword/>
            <p>{t("Beim Zurücksetzen werden Sitzungen beendet. Der Zwei-Faktor-Schutz des Kontos bleibt aktiv, falls eingerichtet.","Resetting the password signs out all sessions. The account keeps its two-factor protection if configured.")}</p>
            <button type="submit">{t("Passwort zurücksetzen","Reset password")}</button>
          </fieldset>
        </form>
        <form className="security-form" onSubmit={event=>submit(event,"delete")}>
          <fieldset className="member-form" disabled={busy}>
            <AdminPassword/>
            <button type="submit" className="danger">{t("Konto löschen","Delete account")}</button>
          </fieldset>
        </form>
      </details>}
    </>}
  </section>;
}

function AdminPassword(){
  return <label>{t("Admin-Passwort","Admin password")}<input type="password" name="adminPassword" autoComplete="current-password" maxLength={256} required/></label>;
}

export function MemberPanel({member}:{member:MemberIdentity}){
  const [account,setAccount]=useState(false);
  return <>
    <div className="server-page-heading"><div><h1>{t("Serverzugriff","Server access")}</h1>
      <p><strong translate="no">{member.login}</strong> · {roleName(member.role)}</p></div></div>
    <nav className="server-tabs" aria-label={t("Kontobereiche","Account sections")}>
      <button className={!account?"current":"quiet"} aria-pressed={!account} onClick={()=>setAccount(false)}>{t("Meine Server","My servers")}</button>
      <button className={account?"current":"quiet"} aria-pressed={account} onClick={()=>setAccount(true)}>{t("Mein Konto","My account")}</button>
    </nav>
    {account?<AccountSecurity/>:<MemberServers operator={member.role==="operator"}/>}
  </>;
}

function MemberServers({operator}:{operator:boolean}){
  const [data,setData]=useState<{list:MemberServer[];busy:boolean}>();
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [working,setWorking]=useState(false);
  useEffect(()=>{
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function refresh(){
      try{
        const next=await api("member/servers");
        if(active)setData(next);
      }catch(error){if(active)setError(errorText(error));}
      finally{if(active)timer=setTimeout(refresh,5000);}
    }
    void refresh();
    return()=>{active=false;clearTimeout(timer);};
  },[]);
  async function control(id:string,action:"start"|"stop"|"restart"){
    setWorking(true);setError("");setNotice("");
    try{
      await api("member/servers/control",{id,action});
      setData(await api("member/servers"));
      setNotice(t("Serveraktion ausgeführt.","Server action completed."));
    }catch(error){setError(errorText(error));}
    finally{setWorking(false);}
  }
  const stateText={running:t("Läuft","Running"),stopped:t("Gestoppt","Stopped"),unknown:t("Unbekannt","Unknown")};
  return <section aria-busy={working} className="member-server-list">
    <h2>{t("Zugewiesene Server","Assigned servers")}</h2>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    {!data&&!error&&<p role="status">{t("Server werden geladen …","Loading servers …")}</p>}
    {data?.busy&&operator&&<p role="status">{t("Ein Vorgang läuft bereits.","An operation is already in progress.")}</p>}
    {data?.list.length===0&&<p>{t("Das Admin-Konto kann dir Server zuweisen.","The administrator can assign servers to your account.")}</p>}
    {data?.list.map(server=>{
      const disabled=working||data.busy||server.state==="unknown";
      return <article className="setting-card" key={server.id}>
        <header><div><h3 translate="no">{server.name}</h3><p translate="no">{server.game}</p></div>
          <span className={`server-state ${server.state==="running"?"online":server.state==="unknown"?"unknown":"offline"}`}>{stateText[server.state]}</span>
        </header>
        {operator&&<div className="setting-card-body row">
          {server.state==="stopped"?<button type="button" disabled={disabled} onClick={()=>void control(server.id,"start")}>{t("Server starten","Start server")}</button>:<>
            <button type="button" className="quiet" disabled={disabled} onClick={()=>void control(server.id,"stop")}>{t("Server stoppen","Stop server")}</button>
            <button type="button" className="quiet" disabled={disabled} onClick={()=>void control(server.id,"restart")}>{t("Server neu starten","Restart server")}</button>
          </>}
        </div>}
      </article>;
    })}
  </section>;
}
