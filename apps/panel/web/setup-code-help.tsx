/** @jsxImportSource react */
import {useRef,useState} from "react";
import {createPortal} from "react-dom";
import {ActionBar,StatusBox} from "./ui.tsx";
import "./setup-code-help.css";

function Command({label,value,en}:{label:string;value:string;en:boolean}){
  const field=useRef<HTMLElement>(null);
  const [state,set]=useState<"idle"|"copied"|"manual">("idle");
  async function copy(){
    try{
      await navigator.clipboard.writeText(value);
      set("copied");
    }catch{
      if(field.current)window.getSelection()?.selectAllChildren(field.current);
      set("manual");
    }
  }
  return <div className="code-command">
    {label&&<p>{label}</p>}
    <div><code ref={field}>{value}</code>
      <button className="quiet" type="button" onClick={copy} aria-live="polite">
        {state==="copied"?(en?"✓ Copied":"✓ Kopiert"):(en?"Copy command":"Befehl kopieren")}
      </button>
    </div>
    {state==="manual"&&<small role="status">{en?"Selected. Press Ctrl+C or ⌘C, or choose Copy.":"Markiert. Drücke Strg+C oder ⌘C oder wähle „Kopieren“."}</small>}
  </div>;
}

function TerminalHelp({en,index}:{en:boolean;index:number}){
  const t=(de:string,eng:string)=>en?eng:de;
  const label=[
    t("Alternativ: Öffne im Panel-Container „Exec“ und füge diesen Befehl ein.","Alternatively, open “Exec” in the panel container and paste this command."),
    t("Alternativ: Öffne die Konsole des Panel-Containers und füge diesen Befehl ein.","Alternatively, open the panel container’s console and paste this command."),
    t("Alternativ: Öffne ein Terminal im Installationsordner und füge diesen Befehl ein.","Alternatively, open a terminal in the installation folder and paste this command.")
  ][index];
  return <Command en={en} label={label} value={index===2
    ? `node -p "'Code: '+require('fs').readFileSync('data/SETUP-CODE.txt','utf8').split('\\n')[1].trim().slice(-16)"`
    : "sed -n '2s/^.*: /Code: /p' /data/SETUP-CODE.txt"}/>;
}

