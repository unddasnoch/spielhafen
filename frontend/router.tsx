/** @jsxImportSource react */
import {useEffect,useRef,useState} from "react";
import {SetupFlow,ActionBar,StatusBox,CheckList} from "../apps/panel/web/ui.tsx";
import "./router.css";

const states={
  unchecked:["Ungeprüft","Unchecked"],local:["Lokal erreichbar","Local response"],
  router:["Routerregel bestätigt","Router rule confirmed"],external:["Extern bestätigt","Externally verified"],
  restricted:["Eingeschränkt","Restricted"],error:["Fehler","Error"]
};
const hints={
  disabled:["Verfahren nicht bestätigt. Einrichtung im Router prüfen.","Protocol unconfirmed. Check router settings."],
  denied:["Router hat abgelehnt. Berechtigungen prüfen.","Router denied the request. Check permissions."],
  router_unavailable:["Router nicht erreichbar. Gateway prüfen.","Router unreachable. Check the gateway."],
  external_management:["Vorhandene Regel wird außerhalb von Spielhafen verwaltet.","An existing rule is managed outside Spielhafen."],
  conflict:["Port bereits belegt. Andere Portgruppe wählen.","Port in use. Choose another port group."],
  local_conflict:["Hostbindung und Portreservierung prüfen.","Check host binding and reservation."],
  firewall:["Eingehende Spielregel am Host prüfen. Firewall eingeschaltet lassen.","Check the host’s inbound game rule. Keep the firewall enabled."],
  offline:["Internetverbindung prüfen.","Check your internet connection."],
  double_nat:["Mögliches Doppel-NAT. Beide Router prüfen.","Possible double NAT. Check both routers."],
  cgnat:["CGNAT möglich. Öffentliche IPv4 beim Anbieter erfragen.","Possible CGNAT. Ask your provider about public IPv4."],
  dslite:["DS-Lite möglich. IPv4-Verfügbarkeit beim Anbieter prüfen.","Possible DS-Lite. Check IPv4 availability with your provider."],
  direct:["Öffentliche Hostadresse. Host-Firewall separat prüfen.","Public host address. Check the host firewall separately."],
  ipv6:["IPv6 getrennt prüfen. Keine automatische IPv6-Freigabe.","Check IPv6 separately. No automatic IPv6 rule."],
  loopback:["Ein Test aus dem Heimnetz ist kein externer Nachweis.","A local test cannot confirm external access."],
  unconfirmed:["Keine bestätigte Spielantwort. Unabhängige Prüfung erwägen.","No verified game response. Consider an independent check."],
  host_required:["Am Host die LAN-IP prüfen. Keine Container- oder VM-Adresse verwenden.","Verify the LAN IP on the host. Do not use a container or VM address."],
  delete_pending:["Freigabe möglicherweise noch aktiv. Router prüfen und Port gesperrt lassen.","Rule may remain active. Check router and keep the port reserved."],
  ownership_unknown:["Besitz unklar. Keine automatische Löschung.","Ownership uncertain. Automatic deletion blocked."],
  network_changed:["Netz gewechselt. Alte Regel am ursprünglichen Router prüfen.","Network changed. Check the old rule on the original router."]
};
type Row={protocol:"TCP"|"UDP";internal:number;host:number;external:number;role:"game"|"query"|"voice";
  state:keyof typeof states;source:string;at?:string;problem?:keyof typeof hints};
type Request={fingerprint:string;game:string;server:string;network:string;host:string;method:string;
  seconds:number;renew:boolean;ports:Row[];owner:boolean;supported:boolean;active:boolean;canVerify:boolean;
  verifiedLAN?:boolean;canFirewall?:boolean};
