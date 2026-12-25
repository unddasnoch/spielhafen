# Spielhafen – Gameserver-Panel

Selbstgehostetes, deutschsprachiges Ein-Klick-Panel für eigene Spielserver. Ein Panel-Container liefert Oberfläche und API; jeder Spielserver läuft in einem eigenen Docker-Container mit eigenem Datenvolume. Verwaltung, Backups und Dateibrowser sind zentral im Panel gebündelt.

> **Projektstatus:** aktive Entwicklung. Die unten genannten Spiele sind integriert und automatisiert gegen Vorlagen/Typen/getestet; ein echter Download- und Clientbeitritt wurde nicht bei jedem Titel live geprüft. Experimentelle Titel sind in der Oberfläche gekennzeichnet.

## Unterstützte Spiele

**Vollständig eingebunden:**
- Minecraft Java: Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge und Modpacks inklusive Forge-/NeoForge-Overlay-ZIPs (nur serverrelevante Ordner)
- open.mp (GTA San Andreas Multiplayer)
- Enshrouded (Wine, experimentell)
- Counter-Strike 2 (SteamCMD, Steam-GSLT erforderlich)
- Counter-Strike: Global Offensive (Legacy) (SteamCMD App 740, Steam-GSLT erforderlich, experimentell; eingefrorener Legacy-Client)
- FiveM / GTA V Legacy & Enhanced (Cfx-Registrierungsschlüssel erforderlich, experimentell)
- Terraria (offizieller Dedicated Server von terraria.org, Linux, ohne API-Key oder Token)
- Minecraft Bedrock (offizieller Bedrock Dedicated Server, Release oder Preview, ohne API-Key oder Token)
- Factorio (offizieller Headless-Server, Stable oder Experimental, ohne API-Key oder Token)
- Windrose (offizielles Linux-Image, Direct Connection über TCP/UDP, ohne API-Key oder Token)
- Call of Duty als Paket (Call of Duty, United Offensive, Call of Duty 2, Call of Duty 4: Modern Warfare, World at War; klassische Linux-Dedicated-Server, UDP 28960, ohne API-Key, Token oder Spielkonto)
- Call of Duty: Black Ops III (experimentell; offizieller Unranked Dedicated Server anonym über SteamCMD und Wine, UDP 27017, ohne API-Key oder Spielkonto)
- V Rising (experimentell; SteamCMD Windows über Wine, ohne API-Key oder Token)
- Sons of the Forest (experimentell; SteamCMD Windows über Wine, ohne API-Key oder Token)
- Battlefield 3 · Venice Unleashed (experimentell; Host-Ordner mit BF3-Dateien, VU-Server-Key und EA-Token erforderlich)

**Keyless über SteamCMD/Linux ohne persönlichen API-Key oder Token:**
- Palworld
- Valheim
- Satisfactory
- Project Zomboid
- 7 Days to Die
- Unturned (Direktbeitritt ohne Token; öffentliche Liste optional per GSLT)
- Core Keeper
- Soulmask
- Rust
- ARK: Survival Evolved
- Conan Exiles
- Arma Reforger

**Geplant / noch nicht installierbar:**
- Hytale, ARK: Survival Ascended, Space Engineers, DayZ, Arma 3, Garry’s Mod und Don’t Starve Together

## Funktionen

