/** @jsxImportSource react */
import {useState,useRef} from "react";
import {ActionBar,CheckList,SetupFlow,StatusBox} from "../apps/panel/web/ui.tsx";
import {ConfigEditor} from "./config-editor.tsx";
import "./router.css";

type Field=Parameters<typeof ConfigEditor>[0]["field"];
type Game={id:string;name:string;variants:string[];fields:Field[];important:string[];credentials:string[]};
type Draft={game:string;variant:string;name:string;cpu:number;memory:number;mode:string;values:Record<string,string>;enabled:string[]};
type Review={revision:string;checks:{label:string;ok:boolean|null;detail:string}[];licenses:{id:string;label:string;digest:string;text:string}[]};
type Progress={phase:string;bytes:number;ready:boolean|null;network:boolean|null;joined:boolean|null};
type Props={en:boolean;games:Game[];initial:Draft;save:(draft:Draft)=>Promise<void>;
  check:(draft:Draft,secrets:Record<string,string>)=>Promise<Review>;
  start:(revision:string,accepted:Record<string,string>,secrets:Record<string,string>)=>Promise<void>;
  progress?:Progress;command:(action:"pause"|"resume"|"cancel"|"retry")=>Promise<void>};

export function InstallFlow({en,games,initial,save,check,start,progress,command}:Props){
  const [draft,set]=useState(()=>{
    const fields=games.find(g=>g.id===initial.game)?.fields??[];
    const values=Object.fromEntries(fields.filter(f=>!f.secret&&Object.hasOwn(initial.values,f.id)).map(f=>[f.id,initial.values[f.id]]));
    const enabled=fields.filter(f=>f.secret&&(initial.enabled.includes(f.id)||!!initial.values[f.id])).map(f=>f.id);
    return {...initial,values,enabled};
  }),[review,show]=useState<Review>(),[pending,busy]=useState(false),[error,fail]=useState(false);
  const [accepted,approve]=useState<Record<string,string>>({});
  const [invalid,mark]=useState<string[]>([]),[sent,submitted]=useState(false);
  const keys=useRef<Record<string,string>>({});
  const t=(de:string,eng:string)=>en?eng:de;
  const game=games.find(g=>g.id===draft.game);
  const ready=!!review?.revision&&!!review.checks.length&&review.checks.every(c=>c.ok===true);
  const allowed=ready&&review!.licenses.every(l=>l.digest&&l.text&&accepted[l.id]===l.digest);
  function reset(){show(undefined);approve({});fail(false)}
  function update(p:Partial<Draft>){reset();set({...draft,...p})}
  function edit(f:Field,v:string|undefined){
    mark(old=>[...old.filter(k=>k!==f.id),...v===undefined?[f.id]:[]]);
    if(f.secret){
      if(v)keys.current[f.id]=v;else delete keys.current[f.id];
      update({enabled:[...draft.enabled.filter(k=>k!==f.id),...v!==""?[f.id]:[]]});
    }else{
      const values={...draft.values};if(v===undefined)delete values[f.id];else values[f.id]=v;
      update({values});
    }
  }
  async function run(fn:()=>Promise<void>){
    if(pending)return;
    busy(true);fail(false);
    try{await fn()}catch{fail(true)}finally{busy(false)}
  }
  const editor=(f:Field)=><ConfigEditor key={f.id} en={en} game={draft.game} field={f} value={draft.values[f.id]} missing={draft.enabled.includes(f.id)} onEdit={v=>edit(f,v)}/>;
  const valid=game&&game.variants.includes(draft.variant)&&draft.name.trim()&&draft.cpu>0&&draft.memory>0&&Number.isSafeInteger(draft.cpu)&&Number.isSafeInteger(draft.memory)&&!invalid.length;
  return <section className="router-dialog">
    <h2>{t("Server installieren","Install server")}</h2>
    <SetupFlow disabled={pending}>
      {!progress&&!sent&&<div className="setup-block">
        <label>{t("Spiel","Game")}<select value={draft.game} onChange={e=>{
          keys.current={};mark([]);update({game:e.target.value,variant:"",values:{},enabled:[],mode:"local"});
        }}><option value="" disabled>—</option>{games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        {game&&<>
          <label>{t("Variante","Variant")}<select value={draft.variant} onChange={e=>update({variant:e.target.value})}><option value="" disabled>—</option>{game.variants.map(v=><option key={v}>{v}</option>)}</select></label>
          <div className="setup-fields">
            <label className="full-field">Name<input maxLength={64} value={draft.name} onChange={e=>update({name:e.target.value})}/></label>
            <label>CPU<input type="number" min="1" value={draft.cpu} onChange={e=>update({cpu:Number(e.target.value)})}/></label>
            <label>RAM (MiB)<input type="number" min="1" value={draft.memory} onChange={e=>update({memory:Number(e.target.value)})}/></label>
          </div>
          <label>{t("Zugriff","Access")}<select value={draft.mode} onChange={e=>update({mode:e.target.value})}>
            <option value="local">{t("Nur dieser Rechner","This computer only")}</option>
            <option value="lan">{t("Heimnetz","Home network")}</option>
            <option value="public4">{t("IPv4 · Freigabe separat","IPv4 · separate approval")}</option>
            <option value="vpn">VPN</option><option value="tunnel">Playit</option><option value="vps">VPS</option>
          </select></label>
          {game.fields.filter(f=>game.important.includes(f.id)||f.required).map(editor)}
          <details><summary>{t("Weitere Einstellungen","Additional settings")}</summary>{game.fields.filter(f=>!game.important.includes(f.id)&&!f.required).map(editor)}</details>
          {game.credentials.map(k=><label key={game.id+k}>{k}<input type="password" autoComplete="new-password" onChange={e=>{keys.current["requirement:"+k]=e.target.value;reset()}}/></label>)}
          <p>{t("Entwürfe speichern keine Zugangsdaten. Beim Fortsetzen erneut eingeben.","Drafts exclude credentials. Enter them again when resuming.")}</p>
          {review&&<CheckList items={review.checks}/>}
          {ready&&review!.licenses.map(l=><div key={l.id}>
            <details><summary>{l.label}</summary><p>{l.text}</p></details>
            <label className="check-option"><input type="checkbox" checked={!!l.digest&&accepted[l.id]===l.digest} onChange={e=>approve({...accepted,[l.id]:e.target.checked?l.digest:""})}/>{t("Ich akzeptiere: ","I accept: ")}{l.label}</label>
          </div>)}
          <ActionBar>
            <button type="button" className="quiet" onClick={()=>run(()=>save(draft))}>{t("Entwurf speichern","Save draft")}</button>
            {!ready?<button type="button" disabled={!valid} onClick={()=>run(async()=>{approve({});show(await check(draft,{...keys.current}))})}>{t("Vorprüfung","Preflight")}</button>:
            <button type="button" disabled={!allowed} onClick={()=>run(async()=>{await start(review!.revision,accepted,{...keys.current});keys.current={};submitted(true);approve({})})}>{t("Installieren","Install")}</button>}
          </ActionBar>
        </>}
      </div>}
      {sent&&!progress&&<StatusBox tone="neutral" title={t("Auftrag übermittelt","Task submitted")}/>}
      {progress&&<div className="setup-block">
        <p>{progress.phase} · {progress.bytes.toLocaleString(en?"en":"de")} Bytes</p>
        <CheckList items={[{label:t("Spielbereit","Game ready"),ok:progress.ready,detail:""},{label:t("Netzwerk","Network"),ok:progress.network,detail:""},{label:t("Beitritt","Client joined"),ok:progress.joined,detail:""}]}/>
        <ActionBar>
          {progress.phase==="failed"?<button onClick={()=>run(()=>command("retry"))}>{t("Erneut versuchen","Retry")}</button>:
          !["done","cancelled","rollback"].includes(progress.phase)&&<>
            {["paused","waiting"].includes(progress.phase)?<button onClick={()=>run(()=>command("resume"))}>{t("Fortsetzen","Resume")}</button>:<button onClick={()=>run(()=>command("pause"))}>Pause</button>}
            <button className="quiet" onClick={()=>run(()=>command("cancel"))}>{t("Abbrechen","Cancel")}</button>
          </>}
        </ActionBar>
      </div>}
      {error&&<StatusBox tone="bad" title={t("Auftrag prüfen. Entwurf bleibt erhalten.","Check task status. Draft retained.")}/>}
    </SetupFlow>
  </section>
}