type Action={action:"grant"|"decline"|"revoke";fingerprint:string;externalCheck:boolean;firewall:boolean};
export function RouterDialog(props:{request:Request;en:boolean;submit:(value:Action)=>Promise<void>}){
  return <Consent key={props.request.fingerprint} {...props}/>;
}
function Consent({request:r,en,submit}:{request:Request;en:boolean;submit:(value:Action)=>Promise<void>}){
  const [yes,agree]=useState(false),[external,verify]=useState(false),[firewall,authorize]=useState(false);
  const [pending,busy]=useState(false),[error,fail]=useState(false);
  const ref=useRef<HTMLDialogElement>(null);
  const t=(de:string,eng:string)=>en?eng:de;
  useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[]);
  async function send(action:Action["action"]){
    if(pending)return;
    busy(true);fail(false);
    try{await submit({action,fingerprint:r.fingerprint,externalCheck:action==="grant"&&r.canVerify&&external,firewall:action==="grant"&&!!r.canFirewall&&firewall});ref.current?.close()}
    catch{fail(true)}finally{busy(false)}
  }
  const eligible=r.owner&&r.supported&&r.seconds>=60&&r.seconds<=3600&&r.ports.length>0;
  return <dialog ref={ref} className="setup-dialog router-dialog" aria-labelledby="router-title" onCancel={e=>{e.preventDefault();void send("decline")}}>
    <h2 id="router-title">{r.game} · {r.server}</h2>
    <SetupFlow disabled={pending}>
      <div className="setup-block">
        <p>{r.network} · {r.host} · {r.method}</p>
        <CheckList items={[
          {label:t("Eigentümer","Owner"),ok:r.owner,detail:t("Nur mit Administratorrechten","Administrator access required")},
          {label:t("Router","Router"),ok:r.supported?true:null,detail:r.supported?t("Verfahren geprüft","Protocol verified"):t("Unterstützung ungeprüft","Support unverified")}
        ]}/>
        <p>{t("Spiel → Host → Internet","Game → Host → Internet")}</p>
        {r.ports.map(p=><StatusBox key={`${p.protocol}:${p.host}`} tone={p.state==="external"?"good":p.state==="error"?"bad":p.state==="restricted"?"warning":"neutral"}
          title={`${p.protocol} · ${p.role} · ${p.internal} → ${p.host} → ${p.external}`}>
          <div>{states[p.state][+en]} · {p.source} {p.at}</div>
          {p.problem&&<div>{hints[p.problem]?.[+en]??t("Ursache unbekannt. Netzwerk prüfen.","Unknown cause. Check your network.")}</div>}
        </StatusBox>)}
        <p>{r.seconds} s · {r.renew?t("Automatische Erneuerung bis Stopp oder Widerruf","Renew automatically until stop or revocation"):t("Keine Erneuerung","No renewal")}</p>
        <StatusBox tone="warning" title={t("Zugriff aus dem Internet","Internet access")}>
          {t("Nur diese Spielports freigeben. Bei Ausfall kann eine Regel bis zum Ablauf bestehen bleiben. Widerruf hier im Servermenü.","Only these game ports will be forwarded. During outages a rule may remain until expiry. Revoke here in the server menu.")}
        </StatusBox>
        {!r.active&&<div className="setup-fields">
          <label><input type="checkbox" disabled={!eligible} checked={yes} onChange={e=>agree(e.target.checked)}/>{t("Diese Routerregeln erlauben","Allow these router rules")}</label>
          {r.canVerify&&<label><input type="checkbox" checked={external} onChange={e=>verify(e.target.checked)}/>{t("Unabhängige Spielprüfung erlauben","Allow independent game verification")}</label>}
          {r.canFirewall&&<label><input type="checkbox" checked={firewall} onChange={e=>authorize(e.target.checked)}/>{t("Separate Host-Firewalländerung erlauben","Authorize separate host firewall change")}</label>}
        </div>}
        {!r.active&&!eligible&&r.owner&&<details>
          <summary>{t("Alternativen zur automatischen Freigabe","Alternatives to automatic forwarding")}</summary>
          <p>{t("Privat weiterspielen oder für Freunde ein privates Netzwerk wählen. Bei CGNAT oder DS-Lite kann ein geeigneter Tunnel helfen.","Keep playing privately or choose a private network for friends. With CGNAT or DS-Lite a compatible tunnel may help.")}</p>
          {r.verifiedLAN&&r.ports.length>0&&r.ports.every(p=>!p.problem||p.problem==="disabled")?<ol>
            <li>{t("Bei öffentlicher IPv4 im Router die Portfreigaben öffnen. Ziel ist der Spielserver-Host: ","With public IPv4 open port forwarding on the router. Target the game host: ")}{r.host}</li>
            {r.ports.map(p=><li key={p.protocol+p.host}>{p.protocol}: {t("extern","external")} {p.external} → {r.host}:{p.host}</li>)}
            <li>{t("Bestehende Regeln erhalten. Kein Exposed Host. Nur diese Spielports freigeben und später selbst entfernen.","Keep existing rules. Avoid exposed host mode. Forward only these game ports and remove them manually afterwards.")}</li>
            <li>{t("Spielbeitritt aus einem anderen Netz prüfen.","Test a game connection from another network.")}</li>
          </ol>:<p>{t("Zuerst Hostadresse und Anschluss prüfen. Keine Containeradresse freigeben.","Verify the host address and connection first. Do not forward to a container address.")}</p>}
        </details>}
        {error&&<StatusBox tone="bad" title={t("Status unklar. Router vor erneutem Versuch prüfen.","Status unknown. Check router before retrying.")}/>}
        <ActionBar>
          <button type="button" className="quiet" onClick={()=>send("decline")}>{r.active?t("Schließen","Close"):t("Privat bleiben","Keep private")}</button>
          {r.active?<button type="button" disabled={!r.owner} onClick={()=>send("revoke")}>{t("Widerrufen","Revoke")}</button>:
            <button type="button" disabled={!yes||!eligible} onClick={()=>send("grant")}>{t("Freigeben","Forward ports")}</button>}
        </ActionBar>
      </div>
    </SetupFlow>
  </dialog>
}
