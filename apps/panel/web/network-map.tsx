import {useEffect,useRef,useState} from "react";
import type {SetupPath} from "../../../packages/setup/index.ts";
import {english} from "./language.ts";
import "./network-map.css";

const t=(de:string,en:string)=>english?en:de;
const icons={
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
type Props={path:SetupPath;https?:boolean;games?:boolean;agent?:"running"|"stopped"|"unknown"};
export function NetworkMap({path,https=path==="vps-panel",games=path!=="local"&&path!=="server"&&path!=="vps-panel",agent}:Props){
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
  const middle=width/2,left=52,right=width-left,top=45,bottom=151;
  const player=t("Mitspieler","Players"),game=t("Spielserver","Game server");
  const title=fleet?"Fleet":vpn?t("Privates Netzwerk","Private network"):relay?t("Öffentlicher Tunnel","Public tunnel"):vps?t("Eigener VPS","Your VPS"):"Standard";
  const text=fleet?t("Die Zentrale verwaltet freigegebene Standorte. Die Spiele laufen am jeweiligen Standort.","The controller manages shared sites. Games run at their respective sites."):
    vpn?t("Nur zugelassene Geräte nutzen den privaten Weg. Spielports und Panelzugriff werden getrennt geregelt.","Only approved devices use the private route. Game ports and panel access are separate."):
    relay?t("Mitspieler erreichen freigegebene Spielports über playit.gg. Das Panel bleibt außerhalb des Tunnels.","Players reach published game ports through playit.gg. The panel stays outside the tunnel."):
    vps?[(games?t("Der VPS leitet gewählte Spielports zum Heimserver weiter.","The VPS forwards selected ports to your home server."):t("Keine Spielports ausgewählt.","No game ports selected.")),
      https?t("HTTPS führt zum Panel.","HTTPS routes to the panel."):t("Das Panel bleibt außerhalb des Tunnels.","The panel stays outside the tunnel.")].join(" "):
    path==="ipv4"?t("Mitspieler können über öffentliche IPv4 und freigegebene Spielports beitreten. Das Panel hat einen eigenen Zugang.","Players can join via public IPv4 and published ports. Panel access is separate."):
    path==="server"?t("Du verwaltest das Panel auf dem Server. Spielports werden getrennt freigegeben.","You manage the panel on the server. Game ports are published separately."):
    t("Du verwaltest das Spiel lokal im Panel. Diese Auswahl öffnet keine Routerports.","Manage the game locally in the panel. This choice opens no router ports.");
  const line=(d:string,delay="")=><path d={d} pathLength="1" className={`map-wire ${delay}`}/>;
  const row=(y:number,hub?:Icon,label="",external=false)=><>
    {hub?<>{line(`M${left+26} ${y}H${middle-26}`,vpn&&y===bottom?"map-next":"")}
      {line(`M${middle+26} ${y}H${right-26}`,vpn&&y===top?"map-next":"map-later")}
      <Device x={middle} y={y} label={label} icon={hub} external={external} delay="map-next"/></>:line(`M${left+26} ${y}H${right-26}`)}
  </>;
  return <figure className="network-map" ref={ref} data-mode={mode} data-paused={!visible} translate="no">
    <div className="map-heading"><strong>{title}</strong><span>{t("Funktionsprinzip","How it works")}</span></div>
    <svg viewBox={`0 0 ${width} 208`} width={width} role="img" aria-label={`${title}: ${text}`} focusable="false">
      <rect className="map-host" x="3" y="3" width="98" height="202" rx="20"/>
      {fleet?<>{line(`M${left+26} ${top}H${right-26}`)}
        {line(`M${middle} ${top}V131q0 20 20 20H${right-26}`,"map-later")}
        <Device icon="nas" x={right} y={top} label={t("Standort A","Site A")} delay="map-next"/>
        <Device icon="game" x={right} y={bottom} label={t("Standort B","Site B")} delay="map-later"/>
      </>:<>
        <g key={`${mode}:${https}`}>{vps&&https?row(top,"vps","HTTPS"):vpn?row(top,"vpn","VPN"):row(top)}</g>
        <Device icon="pc" x={right} y={top} label={vps&&https?t("Browser","Browser"):t("Dein Gerät","Your device")}/>
        <g key={`${path}:${games}:${https}`}>
          {games&&<>
            {vpn?row(bottom,"vpn","VPN"):relay?row(bottom,"tunnel","playit.gg",true):vps?row(bottom,"vps","VPS"):row(bottom,"globe","IPv4",true)}
            <Device icon="players" x={right} y={bottom} label={player} delay="map-later"/>
            {relay&&<svg x={left+26} y={bottom-5} width={middle-left-52} height="10" overflow="visible">
              <circle className="map-packet" cy="5" r="3"/>
            </svg>}
          </>}
        </g>
      </>}
      {line(`M${left} 97V125`)}
      <Device icon="panel" x={left} y={top} label={fleet?t("Zentrale","Controller"):"Panel"}/>
      <Device icon="game" x={left} y={bottom} label={game}/>
    </svg>
    <figcaption>{text}</figcaption>
    {agent&&<small role="status">{agent==="running"?t("Agent läuft","Agent running"):agent==="stopped"?t("Agent gestoppt","Agent stopped"):t("Agentstatus unbekannt","Agent status unknown")} · {t("Externe Erreichbarkeit ungeprüft","External access unverified")}</small>}
  </figure>;
}
