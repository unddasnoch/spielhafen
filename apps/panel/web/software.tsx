import {Switch} from "./ui.tsx";
import {useEffect,useRef,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";
import {ActionBar,SetupFlow,StatusBox,deleteConfirmName} from "./ui.tsx";
import type {Software,AppConfig} from "../../../packages/docker/software.ts";

const t=(de:string,en:string)=>english?en:de;
const choices={
  node:["Node.js 24","package.json · npm start"],
  python:["Python 3.13","main.py · requirements.txt"],
  dotnet:[".NET 10","*.csproj · dotnet publish"],
  java:["Java 25","app.jar"],
  ruby:["Ruby 3.4 / Rails","Gemfile · bin/rails / app.rb"]
};
type Row=Software&{state:string};
export function SoftwareCard({list=false}:{list?:boolean}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [config,edit]=useState<AppConfig>({runtime:"node",name:"",repo:"",branch:"main",port:8081,auto:false});
  const [key,save]=useState(""),[trust,agree]=useState(false),[busy,lock]=useState(false);
  const [error,warn]=useState(""),[apps,set]=useState<Row[]>([]),[deleting,select]=useState<Row>(),[code,enter]=useState("");
  const load=async()=>set((await api("software")).apps);
  useEffect(()=>{
    if(!list)return;
    const refresh=()=>load().catch(()=>warn(t("Softwarestatus nicht verfügbar.","App status unavailable.")));
    void refresh();const timer=setInterval(refresh,20000);
    return ()=>clearInterval(timer);
  },[list]);
  function open(item?:Row){
    select(item);enter("");warn("");save("");agree(false);
    dialog.current?.showModal();
  }
  async function send(body:object){
    lock(true);warn("");
    try{
      await api("software",body);
      dialog.current?.close();save("");
      await load();
    }catch(e){warn((e as Error).message);}
    finally{lock(false);}
  }
  const rows=apps.map(a=><section key={a.id}>
    <small>{choices[a.runtime][0]} · {a.state}</small><h3>{a.name}</h3>
    <p>{a.repo} · {a.branch} · {a.sha.slice(0,8)} · 127.0.0.1:{a.port}</p>
    {a.failed&&<StatusBox tone="bad" title={t("Letzte GitHub-Prüfung oder Aktualisierung fehlgeschlagen.","Last GitHub check or deployment failed.")}/>}
    <fieldset disabled={busy||a.state==="unknown"}><div className="row">
      <button onClick={()=>send({action:a.state==="running"?"stop":"start",id:a.id})}>{a.state==="running"?t("Stoppen","Stop"):"Start"}</button>
      <button disabled={a.state!=="running"} onClick={()=>send({action:"update",id:a.id})}>GitHub Update</button>
      <button className="quiet" aria-pressed={a.auto} onClick={()=>send({action:"auto",id:a.id})}>Auto-Update: {a.auto?t("Ein","On"):t("Aus","Off")}</button>
      <button disabled={a.state==="running"} className="quiet" onClick={()=>open(a)}>{t("Löschen","Delete")}</button>
    </div></fieldset>
  </section>);
  return <>
    {!list&&<article><button type="button" className="game-card-main" onClick={()=>open()}>
      <div className="cover brand"><img src="/brands/software" alt=""/></div>
      <h3>Software</h3><p>.NET · Node.js · Python · Java · Ruby on Rails</p></button>
      <footer><button onClick={()=>open()}>{t("Mit GitHub verbinden","Connect GitHub")}</button></footer></article>}
    {list&&rows}
    {error&&!dialog.current?.open&&<p role="alert">{error}</p>}
    {!list&&apps.length>0&&<StatusBox tone="good" title={t("Software installiert. Verwaltung unter „Meine Server“.","Software installed. Manage it under My Servers.")}/>}
    <dialog className="setup-dialog" ref={dialog} onClose={()=>save("")} onCancel={e=>{if(busy)e.preventDefault();}}>
      <h2>{deleting?deleting.name:"Software · GitHub"}</h2>
      <SetupFlow disabled={busy}>
        {deleting?<><p>{t("Anwendung und lokale Containerdaten löschen. Löschcode:","Delete app and local container data. Confirmation code:")} <code>{deleteConfirmName(deleting.name)}</code></p>
          <input value={code} onChange={e=>enter(e.target.value)}/>
          </>:<>
          <div className="runtime-options">{(Object.keys(choices) as AppConfig["runtime"][]).map(runtime=>
            <button key={runtime} className={runtime===config.runtime?"":"quiet"} aria-pressed={runtime===config.runtime} onClick={()=>edit({...config,runtime})}>{choices[runtime][0]}</button>)}</div>
          <p>{choices[config.runtime][1]} · {t("im Hauptverzeichnis","in repository root")} · 0.0.0.0:8080 · max. 64 MiB</p>
          <div className="setup-fields">
            <label>Name<input value={config.name} maxLength={48} onChange={e=>edit({...config,name:e.target.value})}/></label>
            <label>GitHub Repository<input placeholder="owner/repo" value={config.repo} onChange={e=>edit({...config,repo:e.target.value})}/></label>
            <label>Branch<input value={config.branch} onChange={e=>edit({...config,branch:e.target.value})}/></label>
            <label>{t("Lokaler Port","Local port")}<input type="number" min={1024} max={65535} value={config.port} onChange={e=>edit({...config,port:+e.target.value})}/></label>
            <label className="full-field">{t("Privates Repository: Lesetoken (optional)","Private repository: read token (optional)")}<input type="password" autoComplete="off" value={key} onChange={e=>save(e.target.value)}/></label>
          </div>
          <a target="_blank" rel="noreferrer" href="https://github.com/settings/personal-access-tokens/new">GitHub · Contents: Read-only ↗</a>
          <StatusBox tone="warning" title={t("Lokale Dateien gehen beim Update verloren","Updates discard local files")}>{t("Nutze externen Speicher. Die Anwendung ist nur lokal erreichbar.","Use external storage. The app is accessible locally only.")}</StatusBox>
          <label className="check-option"><Switch help={["Übernimmt neue Commits ohne weitere Rückfrage.","Deploys new commits without asking again."]} checked={config.auto} onChange={e=>edit({...config,auto:e.target.checked})}/>{t("Alle 5 Minuten auf neue Commits prüfen und automatisch aktualisieren","Check for new commits every 5 minutes and deploy automatically")}</label>
          <label className="check-option"><Switch help={["Erlaubt Docker, den Code dieses Branches auszuführen.","Allows Docker to run code from this branch."]} checked={trust} onChange={e=>agree(e.target.checked)}/>{t("Ich vertraue diesem Branch und erlaube die Ausführung seines Codes in Docker.","I trust this branch and allow its code to run in Docker.")}</label>
        </>}
        <ActionBar align="between">
        <button className="quiet" onClick={()=>dialog.current?.close()}>{t("Schließen","Close")}</button>
        {deleting?<button disabled={code!==deleteConfirmName(deleting.name)} onClick={()=>send({action:"delete",id:deleting.id,confirm:code})}>{t("Löschen","Delete")}</button>:<button disabled={!trust||!config.name||!config.repo||!config.branch} onClick={()=>send({action:"create",config,trust,token:key||undefined})}>{t("Installieren und starten","Install and start")}</button>}
        </ActionBar>
      </SetupFlow>
      {busy&&<progress/>}{error&&<StatusBox tone="bad" title={error}/>}
    </dialog>
  </>;
}
