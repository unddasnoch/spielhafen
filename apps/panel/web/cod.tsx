import {useState} from "react";
import {DirectGamePanel} from "./direct-game.tsx";

type CodProfile={
  id:string;title:string;short:string;description:string;kicker:string;intro:string;
  defaultName:string;notes:string[];image:string;
};
const profiles:CodProfile[]=[
  {
    id:"cod",title:"Call of Duty (2003)",short:"Call of Duty 1 · 1.5b",
    description:"Der Klassiker von 2003 · 16 Karten · Deathmatch, Team Deathmatch, Search & Destroy, Retrieval, Behind Enemy Lines, Headquarters",
    image:"cod",
    kicker:"DEDICATED SERVER 1.5b · LINUX · OHNE API-KEY, TOKEN ODER SPIELKONTO",
    intro:"Der klassische Call-of-Duty-Dedicated-Server (Version 1.5b) als Linux-Serverpaket. Für den Betrieb sind kein Steam-Konto, kein API-Key und kein Token nötig.",
    defaultName:"Mein Call-of-Duty-Server",
    notes:[
      "Das Serverpaket ist ein LinuxGSM-Server-Vollpaket (rund 1,2 GB Download). Die Prüfsumme wird vor dem Entpacken geprüft; der Download läuft ohne Anmeldung.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty (2003) auf Steam oder als CD-Version und verbinden sich über die Konsole mit /connect IP:Port oder in der Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Waffenfreigaben, Passwörtern, Logging und Kartenrotation. Befehle wie status, map, kick oder quit gehen über den Terminal-Tab."
    ]
  },
  {
    id:"cod-uo",title:"Call of Duty: United Offensive",short:"United Offensive · 1.51b",
    description:"Das große Add-on · Fahrzeuge, Artillerie, Basen-Angriff · 27 Karten · 9 Spielmodi",
    image:"cod-uo",
    kicker:"DEDICATED SERVER 1.51b · LINUX · OHNE API-KEY, TOKEN ODER SPIELKONTO",
    intro:"Call of Duty: United Offensive bringt Fahrzeuge, Artillerie, Basen-Angriff, Beförderungen und neue Karten in den Mehrspielermodus. Der Linux-Dedicated-Server läuft ohne Steam-Konto, API-Key oder Token.",
    defaultName:"Mein Call-of-Duty-UO-Server",
    notes:[
      "Das Serverpaket ist ein LinuxGSM-Server-Vollpaket (rund 2,0 GB Download) und enthält die United-Offensive-Erweiterung sowie die Basis-Karten von Call of Duty.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty mit United Offensive und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: uo/server.cfg mit Startkarte, Spielmodus (u. a. Domination, CTF, Base Assault), Waffen- und Fahrzeugfreigaben, Abstimmungen, Passwörtern und Logging."
    ]
  },
  {
    id:"cod2",title:"Call of Duty 2",short:"Call of Duty 2 · 1.3",
    description:"Der Zweite-Weltkriegsklassiker von 2005 · 15 Karten · Deathmatch, Team Deathmatch, Search & Destroy, CTF, Headquarters",
    image:"cod2",
    kicker:"DEDICATED SERVER 1.3 · LINUX · OHNE API-KEY, TOKEN ODER SPIELKONTO",
    intro:"Der offizielle Linux-Dedicated-Server von Call of Duty 2 (Version 1.3). Kein Steam-Konto, kein API-Key und kein Token erforderlich.",
    defaultName:"Mein Call-of-Duty-2-Server",
    notes:[
      "Das Serverpaket ist ein LinuxGSM-Server-Vollpaket (rund 3,5 GB Download) mit den vollständigen Serverkarten; es wird vor dem Entpacken per MD5 geprüft.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty 2 (Steam) in Version 1.3 und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Limits für Team Deathmatch, Deathmatch und Search & Destroy, Passwörtern, Logging und Kartenrotation."
    ]
  },
  {
    id:"cod4x",title:"Call of Duty 4: Modern Warfare (CoD4x)",short:"Call of Duty 4 · CoD4x 21.2",
    description:"Modern Warfare mit der CoD4x-Community-Serversoftware 21.2 · 21 Karten · 7 Spielmodi · optionaler Master-Token",
    image:"cod4x",
    kicker:"COD4X 21.2 · LINUX · DIREKTVERBINDUNG OHNE TOKEN · MASTER-TOKEN OPTIONAL",
    intro:"Call of Duty 4: Modern Warfare läuft als CoD4x-Dedicated-Server (Version 21.2). Direktverbindungen und LAN funktionieren ohne Token; nur für die öffentliche Serverliste ist ein optionaler CoD4x-Master-Token nötig.",
    defaultName:"Mein CoD4x-Server",
    notes:[
      "Das Serverpaket ist das LinuxGSM-CoD4x-Paket (rund 2,9 GB Download) mit den vollständigen Karten und der CoD4x-Laufzeit; die Prüfsumme wird vor dem Entpacken geprüft.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty 4: Modern Warfare (Steam) und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus (war = Team Deathmatch), Hardcore, Spectator, Limits, Passwörtern und Logging. Der Eintrag sv_authtoken ist optional und leer standardmäßig deaktiviert (Masterserver-Hinweis im Log ist normal)."
    ]
  },
  {
    id:"cod-waw",title:"Call of Duty: World at War",short:"World at War · 1.7",
    description:"Pazifik- und Ostfront-Szenario von 2008 · 23 Karten · 10 Spielmodi · Koop-Karten als Maps nutzbar",
    image:"cod-waw",
    kicker:"DEDICATED SERVER 1.7 · LINUX · OHNE API-KEY, TOKEN ODER SPIELKONTO",
    intro:"Der offizielle Linux-Dedicated-Server von Call of Duty: World at War (Version 1.7). Kein Steam-Konto, kein API-Key und kein Token erforderlich.",
    defaultName:"Mein World-at-War-Server",
    notes:[
      "Das Serverpaket ist ein LinuxGSM-Server-Vollpaket (rund 6,2 GB Download) mit den vollständigen Serverkarten und benötigten 32-Bit-Bibliotheken; die Prüfsumme wird vor dem Entpacken geprüft.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty: World at War (Steam) und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Sprachchat, Hardcore-/Spectator-Optionen, Fast-Download, Passwörtern, Logging und Kartenrotation."
    ]
  }
];

