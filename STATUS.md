# Arbeitsstand und FiveM-Live-Prüfung, 23.12.2026

Etappe 9 (FiveM), die Serverübersicht „Meine Server“ mit Dateibrowser, Logs, Backups und Portänderung sowie der stoppbare Installationsablauf sind jetzt in `main` committet (`f53ef70`, `80aeff3`). Der laufende Panel-Prozess muss für den neuen Stand neu gestartet werden.

FiveM (Legacy, Build 38435): Der vorhandene Server ist gestoppt. Die Docker-Logs des letzten Laufs zeigen „Server license key authentication succeeded“ und gestartete Ressourcen. Die Konfiguration fordert keine im fixierten `cfx-server-data` fehlenden Ressourcen (`sessionmanager`, `hardcap`, `rconlog`) mehr an; `onesync` wird nicht mehr gesetzt. Die Meldung zur Serverliste bleibt bei lokaler Bindung erwartbar.

Am gestoppten FiveM-Server live über die Werkzeugfunktionen geprüft: Dateibrowser (Wurzel gelistet, `README.md` gelesen) und Backup (erstellt, Quelle/Ziel verglichen, wieder gelöscht). Der Server wurde dabei weder gestartet noch verändert. Offen bleibt der echte Beitritt mit dem FiveM-Client.

Weiter offen: Backup-Wiederherstellung und Export, sichere Konfigurationseditoren für FiveM/Enshrouded/CS2, Etappe 10 (Panel-Image, Compose, Installationsscript, README, Test auf leerem Linux-Host) und Etappe 11 (CS:GO Legacy, Battlefield 3/VU, BF4-Recherche).

Bestanden: `npm run check`, `npm run templates`, `npm test` (60), Webbundle-Build und `git diff --check`.
