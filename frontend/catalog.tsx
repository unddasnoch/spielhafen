/** @jsxImportSource react */
import {useEffect,useRef,useState} from "react";
import catalog from "../backend/internal/registry/catalog.json" with {type:"json"};
import {draft,type DraftResult} from "./client.ts";
import {coverFor} from "./server-cards.tsx";
import {generatePassword,formValue} from "./config-fields.ts";
import type {Entry} from "../packages/config/registry.ts";
import {importantOption} from "../packages/config/creation-fields.ts";

type Field=Entry&{help:{de:string;en:string}};
type Game={id:string;name:string;variants:(string|{id:string;label?:string})[];options:Field[];resources:{diskMiB:number|null;heapMiB?:{default:number}|null};platform:string;requirements:{id:string;type:string}[]};
const games=[...catalog.games as unknown as Game[],{id:"dune-awakening",name:"Dune: Awakening",variants:["experimental"],options:[],resources:{diskMiB:null},platform:"linux",requirements:[]} as Game].sort((a,b)=>a.name.localeCompare(b.name));
const variants=(g:Game)=>g.variants.map(v=>typeof v==="string"?{id:v,label:v}:{id:v.id,label:v.label??v.id});
const experimental=(id:string)=>["venice-unleashed","csgo-legacy","enshrouded","v-rising","sons-of-the-forest","dune-awakening","space-engineers"].includes(id);
function group(id:string){
 if(/^(cod|cs|tf2|arma|venice)/.test(id))return "action";
 if(["factorio","satisfactory","space-engineers"].includes(id))return "factory";
 if(["minecraft","paper","bedrock","terraria","garrys-mod","openmp","fivem","hytale"].includes(id))return "sandbox";
 return "survival"
}
function historyList(key:string):string[]{
 try{const a=JSON.parse(localStorage.getItem("sh19."+key)??"[]");return games.map(g=>g.id).filter(id=>Array.isArray(a)&&a.includes(id)).sort((x,y)=>a.indexOf(x)-a.indexOf(y))}catch{return []}
}
function remember(key:string,a:string[]){try{localStorage.setItem("sh19."+key,JSON.stringify(a))}catch{/* optional browser preference */}}
export function Toggle({label,on,change}:{label:string;on:boolean;change:(v:boolean)=>void}){
 return <button type="button" className="flip" role="switch" aria-checked={on} onClick={()=>change(!on)}><i/>{label}</button>
}
export function Network({en,relay=false}:{en:boolean;relay?:boolean}){
 return <div className="route-map">
 <span><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="15" cy="13" r="6"/><path d="M4 33v-3a11 8 0 0 1 22 0v3ZM26 7a6 6 0 0 1 0 12m4 4q7 1 7 10h-6"/></svg>{en?"Players":"Spieler"}</span><i/>
 <span><svg viewBox="0 0 40 40" aria-hidden="true">{relay?<path d="M3 32V20a17 17 0 0 1 34 0v12h-6V20a11 11 0 0 0-22 0v12ZM14 35l3-10m9 10-3-10"/>:<><rect x="4" y="17" width="32" height="16" rx="4"/><path d="M8 17V5m24 12V5M10 25h1m5 0h1m8 0h7m-3-3 3 3-3 3"/></>}</svg>{relay?"playit.gg":en?"LAN / router":"LAN / Router"}</span><i/>
 <span><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="5" width="30" height="13" rx="3"/><rect x="5" y="22" width="30" height="13" rx="3"/><path d="M11 12h8M11 29h8"/><circle cx="29" cy="12" r="1.5"/><circle cx="29" cy="29" r="1.5"/></svg>Server</span></div>
}
function FieldInput({game,f,en,initial,missing,onChange}:{game:string;f:Field;en:boolean;initial?:string;missing:boolean;onChange:(value:string,enabled:boolean)=>void}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [active,toggle]=useState(!f.secret||f.required||missing),[value,set]=useState(f.secret?"":initial??""),[invalid,error]=useState(false),[copied,copy]=useState("");
 const label=en?f.label.en??f.help.en.split(" · ")[0]??f.id:f.label.de;
 function edit(v:string){
  set(v);copy("");onChange(v,true);
  try{if(v)formValue(game,f,v);error(false)}catch{error(true)}
 }
 return <div className="field" data-field={f.id}>
 {f.secret&&!f.required&&<Toggle label={label} on={active} change={v=>{toggle(v);set("");copy("");error(false);onChange("",v)}}/>}
 {active&&<>
 {f.type==="boolean"?<><Toggle label={label} on={value==="true"} change={v=>edit(String(v))}/>{!value&&<small>{t("Spielstandard","Game default")}</small>}</>:
 <label>{(!f.secret||f.required)&&label}
 {f.type==="choice"?<select aria-label={label} value={value} onChange={e=>edit(e.target.value)}><option value="">{t("Spielstandard","Game default")}</option>{f.values.map(v=><option key={v}>{v}</option>)}</select>:
 <input aria-label={label} type={f.secret?"password":"text"} autoComplete={f.secret?"new-password":"off"} inputMode={f.type==="integer"?"numeric":f.type==="number"?"decimal":"text"} value={value} aria-invalid={invalid} onChange={e=>edit(e.target.value)}/>}</label>}
 <div className="tools">
 {f.generate&&<button type="button" onClick={()=>edit(generatePassword(f))}>{t("Passwort erzeugen","Generate password")}</button>}
 {value&&<><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(value);copy(t("Kopiert","Copied"))}catch{copy(t("Kopieren fehlgeschlagen","Copy failed"))}}}>{t("Kopieren","Copy")}</button>
 <button type="button" onClick={()=>edit("")}>{t("Zurücksetzen","Reset")}</button></>}
 </div>
 {copied&&<small role="status">{copied}</small>}
 {f.secret&&!value&&<small className="warning">{t("Für die Installation erneut eingeben.","Re-enter for installation.")}</small>}
 {invalid&&<small role="alert">{t("Wert prüfen","Check value")}</small>}
 </>}
 <small>{en?f.help.en:f.help.de}</small></div>
}

