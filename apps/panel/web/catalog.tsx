import {useEffect,useRef,useState,type ReactNode} from "react";
import {api} from "./main.tsx";
import {catalogIndex} from "./catalog-search.ts";
import {english} from "./language.ts";
import {PlanEditor,usePlans} from "./blueprints.tsx";
import {kits} from "../../../packages/templates/server-kits.ts";
import {SoftwareCard} from "./software.tsx";
import type {StoredPlan} from "../../../packages/templates/blueprint.ts";

type GameCard={id:string;title:string;description:string;target?:string;planned?:boolean;image?:string};
export const games:GameCard[]=[
  {id:"dune-awakening",title:"Dune: Awakening",description:"Docker · 20 GiB RAM · Experimental",target:"Dune: Awakening"},
  {id:"vanilla",title:"Minecraft Java",description:"Java Edition · Serverarten, Modpacks und Import",target:"Minecraft",image:"minecraft-java"},
  {id:"openmp",title:"open.mp",description:"GTA San Andreas · Multiplayer und Gamemodes",target:"open.mp",image:"openmp-game"},
  {id:"gtav",title:"GTA V",description:"FiveM Dedicated Server · Legacy oder Enhanced",target:"GTA V"},
  {id:"bf3",title:"Battlefield 3 · Venice Unleashed",description:"Experimentell · Host-Ordner für BF3-Dateien, VU-Server-Key und EA-Token",target:"Battlefield 3"},
  {id:"call-of-duty",title:"Call of Duty",description:"6 Dedicated Server von 2003 bis 2015 · ohne API-Key oder Token",target:"Call of Duty",image:"call-of-duty"},
  {id:"satisfactory",title:"Satisfactory",description:"SteamCMD · Linux · ohne externen API-Key",target:"Satisfactory"},
  {id:"terraria",title:"Terraria",description:"Offizieller Dedicated Server · Linux · ohne API-Key",target:"Terraria"},
  {id:"terraria-tmodloader",title:"Terraria tModLoader",description:"Modded Terraria · .tmod-Mod-Verwaltung · Linux · ohne API-Key",target:"Terraria tModLoader"},
  {id:"terraria-tshock",title:"Terraria TShock",description:"Terraria-Server mit TShock · Rechte, Anti-Cheat und Plugins · Linux · ohne API-Key",target:"Terraria TShock",image:"terraria-tshock"},
  {id:"csgo",title:"Counter-Strike: Global Offensive (Legacy)",description:"Experimentell · SteamCMD · Steam-GSLT erforderlich",target:"Counter-Strike: Global Offensive (Legacy)",image:"csgo"},
  {id:"enshrouded",title:"Enshrouded",description:"Experimentell · SteamCMD und Wine",target:"Enshrouded"},
  {id:"cs2",title:"Counter-Strike 2",description:"SteamCMD · Eigener Server mit Steam-Token",target:"Counter-Strike 2"},
  {id:"palworld",title:"Palworld",description:"SteamCMD · Linux · ohne externen API-Key",target:"Palworld"},
  {id:"valheim",title:"Valheim",description:"SteamCMD · Linux · ohne externen API-Key",target:"Valheim"},
  {id:"project-zomboid",title:"Project Zomboid",description:"SteamCMD · Linux · ohne externen API-Key",target:"Project Zomboid"},
  {id:"7-days-to-die",title:"7 Days to Die",description:"SteamCMD · Linux · ohne externen API-Key",target:"7 Days to Die"},
  {id:"unturned",title:"Unturned",description:"SteamCMD · Linux · direkter Beitritt ohne Token",target:"Unturned"},
  {id:"core-keeper",title:"Core Keeper",description:"SteamCMD · Linux · ohne externen API-Key",target:"Core Keeper"},
  {id:"soulmask",title:"Soulmask",description:"SteamCMD · Linux · ohne externen API-Key",target:"Soulmask"},
  {id:"rust",title:"Rust",description:"SteamCMD · Linux · ohne externen API-Key",target:"Rust"},
  {id:"ark-survival-evolved",title:"ARK: Survival Evolved",description:"SteamCMD · Linux · sehr großer Speicherbedarf",target:"ARK: Survival Evolved"},
  {id:"conan-exiles",title:"Conan Exiles",description:"SteamCMD · Linux · ohne externen API-Key",target:"Conan Exiles"},
  {id:"arma-reforger",title:"Arma Reforger",description:"SteamCMD · Linux · ohne externen API-Key",target:"Arma Reforger"},
  {id:"minecraft-bedrock",title:"Minecraft Bedrock",description:"Offizieller Bedrock Dedicated Server · Linux · Release oder Preview",target:"Minecraft Bedrock",image:"minecraft-bedrock"},
  {id:"factorio",title:"Factorio",description:"Offizieller Headless-Server · Linux · Stable oder Experimental",target:"Factorio"},
  {id:"windrose",title:"Windrose",description:"Offizielles Linux-Image · ohne API-Key",target:"Windrose"},
  {id:"v-rising",title:"V Rising",description:"Experimentell · SteamCMD Windows · Wine · ohne API-Key",target:"V Rising"},
  {id:"sons-of-the-forest",title:"Sons of the Forest",description:"Experimentell · SteamCMD Windows · Wine · ohne API-Key",target:"Sons of the Forest"}
];
games.push(...Object.entries(kits).map(([id,k])=>({id,title:k.title,description:`${k.launcher} · ${k.cpu} Kerne · ${k.ram} GiB RAM`,planned:id==="space-engineers",target:id==="space-engineers"?undefined:k.title})));
const byTitle=new Intl.Collator(document.documentElement.lang,{sensitivity:"base",numeric:true});
games.sort((a,b)=>byTitle.compare(a.title,b.title));
const searchGames=catalogIndex(games);
function CardMain({onOpen,disabled=false,children}:{onOpen?:()=>void;disabled?:boolean;children:ReactNode}){
  if(!onOpen)return <div className="game-card-main">{children}</div>;
  return <button type="button" className="game-card-main" aria-disabled={disabled||undefined} onClick={()=>{if(!disabled)onOpen();}}>{children}</button>;
}
export function Games({go,busy,install}:{go:(page:string)=>void;busy:boolean;install:(row:StoredPlan)=>void}){
  const [query,setQuery]=useState(""),[filter,setFilter]=useState("Spiele");
  const input=useRef<HTMLInputElement>(null);
  const {rows,set,error}=usePlans();
  const [editor,open]=useState<{row?:StoredPlan;kitId?:string}>();
  const [scroll,setScroll]=useState({up:false,down:false});
  useEffect(()=>{
    if(editor)return;
    function type(e:KeyboardEvent){
      const box=input.current;
      if(!box||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.key.length!==1||!e.key.trim()
        ||document.querySelector("dialog[open],[aria-modal=true]")||!(e.target instanceof HTMLElement)
        ||e.target.isContentEditable||e.target.closest("input,textarea,select,[role=textbox]"))return;
      e.preventDefault();
      box.focus({preventScroll:true});
      box.scrollIntoView({block:"center"});
      setQuery(q=>(q+e.key).slice(0,box.maxLength));
    }
    function update(){
      const up=window.scrollY>180;
      const down=up&&window.scrollY+innerHeight<document.documentElement.scrollHeight-20;
      setScroll(old=>old.up===up&&old.down===down?old:{up,down});
    }
    const observer=new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    window.addEventListener("keydown",type);
    update();
    return ()=>{
      observer.disconnect();
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      window.removeEventListener("keydown",type);
    };
  },[editor]);
  function jump(top:number){
    const instant=document.documentElement.hasAttribute("data-reduce-motion")||matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top,behavior:instant?"instant":"smooth"});
  }
  const matches=searchGames(query);
  const plans=filter==="Baupläne";
  const results=matches.filter(g=>!!g.planned===plans&&(!g.planned||!rows.some(r=>r.plan.editor?.type==="kit"&&r.plan.editor.id===g.id&&r.plan.title===g.title)));
  const own=catalogIndex(rows.filter(r=>plans||r.integration).map(row=>({...row,title:row.plan.title,description:row.plan.launcher})).sort((a,b)=>byTitle.compare(a.title,b.title)))(query);
  function chooseOwn(row:StoredPlan){if(plans)open({row});else install(row);}
  const software=!plans&&"software github node.js python .net dotnet java ruby rails".includes(query.trim().toLowerCase());
  const count=results.length+own.length+Number(software);
  const cards=[...results];
  if(software){
    const index=query.trim()?-1:cards.findIndex(g=>byTitle.compare(g.title,"Software")>0);
    cards.splice(index<0?cards.length:index,0,{id:"software",title:"Software",description:""});
  }
  function choose({id,target}:Pick<GameCard,"id"|"target">){
    if(target)go(target);
    else open({kitId:id});
  }
  function clear(){
    setQuery("");
    const box=input.current;
    if(box){box.value="";box.focus({preventScroll:true});}
  }
  return <><div className="plan-heading"><h1>Spielekatalog</h1><button disabled={busy} onClick={()=>open({})}>+ Neues Spiel hinzufügen</button></div>
    {editor&&<PlanEditor {...editor} install={install} close={()=>open(undefined)} update={next=>{set(next);setFilter("Baupläne");clear();}}/>}
    {error&&<p role="alert">{error}</p>}
    {!editor&&scroll.up&&<div className="catalog-scroll">
      <button type="button" aria-label={english?"Top of catalog":"Zum Kataloganfang"} onClick={()=>jump(0)}>↑</button>
      {scroll.down&&<button type="button" aria-label={english?"End of catalog":"Zum Katalogende"} onClick={()=>jump(document.documentElement.scrollHeight)}>↓</button>}
    </div>}
    <form role="search" className="game-search" autoComplete="off" onSubmit={e=>e.preventDefault()}>
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input ref={input} type="search" name="game-catalog-filter" autoComplete="off" data-1p-ignore="" data-lpignore="true" data-bwignore="true"
        aria-label="Spiele suchen" placeholder="Spiel suchen, z. B. Minecraft, FiveM oder BO3" value={query} maxLength={80}
        onChange={e=>{
          const box=e.currentTarget;
          // A password manager may fill the search field when the login form disappears.
          if(box.matches(":autofill")||document.activeElement!==box){box.value=query;return;}
          setQuery(box.value);
        }} onKeyDown={e=>{
          if(e.nativeEvent.isComposing)return;
          if(e.key==="Escape"){e.preventDefault();clear();}
          if(e.key==="Enter"&&!busy&&count===1){if(own[0])chooseOwn(own[0]);else if(software)document.querySelector<HTMLButtonElement>(".games article:last-child button")?.click();else choose(results[0]);}
        }}/>
      {query&&<button type="button" aria-label="Suche löschen" onClick={clear}>×</button>}
    </form>
    <div className="game-filters">
      {["Spiele","Baupläne"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);clear();}}>{f}</button>)}
      <output aria-live="polite">{count} {plans?(count===1?"Bauplan":"Baupläne"):(count===1?"Spiel":"Spiele")}</output>
    </div>
    {own.length>0&&<div className="own-plans">{own.map(row=><button className="quiet" key={row.id} disabled={busy} onClick={()=>chooseOwn(row)}>
      <div><span translate="no">{row.plan.title}</span><div>{row.plan.launcher} · {row.integration?"Integriert":"Eigener Bauplan"}</div></div><span>{plans?"Öffnen":"Einrichten"} →</span></button>)}</div>}
    {!count?<section className="game-empty"><h2>Kein passendes Spiel</h2>
      <p>{matches.length?"In einem anderen Filter gibt es Treffer.":"Versuch einen kürzeren Namen oder ein Kürzel wie CS2."}</p>
      <button className="quiet" onClick={()=>{if(matches.length)setFilter(plans?"Spiele":"Baupläne");else clear();}}>{matches.length?"Reiter wechseln":"Suche zurücksetzen"}</button>
    </section>:<div className="cards games">
    {cards.map(({id,title,description,target,planned,image})=>id==="software"?<SoftwareCard key={id}/>:<article key={id}>
      <CardMain onOpen={()=>choose({id,target})} disabled={busy}>
        <div className={`cover brand ${id}${planned?" planned-cover":""}`}>
          <img loading="lazy" src={"/brands/"+(image??id)} alt=""/>
          {planned&&<b>BAUPLAN</b>}
        </div>
        <h3>{title}</h3><p>{description}</p>
      </CardMain>
      <footer><button disabled={busy} onClick={()=>choose({id,target})}>{target?"Einrichten":"Bauplan öffnen →"}</button></footer>
    </article>)}
  </div>}</>;
}
export function Hosting({page}:{page:string}){
  if(page==="GTA V")return <><h1>GTA V · FiveM</h1>
    <section><small>Vorschau · Installation im Panel noch nicht verfügbar</small>
      <h2>FXServer für Legacy oder Enhanced</h2>
      <p>FiveM führt getrennte Serverartefakte für GTA V Legacy und Enhanced. Die Ausgabe muss zur Version deiner Mitspieler passen. Linux ist laut Cfx ein Courtesy-Port; die offizielle Anleitung weist auf mögliche Kompatibilitätsprobleme hin.</p>
      <p>Der Cfx-Registrierungsschlüssel wird im Portal für einen Server angelegt und beim Start als <code>sv_licenseKey</code> verwendet. Eine separate offizielle API-Prüfung ist nicht dokumentiert; die Anmeldung kann erst beim FXServer-Start bewertet werden.</p>
      <p>Das Panel soll ausschließlich die offiziellen FXServer-Artefakte beziehen. GTA-Spielinstallation und GTA-Dateien werden nicht auf den Server geladen.</p>
      <div className="row"><a href="https://docs.fivem.net/docs/server-manual/setting-up-a-server-vanilla/#linux" target="_blank" rel="noreferrer">Linux-Anleitung ↗</a>
        <a href="https://docs.fivem.net/docs/server-download/" target="_blank" rel="noreferrer">Serverartefakte ↗</a>
        <a href="https://portal.cfx.re/servers/registration-keys" target="_blank" rel="noreferrer">Registrierungsschlüssel ↗</a>
        <a href="https://docs.fivem.net/docs/developers/legacy-vs-enhanced/" target="_blank" rel="noreferrer">Legacy / Enhanced ↗</a>
        <a href="https://fivem.net/terms/" target="_blank" rel="noreferrer">Plattformlizenz ↗</a></div>
    </section></>;
  return <><h1>Battlefield 3</h1><section><small>Experimentell · Installation im Panel noch nicht verfügbar</small>
    <h2>Venice Unleashed</h2><p>Geplant ist ausschließlich ein vom Nutzer ausgewählter Host-Ordner mit den BF3-Dateien: schreibgeschützt und von BF3-Servern gemeinsam nutzbar. Kein Browser-Upload, keine frei eingegebenen Pfade. Machbarkeit und Lizenzbedingungen sind noch nicht abschließend geprüft.</p>
    <a href="https://docs.veniceunleashed.net/hosting/prereq/" target="_blank" rel="noreferrer">VU-Voraussetzungen ↗</a></section></>;
}

