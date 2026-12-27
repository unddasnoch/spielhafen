import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english,locale} from "./language.ts";
import {EmptyState,TabHeader} from "./ui.tsx";
import {toast} from "./toast.tsx";
import {confirmDialog} from "./confirm.tsx";
import type {ConsolePlayer,ConsoleSupport} from "../../../packages/docker/console-catalog.ts";

type Answer={players:ConsolePlayer[];console:ConsoleSupport;at:number};

export function PlayersTab({kind,owner,state,locked}:{kind:string;owner:string;state:"running"|"stopped"|"unknown";locked:boolean}){
  const [players,setPlayers]=useState<ConsolePlayer[]|null>(null);
  const [support,setSupport]=useState<ConsoleSupport>();
  const [updatedAt,setUpdatedAt]=useState(0);
  const [reason,edit]=useState("");
  const [busyId,wait]=useState("");
  const [error,warn]=useState("");
  const [feedback,notify]=useState("");
  const route=`my-servers/${kind}/${owner}/players`;
  const errorLine=(e:unknown)=>String(e instanceof Error?e.message:"Spielerliste konnte nicht geladen werden.").split(/\r?\n/)[0].slice(0,260);
  async function refresh(){
    if(state!=="running")return;
    try{
      const result:Answer=await api(route);
      setPlayers(Array.isArray(result.players)?result.players:[]);
      setSupport(result.console);setUpdatedAt(result.at||Date.now());warn("");
    }catch(e){warn(errorLine(e));}
  }
  useEffect(()=>{
    notify("");edit("");warn("");
    if(state!=="running"){setPlayers([]);setUpdatedAt(0);return;}
    let active=true;
    async function read(){
      try{
        const result:Answer=await api(route);
        if(!active)return;
        setPlayers(Array.isArray(result.players)?result.players:[]);
        setSupport(result.console);setUpdatedAt(result.at||Date.now());warn("");
      }catch(e){if(active)warn(errorLine(e));}
    }
    void read();
    const timer=setInterval(()=>void read(),4000);
    return ()=>{active=false;clearInterval(timer);};
  },[kind,owner,state,route]);
  const actions=support?.players;
  async function act(player:ConsolePlayer,action:"kick"|"ban"){
    if(!actions||locked||state!=="running"||busyId)return;
    if(action==="kick"&&!actions.kick||action==="ban"&&!actions.ban)return;
    const cleaned=reason.trim().slice(0,160);
    const kick=action==="kick";
    const ok=await confirmDialog({
      tone:kick?"kick":"danger",
      title:kick?(english?"Kick player?":"Spieler kicken?"):(english?"Ban player?":"Spieler bannen?"),
      message:kick
        ?(english?<>Are you sure you want to kick <strong translate="no">{player.name}</strong> from the server?</>:<>Bist du sicher, dass du <strong translate="no">{player.name}</strong> wirklich vom Server kicken willst?</>)
        :(english?<>Are you sure you want to ban <strong translate="no">{player.name}</strong>?</>:<>Bist du sicher, dass du <strong translate="no">{player.name}</strong> wirklich bannen willst?</>),
      reasonLabel:english?"Reason":"Grund",
      reason:kick?(cleaned||undefined):(cleaned||(english?"No reason provided.":"Kein Grund angegeben.")),
      detail:kick
        ?(english?"The player can rejoin immediately afterwards.":"Der Spieler kann danach sofort wieder beitreten.")
        :(english?"The ban is applied through the server console.":"Der Bann wird über die Serverkonsole ausgeführt."),
      confirmLabel:kick?(english?"Kick":"Kicken"):(english?"Ban":"Bannen"),
      cancelLabel:english?"Cancel":"Abbrechen"
    });
    if(!ok)return;
    wait(`${player.id}:${action}`);warn("");notify("");
    try{
      const result=await api(route,{action,id:player.id,reason:cleaned||undefined});
      notify(result.output||"");
      toast(action==="kick"?(english?"Player kicked.":"Spieler gekickt."):(english?"Player banned.":"Spieler gebannt."));
      await refresh();
    }catch(e){warn(errorLine(e));}
    finally{wait("");}
  }
  const list=players??[];
  return <section className="server-tab-panel players-panel">
    <TabHeader title="Spieler" description="Online-Spieler mit automatischer Aktualisierung alle 4 Sekunden. Kick und Bann werden über die Serverkonsole ausgeführt." aside={
      <button type="button" className="quiet" disabled={state!=="running"} onClick={()=>void refresh()}><span aria-hidden="true">↻</span> Aktualisieren</button>
    }/>
    {state==="unknown"&&<p role="status">Serverstatus ist unbekannt. Die Spielerliste wird vorsorglich nicht geladen.</p>}
    {state==="stopped"&&<EmptyState icon="👥" title="Server ist gestoppt" text="Starte den Server, um Spieler anzuzeigen und zu verwalten."/>}
    {state==="running"&&<>
      <div className="players-toolbar">
        <div className="players-live" role="status"><span className={`status-dot${players?" is-on":""}`} aria-hidden="true"/>
          <strong>{players===null?(error?(english?"Player list unavailable":"Spielerliste nicht verfügbar"):"Spielerliste wird geladen …"):(english?`${list.length} ${list.length===1?"player":"players"} online`:`${list.length} Spieler online`)}</strong>
          <span>{updatedAt?`Zuletzt aktualisiert: ${new Date(updatedAt).toLocaleTimeString(locale)}`:"Auto-Aktualisierung aktiv"}</span>
        </div>
        <label className="players-reason">Grund für Kick/Bann (optional)
          <input value={reason} maxLength={160} disabled={!!busyId||locked} placeholder="z. B. AFK oder Regelverstoß" onChange={event=>edit(event.target.value)}/>
        </label>
      </div>
      {error&&<div className="players-unavailable" role="status">
        <div><strong>Spielerliste derzeit nicht verfügbar</strong><p>{error}</p></div>
        <button type="button" className="quiet" onClick={()=>void refresh()}><span aria-hidden="true">↻</span> Erneut versuchen</button>
      </div>}
      {actions?.note&&<p className="setting-note players-note">{actions.note}</p>}
      {feedback&&<p className="inline-success" role="status">{feedback}</p>}
      {players===null&&!error&&<p role="status">Spielerliste wird geladen …</p>}
      {players!==null&&!list.length&&!error&&<EmptyState icon="👥" title="Niemand online" text="Sobald Spieler dem Server beitreten, erscheinen sie hier automatisch."/>}
      {list.length>0&&<div className="managed-player-list">{list.map(player=><article className="managed-player" key={player.id}>
        <div className="managed-player-main">
          <div className="managed-player-name"><b translate="no">{player.name}</b>{player.ping!=null&&<span className="meta-chip">{player.ping} ms</span>}</div>
          <small translate="no">{player.id}</small>
          {player.detail&&<span translate="no" className="managed-player-detail">{player.detail}</span>}
        </div>
        <div className="actions">
          <button type="button" className="moderation-kick" disabled={locked||!!busyId||!actions?.kick} onClick={()=>void act(player,"kick")}>{busyId===`${player.id}:kick`?"Kickt …":actions?.kick?"Kicken":"Kicken nicht verfügbar"}</button>
          <button type="button" className="danger" disabled={locked||!!busyId||!actions?.ban} onClick={()=>void act(player,"ban")}>{busyId===`${player.id}:ban`?"Bannt …":actions?.ban?"Bannen":"Bannen nicht verfügbar"}</button>
        </div>
      </article>)}</div>}
    </>}
  </section>;
}