- Einrichtung über einen kurzlebigen Code aus dem Containerlog
- Geführter Installationsassistent mit ausdrücklicher Lizenzbestätigung
- **Tresor** für verschlüsselte API-Keys, Steam-Tokens und Serverregistrierungen
- Start, Stopp, Neustart, Portwechsel und lokaler/LAN-Zugriff
- **Automatisierte Aktionen mit Zeitschaltuhr** pro Server: Start, Stopp, Neustart und Konsolenbefehle nach Intervall, Tageszeit/Wochentag oder einmalig, auch als Ablauf mit Wartezeiten (z. B. Ansage, warten, Neustart)
- **Update-Prüfung und Updates:** „Update verfügbar“-Hinweis auf den Serverkarten (auch bei laufenden Servern), Ein-Klick-Update mit automatischem Backup, Stopp und Neustart, Rollback bei Fehlern sowie optional automatische Updates je Server – für Minecraft, alle SteamCMD-Titel (inkl. CS2/Enshrouded), Terraria, Bedrock, Factorio, Windrose und die Call-of-Duty-Profile (Klassiker panelweit gepinnt, Black Ops III über den Steam-Build der App 545990)
- **Mod-Verwaltung:** Mods/Plugins auflisten, hochladen, aktivieren/deaktivieren und entfernen – für Minecraft Java (inkl. Modrinth-Katalog mit automatischen Abhängigkeiten), Minecraft Bedrock (Behavior-/Resource-Packs), Factorio (`mod-list.json`), 7 Days to Die (Modlets) und Project Zomboid
- **Ressourcenlimits pro Server:** CPU-Kerne und Arbeitsspeicher (auch unbegrenzt) beim Anlegen und nachträglich unter „Einstellungen“ festlegen; empfohlene Startwerte sind vorausgewählt und werden als harte Docker-Limits durchgesetzt
- **Automatischer Neustart nach Absturz:** je Server im Einstellungen-Tab aktivierbar (Docker-Restart-Policy `on-failure`), unabhängig von manuellem Stoppen
- Live-Serverübersicht „Meine Server“ mit Containerstatus, CPU/RAM und Adressen
- Freigegebene Konfigurationseditoren (u. a. Palworld, Valheim, Project Zomboid, Enshrouded, CS2, Terraria und Battlefield 3/VU)
- Dateimanager mit sicherem Texteditor für freigegebene Text- und Konfigurationsdateien bei gestopptem Server
- Vollständige Backups inklusive Wiederherstellung und `.tar.gz`-Export
- Laufende Installationsjobs sind stoppbar und räumen temporäre Daten auf
- Docker-Wartung: Beim Löschen eines Servers wird das zugehörige Spiel-Image automatisch entfernt, sofern es kein anderer Container nutzt; zusätzlich werden verwaiste eigene Images und alter Build-Cache täglich im Hintergrund bereinigt, ohne Server, Container oder Daten-Volumes anzutasten
- SteamCMD-Fortschritt mit Dateigröße und Phasen

## Voraussetzungen

- **Linux x86-64** mit Docker Engine und Docker Compose Plugin
- Lauffähiger Docker-Daemon und Zugriff auf `/var/run/docker.sock`
- Mindestens 8 GiB RAM; einzelne Spiele wie ARK/Palworld benötigen mehr
- Ausreichend freien Speicher für Spiele, Welten und Backups
- Zugriff auf `127.0.0.1:3000` auf dem Host (Standardbindung nur lokal)

Docker Desktop unter Windows/macOS ist nicht der empfohlene Produktivweg. Pocketpair weist für Palworld ausdrücklich auf mögliche Dateischreibprobleme unter Docker Desktop hin.

## Schnellinstallation mit Docker Compose

### 1. Repository klonen

```bash
git clone https://github.com/unddasnoch/spielhafen.git
cd spielhafen
```

### 2. Automatische Installation

```bash
chmod +x deploy/install.sh
./deploy/install.sh
```

Das Script prüft Docker und Compose, ermittelt die `DOCKER_GID` des Docker-Sockets, schreibt sie in `.env`, baut das Panel-Image und startet den Container.

Danach:
1. `http://127.0.0.1:3000` im Browser öffnen.
2. Einrichtungscode aus der Ausgabe oder aus dem Containerlog eingeben.
3. Admin-Passwort mit mindestens 12 Zeichen setzen.
4. Im Katalog ein Spiel auswählen und dem Assistenten folgen.

Einrichtungscode manuell anzeigen:

```bash
docker compose logs panel | grep Einrichtungscode
```

### 3. Alternative: manuell mit Docker Compose

```bash
printf 'DOCKER_GID=%s\n' "$(stat -c '%g' /var/run/docker.sock)" > .env
docker compose up -d --build
docker compose logs panel | grep Einrichtungscode
```

Anderer lokaler Port:

```env
PANEL_PORT=3100
PANEL_PUBLIC_HOST=127.0.0.1:3100
```

Beide Werte müssen zusammenpassen.

