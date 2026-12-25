import {useState} from "react";
import {DirectGamePanel} from "./direct-game.tsx";

type CodFact={label:string;value:string};
type CodProfile={
  id:string;title:string;description:string;kicker:string;intro:string;
  defaultName:string;notes:string[];image:string;experimental?:boolean;facts:CodFact[];
};
const profiles:CodProfile[]=[
  {
    id:"cod",title:"Call of Duty",
    description:"Zweiter Weltkrieg · 2003 · 16 Karten · 6 Spielmodi",
    image:"cod",
    kicker:"DEDICATED SERVER 1.5b · LINUX · OHNE API-KEY ODER TOKEN",
    intro:"Der Klassiker von 2003: Zweiter Weltkrieg mit 16 Karten und sechs Spielmodi. Der Linux-Dedicated-Server läuft ohne Steam-Konto, API-Key oder Token.",
    defaultName:"Mein Call-of-Duty-Server",
    facts:[{label:"Technik",value:"LinuxGSM-Serverpaket · Linux-Container · UDP 28960"},{label:"Download",value:"ca. 1,2 GB"},{label:"Speicher",value:"ca. 3 GiB"},{label:"Spieler",value:"bis 64"},{label:"Karten",value:"16 · 6 Spielmodi"}],
    notes:[
      "Das Serverpaket ist ein vollständiges Linux-Serverpaket (rund 1,2 GB Download), das ohne Anmeldung geladen und vor dem Entpacken per Prüfsumme geprüft wird.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty (2003) auf Steam oder als CD-Version und verbinden sich über die Konsole mit /connect IP:Port oder in der Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Waffenfreigaben, Passwörtern, Logging und Kartenrotation. Befehle wie status, map, kick oder quit gehen über den Terminal-Tab."
    ]
  },
  {
    id:"cod-uo",title:"Call of Duty: United Offensive",
    description:"Add-on · 2004 · Fahrzeuge & Artillerie · 27 Karten · 9 Spielmodi",
    image:"cod-uo",
    kicker:"DEDICATED SERVER 1.51b · LINUX · OHNE API-KEY ODER TOKEN",
    intro:"Das Add-on von 2004 erweitert Call of Duty um Fahrzeuge, Artillerie, Basen-Angriff, Beförderungen und neue Karten. Läuft als Linux-Dedicated-Server ohne Steam-Konto, API-Key oder Token.",
    defaultName:"Mein United-Offensive-Server",
    facts:[{label:"Technik",value:"LinuxGSM-Serverpaket · Linux-Container · UDP 28960"},{label:"Download",value:"ca. 2,1 GB"},{label:"Speicher",value:"ca. 5 GiB"},{label:"Spieler",value:"bis 64"},{label:"Karten",value:"27 · 9 Spielmodi"}],
    notes:[
      "Das Serverpaket ist ein vollständiges Linux-Serverpaket (rund 2,0 GB Download) mit der United-Offensive-Erweiterung und den Basis-Karten von Call of Duty.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty mit United Offensive und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: uo/server.cfg mit Startkarte, Spielmodus (u. a. Domination, CTF, Base Assault), Waffen- und Fahrzeugfreigaben, Abstimmungen, Passwörtern und Logging."
    ]
  },
  {
    id:"cod2",title:"Call of Duty 2",
    description:"Zweiter Weltkrieg · 2005 · 15 Karten · 5 Spielmodi",
    image:"cod2",
    kicker:"DEDICATED SERVER 1.3 · LINUX · OHNE API-KEY ODER TOKEN",
    intro:"Call of Duty 2 (2005) mit 15 Karten und fünf Spielmodi. Der Linux-Dedicated-Server läuft ohne Steam-Konto, API-Key oder Token.",
    defaultName:"Mein Call-of-Duty-2-Server",
    facts:[{label:"Technik",value:"LinuxGSM-Serverpaket · Linux-Container · UDP 28960"},{label:"Download",value:"ca. 3,6 GB"},{label:"Speicher",value:"ca. 8 GiB"},{label:"Spieler",value:"bis 64"},{label:"Karten",value:"15 · 5 Spielmodi"}],
    notes:[
      "Das Serverpaket ist ein vollständiges Linux-Serverpaket (rund 3,5 GB Download) mit allen Serverkarten und wird vor dem Entpacken per Prüfsumme geprüft.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty 2 (Steam) in Version 1.3 und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Limits für Team Deathmatch, Deathmatch und Search & Destroy, Passwörtern, Logging und Kartenrotation."
    ]
  },
  {
    id:"cod4x",title:"Call of Duty 4: Modern Warfare",
    description:"Moderner Krieg · 2007 · 21 Karten · 7 Spielmodi",
    image:"cod4x",
    kicker:"DEDICATED SERVER 21.2 · LINUX · DIREKTVERBINDUNG OHNE TOKEN",
    intro:"Modern Warfare von 2007 mit 21 Karten und sieben Spielmodi. Der Linux-Dedicated-Server basiert auf der CoD4x-Serversoftware 21.2 und läuft ohne Steam-Konto, API-Key oder Token; nur für die öffentliche Serverliste ist ein optionaler Master-Token nötig.",
    defaultName:"Mein Call-of-Duty-4-Server",
    facts:[{label:"Technik",value:"CoD4x-Serversoftware 21.2 · Linux-Container · UDP 28960"},{label:"Download",value:"ca. 3,1 GB"},{label:"Speicher",value:"ca. 7 GiB"},{label:"Spieler",value:"bis 64"},{label:"Karten",value:"21 · 7 Spielmodi"}],
    notes:[
      "Das Serverpaket ist ein vollständiges Linux-Serverpaket (rund 2,9 GB Download) mit allen Karten und der nötigen Laufzeit; die Prüfsumme wird vor dem Entpacken geprüft.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty 4: Modern Warfare (Steam) und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Hardcore, Spectator, Limits, Passwörtern und Logging. Der optionale Eintrag sv_authtoken ist standardmäßig leer (der Masterserver-Hinweis im Log ist normal)."
    ]
  },
  {
    id:"cod-waw",title:"Call of Duty: World at War",
    description:"Pazifik & Ostfront · 2008 · 23 Karten · 10 Spielmodi",
    image:"cod-waw",
    kicker:"DEDICATED SERVER 1.7 · LINUX · OHNE API-KEY ODER TOKEN",
    intro:"World at War (2008) mit 23 Karten und zehn Spielmodi. Der Linux-Dedicated-Server läuft ohne Steam-Konto, API-Key oder Token.",
    defaultName:"Mein World-at-War-Server",
    facts:[{label:"Technik",value:"LinuxGSM-Serverpaket · Linux-Container · UDP 28960"},{label:"Download",value:"ca. 6,5 GB"},{label:"Speicher",value:"ca. 14 GiB"},{label:"Spieler",value:"bis 64"},{label:"Karten",value:"23 · 10 Spielmodi"}],
    notes:[
      "Das Serverpaket ist ein vollständiges Linux-Serverpaket (rund 6,2 GB Download) mit allen Serverkarten und den nötigen 32-Bit-Bibliotheken; die Prüfsumme wird vor dem Entpacken geprüft.",
      "Der Server nutzt UDP 28960. Mitspieler brauchen Call of Duty: World at War (Steam) und verbinden sich über /connect IP:Port oder die Serverliste.",
      "Konfiguration: main/server.cfg mit Startkarte, Spielmodus, Sprachchat, Hardcore-/Spectator-Optionen, Fast-Download, Passwörtern, Logging und Kartenrotation."
    ]
  },
  {
    id:"cod-bo3",title:"Call of Duty: Black Ops III",
    description:"Ego-Shooter · 2015 · Experimentell · Steam-Download über Wine",
    image:"cod-bo3",experimental:true,
    kicker:"EXPERIMENTELL · STEAMCMD · WINE · OFFIZIELLER UNRANKED DEDICATED SERVER",
    intro:"Der offizielle Unranked Dedicated Server von Black Ops III (2015) als Windows-Programm unter Wine. Kein API-Key und kein Spielkonto nötig; der Download kommt anonym über SteamCMD.",
    defaultName:"Mein Black-Ops-3-Server",
    facts:[{label:"Technik",value:"SteamCMD-App 545990 · Wine64-Container · UDP 27017"},{label:"Download",value:"ca. 3,9 GB"},{label:"Speicher",value:"ca. 10 GiB inkl. Wine"},{label:"Spieler",value:"bis 18"},{label:"Karten",value:"MP-Rotation (Playlist)"}],
    notes:[
      "Experimentell: Der Server startet unter Wine, bindet UDP 27017 und erstellt eine Steam-Lobby. Ein echter Spielbeitritt mit einem Black-Ops-3-Client und die Remote-Konsole wurden aber noch nicht bestätigt; im Leerlauf beansprucht er spürbar CPU und rund 1 GiB RAM.",
      "Konfiguration: panel/server.conf mit Servername, Beschreibung, Passwörtern, Playlist-Nummer, Mod-ID (usermaps) und Logdatei. Kartenrotation und Spielmodi stehen in UnrankedServer/machinecfg/playlists.info und lassen sich bei gestopptem Server im Dateimanager bearbeiten.",
      "Der Server nutzt UDP 27017. Mitspieler benötigen Call of Duty: Black Ops III (Steam) und verbinden sich über den Serverbrowser bzw. die Direktverbindung. Updates laufen über den Steam-Build der App 545990."
    ]
  }
];

