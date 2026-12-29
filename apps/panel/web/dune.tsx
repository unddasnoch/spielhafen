import {useEffect,useState} from "react";
import {api} from "./main.tsx";
import {english} from "./language.ts";

type Host={windows:boolean;edition?:string;ram?:number;hyperV?:boolean};
const text=(de:string,en:string)=>english?en:de;
const storage="spielhafen.dune.setup";
export function DuneSetup(){
  const [host,setHost]=useState<Host>(),[failed,fail]=useState(false);
  const [name,rename]=useState(()=>localStorage.getItem(storage+".name")??"Arrakis");
  const [done,mark]=useState(()=>localStorage.getItem(storage+".steps")??"00000");
  const check=()=>{fail(false);setHost(undefined);api("dune-host").then(setHost).catch(()=>fail(true));};
  useEffect(check,[]);
  const steps=[
    text("Windows Pro, Virtualisierung im BIOS, Hyper-V, AVX2 und mindestens 20 GB RAM prüfen. Mehr Karten brauchen mehr Speicher.",
      "Check Windows Pro, BIOS virtualization, Hyper-V, AVX2 and at least 20 GB RAM. More maps require more memory."),
    <>{text("In Steam „Dune: Awakening Self-Hosted Server“ installieren. Den Token nur im Funcom-Werkzeug eingeben. ",
      "Install “Dune: Awakening Self-Hosted Server” in Steam. Enter the token only in Funcom’s tool. ")}
      <a href="https://account.duneawakening.com/" target="_blank" rel="noreferrer">{text("Token erstellen","Create token")} ↗</a></>,
    text(`Im Steam-Installationsordner battlegroup.bat als Administrator starten. „initial-setup“ wählen, Netzwerk und Ressourcen festlegen. Namen „${name}“ im Werkzeug übernehmen.`,
      `Run battlegroup.bat as administrator from the Steam installation folder. Select “initial-setup”, configure networking and resources. Use “${name}” in the tool.`),
    text("Unter VM Commands das Standardpasswort ändern und den SSH-Schlüssel erneuern. Für externe Spieler die Standardports UDP 7777–7810 und TCP 31982 zur VM weiterleiten. Bei Änderungen an Port oder IGWPort anpassen.",
      "In VM Commands change the default password and rotate the SSH key. For external players forward UDP 7777–7810 and TCP 31982 to the VM. Adjust if Port or IGWPort changes."),
    text("VM und Battlegroup starten. Unter Status die Server prüfen und im Spiel unter Experimental beitreten. Vor Änderungen die Battlegroup sichern. Gemeinsame Einstellungen: File Browser → UserSettings. Einzelne Karten im Funcom-Werkzeug bearbeiten.",
      "Start the VM and battlegroup. Check Status and join via Experimental in the game. Back up the battlegroup before editing. Shared settings: File Browser → UserSettings. Edit individual maps in Funcom’s tool.")
  ];
  return <><h1>Dune: Awakening</h1><section>
    <p>{text("Diese Checkliste bleibt in diesem Browser. Installation, Start und Updates erfolgen im Windows-Werkzeug von Funcom außerhalb des Panels.",
      "This checklist stays in this browser. Install, start and update in Funcom’s Windows tool outside the panel.")}</p>
    <label>{text("Servername für die Einrichtung","Server name for setup")}<input value={name} maxLength={60} onChange={e=>{rename(e.target.value);localStorage.setItem(storage+".name",e.target.value);}}/></label>
    <p role="status">{text("Panel-Rechner","Panel host")}: {failed?text("Manuell prüfen","Check manually"):!host?"…":!host.windows?
      text("Für die Einrichtung einen Windows-Rechner verwenden.","Use a Windows machine for setup."):
      `${host.edition} · ${host.ram} GiB RAM · Hyper-V: ${host.hyperV?"✓":text("nicht erkannt","not detected")}`}</p>
    <button className="quiet" onClick={check}>{text("Erneut prüfen","Check again")}</button>
    <h2>{text("Deine Schritte","Your steps")} · {done.split("1").length-1}/{steps.length}</h2>
    {steps.map((step,i)=><p key={i}><input type="checkbox" aria-label={`${text("Schritt","Step")} ${i+1}`} checked={done[i]==="1"} onChange={e=>{
      const next=done.slice(0,i)+(e.target.checked?"1":"0")+done.slice(i+1);
      mark(next);localStorage.setItem(storage+".steps",next);
    }}/> {i+1}. {step}</p>)}
    <a target="_blank" rel="noreferrer" href="https://duneawakening.com/self-hosted-servers/">{text("Anleitung von Funcom","Funcom guide")} ↗</a>
  </section></>;
}
