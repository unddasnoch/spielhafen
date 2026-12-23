# Arbeitsstand, FiveM-Prüfung und Backup-Wiederherstellung, 23.12.2026

Etappe 9 (FiveM), die Serverübersicht „Meine Server“ mit Dateibrowser, Logs, Backups und Portänderung sowie der stoppbare Installationsablauf sind in `main` committet (`f53ef70`, `80aeff3`). Der laufende Panel-Prozess muss für den neuen Stand neu gestartet werden.

FiveM (Legacy, Build 38435): Der vorhandene Server ist gestoppt. Die Docker-Logs des letzten Laufs zeigen „Server license key authentication succeeded“ und gestartete Ressourcen. Die Konfiguration fordert keine fehlenden Standardressourcen mehr an; `onesync` wird nicht mehr gesetzt. Am gestoppten Server live über die Werkzeugfunktionen geprüft: Dateibrowser (Wurzel gelistet, `README.md` gelesen), Backup erstellt/verglichen/gelöscht, Backup als `.tar.gz` exportiert (Archiv geprüft) und wiederhergestellt (Sicherheitskopie angelegt, Quelle/Ziel verglichen, Sicherheitskopie entfernt). Kein Serverstart/-stopp durch die Prüfung. Offen bleibt der echte Beitritt mit dem FiveM-Client.

Nicht-Minecraft-Backups können jetzt bei gestopptem Server wiederhergestellt werden (vorher automatische Sicherung des aktuellen Stands, bei Fehler Rückspielen, danach Vergleich) und als `.tar.gz` über den Browser exportiert werden. Die Backup-Liste zeigt dafür „Wiederherstellen“ und „Exportieren“. Minecraft behält seinen eigenen Rollback und „Als neuen Server kopieren“.

Weiter offen: sichere Konfigurationseditoren für FiveM/Enshrouded/CS2, Etappe 10 (Panel-Image, Compose, Installationsscript, README, Test auf leerem Linux-Host) und Etappe 11 (CS:GO Legacy, Battlefield 3/VU, BF4-Recherche).

Bestanden: `npm run check`, `npm run templates`, `npm test` (61), Webbundle-Build und `git diff --check`.
