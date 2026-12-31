/** @jsxImportSource react */
import {useRef,useState} from "react";
import {createPortal} from "react-dom";
import {ActionBar,StatusBox} from "./ui.tsx";
import "./setup-code-help.css";

function Command({label,value,en}:{label:string;value:string;en:boolean}){
  const field=useRef<HTMLTextAreaElement>(null);
  const [state,set]=useState<"idle"|"copied"|"manual">("idle");
  async function copy(){
    try{
      await navigator.clipboard.writeText(value);
      set("copied");
    }catch{
      field.current?.focus();
      field.current?.select();
      set("manual");
    }
  }
  return <div className="code-command">
    <label>{label}<textarea readOnly ref={field} rows={2} spellCheck={false} value={value} onFocus={e=>e.currentTarget.select()}/></label>
    <button className="quiet" type="button" onClick={copy}>{en?"Copy command":"Befehl kopieren"}</button>
    <small role="status">{state==="copied"?(en?"Copied":"Kopiert"):state==="manual"?(en?"Selected. Press Ctrl+C or ⌘C, or choose Copy.":"Markiert. Drücke Strg+C oder ⌘C oder wähle „Kopieren“."):""}</small>
  </div>;
}

function TerminalHelp({en,index}:{en:boolean;index:number}){
  const t=(de:string,eng:string)=>en?eng:de;
  const [name,change]=useState("");
  const valid=/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name);
  const read="sed -n '2p' /data/SETUP-CODE.txt";
  return <details className="code-terminal">
    <summary>{t("Terminalbefehle zum Kopieren (optional)","Copy terminal commands (optional)")}</summary>
    <p>{t("Führe den passenden Befehl auf dem Panel-Rechner aus. Die Ausgabe enthält deinen privaten Code. Kopiere nur die 16 Zeichen nach dem Doppelpunkt.","Run the matching command on the panel host. The output contains your private code. Copy only the 16 characters after the colon.")}</p>
    {index!==2&&<>
      <Command en={en} label={t("Im Panel-Container: Docker Desktop → Exec oder Unraid → Console","Inside the panel container: Docker Desktop → Exec or Unraid → Console")} value={read}/>
      <Command en={en} label={t("Auf dem Host: laufende Container mit Namen und Ports anzeigen","On the host: list running containers with names and ports")} value="docker ps"/>
      <label>{t("Panel-Container aus der Spalte NAMES","Panel container from the NAMES column")}
        <input value={name} onChange={e=>change(e.target.value.trim())} placeholder="spielhafen-panel-1" autoComplete="off" spellCheck={false} maxLength={128}
          onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}}/>
      </label>
      {valid?<Command key={name} en={en} label={t("Auf dem Host: Code aus diesem Container lesen","On the host: read the code from this container")} value={`docker exec ${name} ${read}`}/>:
        <small>{name?t("Nur Buchstaben, Zahlen, Punkt, Bindestrich und Unterstrich verwenden.","Use letters, digits, dots, hyphens and underscores only."):t("Trage den Namen ein, um den passenden Befehl zu erhalten.","Enter the name to get the matching command.")}</small>}
      <Command en={en} label={t("Docker Compose: im Projektordner mit Dienst „panel“","Docker Compose: in the project folder with service “panel”")} value={`docker compose exec panel ${read}`}/>
    </>}
    {(index===2||index===3)&&<>
      <Command en={en} label={t("Windows PowerShell im Installationsordner","Windows PowerShell in the installation folder")} value="(Get-Content -LiteralPath .\\data\\SETUP-CODE.txt)[1]"/>
      <Command en={en} label={t("Linux oder macOS im Installationsordner","Linux or macOS in the installation folder")} value="sed -n '2p' ./data/SETUP-CODE.txt"/>
    </>}
  </details>;
}

export function SetupCodeHelp({en,expired}:{en:boolean;expired:boolean}){
  const t=(de:string,eng:string)=>en?eng:de;
  const dialog=useRef<HTMLDialogElement>(null);
  const [index,select]=useState(0);
  const file="SETUP-CODE.txt";
  const title=t("Wo finde ich den Code?","Where do I find the code?");
  const paths=[
    {name:"Docker Desktop",trail:["Containers","Files","data"],steps:[
      t("Öffne Docker Desktop und klicke links auf „Containers“.","Open Docker Desktop and choose “Containers” on the left."),
      t("Klappe das Projekt auf und klicke auf den laufenden Panel-Container. Sein Name enthält meist „panel“.","Expand the project and open the running panel container. Its name usually includes “panel”."),
      t("Öffne „Files“, dann den Ordner „data“. Öffne SETUP-CODE.txt per Rechtsklick → „View file“ oder „Edit file“. Du musst nichts speichern.","Select “Files”, expand the “data” folder and right-click SETUP-CODE.txt. Choose “View file” or “Edit file”. No need to save changes.")
    ]},
    {name:"Unraid / NAS",trail:["Docker","Spielhafen","/data"],steps:[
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
        {paths.map((p,i)=><button type="button" className="quiet" key={i} aria-pressed={i===index} onClick={()=>select(i)}>{p.name}</button>)}
      </div>
      <div aria-live="polite">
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
          {!link&&<li>{t("Kopiere nur die 16 Zeichen hinter „Einrichtungscode:“ und füge sie ins Codefeld ein.","Copy only the 16 characters after “Einrichtungscode:” and paste them into the setup code field.")}</li>}
        </ol>
      </div>
      <StatusBox tone={expired?"warning":"neutral"} title={expired?t("Code abgelaufen","Code expired"):t("Code und Link geheim halten","Keep the code and link private")}>
        {expired?t("Schließe die Hilfe und wähle „Neuen Code erzeugen“. Öffne danach die Datei erneut.","Close this guide and choose “Generate new code”. Then reopen the file."):t("Mit dem Code lässt sich das erste Administratorkonto anlegen. Teile ihn mit niemandem.","The code lets someone create the first administrator account. Do not share it.")}
      </StatusBox>
      <TerminalHelp key={index} en={en} index={index}/>
      <ActionBar><button type="button" onClick={()=>dialog.current?.close()}>{t("Zurück zur Einrichtung","Back to setup")}</button></ActionBar>
    </dialog>,document.body)}
  </>;
}
