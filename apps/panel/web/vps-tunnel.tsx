import {Switch} from "./ui.tsx";
import {NetworkMap} from "./network-map.tsx";
import {useEffect,useState,type FormEvent} from "react";
import {api} from "./main.tsx";
import {confirmDialog} from "./confirm.tsx";
import {english} from "./language.ts";

type VpsPath="vps-panel"|"cgnat"|"node";
type GamePort={id:string;name:string;game:string;purpose?:string;port:number;protocol:"tcp"|"udp"};
type Setup={profile:{path:VpsPath;vps?:string;domain?:string}|null;panelPort:number|null;controlPort:number;ports:GamePort[]};
type Download={vps:string;home:string;opensPanel:boolean;ports:GamePort[]};
const t=(de:string,en:string)=>english?en:de;
const errorText=(error:unknown)=>error instanceof Error?error.message:t("Tunnelpaket konnte nicht erstellt werden.","Could not generate the tunnel package.");

function archiveUrl(base64:string){
  return URL.createObjectURL(new Blob([Uint8Array.from(atob(base64),char=>char.charCodeAt(0))],{type:"application/gzip"}));
}

export function VpsTunnelBox({path}:{path:VpsPath}){
  const node=path==="node",endpoint=node?"nodes/tunnel":"setup/vps-bundles";
  const [slot,setSlot]=useState(1),[address,setAddress]=useState("");
  const [setup,setSetup]=useState<Setup>();
  const [selected,select]=useState<string[]>([]);
  const [includePanel,showPanel]=useState(path==="vps-panel");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [download,setDownload]=useState<Download>();
  const [revision,update]=useState(0);
  useEffect(()=>{
    let active=true;
    api(endpoint).then(result=>{if(active){setSetup(result);setAddress(result.profile?.vps??"");}})
      .catch(error=>{if(active)setError(errorText(error));});
    return()=>{active=false;};
  },[revision,endpoint]);
  useEffect(()=>()=>{if(download){URL.revokeObjectURL(download.vps);URL.revokeObjectURL(download.home);}},[download]);
  const profile=setup?.profile?.path===path?setup.profile:null;
  const gamePorts=(setup?.ports??[]).filter(port=>selected.includes(port.id));
  const blocked=!profile?.vps?t("VPS-Adresse und Zugriffsweg zuerst speichern.","Save the VPS address and access method first."):
    !setup?.panelPort?t("Der lokale Panel-Port fehlt. In Docker PANEL_PUBLIC_PORT prüfen.","The local panel port is missing. In Docker, check PANEL_PUBLIC_PORT."):
    includePanel&&!profile.domain?t("Für HTTPS die Domain im Zugriffsprofil speichern.","Save the domain in the access profile to use HTTPS."):
    !includePanel&&!gamePorts.length?t("Wähle mindestens einen Spielport.","Select at least one game port."):
    gamePorts.length>48?t("Wähle höchstens 48 Spielport-/Protokollpaare.","Select up to 48 game port and protocol pairs."):"";
  async function generate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(blocked||busy)return;
    const field=event.currentTarget.elements.namedItem("password") as HTMLInputElement;
    if(!field.value)return;
    const confirmed=await confirmDialog({
      tone:"warning",title:t("Tunnelpakete erstellen?","Generate tunnel packages?"),
      message:includePanel?t("Nach dem Start auf beiden Hosts wird die Panel-Anmeldung unter der gespeicherten HTTPS-Domain erreichbar. Ausgewählte Spielports werden am VPS veröffentlicht.","Starting both packages exposes the panel sign-in at the saved HTTPS domain and publishes the selected game ports on the VPS."):
        t("Nach dem Start auf beiden Hosts sind die ausgewählten Spielports über den VPS erreichbar.","Starting both packages makes the selected game ports reachable through the VPS."),
      confirmLabel:t("Pakete erstellen","Generate packages"),cancelLabel:t("Abbrechen","Cancel")
    });
    if(!confirmed)return;
    setBusy(true);setError("");setDownload(undefined);
    try{
      const result=await api(endpoint,{password:field.value,...(node?{slot,vps:address.trim()}:{includePanel}),ports:gamePorts.map(port=>port.id)});
      setDownload({vps:archiveUrl(result.vps),home:archiveUrl(result.home),opensPanel:includePanel,ports:gamePorts});
    }catch(error){setError(errorText(error));}
    finally{field.value="";setBusy(false);}
  }
  return <div className="wizard-box">
    <h3>{t("VPS-Tunnel bereitstellen","Deploy VPS tunnel")}</h3>
    {!node&&<NetworkMap path={path==="vps-panel"?"vps-panel":"cgnat"} https={includePanel} games={gamePorts.length>0}/>}
    <p>{node?t("Nur Spielports für den verbundenen Host. Beide Rechner benötigen Linux und Docker Compose. Pro Host einen eigenen Platz und freie Spielports wählen. Die Adresse muss direkt zum VPS führen.",
      "Game ports for the paired host only. Both computers need Linux and Docker Compose. Choose a unique slot and unused ports per host. The address must point directly to the VPS."):
      t("Der VPS nimmt Verbindungen entgegen. Das Panel und die Spiele bleiben auf dem Heimserver, der den verschlüsselten Tunnel von innen aufbaut. Beide Hosts benötigen Linux und Docker Compose.","The VPS accepts inbound connections. The panel and games stay on the home server, which opens the encrypted tunnel outbound. Both hosts need Linux and Docker Compose.")}</p>
    {profile?.vps&&<p translate="no">{profile.vps}{profile.domain&&` · https://${profile.domain}`}{setup?.panelPort&&` · Panel ${setup.panelPort}/TCP`}</p>}
    {error&&<p role="alert">{error}</p>}
    {setup&&profile?.vps&&<form onSubmit={event=>void generate(event)}>
      <fieldset disabled={busy} className="vps-tunnel-form">
        {node&&<>
          <label>{t("VPS-Adresse ohne Port","VPS address without port")}<input required value={address} onChange={e=>{setAddress(e.target.value);setDownload(undefined);}}/></label>
          <label>{t("Tunnelplatz auf dem VPS","VPS tunnel slot")}<select value={slot} onChange={e=>{setSlot(+e.target.value);setDownload(undefined);}}>
            {Array.from({length:16},(_,i)=><option key={i} value={i+1}>{i+1} · {7101+i}/TCP</option>)}
          </select></label>
        </>}
        {path==="cgnat"&&<label className="resource-check"><Switch help={["Erlaubt Zugriff auf das Panel über die VPS-Adresse.","Makes the panel accessible via the VPS address."]} checked={includePanel} onChange={event=>{showPanel(event.target.checked);setDownload(undefined);}}/>
          {t("Zusätzlich das Panel über HTTPS veröffentlichen","Also publish the panel over HTTPS")}</label>}
        <fieldset className="vps-port-choices">
          <legend>{t("Spielports veröffentlichen","Publish game ports")}</legend>
          {setup.ports.length===0&&<p>{t("Sobald ein Server eingerichtet ist, kannst du seine Spielports hier auswählen.","Set up a game server to select its ports here.")}</p>}
          {setup.ports.map(port=><label key={port.id}>
            <Switch help={["Leitet diesen Spielport über den Tunnel weiter.","Forwards this game port through the tunnel."]} checked={selected.includes(port.id)} onChange={event=>{
              const checked=event.target.checked;
              select(previous=>checked?[...previous,port.id]:previous.filter(id=>id!==port.id));
              setDownload(undefined);
            }}/>
            <span translate="no">{port.name} · {port.port}/{port.protocol.toUpperCase()}{port.purpose?` · ${port.purpose}`:""}</span>
          </label>)}
          <button type="button" className="quiet" onClick={()=>{select([]);setDownload(undefined);update(n=>n+1);}}>{t("Spielports aktualisieren","Refresh game ports")}</button>
        </fieldset>
        <label>{t("Admin-Passwort","Admin password")}<input type="password" name="password" required maxLength={256} autoComplete="current-password"/></label>
        <button disabled={!!blocked}>{busy?t("Pakete werden erstellt …","Generating packages …"):t("Tunnelpakete erstellen","Generate tunnel packages")}</button>
      </fieldset>
    </form>}
    {blocked&&<p role="status">{blocked}</p>}
    {download&&profile&&<div className="wizard-box">
      <h4>{t("Tunnel auf beiden Hosts starten","Start the tunnel on both hosts")}</h4>
      {node&&<p>{t("Die Tunnel laufen unabhängig von der Kopplung weiter. Beim Widerruf, Löschen oder Wechsel eines Spielports den Tunnel auf beiden Hosts stoppen oder neu einrichten.",
        "Tunnels keep running independently of pairing. Stop or replace both deployments when revoking access, deleting a server or changing a game port.")}</p>}
      <div className="row">
        <a href={download.vps} download="spielhafen-vps.tar.gz">{t("VPS-Paket herunterladen","Download VPS package")}</a>
        <a href={download.home} download="spielhafen-heimserver.tar.gz">{t("Heimserver-Paket herunterladen","Download home-server package")}</a>
      </div>
      <ol>
        <li>{t("Lade jedes Paket auf den bezeichneten Host und entpacke es dort in einen privaten Ordner. Stelle am VPS die unten genannten Freigaben ein.","Copy each package to its named host and extract it into a private directory. Allow the ports listed below at the VPS.")}</li>
        <li>{t("Führe in jedem entpackten Ordner aus:","Run the following command in each extracted directory:")} <code>docker compose up -d --force-recreate --remove-orphans</code></li>
        <li>{t("Prüfe auf beiden Hosts den Zustand mit","Check both hosts with")} <code>docker compose ps</code> {t("und öffne die Zieladresse im Browser oder Spielclient.","and open the destination in your browser or game client.")}</li>
      </ol>
      <p>{t("VPS-Freigaben","VPS inbound ports")} · <code>{node?7100+slot:setup?.controlPort}/TCP</code>{download.opensPanel&&<> · <code>80/TCP, 443/TCP</code></>}
        {download.ports.map(port=><span key={port.id}> · <code>{port.port}/{port.protocol.toUpperCase()}</code></span>)}</p>
      {download.opensPanel&&<p>{t("Setze den A-Eintrag der Domain auf die VPS-IPv4. Caddy beantragt das öffentliche Zertifikat beim Start.","Set the domain A record to the VPS IPv4 address. Caddy requests the public certificate on startup.")} <a href={`https://${profile.domain}`} target="_blank" rel="noreferrer">https://{profile.domain}</a></p>}
      {download.ports.length>0&&<p>{t("Spieladresse","Game address")} · <code>{node?address:profile.vps}</code> {t("mit dem jeweiligen Spielport.","with the selected game port.")}</p>}
      <p className="setting-note">{t("Die Pakete enthalten Anmeldedaten. Halte sie privat und erneuere beide gemeinsam vor Ablauf des Tunnel-Zertifikats nach einem Jahr. Zum Stoppen auf beiden Hosts docker compose down ausführen.","The packages contain credentials. Keep them private and replace both before the tunnel certificate expires after one year. To stop the tunnel, run docker compose down on both hosts.")}</p>
    </div>}
  </div>;
}
