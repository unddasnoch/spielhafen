# Arbeitsstand, Etappe 10 vorbereitet, 23.12.2026

Etappe 9 (FiveM), Serverübersicht „Meine Server“ mit Dateibrowser, Logs, Backups und Portänderung sowie der stoppbare Installationsablauf sind committet. Der Cfx-Registrierungsschlüssel wird panelweit in „Schlüssel & Tokens“ gespeichert, bleibt beim Löschen eines Servers erhalten und wird für neue FiveM-Server wiederverwendet. IP-Adressen erscheinen als Box mit „Kopieren“-Knopf.

FiveM Enhanced (Build 182): Der Nutzer hat den Server selbst angelegt und ist mit dem FiveM-Client erfolgreich beigetreten (Chat im Log sichtbar). Das Panel zeigte „FXServer bereit“ und 0/8 Spieler nach dem Verlassen. Enhanced-Logs enthalten keine Zeile zur Schlüsselauthentifizierung; „Cfx-Schlüssel authentifiziert“ bleibt dort unbestätigt. Der frühere Legacy-Server wurde auf Nutzerwunsch gelöscht.

Nicht-Minecraft-Backups können bei gestopptem Server wiederhergestellt und als `.tar.gz` exportiert werden. FiveM-Servername und maximale Spielerzahl (1–48) sind bei gestopptem Server änderbar. Konfigurationseditoren für Enshrouded (`enshrouded_server.json`) und CS2 (`panel/server.cfg`) bearbeiten nur deklarierte Felder, erhalten Passwörter/Kommentare, prüfen den Hash und schreiben atomar; CS2 legt eine Standarddatei an, `images/cs2/run.sh` lädt sie als `panel.cfg`. Live mit temporären Docker-Volumes geprüft.

Etappe 10 vorbereitet: `deploy/Dockerfile` (Panel-Image mit Node 24 und Docker-CLI), `docker-compose.yml` (zwei persistente Volumes für SQLite und Schlüsseldatei, Docker-Socket, Bindung an `127.0.0.1:3000`), `deploy/install.sh` (prüft Docker/Compose, schreibt `DOCKER_GID`, startet Compose, zeigt Einrichtungscode) und `README.md`. Das Panel bindet über `PANEL_HOST`/`PANEL_PUBLIC_HOST` konfigurierbar. Lokal auf Docker Desktop getestet: Image-Build, Compose-Start auf Port 3100, Einrichtungscode, Ersteinrichtung/Login, Docker-Socket-Zugriff aus dem Container, Daten- und Schlüsselvolume. Offen: Test auf einem echten leeren Linux-Host (Installationsscript und Compose dort ausführen).

Offen: Etappe 11 (CS:GO Legacy, Battlefield 3/VU, BF4-Recherche).

Bestanden: `npm run check`, `npm run templates`, `npm test` (64), Webbundle-Build, `git diff --check`, `docker compose config`, lokaler Panel-Container-Test.
