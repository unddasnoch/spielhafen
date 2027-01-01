/** @jsxImportSource react */
import {useEffect,useState,type ReactNode} from "react";
import {setup,login,type SetupState,type SetupInput} from "./client.ts";
import {Network} from "./catalog.tsx";

export function Welcome({en,children,refresh}:{en:boolean;children:ReactNode;refresh:()=>void}){
 const t=(de:string,eng:string)=>en?eng:de;
 const [state,set]=useState<SetupState>(),[busy,wait]=useState(false),[error,say]=useState("");
 const [online,connect]=useState(navigator.onLine);
 const csrf=()=>sessionStorage.getItem("panel-csrf")??"";
 useEffect(()=>{
  let active=true;
  setup({operation:"status"},csrf()).then(v=>{if(active)set(v)}).catch(()=>{if(active)set({step:5})});
  const update=()=>connect(navigator.onLine);
  window.addEventListener("online",update);window.addEventListener("offline",update);
  return()=>{active=false;window.removeEventListener("online",update);window.removeEventListener("offline",update)}
 },[]);
 if(!state)return <p role="status">{t("Lade Zugang …","Loading access…")}</p>;
 if(state.step===5)return <>{children}</>;
 const {step,mode,free,cpus}=state;
 const steps=[t("Konto","Account"),t("Modus","Mode"),t("Einrichtung","Setup"),t("Systemprüfung","System check"),t("Abschluss","Finish")];
 const modes:Record<string,string>={
 standard:t("Standard · direkt auf diesem Rechner oder im Heimnetz. Kein externer Dienst nötig.","Standard · on this computer or LAN. No external service needed."),
 vpn:t("Privates VPN · alle Mitspieler benötigen eine VPN-App und eine Einladung.","Private VPN · each player needs a VPN app and invitation."),
 tunnel:t("Öffentlicher Tunnel · playit.gg benötigt Internet, Agent und Kontofreigabe.","Public tunnel · playit.gg needs internet, an agent and account approval."),
 vps:t("Eigener VPS · benötigt einen erreichbaren Server und einen gesicherten Rückkanal.","Your VPS · requires a reachable server and secure return connection."),
 fleet:t("Fleet · weitere Hosts später über ein vertrauenswürdiges Netz koppeln.","Fleet · pair additional hosts later over a trusted network.")
 };
 async function run(body:SetupInput){
  wait(true);say("");
  try{
   const next=await setup(body,csrf());
   if(body.operation==="claim"){
    const auth=await login({login:body.login!,password:body.password!});
    if(!auth.csrf)throw Error();
    sessionStorage.setItem("panel-csrf",auth.csrf);refresh();return
   }
   if(body.operation==="finish"){location.hash="catalog";refresh()}
   set(next)
  }catch{
   say(step===0?t("Code und Kontodaten prüfen. Bei abgelaufenem Code die Datei erneut öffnen. Falls das Konto bereits angelegt wurde, Seite neu laden und anmelden.","Check the code and credentials. Reopen the file if expired. If the account exists, reload and sign in."):t("Prüfung blockiert. Docker, freien Speicher (mindestens 64 MiB), lokale Verbindung und Anmeldung prüfen. Danach erneut versuchen.","Check blocked. Check Docker, free space (at least 64 MiB), local connectivity and sign-in, then retry."))
  }finally{wait(false)}
 }
 return <form className="surface welcome wizard" key={step} onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  if(step===0){e.currentTarget.reset();void run({operation:"claim",login:String(f.get("user")),password:String(f.get("password")),code:String(f.get("setupCode")).trim()})}
  else if(step===1)void run({operation:"mode",mode:String(f.get("mode"))});
  else if(step===2)void run({operation:"configure",goal:String(f.get("goal"))});
  else void run({operation:step===3?"test":"finish"})
 }}>
 <small>SPIELHAFEN · {step+1} / 5</small>
 <progress max={5} value={step+1} aria-label={steps[step]}/>
 <h2>{step===0?t("Willkommen im Hafen","Welcome to your harbor"):steps[step]}</h2>
 <fieldset disabled={busy}>
 {step===0&&<>
 <p>{t("Erstelle dein lokales Eigentümerkonto. Öffne im privaten Datenordner des Panels die Datei setup-code.txt. Der Code gilt zehn Minuten. Nach Ablauf diese Seite neu laden und die Datei erneut öffnen.","Create your local owner account. Open setup-code.txt in the private panel data folder. The code lasts ten minutes. After expiry reload this page and reopen the file.")}</p>
 <label>{t("Einrichtungscode","Setup code")}<input name="setupCode" required type="password" autoComplete="one-time-code"/></label>
 <label>{t("Benutzername · 3–48 Zeichen, mit Buchstabe oder Zahl beginnen","Username · 3–48 characters, start with a letter or digit")}<input name="user" required minLength={3} maxLength={48} autoComplete="username"/></label>
 <label>{t("Passwort · mindestens 12 Zeichen","Password · at least 12 characters")}<input name="password" type="password" required minLength={12} maxLength={1024} autoComplete="new-password"/></label></>}
 {step===1&&<>
 <p>{cpus} CPU · {free} MiB {t("frei. Für einen ersten Server empfehlen wir Standard. Das spart zusätzliche Dienste.","free. We recommend Standard for a first server to avoid extra services.")}</p>
 {Object.entries(modes).map(([id,label])=><label key={id}><input type="radio" name="mode" value={id} defaultChecked={mode===id}/>{label}</label>)}</>}
 {step===2&&<>
 <p>{modes[mode!]}</p>
 <label>{t("Wer soll spielen?","Who will play?")}<select name="goal" defaultValue={state.goal}>
 <option value="local">{t("Nur ich auf diesem Rechner","Just me on this computer")}</option>
 <option value="lan">{t("Mein Heimnetz","My home network")}</option>
 <option value="friends">{t("Auch Freunde außerhalb","Friends outside my network too")}</option></select></label>
 <Network en={en} relay={mode==="tunnel"}/>
 <p>{t("Allein: nur dieser Rechner. Zu Hause: Standard im Heimnetz. Für Freunde ohne Routerzugriff: privates VPN oder Tunnel prüfen.","Solo: this computer only. At home: Standard on your LAN. For friends without router access, consider a private VPN or tunnel.")}</p>
 <p>{t("Wir merken uns deinen Wunsch. Das Panel bleibt getrennt geschützt. Keine Ports, Konten oder Tunnel werden freigeschaltet.","We save your preference. Panel access stays separate. No ports, accounts or tunnels are activated.")}</p></>}
 {step>=3&&<>
 <p>{cpus} CPU · {free} MiB {t("frei","free")}</p>
 <p>{step===3?t("Wir prüfen Docker und Speicher und verbinden uns mit einem kurzlebigen TCP-Testserver im Panel. Kein Spiel-Download.","We check Docker and storage and connect to a temporary TCP test server inside the panel. No game download."):t("✓ Lokaler Testserver erreichbar. Docker und Speicher geprüft.","✓ Local test server reached. Docker and storage checked.")}</p>
 <p>{state.goal==="friends"?t("Für externe Freunde später nur Spielports am Router freigeben oder einen Tunnel einrichten.","For remote friends, forward only game ports later or configure a tunnel."):state.goal==="lan"?t("Im Heimnetz genügt die lokale Spieladresse.","On your LAN use the local game address."):t("Für dich allein genügt die Loopback-Adresse.","For solo testing use the loopback address.")}</p>
 {mode!=="standard"&&<p>{t("Später: ","Later: ")}{modes[mode!]}</p>}</>}
 {step>0&&(!online||(free??0)<4096||(cpus??0)<2)&&<p className="warning">{!online?t("Offline: Lokale Tests funktionieren. Downloads und externe Dienste warten.","Offline: Local checks work. Downloads and external services can wait."):t("Wenig Ressourcen: Vor dem Download Spielanforderungen prüfen.","Limited resources: check game requirements before downloading.")}</p>}
 {error&&<p role="alert">{error}</p>}
 <div className="tools">{step>1&&<button type="button" onClick={()=>void run({operation:"back"})}>{t("Zurück","Back")}</button>}
 <button className="primary">{step===4?t("Zum Katalog","Open catalog"):step===3?t("Testserver prüfen","Check test server"):t("Weiter","Continue")}</button></div>
 </fieldset></form>
}