export function SetupCodeHelp({en,expired}:{en:boolean;expired:boolean}){
  const t=(de:string,eng:string)=>en?eng:de;
  const dialog=useRef<HTMLDialogElement>(null);
  const [index,select]=useState(()=>/Windows/i.test(navigator.userAgent)&&["localhost","127.0.0.1","[::1]"].includes(location.hostname)?0:4);
  const file="SETUP-CODE.txt";
  const title=t("Wo finde ich den Code?","Where do I find the code?");
  const windows=/Windows/i.test(navigator.userAgent);
  const port=Number(location.port||(location.protocol==="https:"?443:80));
  const cmd=`for /f %i in ('docker ps --format "{{.Names}} {{.Ports}}" ^| findstr /L /C:":${port}->3000/tcp"') do @docker exec %i sed -n "2s/^.*: /Code: /p" /data/SETUP-CODE.txt`;
  const desktop=index===0&&windows;
  const paths=[
    {name:"Docker Desktop",trail:["Containers","Files","data"],steps:[
      t("Öffne Docker Desktop und klicke links auf „Containers“.","Open Docker Desktop and choose “Containers” on the left."),
      t("Klappe das Projekt auf und klicke auf den laufenden Panel-Container. Sein Name enthält meist „panel“.","Expand the project and open the running panel container. Its name usually includes “panel”."),
      t("Öffne „Files“, dann den Ordner „data“. Öffne SETUP-CODE.txt per Rechtsklick → „View file“ oder „Edit file“. Du musst nichts speichern.","Select “Files”, expand the “data” folder and right-click SETUP-CODE.txt. Choose “View file” or “Edit file”. No need to save changes.")
    ]},
    {name:"Unraid",trail:["Docker","Spielhafen","Edit","/data"],steps:[
      t("Öffne in Unraid „Docker“, klicke auf das Spielhafen-Symbol und wähle „Edit“. Auf anderen NAS öffnest du die Container-Einstellungen.","In Unraid, open “Docker”, click the Spielhafen icon and choose “Edit”. On other NAS devices, open the container settings."),
      t("Suche den Eintrag mit dem Container-Pfad /data. Merke dir den daneben angezeigten Ordner auf dem NAS. Ändere nichts.","Find the mapping for the container path /data. Note the corresponding folder on your NAS. Leave the settings unchanged."),
      t("Öffne diesen Ordner im Dateimanager des NAS und lies SETUP-CODE.txt. Ist es ein Docker-Volume, nutze die Dateiansicht des Containers unter /data.","Open that folder in the NAS file manager and read SETUP-CODE.txt. For a Docker volume, use the container file browser under /data.")
    ]},
    {name:t("Direkt installiert","Local folder"),trail:["Spielhafen","data"],steps:[
      t("Öffne auf dem Rechner, auf dem Spielhafen läuft, den Explorer oder Dateimanager.","Open the file manager on the computer running Spielhafen."),
      t("Öffne den Installationsordner und darin „data“. Falls du einen eigenen Datenordner gewählt hast, öffne stattdessen diesen.","Open the installation folder, then “data”. If you chose a custom data folder, open that folder instead."),
      t("Öffne SETUP-CODE.txt mit einem Texteditor.","Open SETUP-CODE.txt in a text editor.")
    ]},
    {name:t("Installationslink","Setup link"),trail:[t("Installation","Installation"),"Spielhafen"],steps:[
      t("Falls du bei der Installation einen persönlichen Einrichtungslink erhalten hast, öffne ihn im Browser.","If the installer gave you a personal setup link, open it in your browser."),
      t("Spielhafen übernimmt den Code automatisch und prüft ihn. Warte auf „Code geprüft“.","Spielhafen fills in and checks the code automatically. Wait for “Code verified”."),
      t("Bleibt das Feld leer oder wurde der Code erneuert? Wähle oben den Weg für deine Installation und öffne die aktuelle Datei.","If the field stays empty or the code was replaced, choose your installation method above and open the current file.")
    ]},
    {name:"Debian / Ubuntu",trail:["Docker Compose","panel","/data"],steps:[
      t("Öffne auf dem Server ein Terminal oder verbinde dich per SSH.","Open a terminal on the server or connect via SSH."),
      t("Wechsle in den Spielhafen-Ordner mit docker-compose.yml.","Go to the Spielhafen folder containing docker-compose.yml."),
      t("Führe den folgenden Befehl mit Docker-Berechtigung aus. Er zeigt nur den Code.","Run this command with Docker access. It prints only the code.")
    ]},
    {name:"CasaOS",trail:["CasaOS","Spielhafen","Volumes","/data"],steps:[
      t("Öffne auf dem CasaOS-Dashboard das Menü der Spielhafen-App und wähle Einstellungen.","On the CasaOS dashboard, open the Spielhafen app menu and select Settings."),
      t("Suche unter Volumes den Host-Ordner für /data. Die CasaOS-Vorlage verwendet /DATA/AppData/spielhafen/data.","Under Volumes, find the host folder mapped to /data. The CasaOS template uses /DATA/AppData/spielhafen/data."),
      t("Öffne diesen Ordner in Files und lies SETUP-CODE.txt. Bei fehlenden Leserechten nutze das Container-Terminal.","Open the folder in Files and read SETUP-CODE.txt. If access is denied, use the container terminal.")
    ]}
  ];
  const path=paths[index],link=index===3;
  return <>
    <button className="quiet code-help-trigger" type="button" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2.2c-1 .8-2 1-2 2.4M12 17h.01"/></svg>{title}
    </button>
    {createPortal(<dialog ref={dialog} className="setup-dialog code-guide" aria-labelledby="code-guide-title" translate="no">
      <div className="code-heading"><h2 id="code-guide-title">{title}</h2><button className="quiet" type="button" aria-label={t("Schließen","Close")} onClick={()=>dialog.current?.close()}>×</button></div>
      <p>{t("Wähle aus, wie du Spielhafen installiert hast.","Choose how you installed Spielhafen.")}</p>
      <div className="code-methods" role="group" aria-label={t("Installationsweg","Installation method")}>
        {[4,5,1,0,2,3].map(i=><button type="button" className="quiet" key={i} aria-pressed={i===index} onClick={()=>select(i)}>{paths[i].name}</button>)}
      </div>
      <div aria-live="polite">
        {desktop?<ol className="cmd-steps">
          <li><div>{t("Drücke ","Press ")}<kbd>Win</kbd> + <kbd>R</kbd>{t(", tippe ",", type ")}<kbd>cmd</kbd>{t(" ein und drücke Enter."," and press Enter.")}</div></li>
          <li><div>{t("Kopiere den Befehl, füge ihn in die Eingabeaufforderung ein und drücke Enter.","Copy the command, paste it into Command Prompt and press Enter.")}
            <Command label="" value={cmd} en={en}/>
          </div></li>
          <li><div>{t("Kopiere nur die 16 Zeichen hinter „Code:“ und füge sie ins Feld „Einrichtungscode“ ein.","Copy only the 16 characters after “Code:” and paste them into the “Setup code” field.")}
            <div className="cmd-preview" aria-hidden="true"><span>Code:</span> <mark>••••••••••••••••</mark></div>
          </div></li>
        </ol>:<>
        <figure aria-hidden="true">
          <div className="code-trail">{path.trail.map(x=><span key={x}>{x}</span>)}</div>
          <div className="code-example">
            <svg width="32" height="38" viewBox="0 0 32 38" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
              {link?<path d="M12 20a7 7 0 0 0 10 0l6-6a7 7 0 1 0-10-10l-4 4M20 17a7 7 0 0 0-10 0l-6 6a7 7 0 0 0 10 10l4-4"/>:<path d="M4 2h15l9 9v25H4zM19 2v10h9M9 19h14M9 25h10"/>}
            </svg>
            <div><strong>{link?t("Einrichtungslink","Setup link"):file}</strong>
              <div>{link?"#setup=":"Einrichtungscode: "}<mark>•••• •••• •••• ••••</mark></div>
            </div>
          </div>
          <figcaption>{t("Beispiel · Dein Code bleibt privat.","Example · Your code stays private.")}</figcaption>
        </figure>
        <ol>{path.steps.map(s=><li key={s}>{s}</li>)}
          {index===4&&<li><Command en={en} label="Docker Compose" value={`docker compose exec -T panel sed -n '2s/^.*: /Code: /p' /data/SETUP-CODE.txt`}/></li>}
          {!link&&<li>{t("Kopiere nur die 16 Zeichen nach dem Doppelpunkt ins Codefeld.","Copy only the 16 characters after the colon into the setup code field.")}</li>}
        </ol>
        </>}
      </div>
      <StatusBox tone={expired?"warning":"neutral"} title={expired?t("Code abgelaufen","Code expired"):t("Code und Link geheim halten","Keep the code and link private")}>
        {expired?t("Schließe die Hilfe und wähle „Neuen Code erzeugen“. Öffne danach die Datei erneut.","Close this guide and choose “Generate new code”. Then reopen the file."):t("Mit dem Code lässt sich das erste Administratorkonto anlegen. Teile ihn mit niemandem.","The code lets someone create the first administrator account. Do not share it.")}
      </StatusBox>
      {!link&&!desktop&&index!==4&&<TerminalHelp key={index} en={en} index={index===5?1:index}/>}
      <ActionBar><button type="button" onClick={()=>dialog.current?.close()}>{t("Zurück zur Einrichtung","Back to setup")}</button></ActionBar>
    </dialog>,document.body)}
  </>;
}