import {SecretField,type Entry} from "./secrets.tsx";
const profileDescriptions:Record<string,string>={
  paper:"Schnelle Welten mit Plugins und vielen Möglichkeiten für Communities.",
  purpur:"Auf Paper aufgebaut, mit zusätzlichen Regeln für Mobs und Spielmechaniken.",
  vanilla:"Das originale Minecraft von Mojang. Ideal für eine gemeinsame Survival-Welt.",
  fabric:"Schlanker Loader für individuelle Mods und kleine, schnelle Modsammlungen.",
  quilt:"Offener Mod-Loader für Quilt-Mods und viele Fabric-Erweiterungen.",
  forge:"Der Klassiker für umfangreiche Technik-, Magie- und Abenteuerpacks.",
  neoforge:"Moderne Plattform für große Modpacks und neue Minecraft-Versionen."
};
type Pack={project:string;title:string;text:string;image?:string;url:string;downloads:number;mc:string;loader:string};
export type StartPack=(source:string,project:string,file:string,update?:string)=>void;
export function Versions({source,project,start,update,current,locked}:{source:string;project:string;start:StartPack;update?:string;current?:string;locked:boolean}){
  const [versions,list]=useState<{file:string;version:string;loader:string;mc:string;downloads:number}[]>();
  const [file,pick]=useState(""),[error,warn]=useState("");
  function load(){
    warn("");
    api("pack-versions?"+new URLSearchParams({source,project,...(update?{update}:{})})).then(items=>{
      const currentIndex=items.findIndex((v:{file:string})=>v.file===current);
      const choices=currentIndex<0?items:items.slice(0,currentIndex);
      list(choices);pick(choices[0]?.file??"");
    }).catch(e=>warn(e.message));
  }
  return <div className="versions">
    {error&&<p role="alert">{error}</p>}
    {!versions?<button disabled={locked} onClick={load}>{update?"Pack aktualisieren":"Version wählen"}</button>:
      !versions.some(v=>v.file!==current)?<p>{update?"Keine neuere passende Pack-Version verfügbar.":"Keine passende Pack-Version verfügbar."}</p>:<>
        <select aria-label="Pack-Version" value={file} onChange={e=>pick(e.target.value)}>
          {versions.filter(v=>v.file!==current).map(v=><option key={v.file} value={v.file}>{v.version} · {v.loader} · MC {v.mc}</option>)}
        </select>
        <button disabled={locked||!file} onClick={()=>start(source,project,file,update)}>{update?"Update prüfen":"Pack prüfen →"}</button>
      </>}
  </div>;
}
export function Packs({loader,change,start,locked}:{loader:string;change:(v:string)=>void;start:StartPack;locked:boolean}){
  const [source,pick]=useState("Modrinth"),[q,search]=useState("");
  const [packs,set]=useState<Pack[]>(),[error,warn]=useState("");
  const [key,show]=useState<Entry>();
  const popup=useRef<HTMLDialogElement>(null);
  async function provider(v:string){
    if(v==="CurseForge"){
      const e=(await api("secrets") as Entry[]).find(e=>e.kind==="curseforge-api-key")!;
      if(e.status==="fehlt"){show(e);popup.current?.showModal();return;}
      popup.current?.close();show(undefined);
    }
    pick(v);
  }
  useEffect(()=>{
    let active=true;set(undefined);warn("");
    const timer=setTimeout(()=>api("packs?"+new URLSearchParams({...(loader?{loader}:{}),source,q}))
      .then(items=>{if(active)set(items);}).catch(e=>{if(active)warn(e.message);}),300);
    return ()=>{active=false;clearTimeout(timer);};
  },[loader,source,q]);
  return <><small>MINECRAFT JAVA</small><h1>Modpacks entdecken</h1>
    <dialog ref={popup}>{key&&<SecretField entry={key} refresh={()=>provider("CurseForge")}/>}<button className="quiet" onClick={()=>popup.current?.close()}>Schließen</button></dialog>
    <div className="row"><nav>{["Modrinth","CurseForge"].map(v=><button key={v} className={source===v?"":"quiet"} onClick={()=>provider(v).catch(e=>warn(e.message))}><img className="provider" src={"/brands/"+v.toLowerCase()} alt=""/>{v}</button>)}</nav>
      {loader&&<button className="quiet" onClick={()=>change("")}>Filter: {loader} ×</button>}</div>
    <input type="search" aria-label="Modpacks suchen" maxLength={80} placeholder="Nach Modpacks suchen …" value={q} onChange={e=>search(e.target.value)}/>
    <p>Die gewählte Pack-Version bestimmt Minecraft, Loader und Java automatisch.</p>
    {error?<p role="alert">{error}</p>:!packs?<progress/>:!packs.length?<p>Keine passenden Packs in den ersten Treffern.</p>:
      <div className="cards">{packs.map(p=><article key={p.url}>
        <div className={"cover brand "+loader}><img loading="lazy" referrerPolicy="no-referrer" src={p.image&&/^https:\/\/(cdn\.modrinth\.com|media\.forgecdn\.net)\//.test(p.image)?p.image:"/brands/"+source.toLowerCase()} alt=""/></div>
        <h3>{p.title}</h3><p>{p.text}</p><a target="_blank" rel="noreferrer" href={p.url}>Auf {source} ansehen ↗</a>
        <p>{p.loader} · MC {p.mc}<br/>{p.downloads.toLocaleString(document.documentElement.lang)} Downloads</p>
        <Versions project={p.project} source={source} locked={locked} start={start}/>
      </article>)}</div>}
  </>;
}
export function Catalog({profiles,install,packs,locked}:{profiles:{id:string;label:string;content:string}[];install:(id:string)=>void;packs:(id:string)=>void;locked:boolean}){
  return <div className="cards">{profiles.map(({id,label,content})=><article key={id}>
    <CardMain onOpen={()=>install(id)} disabled={locked}>
      <div className={"cover brand "+id}><img src={"/brands/"+id} alt={id==="fabric"?"Fabric API":label}/><b>{content==="mods"?"Mods":content==="plugins"?"Plugins":"Original"}</b></div>
      <h3>{label}</h3><p>{profileDescriptions[id]??""}</p>
    </CardMain>
    <footer><button disabled={locked} onClick={()=>install(id)}>Einrichten →</button>
      {content==="mods"&&<button className="quiet" onClick={()=>packs(id)}>Modpacks</button>}</footer>
  </article>)}</div>;
}
