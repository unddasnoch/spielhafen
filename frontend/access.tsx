/** @jsxImportSource react */
import {useState} from "react";
import {access,type AccessInput,type AccessResult,type ServerCard} from "./client.ts";
import "./access.css";

type Props={en:boolean};
const call=(body:AccessInput)=>access(body,sessionStorage.getItem("panel-csrf")??"");
export function Join({en}:Props){
 const [status,set]=useState(""),[busy,wait]=useState(false);
 return <details className="access"><summary>{en?"Use invitation":"Einladung einlösen"}</summary>
 <form onSubmit={async e=>{
   e.preventDefault();const f=new FormData(e.currentTarget);e.currentTarget.reset();wait(true);
   try{await call({operation:"accept",invitation:String(f.get("invite")),login:String(f.get("user")),password:String(f.get("new"))});set(en?"Account created. Sign in above.":"Konto erstellt. Melde dich oben an.")}
   catch{set(en?"Check the invitation, username and password.":"Prüfe Einladung, Benutzernamen und Passwort.")}finally{wait(false)}
 }}>
 <label>{en?"Invitation code":"Einladungscode"}<input name="invite" type="password" autoComplete="off" required minLength={64} maxLength={64}/></label>
 <label>{en?"Username":"Benutzername"}<input name="user" required minLength={3} maxLength={48} autoComplete="username"/></label>
 <label>{en?"Password · 12 characters minimum":"Passwort · mindestens 12 Zeichen"}<input name="new" type="password" minLength={12} maxLength={1024} required autoComplete="new-password"/></label>
 <button disabled={busy}>{en?"Create account":"Konto erstellen"}</button>
 <p role="status">{status}</p></form></details>
}

