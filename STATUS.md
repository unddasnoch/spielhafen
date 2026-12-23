# Arbeitsstand, FiveM-Enhanced und Konfigurationseditoren, 23.12.2026

Etappe 9 (FiveM), Serverübersicht „Meine Server“ mit Dateibrowser, Logs, Backups und Portänderung sowie der stoppbare Installationsablauf sind committet. Der Cfx-Registrierungsschlüssel wird panelweit in „Schlüssel & Tokens“ gespeichert, bleibt beim Löschen eines Servers erhalten und wird für neue FiveM-Server wiederverwendet. IP-Adressen erscheinen in Serverkarte und Detailansicht als Box mit „Kopieren“-Knopf.

FiveM Enhanced (Build 182): Der Nutzer hat den Server selbst angelegt und ist mit dem FiveM-Client erfolgreich beigetreten (Chat im Log sichtbar). Das Panel zeigte „FXServer bereit“ und 0/8 Spieler nach dem Verlassen. Enhanced-Logs enthalten keine Zeile zur Schlüsselauthentifizierung; „Cfx-Schlüssel authentifiziert“ bleibt dort daher unbestätigt. Der frühere Legacy-Server wurde auf Nutzerwunsch gelöscht.

Nicht-Minecraft-Backups können bei gestopptem Server wiederhergestellt werden (vorher automatische Sicherung des aktuellen Stands, bei Fehler Rückspielen, danach Vergleich) und als `.tar.gz` exportiert werden. FiveM-Servername und maximale Spielerzahl (1–48) sind bei gestopptem Server im Reiter „Konfiguration“ änderbar.

Konfigurationseditoren für Enshrouded (`enshrouded_server.json`: Name, Spielerplätze, Sprach-/Textchat, Sprachchat-Modus, Schwierigkeitsvorlage) und CS2 (`panel/server.cfg`: Hostname, `sv_lan`, Teamausgleich, Teamunterschied, Runden, Zeitlimit) sind umgesetzt. Vorlagenvertrag um Optionstyp `text` und Format `source` erweitert. Nur deklarierte Felder werden bearbeitet; Passwörter, Kommentare und unbekannte Zeilen bleiben erhalten; gestoppter Server, Hash-Prüfung und atomares Schreiben. CS2 legt beim Installieren eine Standarddatei an; `images/cs2/run.sh` kopiert sie als `panel.cfg` und lädt sie per `+exec`. Live mit temporären Docker-Volumes geprüft (Lesen, Schreiben, Erhalt von Passwort/Kommentaren, Ablehnung alter Hashes); kein echter Enshrouded-/CS2-Server installiert.

Offen: Etappe 10 (Panel-Image, Compose, Installationsscript, README, Test auf leerem Linux-Host) und Etappe 11 (CS:GO Legacy, Battlefield 3/VU, BF4-Recherche).

Bestanden: `npm run check`, `npm run templates`, `npm test` (64), Webbundle-Build und `git diff --check`.
