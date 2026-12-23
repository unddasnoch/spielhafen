# Arbeitsstand, FiveM-Prüfung und Backup-Wiederherstellung, 23.12.2026

Etappe 9 (FiveM), die Serverübersicht „Meine Server“ mit Dateibrowser, Logs, Backups und Portänderung sowie der stoppbare Installationsablauf sind in `main` committet (`f53ef70`, `80aeff3`). Der laufende Panel-Prozess muss für den neuen Stand neu gestartet werden.

FiveM (Legacy, Build 38435): Der vorhandene Server wurde auf Wunsch des Nutzers gestoppt und gelöscht (Container, Volume und Tresor-Eintrag entfernt). Zuvor live geprüft: Schlüsselauthentifizierung und gestartete Ressourcen im Log, `/info.json` erreichbar, Panel zeigte „FXServer bereit“, „Cfx-Schlüssel authentifiziert“ und 0/8 Spieler; Dateibrowser (Wurzel gelistet, `README.md` gelesen), Backup erstellt/verglichen/gelöscht, als `.tar.gz` exportiert (Archiv geprüft) und wiederhergestellt (Sicherheitskopie angelegt, Quelle/Ziel verglichen, Sicherheitskopie entfernt). Der Nutzer testet als Nächstes selbst die Enhanced-Edition (Build 182) und meldet sich bei Problemen. Offen bleibt der echte Clientbeitritt.

Nicht-Minecraft-Backups können jetzt bei gestopptem Server wiederhergestellt werden (vorher automatische Sicherung des aktuellen Stands, bei Fehler Rückspielen, danach Vergleich) und als `.tar.gz` über den Browser exportiert werden. FiveM-Servername und maximale Spielerzahl (1–48) lassen sich bei gestopptem Server im Reiter „Konfiguration“ ändern; die geschützte FXServer-Konfiguration wird beim nächsten Start neu erzeugt. Der Cfx-Registrierungsschlüssel wird jetzt panelweit in „Schlüssel & Tokens“ gespeichert, bleibt beim Löschen eines Servers erhalten und wird für neue FiveM-Server wiederverwendet. Minecraft behält seinen eigenen Rollback und „Als neuen Server kopieren“.

Offen: Konfigurationseditoren für Enshrouded und CS2 (Vorlagenvorschlag liegt beim Nutzer), echter FiveM-Clientbeitritt, Etappe 10 (Panel-Image, Compose, Installationsscript, README, Test auf leerem Linux-Host) und Etappe 11 (CS:GO Legacy, Battlefield 3/VU, BF4-Recherche).

Bestanden: `npm run check`, `npm run templates`, `npm test` (61), Webbundle-Build und `git diff --check`.
