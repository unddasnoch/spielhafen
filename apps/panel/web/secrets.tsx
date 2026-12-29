import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {FilePicker} from "./file-picker.tsx";
import {games} from "./catalog.tsx";
import {kits} from "../../../packages/templates/server-kits.ts";
import {confirmDialog} from "./confirm.tsx";
export type Entry={kind:string;scope:string;gameId?:string;server?:string;title:string;description:string;purpose:string;url:string;status:string;verified:string|null};
export function SecretField({entry:e,refresh}:{entry:Entry;refresh:()=>Promise<unknown>}){
  const [value,set]=useState("");
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  const saved=e.status!=="fehlt";
  const valid=e.kind==="steam-token"?/^[a-f0-9]{32}$/i.test(value)
    :e.kind==="ea-token"?/^[\x21-\x7e]{16,16384}$/.test(value):/^[\x21-\x7e]{8,16384}$/.test(value);
  async function submit(action:string){
    if(action==="delete"){
      const de=document.documentElement.lang==="de";
      const ok=await confirmDialog({
        tone:"danger",title:de?"Schlüssel löschen?":"Delete key?",
        message:de?<>Möchtest du <strong translate="no">{e.title}</strong> wirklich löschen?</>:<>Delete <strong translate="no">{e.title}</strong>?</>,
        detail:de?"Der gespeicherte Wert wird dauerhaft aus dem Tresor entfernt.":"The saved value is permanently removed from the vault.",
        confirmLabel:de?"Löschen":"Delete",cancelLabel:de?"Abbrechen":"Cancel"
      });
      if(!ok)return;
    }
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
    {value&&!valid&&<p role="alert">{e.kind==="steam-token"?"32 hexadezimale Zeichen erforderlich.":e.kind==="ea-token"?"Mindestens 16 Zeichen, keine Leerzeichen.":"Mindestens 8 Zeichen, keine Leerzeichen."}</p>}
    <fieldset className="form-actions secret-actions" disabled={busy}>
      <button disabled={!valid} onClick={()=>submit("save")}>{saved?"Ersetzen":"Speichern"}</button>
      {e.kind==="curseforge-api-key"&&<button className="quiet" disabled={!saved||!!value} onClick={()=>submit("verify")}>Prüfen</button>}
      <button className="danger" disabled={!saved} onClick={()=>submit("delete")}>Löschen</button>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </article>;
}
export function KeyFileField({entry:e,refresh}:{entry:Entry;refresh:()=>Promise<unknown>}){
  const [file,setFile]=useState<File>(),[busy,wait]=useState(false),[error,warn]=useState("");
  const saved=e.status!=="fehlt";
  async function upload(){
    if(!file)return;
    if(file.size<1||file.size>8192){warn("Die Server-Key-Datei muss zwischen 1 Byte und 8 KiB groß sein.");return;}
    wait(true);warn("");
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      let binary="";
      for(const byte of bytes)binary+=String.fromCharCode(byte);
      await api("secrets",{kind:e.kind,scope:e.scope,action:"save-file",value:btoa(binary)});
      setFile(undefined);await refresh();
    }catch(err){warn(err instanceof Error?err.message:"Server-Key-Datei konnte nicht gespeichert werden.");}
    finally{wait(false);}
  }
  async function remove(){
    wait(true);warn("");
    try{await api("secrets",{kind:e.kind,scope:e.scope,action:"delete"});await refresh();}
    catch(err){warn(err instanceof Error?err.message:"Server-Key konnte nicht gelöscht werden.");}
    finally{wait(false);}
  }
  return <article className="secret">
    <div className="row"><strong>{e.title}</strong><span>{e.status}</span></div>
    <small>{e.server??"Panelweit"}</small>
    <p>{e.description} {e.purpose}</p>
    <a target="_blank" rel="noreferrer" href={e.url}>Beim Anbieter erstellen ↗</a>
    <FilePicker accept=".key,application/octet-stream,text/plain" disabled={busy} title="Server-Key-Datei (server.key, maximal 8 KiB)" hint="server.key hier ablegen oder auswählen" file={file??null} onSelect={next=>{setFile(next??undefined);warn("");}}/>
    <fieldset className="form-actions secret-actions" disabled={busy}>
      <button disabled={!file} onClick={()=>void upload()}>{saved?"Ersetzen":"Speichern"}</button>
      <button className="danger" disabled={!saved} onClick={()=>void remove()}>Löschen</button>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </article>;
}
const launchers:Record<string,string>={
  vanilla:"Minecraft Java · CurseForge-Modpacks",gtav:"FiveM · Cfx.re FXServer",
  bf3:"Venice Unleashed · EA · Wine"
};
const serverKeys:Record<string,string>={
  tf2:"Steam-Token (App 440)",
  bf3:"Server-Key und EA-Token",csgo:"Steam-Token",cs2:"Steam-Token",
  "garrys-mod":"Steam-Token (App 4000)","dont-starve-together":"Klei-Cluster-Token",
  hytale:"Session- und Identity-Token"
};
function entryGame(e:Entry){
  if(e.gameId)return e.gameId;
  if(e.kind==="cfx-registration-key")return "gtav";
  if(e.kind==="steam-token")return e.server?.startsWith("CS:GO")?"csgo":"cs2";
  if(e.kind==="server-key"||e.kind==="ea-token")return "bf3";
  return "vanilla";
}
import {HytaleLogin} from "./hytale.tsx";
export function Secrets(){
  const [entries,show]=useState<Entry[]>([]);
  const [query,search]=useState(""),[ready,loaded]=useState(false);
  const [error,warn]=useState("");
  const load=()=>api("secrets").then(data=>{show(data);loaded(true);warn("");}).catch(()=>warn("Schlüssel konnten nicht geladen werden. Bitte neu laden."));
  useEffect(()=>{void load();},[]);
  const rows=games.map(g=>({id:g.id,title:g.title,cover:g.image??g.id,launcher:kits[g.id]?.launcher??launchers[g.id]??"SteamCMD · Linux",
    requirement:serverKeys[g.id],keys:entries.filter(e=>entryGame(e)===g.id)}))
    .filter(g=>(g.keys.length||g.requirement)&&[g.title,g.launcher,g.requirement,...g.keys.flatMap(e=>[e.title,e.server])].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>Number(!!b.keys.length)-Number(!!a.keys.length)||a.title.localeCompare(b.title,"de"));
  return <section className="game-vault"><h1>Tresor</h1>
    <p>Wähle ein Spiel, um Schlüssel zu verwalten. Gespeicherte Werte bleiben verschlüsselt und können nur ersetzt oder gelöscht werden.</p>
    <input type="search" aria-label="Tresor durchsuchen" placeholder="Spiel, Launcher oder Schlüssel suchen …" value={query} onChange={e=>search(e.target.value)}/>
    {error&&<p role="alert">{error}</p>}
    {!ready&&!error&&<progress/>}
    {ready&&!rows.length&&<p>Keine passenden Spiele. Versuche einen anderen Suchbegriff.</p>}
    {ready&&rows.map(g=><details key={g.id}>
      <summary>{g.cover&&<img src={`/brands/${g.cover}`} alt="" loading="lazy"/>}
        <div><b>{g.title}</b><div>{g.launcher}</div></div>
        <span>{g.id==="hytale"?"Hytale / Tokens":g.keys.length?`${g.keys.filter(e=>e.status!=="fehlt").length}/${g.keys.length} gespeichert`:g.requirement}</span>
      </summary>
      {!g.keys.length&&<p>Starte die Einrichtung im Katalog. Die Eingabefelder erscheinen hier, sobald du den Server anlegst.</p>}
      {g.id==="hytale"?g.keys.filter(e=>e.kind==="hytale-session").map(e=><div key={e.scope}><b>{e.server}</b>
        <HytaleLogin owner={e.scope} refresh={load}>{g.keys.filter(k=>k.scope===e.scope).map(k=><SecretField key={k.kind} entry={k} refresh={load}/>)}</HytaleLogin>
      </div>):g.keys.map(e=>e.kind==="server-key"?<KeyFileField key={e.kind+e.scope} entry={e} refresh={load}/>:<SecretField key={e.kind+e.scope} entry={e} refresh={load}/>)}
    </details>)}
  </section>;
}
