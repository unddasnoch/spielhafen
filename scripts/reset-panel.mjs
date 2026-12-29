import {DatabaseSync} from "node:sqlite";
import {join,resolve} from "node:path";
import {lstatSync,mkdirSync,chmodSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {createInterface} from "node:readline/promises";

const dir=resolve(process.env.PANEL_DATA||"data");
const path=join(dir,"panel.db");
if(!lstatSync(path).isFile())throw Error("Keine reguläre Panel-Datenbank.");
if(process.argv[2]!=="--stopped-container"){
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  console.log(`Panel vorher stoppen. Ziel: ${path}\nKonten, Sitzungen, TOTP, Kontakt und Zugriffsprofil zurücksetzen. Server und Tresor bleiben erhalten.`);
  const answer=await prompt.question("Zum Bestätigen RESET eingeben: ");
  prompt.close();
  if(answer!=="RESET")process.exit(1);
}
process.umask(0o077);
const db=new DatabaseSync(path);
try{
  if(!db.prepare("SELECT 1 FROM settings WHERE k='admin'").get())throw Error("Kein eingerichtetes Panel.");
  const backupDir=join(dir,"maintenance");
  mkdirSync(backupDir,{recursive:true,mode:0o700});
  if(!lstatSync(backupDir).isDirectory())throw Error("Ungültiges Sicherungsverzeichnis.");
  const saved=join(backupDir,`before-reset-${randomUUID()}.db`);
  db.prepare("VACUUM INTO ?").run(saved);
  chmodSync(saved,0o600);
  const copy=new DatabaseSync(saved,{readOnly:true});
  try{
    if(copy.prepare("PRAGMA integrity_check").get().integrity_check!=="ok")throw Error("Sicherung fehlerhaft.");
  }finally{copy.close();}
  console.log(`Sicherung: ${saved} – zugehörige panel.key aufbewahren.`);
  db.exec(`BEGIN IMMEDIATE;
    DELETE FROM settings WHERE k IN ('admin','setup','contact','sessions','session','panelMembers','memberSessions','authThrottle','twoFactor') OR k LIKE 'twoFactor:%';
    DELETE FROM secrets WHERE kind IN ('panel-totp','panel-member-totp');
    COMMIT;`);
  console.log("Zugriff zurückgesetzt. Nach dem Start mit neuem Einrichtungscode anmelden.");
}finally{db.close();}