export function CallOfDutyPanel({locked,run,onNavigate}:{locked:boolean;run:(fn:()=>Promise<void>)=>Promise<void>;onNavigate?:(page:string)=>void}){
  const [selected,choose]=useState<CodProfile|null>(null);
  if(selected)return <>
    <div className="row"><button className="quiet" onClick={()=>choose(null)}>← Zurück zur Titelauswahl</button></div>
    <DirectGamePanel key={selected.id} id={selected.id} title={selected.title} kicker={selected.kicker} intro={selected.intro}
      notes={selected.notes} facts={selected.facts} defaultName={selected.defaultName} locked={locked} run={run} onNavigate={onNavigate}/>
  </>;
  return <>
    <small>DEDICATED SERVER · OHNE API-KEY, TOKEN ODER SPIELKONTO</small>
    <h1>Call of Duty</h1>
    <p>Sechs Call-of-Duty-Titel mit eigenem Dedicated Server als gemeinsames Paket: fünf Klassiker von 2003 bis 2008 unter Linux und Black Ops III (2015) experimentell über SteamCMD und Wine. Wähle deinen Titel:</p>
    <div className="cards games">{profiles.map(profile=><article key={profile.id}>
      <button type="button" className="game-card-main" disabled={locked} onClick={()=>choose(profile)}>
        <div className="cover brand"><img loading="lazy" src={"/brands/"+profile.image} alt=""/>{profile.experimental&&<b>Experimentell</b>}</div>
        <h3>{profile.title}</h3><p>{profile.description}</p>
      </button>
      <dl className="cod-facts">{profile.facts.map(fact=><div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
      <footer><button disabled={locked} onClick={()=>choose(profile)}>Weiter →</button></footer>
    </article>)}</div>
  </>;
}
