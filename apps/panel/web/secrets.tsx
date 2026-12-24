import {useEffect,useState} from "react";
import {api} from "./main.tsx";
export type Entry={kind:string;scope:string;server?:string;title:string;description:string;purpose:string;url:string;status:string;verified:string|null};
export function SecretField({entry:e,refresh}:{entry:Entry;refresh:()=>Promise<unknown>}){
  const [value,set]=useState("");
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const saved=e.status!=="fehlt";
  const valid=e.kind==="steam-token"?/^[a-f0-9]{32}$/i.test(value):/^[\x21-\x7e]{8,4096}$/.test(value);
  async function submit(action:string){
    if(action==="delete"&&!confirm(`„${e.title}“ wirklich löschen?`))return;
    wait(true);warn("");
    try{
      await api("secrets",{kind:e.kind,scope:e.scope,action,value:action==="save"?value:undefined});
      set("");
    }catch(err){warn(err instanceof Error?err.message:"Vorgang fehlgeschlagen.");}
    finally{wait(false);await refresh();}
  }
  return <article className="secret">
    <div className="row"><strong>{e.title}</strong><span>{e.status}</span></div>
    <small>{e.server??"Panelweit"}</small>
    <p>{e.description} {e.purpose}</p>
    <a target="_blank" rel="noreferrer" href={e.url}>Beim Anbieter erstellen ↗</a>
    <input type="password" aria-label={e.title} autoComplete="new-password" value={value}
      placeholder={saved?"••••••••••••":"Schlüssel eingeben"} onChange={ev=>set(ev.target.value)}/>
    {value&&!valid&&<p role="alert">{e.kind==="steam-token"?"32 hexadezimale Zeichen erforderlich.":"Mindestens 8 Zeichen, keine Leerzeichen."}</p>}
    <fieldset className="form-actions secret-actions" disabled={busy}>
      <button disabled={!valid} onClick={()=>submit("save")}>{saved?"Ersetzen":"Speichern"}</button>
      {e.kind==="curseforge-api-key"&&<button className="quiet" disabled={!saved||!!value} onClick={()=>submit("verify")}>Prüfen</button>}
      <button className="danger" disabled={!saved} onClick={()=>submit("delete")}>Löschen</button>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </article>;
}
export function Secrets(){
  const [entries,show]=useState<Entry[]>([]);
  const [error,warn]=useState("");
  const load=()=>api("secrets").then(show).catch(()=>warn("Schlüssel konnten nicht geladen werden."));
  useEffect(()=>{void load();},[]);
  return <section><h1>Tresor</h1>
    <p>Gespeicherte Werte sind verschlüsselt und lassen sich nur ersetzen oder löschen. Steam-Tokens gelten jeweils für einen Server; CurseForge-Key und Cfx-Registrierungsschlüssel gelten panelweit und bleiben beim Löschen eines Servers erhalten.</p>
    {error&&<p role="alert">{error}</p>}
    {entries.map(e=><SecretField key={e.kind+e.scope} entry={e} refresh={load}/>)}
  </section>;
}