## Erste Schritte im Panel

1. **Tresor:** Hier können API-Keys und Tokens wie Steam-GSLT, Cfx-Schlüssel oder CurseForge-Key hinterlegt werden. Sie werden verschlüsselt gespeichert und nicht im Klartext an den Browser zurückgegeben.
2. **Katalog:** Spiel auswählen. Lizenztexte werden vor dem Download angezeigt und müssen ausdrücklich bestätigt werden.
3. **Meine Server:** Hier liegen Start/Stopp, Ressourcen, Einstellungen, Dateien, Terminal/Log und Backups.
4. **Backups:** Vor Updates und vor Experimenten eine vollständige Sicherung erstellen. Exportiere wichtige Backups zusätzlich außerhalb des Hosts.

## Daten und Sicherung

Docker Compose legt zwei persistente Volumes an:

- `spielhafen_panel-data` → `/data`: SQLite-Datenbank mit Servern, Einstellungen, Backups und Metadaten
- `spielhafen_panel-key` → `/keys/panel.key`: separater Schlüssel zur Entschlüsselung des Tresors

**Beide Volumes gemeinsam sichern.** Ohne `panel.key` lassen sich gespeicherte Tresor-Einträge nicht wiederherstellen.

Beispiel:

```bash
docker run --rm \
  -v spielhafen_panel-data:/data:ro \
  -v spielhafen_panel-key:/keys:ro \
  -v "$PWD":/backup \
  alpine tar -czf /backup/spielhafen-panel-backup.tar.gz /data /keys
```

## Aktualisieren

```bash
git pull
docker compose up -d --build
```

Vor größeren Updates im Panel vollständige Server-Backups anlegen.

## Sicherheit und Grenzen

- Das Panel bindet standardmäßig nur an `127.0.0.1`. Ein Fernzugriff sollte ausschließlich über einen TLS-Reverse-Proxy erfolgen und ist nicht Teil dieser Version.
- Der Docker-Socket wird in den Panel-Container eingebunden. Ein kompromittierter Panel-Prozess kann damit den Host übernehmen. Nur vertrauenswürdige Quellen, Templates und Mods verwenden.
- Spielserver laufen als unprivilegierte Benutzer ohne Capabilities in eigenen Containern und Volumes.
- Geheimnisse gehören in den **Tresor**, nicht in Chat, Logs, URLs oder Prozessargumente.
- Keine stellvertretende Lizenzzustimmung: Downloads starten nur nach ausdrücklicher Bestätigung.
- FiveM bezieht ausschließlich offizielle FXServer-Artefakte und Cfx-Serverdaten, keine GTA-Spielinstallation.
- Portfreigaben im Router sind für lokale Tests nicht nötig. Für externe Mitspieler nur die jeweils benötigten Spielports und Protokolle freigeben.

## Entwicklung

Voraussetzungen: Node.js ab 24.7 und Docker mit Linux-Containern.

```bash
npm ci
npm start          # baut das Web-Bundle und startet http://127.0.0.1:3000
npm run check
npm run templates
npm test
```

Weitere Projektdokumente:

- [`CHANGELOG.md`](CHANGELOG.md) – Versionen und Änderungshistorie
- [`STYLEGUIDE.md`](STYLEGUIDE.md) – verbindliche Layout- und UI-Regeln
- [`AGENTS.md`](AGENTS.md) – verbindliche Arbeits-, Commit- und Übergaberegeln
- [`PLAN.md`](PLAN.md) – Architektur, Etappen und geprüfte Quellen
- [`DECISIONS.md`](DECISIONS.md) – getroffene Entscheidungen
- [`STATUS.md`](STATUS.md) – aktueller Arbeits- und Teststand
- [`GAME-INTEGRATION-GUIDE.md`](GAME-INTEGRATION-GUIDE.md) – Regeln für neue Spiele und Zugangsschlüssel
- [`SPIELEPLAN.md`](SPIELEPLAN.md) – Spieleliste und Wellen

## Lizenz

Noch keine Lizenzdatei hinterlegt. Bis zur Auswahl einer Lizenz gelten alle Rechte beim Autor.
