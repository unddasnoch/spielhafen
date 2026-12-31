/** @jsxImportSource react */
import {useState} from "react";
import {ActionBar,CheckList,SetupFlow,StatusBox} from "../apps/panel/web/ui.tsx";
import "./router.css";

const names={wireguard:"WireGuard",tailscale:"Tailscale",zerotier:"ZeroTier",playit:"Playit",vps:"VPS",public4:"IPv4"};
const reasons={
  credential_expired:["Zugang abgelaufen. Zugangsdaten erneuern.","Credentials expired. Renew credentials."],
  protocol_unavailable:["Benötigtes Protokoll fehlt. Anderen Weg wählen.","Required protocol unavailable. Choose another route."],
  certificate_invalid:["Zertifikat prüfen. Verbindung gesperrt.","Check the certificate. Connection blocked."],
  route_disconnected:["Verbindung unterbrochen. Netzwerk prüfen.","Disconnected. Check the network."],
  revocation_pending:["Widerruf ausstehend. Endpunkt beim Anbieter prüfen.","Revocation pending. Check the provider endpoint."]
};
type Way=keyof typeof names;
type Option={id:string;way:Way;network:string;issue?:keyof typeof reasons;extraContainer?:boolean};
type Props={en:boolean;target:string;panel:boolean;options:Option[];review:(id:string)=>void};
export function RouteChoice(props:Props){
  return <Choice key={JSON.stringify([props.target,props.panel,props.options])} {...props}/>;
}
function Choice({en,target,panel,options,review}:Props){
  const [outside,mode]=useState(false),[id,choose]=useState("");
  const t=(de:string,eng:string)=>en?eng:de;
  const choices=options.filter(o=>["playit","vps","public4"].includes(o.way)===outside);
  const selected=choices.find(o=>o.id===id);
  return <section className="router-dialog">
    <h2>{panel?"Panel":t("Spiel","Game")} · {target}</h2>
    <SetupFlow disabled={false}><div className="setup-block">
      {!panel&&<label>{t("Wer soll beitreten?","Who should join?")}
        <select value={outside?"open":"friends"} onChange={e=>{mode(e.target.value==="open");choose("")}}>
          <option value="friends">{t("Freunde im privaten Netzwerk","Friends on a private network")}</option>
          <option value="open">{t("Öffentliche Spieler","Public players")}</option>
        </select>
      </label>}
      <p>{outside?t("Für Spieler ohne VPN. Anbieter können Kosten verursachen.","For players without VPN. Providers may charge fees."):t("Nur ein bestätigtes privates Netzwerk wählen. Alle Teilnehmer benötigen Zugriff.","Select only a trusted private network. All participants need access.")}</p>
      {!choices.length&&<StatusBox tone="neutral" title={t("Kein passender Weg bestätigt","No confirmed route")}>{t("Netzwerk oder Anbieter prüfen. Bisheriger Zugang bleibt unverändert.","Check your network or provider. Current access remains unchanged.")}</StatusBox>}
      {choices.map(o=><label key={o.id}><input type="radio" checked={o.id===id} onChange={()=>choose(o.id)}/>{names[o.way]} · {o.network}</label>)}
      {selected&&<CheckList items={[
        {label:names[selected.way],ok:selected.issue?false:true,detail:selected.issue?reasons[selected.issue][+en]:t("Für die Prüfung verfügbar","Available for review")},
        {label:"Docker",ok:null,detail:selected.extraContainer?t("Zusätzlicher Agent erforderlich","Additional agent required"):t("Kein zusätzlicher Container","No extra container")}
      ]}/>}
      <ActionBar><button type="button" disabled={!selected||!!selected.issue} onClick={()=>selected&&!selected.issue&&review(selected.id)}>{t("Auswahl prüfen","Review selection")}</button></ActionBar>
    </div></SetupFlow>
  </section>
}
