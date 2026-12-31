import {useState} from "react";
import {english} from "./language.ts";
import {NetworkMap} from "./network-map.tsx";
import {ActionBar} from "./ui.tsx";
import "./first-run.css";

// Keep the fragment in memory only, even when a link opens an existing panel.
let setupFragment="";
if(typeof window!=="undefined"&&location.hash.startsWith("#setup=")){
  setupFragment=/^#setup=([a-f0-9]{16})$/i.exec(location.hash)?.[1]??"";
  history.replaceState(history.state,"",location.pathname+location.search);
}
export function takeSetupCode(){const value=setupFragment;setupFragment="";return value;}

export function PasswordEntry({label,value,edit,en,repeat=false}:{label:string;value:string;edit:(v:string)=>void;en:boolean;repeat?:boolean}){
  const [visible,toggle]=useState(false);
  const id=repeat?"repeat-admin":"new-admin";
  const action=en?(visible?"Hide":"Show"):(visible?"Verbergen":"Anzeigen");
  return <div className="first-password">
    <label htmlFor={id}>{label}</label>
    <div><input id={id} name={id} type={visible?"text":"password"} required minLength={12} maxLength={256} autoComplete="new-password" value={value} onChange={event=>edit(event.target.value)}/>
      <button type="button" className="quiet" aria-label={`${label}: ${action}`} aria-controls={id} aria-pressed={visible} onClick={()=>toggle(!visible)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible&&<path d="M3 3l18 18"/>}
        </svg>
      </button>
    </div>
  </div>;
}
export function Strength({value,en}:{value:string;en:boolean}){
  const distinct=new Set(value).size;
  const level=!value?0:value.length<12||distinct<6?1:value.length>=18&&distinct>=10?3:2;
  return <div className="first-strength">
    <span aria-hidden="true">{[1,2,3].map(n=><i key={n} className={n<=level?"filled":""}/>)}</span>
    <small role="status">{(en?["12–256 characters","Weak","Moderate","Strong"]:["12–256 Zeichen","Schwach","Mittel","Stark"])[level]}</small>
  </div>;
}
const t=(de:string,en:string)=>english?en:de;
export const modes={
  local:{name:"Standard",short:t("Auf diesem Gerät und im Heimnetz","On this device and network"),description:t("Im Heimnetz spielen Freunde über WLAN oder LAN. Für Freunde im Internet sind die Spielports am Host vorbereitet. Leite sie im Router an den Host weiter – ein Moduswechsel ist nicht nötig.","Friends on your network join over Wi-Fi or Ethernet. Game ports are prepared on the host. Forward them in your router for internet players without changing modes."),
    facts:["Docker / Docker Desktop",t("Heimnetz und Internet","Home network and internet"),t("Kein Netzwerkkonto","No network account"),t("Kein Zusatzdienst","No additional service"),t("Für Internet: Spielports weiterleiten","For internet: forward game ports"),t("Gering","Low")]},
  vpn:{name:t("Privates Netzwerk","Private network"),short:"Tailscale / ZeroTier",description:t("Verbinde ausgewählte Geräte über ein privates Netzwerk. Lade nur Personen ein, denen du vertraust.","Connect selected devices through a private network. Invite only people you trust."),
    facts:["Tailscale / ZeroTier",t("App und Freigabe nötig","App and approval required"),t("Beim VPN-Anbieter","VPN provider"),t("Je nach Tarif","Depends on plan"),t("Meist keine Freigabe","Usually no forwarding"),t("Mittel","Medium")]},
  relay:{name:t("Öffentlicher Tunnel","Public tunnel"),short:"playit.gg",description:t("Zusätzlich zum Heimnetz können Freunde über die öffentliche playit.gg-Adresse beitreten. Wähle dafür am Spielserver „Heimnetz + playit.gg“.","Friends outside your network can join using the public playit.gg address. Choose Home network + playit.gg for the game server."),
    facts:["playit.gg Agent",t("Spieladresse genügt","Use the game address"),"playit.gg",t("Gratis mit Limits oder bezahlt","Free with limits or paid"),t("Keine Portfreigabe nötig","No port forwarding required"),t("Mittel","Medium")]},
  cgnat:{name:t("Eigener VPS-Tunnel","Your own VPS tunnel"),short:"FRP / Caddy",description:t("Ein eigener Linux-VPS nimmt öffentliche Verbindungen an. Deine Spiele bleiben zu Hause. Du wartest den VPS selbst.","Your Linux VPS accepts public connections. Games stay at home. You maintain the VPS."),
    facts:["Docker Compose, FRP, Caddy",t("VPS-Adresse","VPS address"),t("VPS-Anbieter","VPS provider"),t("Miete und Datenverkehr","Rental and traffic"),t("VPS-Firewall konfigurieren","Configure VPS firewall"),t("Hoch","High")]},
  fleet:{name:t("Mehrere Server verwalten","Manage multiple servers"),short:"Fleet",description:t("Verwalte mehrere Spielhafen-Installationen über eine Zentrale. Nur ausdrücklich freigegebene Server werden eingebunden.","Manage multiple installations from a controller. Only explicitly shared servers are included."),
    facts:[t("Spielhafen je Gerät","Spielhafen per device"),t("Je Standort geregelt","Per site"),t("Administration je Gerät","Admin per device"),t("Je nach Hosting","Depends on hosting"),t("Sicheren Verbindungsweg wählen","Choose a secure connection"),t("Hoch","High")]}
};
export type Mode=keyof typeof modes;
export function ModePicker({value,choose,next,disabled=false}:{value?:Mode;choose:(mode:Mode)=>void;next?:()=>void;disabled?:boolean}){
  const selected=value&&modes[value];
  const labels=english?["Software","Players","Accounts","Cost","Router","Effort"]:["Programme","Mitspieler","Konten","Kosten","Router","Aufwand"];
  return <div className="first-mode" translate="no">
    <div className="first-cards" role="radiogroup" aria-labelledby="wizard-title">
      {(Object.keys(modes) as Mode[]).map(id=><label key={id}>
        <input type="radio" name="entry-mode" value={id} disabled={disabled} checked={value===id} onChange={()=>choose(id)}/>
        <span><strong>{modes[id].name}</strong><small>{modes[id].short}</small></span>
        {id==="local"&&<b>{t("Empfohlen","Recommended")}</b>}
      </label>)}
    </div>
    {selected&&value&&<section className="setup-block first-preview" aria-live="polite">
      <p>{selected.description}</p>
      <NetworkMap path={value}/>
      <dl>{selected.facts.map((fact,i)=><div key={i}><dt>{labels[i]}</dt><dd>{fact}</dd></div>)}</dl>
      {next&&<ActionBar><button type="button" onClick={next}>{english?`Set up ${selected.name}`:value==="fleet"?"Fleet einrichten":`${selected.name} einrichten`}</button></ActionBar>}
    </section>}
    {next&&<a href="https://github.com/unddasnoch/spielhafen#schnellinstallation-mit-dem-installationsskript" target="_blank" rel="noopener noreferrer">{t("Spielhafen auf einem anderen Gerät installieren","Install Spielhafen on another device")} ↗</a>}
  </div>;
}