export function CallOfDutyPanel({locked,run,onNavigate}:{locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const [selected,choose]=useState<CodProfile|null>(null);
  if(selected)return <>
    <div className="row"><button className="quiet" onClick={()=>choose(null)}>← Zurück zur Titelauswahl</button></div>
    <DirectGamePanel key={selected.id} id={selected.id} title={selected.title} kicker={selected.kicker} intro={selected.intro}
      notes={selected.notes} defaultName={selected.defaultName} locked={locked} run={run} onNavigate={onNavigate}/>
  </>;
  return <>
    <small>DEDICATED SERVER · LINUX · OHNE API-KEY, TOKEN ODER SPIELKONTO</small>
    <h1>Call of Duty</h1>
    <p>Klassische Call-of-Duty-Titel mit eigenem Dedicated Server als gemeinsames Paket. Die Serverdateien sind vollständige Linux-Serverpakete, die ohne Steam-Anmeldung geladen und per Prüfsumme geprüft werden. Wähle deinen Titel:</p>
    <div className="cards games">{profiles.map(profile=><article key={profile.id}>
      <button type="button" className="game-card-main" disabled={locked} onClick={()=>choose(profile)}>
        <div className="cover brand"><img loading="lazy" src={"/brands/"+profile.image} alt=""/></div>
        <h3>{profile.title}</h3><p>{profile.description}</p>
      </button>
      <footer><button disabled={locked} onClick={()=>choose(profile)}>Weiter →</button></footer>
    </article>)}</div>
  </>;
}