export function AccessView({en,servers,remote}:Props&{servers:ServerCard[];remote?:import("./client.ts").FleetItem[]}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [data,set]=useState<AccessResult>(),[busy,wait]=useState(false),[error,fail]=useState(false),[invite,show]=useState<AccessResult>();
 const [role,choose]=useState("viewer"),[target,select]=useState("");
 const games=[...servers.filter(s=>!["software","database"].includes(s.game)),...(remote??[]).filter(h=>!h.Revoked).map(h=>({id:h.Server,name:`${h.Name} · ${h.Host}`}))];
 const server=games.find(s=>s.id===target)?.id??games[0]?.id;
 const host=remote?.find(h=>h.Server===server)?.Host??"local";
 const roles:Record<string,string>={viewer:t("Beobachter","Viewer"),moderator:"Moderator",manager:t("Serververwalter","Server manager"),admin:"Admin",operator:"Operator",owner:t("Eigentümer","Owner")};
 for(const r of data?.roles??[])roles[r.id]=r.name;
 const actions:Record<string,string>={read:t("Ansicht","View"),control:t("Betrieb","Control"),logs:"Logs",console:t("Konsole","Console"),players:t("Spieler","Players"),files:t("Dateien","Files"),mods:"Mods",backup:"Backups",restore:t("Wiederherstellung","Restore"),network:t("Netzwerk","Network"),secrets:t("Geheimnisse","Secrets"),delete:t("Löschen","Delete")};
 const events:Record<string,string>={login:t("Anmeldung","Sign-in"),logout:t("Abmeldung","Sign-out"),check:t("Zugriffsprüfung","Permission check"),invite:t("Einladung erstellt","Invitation issued"),accept:t("Einladung eingelöst","Invitation accepted"),revoke:t("Sitzung widerrufen","Session revoked"),assign:t("Rolle geändert","Role changed"),remove:t("Konto entfernt","Account removed"),custom:t("Rolle erstellt","Role created"),enroll:"2FA",store:t("Geheimnis geändert","Secret changed"),reveal:t("Geheimnis angezeigt","Secret revealed"),mask:t("Status geprüft","Status checked")};
 const date=(n:number)=>new Date(n).toLocaleString(en?"en":"de");
 async function run(body:AccessInput){
  wait(true);fail(false);show(undefined);
  try{
   const result=await call(body);
   if(result.invitation)show(result);
   if(body.operation==="revoke"&&data?.devices?.some(d=>d.current&&d.handle===body.target)){sessionStorage.removeItem("panel-csrf");location.reload();return}
   set(body.operation==="overview"?result:await call({operation:"overview"}))
  }catch{fail(true);set(undefined)}finally{wait(false)}
 }
 return <details className="access" onToggle={e=>{if(e.currentTarget.open)void run({operation:"overview"});else{set(undefined);show(undefined)}}}>
 <summary>{t("Benutzer und Sitzungen","Users and sessions")}</summary>
 {error&&<p role="alert">{t("Zugriff verweigert oder Eingabe ungültig. Der letzte Eigentümer bleibt geschützt.","Access denied or invalid input. The last owner is protected.")}</p>}
 <button disabled={busy} onClick={()=>void run({operation:"overview"})}>{t("Aktualisieren","Refresh")}</button>
 {data&&<fieldset disabled={busy}><legend>{t("Aktive Sitzungen","Active sessions")}</legend>
 {data.devices?.map(d=><div key={d.handle}><strong>{d.login} {d.current?t("· dieses Gerät","· this device"):""}</strong>
 <br/>{date(d.created)} – {date(d.expires)} <button onClick={()=>void run({operation:"revoke",target:d.handle})}>{t("Widerrufen","Revoke")}</button></div>)}
 {data.owner&&<>
 <h3>{t("Zugriff zuweisen","Assign access")}</h3>
 <label>Server<select value={server??""} onChange={e=>select(e.target.value)}>{games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
 <label>{t("Rolle","Role")}<select value={role} onChange={e=>choose(e.target.value)}>{Object.entries(roles).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 {role==="owner"?<p>{t("Eigentümer haben Zugriff auf alle Hosts und Server.","Owners have access to all hosts and servers.")}</p>:<button disabled={!server} onClick={()=>void run({operation:"invite",role,host,server,minutes:60})}>{t("Einladung für 1 Stunde erstellen","Create one-hour invitation")}</button>}
 {invite?.invitation&&<div>{t("Nur einmal einlösbar. Vertraulich weitergeben.","Single use. Share privately.")}<code>{invite.invitation}</code><button onClick={()=>show(undefined)}>{t("Ausblenden","Hide")}</button></div>}
 {data.accounts?.map(a=><div key={a.id}><strong>{a.login}</strong> · {roles[a.role]??a.role}<br/>
 <button disabled={!server} onClick={()=>{if(confirm(`${a.login} → ${roles[role]}? `+t("Ersetzt bisherige Rechte und beendet alle Sitzungen.","Replaces current permissions and ends all sessions.")))void run({operation:"assign",role,host,server,target:a.id})}}>{t("Zuweisen","Assign")}</button>
 <button onClick={()=>{if(confirm(t("Konto entfernen: ","Remove account: ")+a.login+"?"))void run({operation:"remove",target:a.id})}}>{t("Entfernen","Remove")}</button></div>)}
 <details><summary>{t("Eigene Rolle erstellen","Create custom role")}</summary>
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);e.currentTarget.reset();void run({operation:"custom",name:String(f.get("name")),actions:["read",...f.getAll("right").map(String)]})}}>
 <label>Name<input name="name" required minLength={3} maxLength={48}/></label>
 {Object.entries(actions).map(([id,label])=><label key={id}><input type="checkbox" name="right" value={id} disabled={id==="read"} defaultChecked={id==="read"}/> {label}</label>)}
 <button>{t("Speichern","Save")}</button></form></details>
 <details><summary>{t("Prüfprotokoll","Audit log")}</summary>
 {data.audit?.map((a,i)=><div key={i}>{date(Number(a.at))} · {data.accounts?.find(u=>u.id===a.actor)?.login??a.actor} · {events[a.event]??a.event} {a.target}</div>)}</details>
 </>}</fieldset>}</details>
}
