import {useEffect,useRef,useState} from "react";
import type {SetupPath} from "../../../packages/setup/index.ts";
import {english} from "./language.ts";
import "./network-map.css";

const t=(de:string,en:string)=>english?en:de;
const icons={
  router:<><rect x="-16" y="-3" width="32" height="16" rx="4"/><path d="M-12-3v-12M12-3v-12M-10 5h1m5 0h1M3 5h7m-3-3 3 3-3 3"/></>,
  lan:<><rect x="-16" y="5" width="32" height="10" rx="3"/><path d="M-10 10h1m5 0h1m8 0h5"/><g className="map-signal"><path d="M-14-10Q0-22 14-10M-9-5Q0-13 9-5M-4 0Q0-4 4 0"/></g></>,
  panel:<><rect x="-16" y="-13" width="32" height="24" rx="4"/><path d="M-16-6H16M-11-9.5h1m4 0h1M-9 0h8M-9 5h4"/><path className="map-solid" d="M9-2 17 1v6q0 6-8 10-8-4-8-10V1Z"/><path d="M9 5v4"/></>,
  game:<><rect x="-15" y="-15" width="30" height="13" rx="3"/><rect x="-15" y="2" width="30" height="13" rx="3"/><path d="M-9-8h8M-9 9h8"/><g className="map-lamp"><circle cx="9" cy="-8" r="1.5"/><circle cx="9" cy="9" r="1.5"/></g></>,
  pc:<><rect className="map-screen" x="-17" y="-13" width="34" height="23" rx="3"/><path d="M0 10v5m-8 0H8M-10-6h10M-10-1h5"/></>,
  players:<><circle cx="-5" cy="-6" r="6"/><path d="M-16 13v-3a11 8 0 0 1 22 0v3ZM6-12a6 6 0 0 1 0 12m4 3q7 1 7 10h-6"/></>,
  vpn:<><path className="map-shackle" d="M-8 0v-8a8 8 0 0 1 16 0v8"/><rect className="map-solid" x="-13" y="-2" width="26" height="18" rx="4"/><path d="M0 5v5"/></>,
  globe:<><circle r="16"/><ellipse rx="7" ry="16"/><path d="M-16 0H16M-13-9Q0-5 13-9M-13 9Q0 5 13 9"/></>,
  tunnel:<><path d="M-17 12V0a17 17 0 0 1 34 0v12h-6V0a11 11 0 0 0-22 0v12Z"/><path d="M-6 15-3 5m9 10L3 5"/></>,
  vps:<><path d="M-11 5a8 8 0 0 1 0-16 12 12 0 0 1 22 3 7 7 0 0 1 0 14"/><rect className="map-solid" x="-13" y="0" width="26" height="15" rx="3"/><path d="M-7 7h6m7 0h1"/></>,
  nas:<><rect x="-15" y="-15" width="30" height="30" rx="4"/><path d="M-9-8V8m6-16V8m6-16V8m6-15v1m0 5v1"/></>
};
type Icon=keyof typeof icons;
function Device({x,y,icon,label,delay="",external=false}:{x:number;y:number;icon:Icon;label:string;delay?:string;external?:boolean}){
  return <g transform={`translate(${x} ${y})`} className={external?"map-external":undefined}>
    <g className={`map-device ${delay}`}>
      <rect x="-26" y="-26" width="52" height="52" rx="15" className="map-tile"/>
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{icons[icon]}</g>
      <text y="44">{label}</text>
    </g>
  </g>;
}
type Props={path:SetupPath;https?:boolean;games?:boolean;vpnPanel?:boolean;agent?:"running"|"stopped"|"unknown"};
export function NetworkMap({path,https=path==="vps-panel",games=path!=="server"&&path!=="vps-panel",vpnPanel=false,agent}:Props){
  const ref=useRef<HTMLElement>(null);
  const [width,resize]=useState(560),[visible,show]=useState(false);
  useEffect(()=>{
    const el=ref.current!;
    let inView=false;
    const sync=()=>show(inView&&!document.hidden);
    const observer=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync();});
    const size=new ResizeObserver(([entry])=>resize(Math.min(660,Math.max(300,Math.round(entry.contentRect.width)))));
    size.observe(el);observer.observe(el);document.addEventListener("visibilitychange",sync);
    return ()=>{size.disconnect();observer.disconnect();document.removeEventListener("visibilitychange",sync);};
  },[]);
  const fleet=path==="fleet",vpn=path==="vpn",relay=path==="relay",vps=path==="cgnat"||path==="vps-panel";
  const mode=fleet?"fleet":vpn?"vpn":relay?"relay":vps?"vps":"standard";
  const middle=width/2,left=52,right=width-left;
  const [paused,pause]=useState(false);
  const player=t("Mitspieler","Players"),game=t("Spielserver","Game server");
  const title=fleet?"Fleet":vpn?t("Privates Netzwerk","Private network"):relay?t("Öffentlicher Tunnel","Public tunnel"):vps?t("Eigener VPS","Your VPS"):"Standard";
  const text=fleet?t("Die Zentrale verwaltet freigegebene Standorte. Die Spiele laufen am jeweiligen Standort.","The controller manages shared sites. Games run at their respective sites."):
    vpn?t("Nur zugelassene Geräte nutzen den privaten Weg. Spielports und Panelzugriff werden getrennt geregelt.","Only approved devices use the private route. Game ports and panel access are separate."):
    relay?t("Der Agent auf deinem Host verbindet sich mit playit.gg. Über die öffentliche Adresse erreichen Mitspieler nur die zugeordneten Spielports. Der Panelzugriff bleibt getrennt.","The agent on your host connects to playit.gg. The public address routes players to the selected game ports. Panel access stays separate."):
    vps?[(games?t("Der VPS leitet gewählte Spielports zum Heimserver weiter.","The VPS forwards selected ports to your home server."):t("Keine Spielports ausgewählt.","No game ports selected.")),
      https?t("HTTPS führt zum Panel.","HTTPS routes to the panel."):t("Das Panel bleibt außerhalb des Tunnels.","The panel stays outside the tunnel.")].join(" "):
    path==="ipv4"?t("Mitspieler können über öffentliche IPv4 und freigegebene Spielports beitreten. Das Panel hat einen eigenen Zugang.","Players can join via public IPv4 and published ports. Panel access is separate."):
    path==="server"?t("Du verwaltest das Panel auf dem Server. Spielports werden getrennt freigegeben.","You manage the panel on the server. Game ports are published separately."):
    t("Heimnetz: Host-IP und Spielport. Internet: öffentliche IPv4 und Spielport nach Freigabe im Router. Die Pfeile zeigen mögliche Wege, keinen Verbindungstest.","LAN: host IP and game port. Internet: public IPv4 and game port after router forwarding. Arrows illustrate possible routes, not a connection test.");
  type Route={title:string;from:[Icon,string];via?:[Icon,string];to:[Icon,string];external?:boolean;inactive?:boolean};
  const routes:Route[]=[];
  if(fleet){
    for(const site of ["A","B"])routes.push({title:t("Verwaltung","Management")+" · "+site,from:["panel",t("Zentrale","Controller")],via:["vpn",t("Freigabe","Permission")],to:[site==="A"?"nas":"game",t("Standort ","Site ")+site]});
  }else{
    routes.push({title:t('Panelzugriff','Panel access'),from:['pc',t('Browser','Browser')],to:['panel','Panel'],
      via:vps&&https?['vps','HTTPS']:vpn&&vpnPanel?['vpn','VPN']:undefined,external:vps&&https});
    if(games&&path!=="server")routes.push({title:t("Spielen · Heimnetz","Play · Home network"),from:["players",t("Heimgeräte","LAN players")],via:["lan",t("LAN / WLAN","LAN / Wi-Fi")],to:["game",game]});
    if(games&&(path==="local"||path==="ipv4"))routes.push({title:t("Internet · mit Portfreigabe","Internet · with port forwarding"),from:["players",t("Extern","Internet")],via:["router","Router"],to:["game",game],external:true});
    else if(games&&path!=="server")routes.push({title:vpn?t("Spielen · Privat","Play · Private"):t("Spielen · Internet","Play · Internet"),from:["players",vpn?t("Mitglieder","Members"):player],
      via:vpn?['vpn','VPN']:relay?['tunnel','playit.gg']:vps?['vps','VPS']:['globe','IPv4'],to:['game',game],external:!vpn,inactive:relay&&agent!==undefined&&agent!=='running'});
  }
  const height=routes.length*114;
  const wire=(a:number,b:number,y:number,second=false)=><g className={second?'map-second':''}>
    <path d={`M${a} ${y}H${b}`} className="map-wire"/>
    <path d={`M${a} ${y}H${b}`} pathLength="100" className="map-packet"/>
    <path d={`M${b-7} ${y-4}l6 4-6 4`} className="map-arrow"/>
  </g>;
  return <figure className="network-map" ref={ref} data-mode={mode} data-paused={!visible||paused} translate="no">
    <div className="map-heading"><strong>{title}</strong><button type="button" className="quiet map-replay" onClick={()=>pause(v=>!v)}>{paused?t("▶ Fortsetzen","▶ Resume"):t("Ⅱ Pausieren","Ⅱ Pause")}</button></div>
    <svg key={`${path}:${https}:${games}:${vpnPanel}:${agent}`} viewBox={`0 0 ${width} ${height}`} width={width} role="img" aria-label={[title,...routes.map(r=>[r.title,r.from[1],r.via?.[1],r.to[1]].filter(Boolean).join(" → ")),text].join(". ")} focusable="false">
      {routes.map(({title,from,via,to,external,inactive},i)=><g key={title} transform={`translate(0 ${i*114})`} className={`map-route ${external?'map-external':''} ${inactive?'map-inactive':''}`}>
        <rect className="map-lane" x="1" y="1" width={width-2} height="108" rx="14"/>
        <text className="map-label" x={middle} y="18">{title}</text>
        {wire(left+26,(via?middle:right)-28,56)}
        {via&&wire(middle+26,right-28,56,true)}
        <Device x={left} y={56} icon={from[0]} label={from[1]}/>
        {via&&<Device x={middle} y={56} icon={via[0]} label={via[1]} external={external} delay="map-next"/>}
        <Device x={right} y={56} icon={to[0]} label={to[1]} delay="map-later"/>
      </g>)}
    </svg>
    <figcaption>{text}</figcaption>
    {agent&&<small role="status">{agent==="running"?t("Agent läuft","Agent running"):agent==="stopped"?t("Agent gestoppt","Agent stopped"):t("Agentstatus unbekannt","Agent status unknown")} · {t("Externe Erreichbarkeit ungeprüft","External access unverified")}</small>}
  </figure>;
}