function Editor({g,en,close}:{g:Game;en:boolean;close:()=>void}){
  const t=(de:string,eng:string)=>en?eng:de;
 const ports=catalog.games.find(game=>game.id===g.id)?.ports.filter(p=>p.required&&p.publishable)??[];
 const base=ports.find(p=>p.offset===0);
 const nameField=g.options.find(f=>!f.secret&&f.label.de==="Servername");
 const [data,set]=useState<DraftResult>(),[notice,say]=useState(""),[busy,wait]=useState(false),[dirty,mark]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 async function run(operation:"read"|"save"|"reset"){
  wait(true);say("");
  try{
   const next=await draft({operation,game:g.id,revision:data?.revision,...(operation==="save"&&data?{name:data.name,port:data.port,mode:data.mode,variant:data.variant,values:data.values,enabled:data.missing.filter(k=>!k.startsWith("requirement:"))}:{})},sessionStorage.getItem("panel-csrf")??"");
   next.port ||= base?.internal??0;
   if(nameField&&!next.name)next.name=next.values[nameField.id]??"";
   set(next);mark(false);if(operation!=="read")say(operation==="save"?t("Entwurf gespeichert. Zugangsdaten bleiben ungespeichert.","Draft saved. Credentials were excluded."):t("Entwurf zurückgesetzt.","Draft reset."))
  }catch{say(t("Entwurf nicht verfügbar. Werte und Berechtigung prüfen oder neu öffnen.","Draft unavailable. Check values and permissions or reopen."))}
  finally{wait(false)}
 }
 useEffect(()=>{const d=dialog.current!,from=document.activeElement;d.showModal();void run("read");return()=>{d.close();if(from instanceof HTMLElement)from.focus()}},[]);
 function dismiss(){if(!busy&&(!dirty||confirm(t("Ungespeicherte Eingaben verwerfen?","Discard unsaved edits?"))))close()}
 function update(changes:Partial<DraftResult>){mark(true);say("");set(d=>d&&{...d,...changes})}
 function field(f:Field){return <FieldInput key={`${data!.revision}:${f.id}`} game={g.id} f={f} en={en} initial={data!.values[f.id]} missing={data!.missing.includes(f.id)} onChange={(v,on)=>{
  if(f.secret){update({missing:[...data!.missing.filter(k=>k!==f.id),...(on?[f.id]:[])]});return}
  const values={...data!.values};if(v)values[f.id]=v;else delete values[f.id];update({values})
 }}/>}
 const options=g.options.filter(f=>f!==nameField);
 const limits=options.filter(f=>/^(spieler|slotcount|max[-_]?players(?:total)?|maxnumberplayers|maxconnectedusers|servermaxplayercount|maxplayercount|serverplayermaxnum|sv_maxclients)$/i.test(f.id.split(".").at(-1)!));
 const main=options.filter(f=>!limits.includes(f)&&(f.secret||f.required||importantOption(f.id)||/^(world|level-seed|motd|seed|difficulty)$/i.test(f.id)));
 const extra=options.filter(f=>!main.includes(f)&&!limits.includes(f));
 const maxPort=65535-Math.max(0,...ports.map(p=>p.offset+p.count-1));
 const invalidPort=!!base&&(!Number.isInteger(data?.port)||!data?.port||data.port<1024||data.port>maxPort);
 return <dialog ref={dialog} aria-labelledby="edit-title" onCancel={e=>{e.preventDefault();dismiss()}}>
 <header className="bar"><h2 id="edit-title">{g.name}</h2><button aria-label={t("Schließen","Close")} onClick={dismiss}>×</button></header>
 {data&&<fieldset disabled={busy}>
 <p>{t("Hier bereitest du den Server vor. Speichern startet keine Installation.","Prepare your server here. Saving does not start installation.")}</p>
  <div className="fields"><label>{t("Servername","Server name")}<input name="draftName" value={data.name} maxLength={nameField&&"maxLength" in nameField?Math.min(64,nameField.maxLength):64} placeholder="Hafen 01" onChange={e=>{
   const name=e.target.value,values={...data.values};
   if(nameField){if(name)values[nameField.id]=name;else delete values[nameField.id]}
   update({name,values})
  }}/></label>
  <label>{t("Variante","Variant")}<select value={data.variant} onChange={e=>update({variant:e.target.value})}>{variants(g).map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
  {base&&<label>{base.role==="query"?t("Abfrageport","Query port"):t("Spielport","Game port")}<input type="number" name="gamePort" min={1024} max={maxPort} value={data.port||""} aria-invalid={invalidPort} onChange={e=>update({port:Number(e.target.value)})}/></label>}
  {limits.map(field)}
  {g.id==="valheim"&&<p>{t("Spielerlimit: 10 (Standardserver)","Player limit: 10 (standard server)")}</p>}
  </div>
  {nameField&&data.values[nameField.id]&&data.values[nameField.id]!==data.name&&<p className="warning">{t("Bisheriger Name im Spiel","Previous in-game name")}: {data.values[nameField.id]}. {t("Eine Änderung gleicht beide Namen an.","Editing will synchronize both names.")}</p>}
  {base&&(invalidPort?<p role="alert">Port: 1024–{maxPort}</p>:<p>{t("Geplante Ports","Planned ports")}: {ports.map(p=>`${data.port!+p.offset}/${p.protocol.toUpperCase()}`).join(" · ")}</p>)}
 <h3>{t("Weg & Zugriff","Connection & access")}</h3>
 <Network en={en} relay={data.mode==="playit"}/>
 <p>{t("Im Heimnetz direkt verbinden. Für externe Spieler den Spielport bei Bedarf manuell im Router freigeben. Der Panelzugang bleibt getrennt.","Connect directly on your LAN. For outside players, forward the game port manually if needed. Panel access stays separate.")}</p>
 <Toggle label={t("Zusätzlich playit.gg vorbereiten","Also prepare playit.gg")} on={data.mode==="playit"} change={v=>update({mode:v?"playit":"network"})}/>
 {data.mode==="playit"&&<p>{t("Später ist eine Kontofreigabe erforderlich. Es wird jetzt kein Tunnel geöffnet.","Account approval is required later. No tunnel is opened now.")}</p>}
 <div className="fields">{main.map(field)}</div>
 {data.missing.filter(k=>k.startsWith("requirement:")).map(k=><p className="warning" key={k}>{k.slice(12)} · {t("Bei Installation erneut angeben","Provide again at installation")}</p>)}
 {!!extra.length&&<details><summary>{t("Weitere Einstellungen","More settings")} ({extra.length})</summary><div className="fields">{extra.map(field)}</div></details>}
 </fieldset>}
 <div className="editor-end">{notice&&<p role="status">{notice}</p>}
  {data&&<div className="tools"><button className="primary" disabled={busy||invalidPort} onClick={()=>void run("save")}>{t("Entwurf speichern","Save draft")}</button>
 <button disabled={busy} onClick={()=>{if(confirm(t("Gespeicherten Entwurf zurücksetzen?","Reset saved draft?")))void run("reset")}}>{t("Entwurf zurücksetzen","Reset draft")}</button></div>}</div></dialog>
}

export function Catalog({en,owner}:{en:boolean;owner:boolean}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [query,search]=useState(""),[category,filter]=useState("all"),[starred,star]=useState(()=>historyList("stars")),[last,recent]=useState(()=>historyList("recent")),[selected,open]=useState<Game>(),[stable,only]=useState(false);
 const input=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey||e.repeat||document.querySelector("dialog[open]")||(e.target instanceof Element&&e.target.closest("input,textarea,select,button,[contenteditable],[role=textbox]")))return;
   if(e.key==="/"||/^[\p{L}\p{N}]$/u.test(e.key)){e.preventDefault();input.current?.focus();if(e.key!=="/")search(q=>q+e.key)}
  };document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key)
 },[]);
 const visible=games.filter(g=>(category==="all"||group(g.id)===category||category==="stars"&&starred.includes(g.id)||category==="recent"&&last.includes(g.id))&&(!stable||!experimental(g.id))&&[g.name,g.id,...variants(g).map(v=>v.label),g.id==="fivem"?"gta v gta 5":""].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 if(category==="recent")visible.sort((a,b)=>last.indexOf(a.id)-last.indexOf(b.id));
 return <>
 <div className="catalog-tools"><input ref={input} type="search" aria-label={t("Spiele suchen","Search games")} placeholder={t("Spiel oder Variante suchen …","Search games or variants…")} value={query} onChange={e=>search(e.target.value)}/>
 <select aria-label={t("Kategorie","Category")} value={category} onChange={e=>filter(e.target.value)}>{Object.entries({all:t("Alle Spiele","All games"),stars:t("Favoriten","Favorites"),recent:t("Zuletzt verwendet","Recently used"),sandbox:"Sandbox",survival:"Survival",action:"Action",factory:t("Aufbau","Building")}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <Toggle label={t("Experimentelle ausblenden","Hide experimental")} on={stable} change={only}/></div>
 <div className="bar"><p aria-live="polite">{visible.length} {t("Treffer","results")}</p><div className="tools">{[-1,1].map(n=><button key={n} aria-label={n===1?t("Weiter","Next"):t("Zurück","Previous")} onClick={()=>list.current?.scrollBy({top:n*list.current.clientHeight*.88})}>{n===1?"↓":"↑"}</button>)}</div></div>
 <div ref={list} className="catalog-grid" key={category+query+stable} tabIndex={0}>{visible.map(g=>{
  const fav=starred.includes(g.id),disk=g.resources.diskMiB;
  return <article key={g.id}><img loading="lazy" src={coverFor(g.id)} alt=""/>
  <div><h3>{g.name}</h3><button className="star" aria-label={`${t("Favorit","Favorite")} ${g.name}`} aria-pressed={fav} onClick={()=>{const a=fav?starred.filter(k=>k!==g.id):[g.id,...starred];star(a);remember("stars",a)}}>{fav?"★":"☆"}</button>
  {experimental(g.id)&&<small className="warning">{t("Experimentell","Experimental")}</small>}
  <p>{g.platform==="linux"?"Linux":g.platform==="wine"?"Wine":g.platform} · {disk?`${disk/1024} GiB ${t("Speicher","disk")}`:g.id==="dune-awakening"?"20 GiB RAM":g.resources.heapMiB?`${g.resources.heapMiB.default} MiB Java Heap`:t("Speicher prüfen","Check storage")}</p>
  {g.variants.length>1&&<small>{variants(g).map(v=>v.label).join(" · ")}</small>}
  {owner&&g.id!=="dune-awakening"&&g.id!=="space-engineers"?<button className="prepare" onClick={()=>{const a=[g.id,...last.filter(k=>k!==g.id)].slice(0,10);recent(a);remember("recent",a);open(g)}}>{t("Konfigurieren","Configure")} →</button>:<small>{t("Nur Information","Information only")}</small>}</div></article>})}</div>
 {selected&&<Editor g={selected} en={en} close={()=>open(undefined)}/>}</>
}
