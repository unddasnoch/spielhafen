import {useEffect,useState,type ReactNode} from "react";
import {api} from "./main.tsx";

type Release={version:string;date:string;sections:{title:string;items:string[]}[]};
type Info={version:string;releases:Release[]};
const SECTION_LABELS:Record<string,string>={Added:"Neu",Changed:"Geändert",Fixed:"Behoben","Known issues":"Bekannt / offen"};

function inline(text:string):ReactNode[]{
  const parts=text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part,index)=>{
    if(part.startsWith("**")&&part.endsWith("**")&&part.length>4)return <strong key={index}>{part.slice(2,-2)}</strong>;
    if(part.startsWith("`")&&part.endsWith("`")&&part.length>2)return <code key={index}>{part.slice(1,-1)}</code>;
    return part;
  });
}
function ReleaseNotes({release}:{release:Release}){
  return <div className="release-body">{release.sections.map(section=><div key={section.title} className="release-section">
    <h4>{SECTION_LABELS[section.title]??section.title}</h4>
    <ul>{section.items.map((item,index)=><li key={index}>{inline(item)}</li>)}</ul>
  </div>)}</div>;
}

export function StartInfo(){
  const [info,setInfo]=useState<Info>(),[error,warn]=useState("");
  useEffect(()=>{
    let active=true;
    api("changelog").then((data:Info)=>{
      if(active)setInfo({version:String(data?.version??""),releases:Array.isArray(data?.releases)?data.releases:[]});
    }).catch(e=>{if(active)warn(e instanceof Error?e.message:"Patch Notes konnten nicht geladen werden.");});
    return ()=>{active=false;};
  },[]);
  const latest=info?.releases[0],older=info?.releases.slice(1)??[];
  return <div className="start-info">
    <section className="patch-notes" aria-labelledby="patch-notes-heading">
      <header className="patch-notes-head">
        <div><small>PATCH NOTES</small><h2 id="patch-notes-heading">Was ist neu?</h2></div>
        {latest&&<span className="meta-chip">Version {latest.version} · {latest.date}</span>}
      </header>
      {error&&<p role="alert">{error}</p>}
      {!info&&!error&&<p className="patch-notes-loading">Patch Notes werden geladen …</p>}
      {info&&!latest&&!error&&<p className="patch-notes-loading">Keine Patch Notes gefunden.</p>}
      {latest&&<article className="release is-current"><ReleaseNotes release={latest}/></article>}
      {older.length>0&&<div className="older-releases">{older.map(release=><details key={release.version} className="release">
        <summary><span>Version {release.version}</span><small>{release.date}</small></summary>
        <ReleaseNotes release={release}/>
      </details>)}</div>}
    </section>
    <aside className="version-box" aria-label="Panel-Version">
      <small>PANEL-VERSION</small>
      <strong>{info?.version?`v${info.version}`:"…"}</strong>
      <span>{latest?`Stand ${latest.date}`:"Spielhafen-Panel"}</span>
    </aside>
  </div>;
}
