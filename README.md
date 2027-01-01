<p align="center">
  <a href="https://unddasnoch.github.io/spielhafen-site/">
    <img src="docs/mark.svg" width="172" height="172" alt="Spielhafen – Leuchtturm über den Wellen">
  </a>
</p>

<h1 align="center">Spielhafen</h1>

> **Spielhafen v2.1.1** · [Neu installieren](https://unddasnoch.github.io/spielhafen-site/install.html) · `ghcr.io/unddasnoch/spielhafen:2.1.1`. Für getrennte Neuinstallationen. Der Katalog speichert Entwürfe; allgemeine Spielinstallation, native NAS-Abnahme und Gesamtprüfung sind offen. Bestehende [1.x-Installationen](https://github.com/unddasnoch/spielhafen/tree/v1.25.0) behalten ihre Volumes und `latest`.

<p align="center">
  <strong>Deine Gameserver. Dein Heimathafen.</strong><br>
  Spielserver auf eigener Hardware starten, Welten sichern und Mods verwalten.
</p>

<p align="center">
  <a href="https://github.com/unddasnoch/spielhafen/releases/latest"><img alt="Aktuelle Version" src="https://img.shields.io/github/v/release/unddasnoch/spielhafen?style=flat-square&amp;label=Release&amp;labelColor=132536&amp;color=78e6c6"></a>
  <a href="https://github.com/unddasnoch/spielhafen/actions/workflows/image.yml"><img alt="Docker-Build" src="https://img.shields.io/github/actions/workflow/status/unddasnoch/spielhafen/image.yml?branch=main&amp;style=flat-square&amp;logo=githubactions&amp;logoColor=white&amp;label=Docker%20Build&amp;labelColor=132536"></a>
  <a href="https://github.com/unddasnoch/spielhafen/pkgs/container/spielhafen"><img alt="Docker-Image auf GHCR" src="https://img.shields.io/badge/GHCR-linux%2Famd64-65baff?style=flat-square&amp;logo=docker&amp;logoColor=white&amp;labelColor=132536"></a>
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-unraid"><img alt="Unraid-Vorlage" src="https://img.shields.io/badge/Unraid-XML%20Vorlage-ff946b?style=flat-square&amp;logo=unraid&amp;logoColor=white&amp;labelColor=132536"></a>
  <a href="https://github.com/unddasnoch/spielhafen/stargazers"><img alt="GitHub-Sterne" src="https://img.shields.io/github/stars/unddasnoch/spielhafen?style=flat-square&amp;logo=github&amp;label=Stars&amp;labelColor=132536&amp;color=ffda88"></a>
</p>

<p align="center">
  <a href="https://unddasnoch.github.io/spielhafen-site/"><strong>Website</strong></a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html"><strong>Installation</strong></a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/games.html"><strong>Spielekatalog</strong></a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/faq.html">FAQ</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/unddasnoch/spielhafen/issues">Fehler melden</a>
</p>

<p align="center">
  <a href="https://unddasnoch.github.io/spielhafen-site/servers.jpg"><img src="https://unddasnoch.github.io/spielhafen-site/servers.jpg" width="48%" alt="Meine Server mit Beispieldaten"></a>
  <a href="https://unddasnoch.github.io/spielhafen-site/catalog.jpg"><img src="https://unddasnoch.github.io/spielhafen-site/catalog.jpg" width="48%" alt="Spielekatalog im Panel"></a>
</p>

<p align="center">
  <strong>Direkt zur Anleitung:</strong>
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-unraid">Unraid</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-casaos">CasaOS</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-debian">Debian</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-ubuntu">Ubuntu</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-compose">Docker Compose</a> ·
  <a href="https://unddasnoch.github.io/spielhafen-site/install.html#install-windows">Windows</a>
</p>

## Spielhafen 2.1 installieren

**Von 2.0 oder 2.1.0 auf 2.1.1:** Panel stoppen, Daten und Schlüssel getrennt sichern. In der bisherigen Containerkonfiguration nur das Image auf `ghcr.io/unddasnoch/spielhafen:2.1.1` ändern. Dieselben Verzeichnisse, IP, Port und Rechte beibehalten. Nach dem Start Zertifikat und Anmeldung prüfen. Erscheint unerwartet die Ersteinrichtung, stoppen und beide Volume-Zuordnungen prüfen. Keine 1.x-Daten einbinden.

**Meine Server → Details → Netzwerk:** Eigentümer können bei Servern mit playit.gg bestehende öffentliche Adressen je Spielport und Protokoll hinterlegen und entfernen. Das ändert die Anzeige im Panel. Der Tunnel selbst wird bei playit.gg verwaltet.

Spielhafen 2.0 auf `v2`: isolierte Neuinstallation für Linux/amd64 mit lokaler Docker Engine und Compose. Keine bestehenden Daten, Volumes oder Schlüssel einbinden. Der Docker-Socket gewährt Hostzugriff. Kein produktives Upgrade. Das Image startet `/panel` mit UID/GID 1000 und der zusätzlichen Socket-Gruppe.

Debian/Ubuntu im Projektordner: `sh deploy/install-v2.sh --check`, dann `sh deploy/install-v2.sh`. Auf einem VPS Port 3443 geschlossen halten und auf dem eigenen Rechner `ssh -N -L 127.0.0.1:3443:127.0.0.1:3443 user@host` verwenden.

Windows mit Docker Desktop und Linux-Containern in PowerShell:

```powershell
$env:DOCKER_GID = docker run --rm --network none -v /var/run/docker.sock:/var/run/docker.sock:ro node:24-alpine stat -c %g /var/run/docker.sock
if ($env:DOCKER_GID -notmatch '^\d+$') { throw 'Docker socket' }
$env:PANEL_IP = '127.0.0.1'
$env:PANEL_HTTPS_PORT = '3443'
docker pull ghcr.io/unddasnoch/spielhafen:2.1.1
if ($LASTEXITCODE) { throw 'Build' }
docker compose -p spielhafen-preview -f deploy/compose.v2.yml up -d --pull never
```

Unter Linux alternativ `export DOCKER_GID=$(stat -c %g /var/run/docker.sock)` und die beiden Docker-Befehle oben. Vor der Anmeldung das Zertifikat unter `https://127.0.0.1:3443` mit `/keys/panel.crt` aus dem Schlüsselvolume vergleichen. Bei Abweichung abbrechen. Einrichtung öffnen, `setup-code.txt` im privaten Datenvolume lesen (zehn Minuten gültig), Konto erstellen und Systemprüfung durchführen. Unter Docker Desktop: Volumes → spielhafen-preview_data. Für den Neustart beide Volumes behalten. Bei fehlenden Zuordnungen stoppen und die ursprünglichen Daten- und Schlüsselvolumes gemeinsam wiederherstellen.

**Unraid:** [Vorlage laden](https://unddasnoch.github.io/spielhafen-site/install.html#install-unraid), auf Flash unter `/boot/config/plugins/dockerMan/templates-user/` ablegen. Docker → Add Container → Spielhafen-v2 → Apply → WebUI. Hostnetz, private IPv4 der Standardroute, Port 3443. Der Startprozess richtet leere Ordner und die Socket-Gruppe ein und wechselt vor dem Serverstart auf UID/GID 1000. Keine Routerfreigabe. Bei geänderter Adresse oder falscher Schnittstelle bricht die Zertifikatsprüfung ab. Native Abnahme offen.

### Prüfstand von 2.0

| Plattform | Version und tatsächliche Prüfung | Neustart mit unveränderten Daten |
|---|---|---|
| Windows | Windows 11 26200 · Docker Desktop 4.103.0.249122 · Engine 29.10.2 · Compose 5.8.1. Konto, HTTPS, Entwurf und Container-Neuerstellung geprüft. open.mp 1.6.7.3218 mit vorbereiteten Dateien im Panel erstellt und isoliert gestartet. | Docker Desktop → Containers → spielhafen-preview → Restart |
| Unraid | XML und Formular unter Docker Desktop getrennt geprüft. Native Version offen. | Docker → Spielhafen-v2 → Restart |
| CasaOS | Compose unter Docker Desktop geprüft. Native Version offen. | App-Menü → Neustart |
| Debian | Debian 12.15 · Docker CLI simuliert. Acht Vorprüfungen im Container, native Installation offen. | Compose-Neustart im Projekt |
| Ubuntu | Native Version und Installation offen. | Compose-Neustart im Projekt |
| VPS | Anbieter, Betriebssystemversion und externer Zugriff offen. | Compose-Neustart per SSH |

Für den **Compose-Neustart** die ursprüngliche Socket-GID, IP und Port wieder setzen und `docker compose -p spielhafen-preview -f deploy/compose.v2.yml restart` ausführen. Die Standardadresse ist `https://127.0.0.1:3443`. Auf dem NAS gilt die private IP aus der Vorlage. Unraid: Docker → Add Container, XML oder manuelles Formular, Daten unter `/mnt/user/appdata/spielhafen-v2/data`, Schlüssel im Nachbarordner `keys`. CasaOS: App Store → Eigene Installation → Compose importieren, Ordner unter `/DATA/AppData/spielhafen-v2`. Code über die Dateiverwaltung aus `data/setup-code.txt` lesen. Ohne passendes lokales Image und korrekt eingerichtete Ordner nicht starten.

**Update und Rückkehr für alle Plattformen:** Vor dem Wechsel Panel und betroffene Spielserver anhalten, Image-ID, Version, Port und Volume-Zuordnungen dokumentieren, Daten, Schlüssel und Welten getrennt sichern. Neue Version nur mit separaten Kopien und ohne parallelen Weltstart prüfen. Bei einem Fehler die Kopie stoppen und das alte Image mit seinen ursprünglichen Zuordnungen starten. Nach Schreibzugriffen auf die neue Generation zuerst Änderungen abgleichen. Bereits die erste Anmeldung schreibt Sitzungsdaten und sperrt die automatische Rückkehr. Der geprüfte 1.25.0-Wechsel ist ein Offline-Test, kein freigegebenes Produktivupgrade.

**Fehler:** Bei `restore_matching_key_and_data_volumes` die zusammengehörigen ursprünglichen Volumes wieder anbinden. Bei `volume_not_writable_uid_1000` Besitzer und Schreibrechte der beiden Ordner prüfen. Bei belegtem Port vor der Erstinstallation `PANEL_HTTPS_PORT` oder den NAS-Hostport samt `PANEL_ORIGIN` ändern. Für ARM gibt es noch keine Freigabe. Bei Zertifikatsabweichungen abbrechen.

### Katalog der Vorschau

Die Liste enthält Vorlagen und Hinweise, keine Zusage einer vollständigen Installation. Paper zählt als Java-Variante. Für Dune: Awakening und Space Engineers gibt es nur Informationen.

<!-- g23-games -->
7 Days to Die · ARK: Survival Ascended · ARK: Survival Evolved · Arma 3 · Arma Reforger · Battlefield 3 – Venice Unleashed · Call of Duty · Call of Duty 2 · Call of Duty 4: Modern Warfare · Call of Duty: Black Ops III · Call of Duty: United Offensive · Call of Duty: World at War · Conan Exiles · Core Keeper · Counter-Strike 2 · Counter-Strike: Global Offensive (Legacy) · DayZ · Don't Starve Together · Dune: Awakening · Enshrouded · Factorio · FiveM FXServer · GTA San Andreas · open.mp · Garry's Mod · Hytale · Minecraft Bedrock · Minecraft Java · Palworld · Project Zomboid · Rust · Satisfactory · Sons of the Forest · Soulmask · Space Engineers · Team Fortress 2 · Terraria · Unturned · V Rising · Valheim · Windrose
<!-- /g23-games -->

## Archiv: Die folgenden Anleitungen gelten nur für 1.x

## Das Panel

Selbstgehostetes, deutschsprachiges Ein-Klick-Panel für eigene Spielserver. Ein Panel-Container liefert Oberfläche und API; jeder Spielserver läuft in einem eigenen Docker-Container mit eigenem Datenvolume. Verwaltung, Backups und Dateibrowser sind zentral im Panel gebündelt.

> **Projektstatus:** Aktive Entwicklung. Automatisierte Tests prüfen Vorlagen und Datentypen. Downloads und echte Clientbeitritte sind noch nicht für jeden Titel bestätigt. Experimentelle Spiele sind im Panel gekennzeichnet.

## Unterstützte Spiele

**Im Panel verfügbar:**
- Minecraft Java: Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge und Modpacks inklusive Forge-/NeoForge-Overlay-ZIPs (nur serverrelevante Ordner)
- open.mp (GTA San Andreas Multiplayer)
- Enshrouded (Wine, experimentell)
- Counter-Strike 2 (SteamCMD, Steam-GSLT erforderlich)
- Counter-Strike: Global Offensive (Legacy) (SteamCMD App 740, Steam-GSLT erforderlich, experimentell; eingefrorener Legacy-Client)
- FiveM / GTA V Legacy & Enhanced (Cfx-Registrierungsschlüssel erforderlich, experimentell)
- Terraria (offizieller Dedicated Server von terraria.org, Linux, ohne API-Key oder Token)
- Terraria tModLoader (offizieller Mod-Loader auf Terraria-1.4.4-Basis, GitHub-Release mit SHA-256-Prüfung, `.tmod`-Mod-Verwaltung, ohne Steam-Konto oder Token)
- Minecraft Bedrock (offizieller Bedrock Dedicated Server, Release oder Preview, ohne API-Key oder Token)
- Factorio (offizieller Headless-Server, Stable oder Experimental, ohne API-Key oder Token)
- Windrose (offizielles Linux-Image, Direct Connection über TCP/UDP, ohne API-Key oder Token)
- Call of Duty als Paket (Call of Duty, United Offensive, Call of Duty 2, Call of Duty 4: Modern Warfare, World at War; klassische Linux-Dedicated-Server, UDP 28960, ohne API-Key, Token oder Spielkonto)
- Call of Duty: Black Ops III (experimentell; offizieller Unranked Dedicated Server anonym über SteamCMD und Wine, UDP 27017, ohne API-Key oder Spielkonto)
- V Rising (experimentell; SteamCMD Windows über Wine, ohne API-Key oder Token)
- Sons of the Forest (experimentell; SteamCMD Windows über Wine, ohne API-Key oder Token)
- Battlefield 3 · Venice Unleashed (experimentell; Host-Ordner mit BF3-Dateien, VU-Server-Key und EA-Token erforderlich)

**Weitere im Panel verfügbare Spiele (experimentell):**
- Hytale (Serverdateien und Assets importieren, Session- und Identity-Token erforderlich)
- ARK: Survival Ascended (SteamCMD und Wine)
- Space Engineers (vorbereitete Instanz mit Welt und Wine-Präfix erforderlich)
- DayZ (Serverdateien aus Steam importieren)
- Arma 3 (Serverdateien aus Steam importieren)
- Garry's Mod (Steam-GSLT erforderlich)
- Don't Starve Together (Klei-Cluster-Token erforderlich)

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

## Funktionen

- **Geführte Ersteinrichtung:** Konto → Modus → Einrichtung → Systemprüfung → Abschluss. Die Auswahl und gewöhnliche Adressfelder bleiben auch nach einem Neustart erhalten.
- **Relay-Host (playit.gg):** Relay-Agent per Knopfdruck als Container starten/stoppen (nach ausdrücklicher Bestätigung), Agent-Secret verschlüsselt im Tresor, Logs und Anleitung für Tunnel im playit.gg-Dashboard
- **Privates VPN (Tailscale/ZeroTier):** Tailscale-Container automatisch verbinden/trennen (Linux mit `/dev/net/tun`), erkannte VPN-Adresse übernehmen, ZeroTier-Anleitung; Panel und Spiele nur über das VPN erreichbar
- **Systemcheck mit klaren Gruppen:** „Das fehlt“, „Das wird empfohlen“, „Das ist da“ – inkl. Docker, Architektur, Datenordner, RAM, Speicher, LAN-Bindung, Domain/HTTPS, Server-/VPS-Erreichbarkeit, öffentlicher IPv4 (CGNAT-Blocker), VPN-Adresse, playit.gg-Secret/Agent und CGNAT-Erkennung
- **Verständliche Fehler mit Lösungshinweis:** Jede Fehlerantwort nennt Ursache, was zu tun ist und ggf. den konkreten Befehl; Reparaturen (z. B. „Docker starten“, „Neuen Code erzeugen“, Relay/VPN starten) fragen vorher in einem Dialog nach und erklären kurz, was passiert
- **Systemseite:** Weg und Zugriff (Nur dieser PC / Heimnetz / Domain), VPN-Adresse und Server-Angaben jederzeit ändern, Systemcheck erneut ausführen, erreichbare Adressen sehen
- **Installationsskript `./install.sh`:** prüft das System, installiert Docker auf Ubuntu/Debian bei Bedarf, startet das Panel (Compose oder direkter Docker-Start auf Unraid) und gibt den Setup-Link aus
- Geführter Installationsassistent mit ausdrücklicher Lizenzbestätigung
- **Language:** English is the default. Choose **English** or **Deutsch** under **System → Languages** and select **Save language** to switch. The setting applies to all browsers and sign-in, and survives restarts. Unter **System → Sprachen** dieselbe Auswahl mit **Sprache speichern**.
- **Tresor:** Nach Spiel und Launcher suchen, Schlüsselfelder aufklappen und verschlüsselte API-Keys, Steam-Tokens und Registrierungen verwalten.
- **Katalog → Neues Spiel hinzufügen:** Im Baukasten eine Windows-Startdatei, Parameter, Ports und Ressourcen wählen oder ein PowerShell- bzw. Linux-Skript schreiben. Mit „Bauplan kopieren“ teilen. Zum Übernehmen „Importieren“ öffnen, Text einfügen und „Jetzt importieren“ wählen. Baupläne sind im Klartext gespeichert. Keine Geheimnisse einfügen.
- **Katalog → Baupläne:** Space Engineers öffnen und „Integrieren und Server einrichten“ wählen. Eigene Baupläne benötigen ein passendes Docker-Profil. Das Panel übernimmt Grundport, CPU, RAM und passende Spieloptionen. Eigene Skripte werden ausschließlich zum Download angeboten. Vor dem Ausführen den gesamten Inhalt prüfen.
- **Katalog → Spiele:** Bei Garry’s Mod den Steam-Token für App 4000, bei Don’t Starve Together den Klei-Token und bei Hytale beide Server-Tokens im Lizenzdialog speichern. Für Hytale, DayZ und Arma 3 die Serverdateien in den angezeigten Unterordner von `data/imports` kopieren. Space Engineers benötigt eine Instanz und ein Wine-Präfix mit .NET 4.8. Im Docker-Panel liegt der Import unter `/data/imports` im Datenvolume. Nur vertrauenswürdige Serverdateien ohne Verknüpfungen verwenden.
- Start, Stopp, Neustart, Portwechsel und lokaler/LAN-Zugriff
- **Terminal mit Autovervollständigung:** Im Reiter „Terminal“ beziehungsweise „Konsole“ (Minecraft) werden Befehle passend zum eingegebenen Anfang vorgeschlagen. Tab vervollständigt, ↑/↓ wählt Vorschläge oder den Verlauf, Enter sendet. Unterstützt: Minecraft, open.mp, Terraria, Bedrock, Factorio, CS2, CS:GO Legacy, Garry's Mod, ARK: Survival Evolved, ARK: Survival Ascended, Conan Exiles, Palworld, V Rising, 7 Days to Die, Rust, Soulmask und die fünf klassischen Call-of-Duty-Profile. Andere Spiele nennen im Terminal den Grund, warum keine sichere Remote-Konsole verfügbar ist.
- **Spielerverwaltung:** Der Reiter „Spieler“ listet Online-Spieler automatisch alle vier Sekunden und erlaubt Kicken und Bannen mit optionalem Grund. Die Aktion wird serverseitig gegen die frisch gelesene Spielerliste geprüft. Vor dem Ausführen erscheint ein zentrierter Bestätigungsdialog im Panel-Design mit Spielername und – beim Bannen – dem eingegebenen Grund. Kann die Liste vorübergehend nicht gelesen werden, erscheint ein kompakter Hinweis mit „Erneut versuchen“; die Übersicht bleibt bedienbar. Nicht jedes Spiel unterstützt alle Aktionen (z. B. V Rising: nur Konsole; FiveM/Enshrouded/Windrose/Valheim/Satisfactory: keine Remote-Spielerliste).
- **Log-Fenster:** „Log“ auf jeder Serverkarte öffnet den Backlog als Fenster über der Übersicht. Es aktualisiert alle drei Sekunden und schließt per X, Klick auf den Hintergrund oder Escape.
- **Konsolen-Einrichtung:** Beim Start werden lokale, nicht veröffentlichte RCON-/Telnet-Zugänge mit zufälligem Schlüssel automatisch eingerichtet. Bei bereits vor 0.42.0 erstellten Containern von Factorio, CS2, CS:GO Legacy, Garry's Mod, Rust, Conan Exiles, Soulmask und ARK: Survival Ascended muss der Container einmal neu angelegt werden, damit das neue Startskript greift. open.mp, Palworld, V Rising, ARK: Survival Evolved und 7 Days to Die werden beim nächsten Start automatisch eingerichtet.
- **Automatisierte Aktionen mit Zeitschaltuhr** pro Server: Start, Stopp, Neustart und Konsolenbefehle nach Intervall, Tageszeit/Wochentag oder einmalig, auch als Ablauf mit Wartezeiten (z. B. Ansage, warten, Neustart)
- **Update-Prüfung und Updates:** „Update verfügbar“-Hinweis auf den Serverkarten (auch bei laufenden Servern), Ein-Klick-Update mit automatischem Backup, Stopp und Neustart, Rollback bei Fehlern sowie optional automatische Updates je Server – für Minecraft, alle SteamCMD-Titel (inkl. CS2/Enshrouded), Terraria, Bedrock, Factorio, Windrose und die Call-of-Duty-Profile (Klassiker panelweit gepinnt, Black Ops III über den Steam-Build der App 545990)
- **Mod-Verwaltung:** Mods/Plugins auflisten, hochladen, aktivieren/deaktivieren und entfernen – für Minecraft Java (inkl. Modrinth-Katalog mit automatischen Abhängigkeiten), Minecraft Bedrock (Behavior-/Resource-Packs), Factorio (`mod-list.json`), 7 Days to Die (Modlets), Project Zomboid und **Terraria tModLoader** (`.tmod`-Dateien hochladen, über `Mods/enabled.json` aktivieren/deaktivieren). Für **ARK: Survival Evolved** (Steam-Workshop-IDs → `ActiveMods` + automatische Mod-Installation über SteamCMD) und **ARK: Survival Ascended** (CurseForge-Projekt-IDs → `-mods=`) verwaltet das Panel die geordnete Mod-ID-Liste; Titel werden optional über Steam bzw. CurseForge (API-Key im Tresor) aufgelöst.
- **Ressourcenlimits pro Server:** CPU und Arbeitsspeicher (auch unbegrenzt) beim Anlegen und nachträglich unter „Einstellungen“ per Regler, eigenem Wert oder „Unbegrenzt“ festlegen; empfohlene Startwerte sind vorausgewählt und werden als harte Docker-Limits durchgesetzt. Die CPU-Auswahl zeigt Threads, wenn der Prozessor zusätzliche Threads hat, sonst Kerne, und reicht bis zur Anzahl der verfügbaren Threads bzw. Kerne. Das CPU-Limit ist Docker-CPU-Zeit (`--cpus`), keine feste Bindung an physische Kerne. Gilt für alle Serverarten. Bei allen Java-Spielen (Minecraft, Hytale, Project Zomboid) steuert die Java-Heap-Karte den JVM-Heap (Spielspeicher), und die Karte zeigt das automatische Docker-Container-Limit (Java-Heap + 1024 MiB JVM-Puffer). Eine separate Container-RAM-Einstellung gibt es bei Java-Spielen nicht.
- **Automatischer Neustart nach Absturz:** je Server im Einstellungen-Tab aktivierbar (Docker-Restart-Policy `on-failure`), unabhängig von manuellem Stoppen
- Live-Serverübersicht „Meine Server“ mit Containerstatus, CPU/RAM und Adressen
- **Automatische Portprüfung:** Ist der Standardport belegt, schlägt das Panel beim Erstellen automatisch die nächste freie Portgruppe vor. Eigene Eingaben prüft es ab vier Ziffern nach 0,5 Sekunden. Erst wenn alle benötigten TCP- und UDP-Ports frei sind, kannst du fortfahren.
- **Port-Übersicht (System → Ports):** Eigener Reiter in der aufgeteilten Systemseite. Zeigt alle reservierten Serverports mit Hostport, Protokoll und internem Container-Port, tatsächlichem Docker-Listener (`127.0.0.1` bzw. `0.0.0.0`/`::`), Status (läuft/gestoppt), Frei-/Fremdbelegt-Prüfung, Konflikten und Warnungen; aktualisiert sich alle 7 Sekunden. Die Systemseite ist dafür in die Reiter „Weg & Zugriff“, „Ports“, „Systemcheck“, „Sicherheit“ und „Sprache“ aufgeteilt.
- **Startseite mit großem Live-Block:** CPU-, RAM- und Netzwerk-Auslastung (Durchsatz), Server-Anzahl und – nur bei nodebasierter Installation (Weg „Node-Flotte“) – Node-Anzahl; aktualisiert sich alle 4 Sekunden. **Die Netzwerk-Kachel ist klickbar** und zeigt in einem Dialog „Wer nutzt wie viel Netzwerk?“ den Durchsatz je Container/Spielserver (↓/↑, aktualisiert alle 2 s). Der Hero-Bereich darüber zeigt bei jedem Seitenaufruf ein zufälliges Spielcover aus dem Katalog mit gut lesbarem Text-Overlay
- **Eigener Reiter „Patch Notes“:** Alle Panel-Versionen und Änderungen (inklusive Versionsbox) statt auf der Startseite
- Freigegebene Konfigurationseditoren (u. a. Palworld, Valheim, Project Zomboid, Enshrouded, CS2, Terraria und Battlefield 3/VU)
- Dateimanager mit sicherem Texteditor für freigegebene Text- und Konfigurationsdateien bei gestopptem Server
- Vollständige Backups inklusive Wiederherstellung und `.tar.gz`-Export
- Laufende Installationsjobs sind stoppbar und räumen temporäre Daten auf
- Docker-Wartung: Beim Löschen eines Servers wird das zugehörige Spiel-Image automatisch entfernt, sofern es kein anderer Container nutzt; zusätzlich werden verwaiste eigene Images und alter Build-Cache täglich im Hintergrund bereinigt, ohne Server, Container oder Daten-Volumes anzutasten
- SteamCMD-Fortschritt mit Dateigröße und Phasen

## Voraussetzungen

- **Linux x86-64** mit Docker Engine – unterstützt werden Ubuntu, Debian (inkl. CasaOS) und Unraid; das Installationsskript installiert Docker auf Ubuntu/Debian bei Bedarf automatisch
- Lauffähiger Docker-Daemon und Zugriff auf `/var/run/docker.sock`
- Empfohlen: mindestens 8 GiB RAM und 50 GB freier Speicher (einzelne Spiele wie ARK/Palworld benötigen mehr)

Docker Desktop unter Windows/macOS ist nicht der empfohlene Produktivweg für Spielserver (das Installationsskript ist für Linux gedacht). Pocketpair weist für Palworld ausdrücklich auf mögliche Dateischreibprobleme unter Docker Desktop hin.

## Schnellinstallation mit dem Installationsskript

### 1. Repository holen

```bash
git clone https://github.com/unddasnoch/spielhafen.git
cd spielhafen
```

### 2. Installieren und starten

```bash
chmod +x install.sh
./install.sh
```

Das Skript erledigt alles, was das Panel braucht:

1. **Systemcheck:** Linux x86_64, RAM, freier Speicher, Docker-Daemon, Docker Compose, Docker-Socket.
2. **Docker installieren (nur falls nötig):** Auf Ubuntu/Debian (inkl. CasaOS) wird Docker nach kurzer Rückfrage über das offizielle Installationsskript installiert (`--yes` ohne Rückfrage). Unraid und CasaOS bringen Docker bereits mit.
3. **Panel starten:** Auf Ubuntu/Debian/CasaOS über Docker Compose (`docker compose up -d --build`), auf **Unraid** über direkten Docker-Start (funktioniert auch ohne Compose-Plugin) mit Appdata unter `/mnt/user/appdata/spielhafen` und erzeugter Unraid-Vorlage.
4. **Link zur Ersteinrichtung ausgeben:** Das Skript wartet, bis das Panel antwortet, liest den Einrichtungscode aus dem Datenordner und zeigt fertige Links (mit Code) für diesen Rechner und das Netzwerk an.

Beispielausgabe:

```text
════════════════════════════════════════════════════════════
  ✓ Spielhafen ist bereit – jetzt einrichten
────────────────────────────────────────────────────────────
  Ersteinrichtung öffnen (der Link enthält den Code):
    Auf diesem Rechner:  http://127.0.0.1:3000/#setup=ABCD1234EF567890
    Im Netzwerk:         http://192.168.1.20:3000/#setup=ABCD1234EF567890

  Einrichtungscode: ABCD1234EF567890   (15 Minuten gültig)
  Der Assistent führt durch: Konto → Dein Weg → Systemcheck → Fertig.
════════════════════════════════════════════════════════════
```

Der Code gilt 15 Minuten. Ist er abgelaufen, einfach `./install.sh` erneut ausführen – das Skript startet das Panel neu und zeigt einen frischen Link. Ein erneuter Lauf aktualisiert außerdem das Panel (Rebuild) und zeigt bei bereits eingerichteten Installationen die Anmeldeadresse.

**Optionen:**

| Option | Bedeutung |
|---|---|
| `--yes`, `-y` | Keine Rückfragen; Docker/Compose-Plugin automatisch installieren |
| `--check` | Nur Systemcheck, nichts installieren oder starten |
| `--port 3000` | Panel-Port (Standard `3000`, wird in `.env` gespeichert) |
| `--bind 0.0.0.0` | Adresse, auf der der Port veröffentlicht wird (Standard `0.0.0.0` = auch im Heimnetz erreichbar; `127.0.0.1` = nur dieser Rechner) |
| `--public-host panel.deinedomain.de` | Öffentlicher Hostname für Reverse Proxy/HTTPS (optional) |

`./deploy/install.sh` leitet auf dasselbe Skript weiter.

Mit `./install.sh --lan-firewall-persistent` kann eine lokale Docker Engine mit systemd und
iptables weitergeleitete IPv4-Verbindungen zu veröffentlichten Ports auf private Quellnetze
beschränken. Die Regel gilt hostweit für Docker und wird bei jedem Start von `docker.service`
erneut angewendet. `--lan-firewall` richtet dieselbe Regel ohne Startdienst ein.
Für öffentliche Ports, IPv6, das native nftables-Backend von Docker und NAS-Firewalls
die Regeln am Host separat verwalten. Auf Hosts mit alten `DOCKER-USER`-Regeln bleiben diese
bestehen und können den Zugriff zusätzlich begrenzen.

Status prüfen mit `systemctl status spielhafen-lan-firewall.service`. Mit
`sudo systemctl disable --now spielhafen-lan-firewall.service` lässt sich der Startdienst
einschließlich seines Sprungs in `DOCKER-USER` deaktivieren.

Einrichtungscode manuell anzeigen (falls das Panel bereits läuft):

```bash
docker compose exec panel cat /data/SETUP-CODE.txt
```

### Spieladressen unter Debian, Ubuntu, CasaOS und Unraid

Der Installer ermittelt die private IPv4 über die Routingtabelle. Bei VPN, mehreren Netzwerkkarten oder VLANs die angezeigte Adresse prüfen. Für Compose in der .env, für CasaOS in den App-Einstellungen und für Unraid unter Docker → Spielhafen → Edit bei GAME_LAN_IP die Heimnetz-IP des Hosts ohne Port eintragen. Bei einer privaten PANEL_PUBLIC_HOST-Adresse mit Port kann das Feld leer bleiben. Änderungen erfordern eine Neuerstellung des Panel-Containers mit denselben Daten- und Schlüsselpfaden.

### Unraid: Docker → Add Container

Das Repository ist öffentlich. Das fertige Image wird automatisch nach [GitHub Container Registry](https://ghcr.io/unddasnoch/spielhafen) veröffentlicht:

```bash
curl -fL https://github.com/unddasnoch/spielhafen/releases/download/v1.3.1/spielhafen-linux-amd64.tar.gz -o /tmp/spielhafen.tar.gz &&
docker load -i /tmp/spielhafen.tar.gz && rm /tmp/spielhafen.tar.gz
```

In Unraid unter **Docker → Add Container** den Namen `Spielhafen`, Repository `ghcr.io/unddasnoch/spielhafen:latest`, Netzwerk `bridge` und die folgenden Werte setzen. Privileged bleibt aus. [XML-Vorlage](deploy/spielhafen.xml) für `/boot/config/plugins/dockerMan/templates-user/my-Spielhafen.xml` alternativ im Dropdown auswählen.

| Typ | Container | Unraid |
|---|---|---|
| Port TCP | `3000` | `3000` |
| Variable | `PANEL_PUBLIC_HOST` | `192.168.1.50:3000` (eigene IP einsetzen) |
| Pfad | `/data` | `/mnt/user/appdata/spielhafen/data` |
| Pfad | `/keys` | `/mnt/user/appdata/spielhafen/keys` |
| Pfad | `/var/run/docker.sock` | `/var/run/docker.sock` |

Der Docker-Socket gibt Hostzugriff. Nur im geschützten LAN verwenden. Nur eigene Spielhafen-Ordner einbinden. Nach **Apply** den Einrichtungscode in `/data/SETUP-CODE.txt` im Container öffnen. Bei Updates das Image mit `ghcr.io/unddasnoch/spielhafen:latest` aktualisieren und den Container mit denselben Pfaden neu erstellen.

### CasaOS und Unraid: Docker Compose ohne Installationsskript

Für Linux x86-64 mit Docker. Die Vorlagen verwenden ein lokal geladenes Image. **Nur im vertrauenswürdigen LAN starten:** Port 3000 wird auf allen Schnittstellen veröffentlicht. Der Docker-Socket gibt dem Panel weitreichende Kontrolle über den Host. Keine direkte Internetfreigabe einrichten.

1. Für den Entwicklungsstand in der YAML-Datei `image: spielhafen:1.3.1` durch `image: spielhafen:v2-local` ersetzen und auf dem Docker-Host im Projekt bauen: `docker build --target registry -t spielhafen:v2-local -f deploy/Dockerfile .` Eigene leere Testordner für Daten und Schlüssel verwenden. Die Unraid-XML verwendet standardmäßig das stabile Image; zum Testen im Docker-Formular `spielhafen:v2-local` als Repository eintragen.
2. In der passenden YAML-Datei `192.168.1.50:3000` durch die LAN-IP des NAS mit Port ersetzen. Bei einem anderen Port zusätzlich die linke Seite von `3000:3000`, `PANEL_PUBLIC_PORT` und bei CasaOS `port_map` anpassen.
3. **CasaOS:** App Store → Benutzerdefinierte Installation → Importieren → Docker Compose. [compose.casaos.yml](deploy/compose.casaos.yml) einfügen → Speichern → Installieren. Daten: `/DATA/AppData/spielhafen`.
   **Unraid:** Apps → [Compose Manager Plus](https://github.com/mstrhakr/compose_plugin) installieren → Docker → Compose → Add Stack → `spielhafen`. Im Reiter Compose den Inhalt von [compose.unraid.yml](deploy/compose.unraid.yml) einfügen, mit Strg+S speichern und „Compose Up“ wählen. Daten: `/mnt/user/appdata/spielhafen`.
   Alternativ direkt im Verzeichnis der YAML-Datei `docker compose -f compose.casaos.yml up -d --pull never` ausführen (Unraid: `compose.unraid.yml`). Diese Variante auch nutzen, wenn die Oberfläche ein lokales Image zwangsweise herunterladen will oder Compose-Optionen verwirft.
4. `http://NAS-IP:3000` öffnen. Den Einrichtungscode in `data/SETUP-CODE.txt` nachsehen.

Nur **eine** Installation pro Datenverzeichnis betreiben. Vor einem Wechsel das bisherige Panel stoppen und `data` und `keys` zusammen sichern. Bestehende benannte Docker-Volumes werden nicht automatisch übernommen. Ausschließlich eigene Spielhafen-Verzeichnisse einbinden: der Start setzt deren Besitzer auf UID 1000 und die Rechte auf `0700`. Anschließend läuft das Panel als UID 1000 mit der Gruppe des Docker-Sockets. Für Updates das neue Image laden und den Stack mit der zugehörigen YAML-Datei und denselben Datenpfaden neu erstellen.

### 3. Alternative: manuell mit Docker Compose

```bash
printf 'DOCKER_GID=%s\nPANEL_BIND=127.0.0.1\n' "$(stat -c '%g' /var/run/docker.sock)" > .env
docker compose up -d --build
docker compose exec panel cat /data/SETUP-CODE.txt
```

- `DOCKER_GID` muss zur Gruppe des Docker-Sockets passen (`stat -c '%g' /var/run/docker.sock`).
- `PANEL_BIND` legt fest, auf welcher Adresse der Port veröffentlicht wird: `127.0.0.1` (nur lokal) oder `0.0.0.0` (auch LAN). Das Installationsskript setzt `0.0.0.0`.
- `PANEL_PUBLIC_HOST` ist optional (z. B. `panel.deinedomain.de` oder `127.0.0.1:3100`).
- Anderer Port: `PANEL_PORT=3100` in `.env` setzen.

## Ersteinrichtung (First-Time-Setup)

1. **Konto:** Wähle Deutsch oder Englisch und öffne den Installationslink oder gib den Code aus `data/SETUP-CODE.txt` ein. Bewahre ihn vertraulich auf. Das Panel prüft ihn und entfernt das Linkfragment aus der Adresszeile. Wähle ein eigenes Admin-Passwort mit 12–256 Zeichen.
2. **Modus:** Standard ist vorausgewählt. Alternativen sind ein privates Netzwerk (Tailscale oder ZeroTier), ein öffentlicher Tunnel (playit.gg), ein eigener VPS-Tunnel oder mehrere Installationen (Fleet).
3. **Einrichtung:** Stelle den Zugriff passend zum gewählten Modus ein. Standard öffnet keine Routerports. Bereits eingerichtete Weiterleitungen und öffentliche Hosts separat prüfen.
4. **Systemprüfung:** Prüfe Laufzeit, Speicher und Hinweise zur gewählten Verbindung. Bei fehlenden Voraussetzungen bleibt der Entwurf erhalten. Eine Fleet-Zentrale benötigt keine lokale Spiele-Engine.
5. **Abschluss:** Speichere das Profil und prüfe offene Aufgaben. Das Speichern bestätigt keine externe Erreichbarkeit.

Nach der Kontoerstellung kannst du dich wieder anmelden und die Einrichtung fortsetzen. Der Entwurf enthält keine Passwörter oder Zugangsschlüssel. Nach Abschluss wird er entfernt. Die bisherigen Wege bleiben unter System erreichbar.

### VPS-Tunnel einrichten

Speichere unter **System → Weg & Zugriff** VPS-PANEL oder CGNAT und die öffentliche IPv4
oder den Hostnamen des VPS. Für das Panel über HTTPS muss ein DNS-A-Eintrag deiner
Domain auf die VPS-IPv4 zeigen. Prüfe alte AAAA-Einträge, da die Pakete IPv4 verwenden.
Wähle die freizugebenden Spielports und erstelle nach Bestätigung mit dem
Admin-Passwort beide Pakete. Verwaltungsports wie RCON werden ausgefiltert.

Beide Hosts benötigen Linux und Docker Compose. Entpacke jedes Paket auf dem
zugehörigen Host in einen privaten Ordner. Führe in beiden Ordnern
`docker compose up -d --force-recreate --remove-orphans` aus. Am VPS müssen
TCP 7000 und die ausgewählten Spielport-/Protokollpaare erreichbar sein. Für HTTPS
öffnet der VPS zusätzlich TCP 80 und 443 für Caddy. Der Heimserver baut den
TLS-Tunnel ausgehend auf. Du brauchst keine eingehende Freigabe am Heimrouter.

FRP prüft ein eigenes Tunnel-Zertifikat und ein gemeinsames Geheimnis. Behandle
beide Pakete als vertraulich und installiere sie nach Änderungen oder spätestens
vor Ablauf des Tunnel-Zertifikats (ein Jahr) gemeinsam neu. Mit
`docker compose ps` und `docker compose logs --tail 30` kannst du beide Seiten
prüfen. `docker compose down` stoppt die jeweilige Seite. Das Panel selbst
bleibt auf dem Heimserver und benötigt einen dort erreichbaren TCP-Port.
Für die Paketerstellung im nativen Panel muss OpenSSL verfügbar sein. Im Panel-Image
ist es enthalten. Andere Panel-Container benötigen `PANEL_PUBLIC_PORT` mit dem
tatsächlich veröffentlichten Host-Port und bei abweichender Bindung `PANEL_PUBLIC_BIND`.

Der Weg „Alles auf dem Server“ liefert den Installationsbefehl, wenn Panel und
Spiele gemeinsam auf einem VPS laufen sollen. Die Node-Flotte folgt separat.

Bestehende Installationen (Admin vorhanden, ohne gespeichertes Setup-Profil) gelten automatisch als eingerichtet und werden nicht durch den Assistenten unterbrochen.

### Fehler und Reparatur-Aktionen

- Fehler nennen immer **Ursache**, **„So geht’s“** (was zu tun ist) und – falls sinnvoll – **„Lösung“** (konkreter Befehl) sowie die fehlgeschlagene Anfrage. Die vollständige Übersicht steht in [`SETUP-INTERNALS.md`](SETUP-INTERNALS.md).
- Abgelaufener Einrichtungscode: Unter „Konto“ auf „Neuen Code erzeugen“ klicken und den neuen Code aus `data/SETUP-CODE.txt` übernehmen.
- Fehlt Docker auf einem nativen Panel (Windows/Linux), bietet der Check „Docker Desktop starten“ bzw. „Docker starten“ an – nach Bestätigung mit kurzer Erklärung, was ausgeführt wird.
- Tailscale verbinden/trennen und Relay-Agent starten/stoppen laufen ebenfalls über Bestätigungsdialoge, die Voraussetzungen und Folgen nennen.

## Zugriff, Hosts und HTTPS

Unter „System → Panel-Konten“ kann das Hauptkonto weitere Benutzer anlegen und
ihnen einzelne Server zuweisen. „Lesen“ zeigt den Status. „Betrieb“ erlaubt zusätzlich
Start, Stopp und Neustart der zugewiesenen Server. Die Benutzer melden sich mit
ihrem eigenen Benutzernamen an und können unter „Mein Konto“ Passwort, Sitzungen
und Zwei-Faktor-Authentifizierung verwalten. Für das Hauptkonto bleibt der
Benutzername `admin` optional. Änderungen an Rollen, Zuweisungen und vom Hauptkonto
zurückgesetzten Passwörtern beenden die Sitzungen des betroffenen Kontos.

- **Nur dieser PC:** `http://127.0.0.1:3000` – das Panel lehnt fremde Host-Header mit `403` ab.
- **Heimnetz (LAN):** erlaubt zusätzlich die privaten IPv4-Adressen des Hosts (Anzeige z. B. `http://192.168.1.20:3000`). Im Container muss der Port auf `0.0.0.0` veröffentlicht sein (`PANEL_BIND=0.0.0.0`, beim Installationsskript Standard); bei nativem Start `PANEL_HOST=0.0.0.0` setzen.
- **Domain / HTTPS:** erlaubt zusätzlich die eingetragene Domain. HTTPS liefert ein Reverse Proxy (z. B. Caddy) davor; `--public-host` bzw. die Domain im Assistenten eintragen und den Proxy auf das Panel zeigen lassen.
- Der Host-Filter prüft den Hostnamen (nicht den Port), damit Docker-Portmapping und Standardports funktionieren. Während der Ersteinrichtung (vor dem Admin-Konto) sind Loopback und LAN-Adressen für den Setup-Link immer erlaubt.
- **Systemseite:** Unter „System“ lassen sich Weg, Zugriff, Domain und VPS-Adresse jederzeit ändern; der Systemcheck aktualisiert sich automatisch. Änderungen am Zugriff gelten sofort nach dem Speichern; Server, Daten und Backups bleiben erhalten.

## Erste Schritte im Panel

1. **Tresor:** Hier können API-Keys und Tokens wie Steam-GSLT, Cfx-Schlüssel oder CurseForge-Key hinterlegt werden. Sie werden verschlüsselt gespeichert und nicht im Klartext an den Browser zurückgegeben.
2. **Katalog:** Spiel auswählen. Lizenztexte werden vor dem Download angezeigt und müssen ausdrücklich bestätigt werden.
3. **Meine Server:** Hier liegen Start/Stopp, Ressourcen, Einstellungen, Dateien, Terminal/Log und Backups.
4. **System:** Hier lassen sich Weg (LOKAL / VPS-PANEL / LTE·5G CGNAT), Zugriff (Nur dieser PC / Heimnetz / Domain), Domain und VPS-Adresse jederzeit ändern; der Systemcheck läuft live mit.
5. **Patch Notes:** Alle Versionen und Änderungen am Panel im eigenen Reiter; die Startseite zeigt stattdessen die Live-Auslastung (CPU, RAM, Netzwerk, Server, ggf. Nodes).
6. **Backups:** Vor Updates und vor Experimenten eine vollständige Sicherung erstellen. Exportiere wichtige Backups zusätzlich außerhalb des Hosts.

### Einstellungen und Spielzugang

Mit **Entwurf speichern** sicherst du die aktuellen Einstellungen im Panel. Öffne später dasselbe Spiel und dieselbe Variante und wähle **Entwurf laden**. Das ersetzt die aktuellen Formularwerte. Aktualisiere den Entwurf nach Änderungen. Lizenzdialoge und ihre Installationsstände sind davon getrennt. Der Einstellungsentwurf kann separat gelöscht werden.

Ein gespeicherter Passwortschalter merkt sich nur, dass ein Zugang eingerichtet werden soll. Gib das Passwort nach dem Laden erneut ein. Wähle Dateien neu aus und prüfe die Lizenzen. Ein ausgeschalteter Beitrittsschutz erlaubt grundsätzlich den Zugang ohne Spielpasswort; Netzwerk und spielinterne Zugriffsbeschränkungen gelten weiter.

Verwende für jede Rolle ein separates Passwort. Unter **Meine Server → Konfiguration** lassen sich unterstützte Admin-, Freundes- und RCON-Passwörter nach erneuter Bestätigung des Panel-Admin-Passworts für 20 Sekunden anzeigen. Die Anzeige liest die jeweilige Spielkonfiguration. Interne Steuerungsschlüssel bleiben verborgen. Auf gemeinsam genutzten Geräten die Zwischenablage anschließend leeren.

### Verbindungen prüfen

Bei einer leeren Installation zeigt **Start** die nächsten Aufgaben, die lokalen Voraussetzungen und aktuelle Ressourcen. Mit **Spielserver erstellen** öffnest du den Katalog. Sobald ein lokaler Spielserver angelegt ist, erscheint die Live-Übersicht. Eine Fleet-Zentrale führt stattdessen zur Standortverwaltung.

**System → Netzwerk** zeigt den gespeicherten Aufbau, die Panel-Bindung und einen Status mit Zeitstempel. **Status aktualisieren** wiederholt die Abfrage. Unter **Portbindungen** findest du Protokolle und Listener je Spielserver. Im Container können interne und veröffentlichte Ports abweichen. Ein Profilwechsel beendet keine Netzwerkdienste. Öffne vor dem Abschalten eines Zugangs das Panel über eine weiterhin zulässige Adresse.

Für VPN-Spiele genügt die private Spieladresse. Der zusätzliche Schalter für das Panel erlaubt diese Adresse im Hostfilter. Firewall und Zugriffsregeln des VPN separat einstellen. Bei playit.gg den Agenten im Dashboard prüfen, nur ausgewählte Spielports zuordnen und die öffentliche Adresse unter System dokumentieren. Beim VPS-Tunnel ist HTTPS für das Panel optional. Teste den Spielbeitritt jeweils von einem zweiten Gerät im vorgesehenen Netz.

Die optionalen Dienstcontainer betreiben die dauerhafte Netzwerkverbindung. Ältere Container ohne Spielhafen-Dienstlabel bleiben bei Steuerungsversuchen unverändert. Prüfe deren Zuordnung und sichere die Konfiguration, bevor du sie manuell ersetzt.

## Daten und Sicherung

### Optional: gemeinsamer Speicher für neue Spielserver

Ab 1.14 kann das Panel neue Spielvolumes als benannte Docker-Volumes mit je einem eigenen Bind-Mount anlegen. Neue Server erhalten automatisch ein eigenes Verzeichnis. Ein zusätzlicher Mount des Panels pro Server entfällt. Alte Volumes bleiben unverändert. Ohne `PANEL_STORAGE_ROOT` bleibt die klassische Einrichtung aktiv.

Für **lokales Node unter Windows** mit Docker Desktop und Linux-Containern vor dem Start in PowerShell setzen (einen eigenen lokalen Ordner außerhalb des Projekts verwenden):

```powershell
$env:PANEL_STORAGE_ROOT = 'D:\Spielhafen-Daten'
npm start
```

Diese Variable dauerhaft in der Startumgebung beibehalten. Das Panel übersetzt lokale Laufwerksbuchstaben für Docker Desktop und überprüft die Zuordnung vor der ersten Anlage. Windows-Bind-Mounts können bei vielen kleinen Dateien langsamer sein als native Linux-Volumes. Für **Linux-Node** einen absoluten Pfad wie `/srv/spielhafen` verwenden. Bei abweichendem Pfad aus Sicht des Docker-Daemons zusätzlich `PANEL_STORAGE_ENGINE_ROOT` angeben.

Für ein **Linux-Panel in Docker** folgendes Beispiel in die vorhandenen `environment`- und `volumes`-Abschnitte des Paneldienstes integrieren. Bestehende Einträge erhalten. Der Hostpfad muss der tatsächliche Pfad auf dem Docker-Host sein. Das Beispiel lässt sich an NAS-Pfade anpassen.

```yaml
environment:
  PANEL_STORAGE_ROOT: /storage
  PANEL_STORAGE_ENGINE_ROOT: /srv/spielhafen
volumes:
  - /srv/spielhafen:/storage
```

- Die Ordner `servers/` und `backups/` gehören ausschließlich Spielhafen. Nur das Panel und vertrauenswürdige Administratoren dürfen auf das gemeinsame Stammverzeichnis zugreifen. Niemals Schlüssel, Datenbank oder andere Server darin für einen Spielcontainer freigeben. Den Hostpfad für UID/GID 1000 vorbereiten; keine pauschalen Vollrechte vergeben.
- Für getrennte Sicherungsmedien optional `PANEL_BACKUP_ROOT` und bei abweichendem Hostpfad `PANEL_BACKUP_ENGINE_ROOT` setzen und den zweiten Ordner ins Panel einbinden. Spielvolumes und Sicherungen einschließlich der versteckten Zuordnungsdateien separat vom Panel sichern. Speicherpfade nach der Anlage beibehalten; eine Pfadänderung migriert keine Daten.
- Beim erstmaligen Anlegen pro Speicherort und Prozess prüft ein kurzlebiger Container mit `node:24-alpine` die Zuordnung und Zugriffsrechte. Die Spielverwaltung greift danach bei unterstützten Aktionen direkt zu. Für den lokalen Sicherungsexport muss `tar` verfügbar sein. Links, Spezialdateien und unter Linux fremde Eigentümer können eine direkte Sicherung verhindern. Wiederherstellung benötigt zusätzlichen Platz für eine Sicherheitskopie und die geprüfte Kopie der Zieldaten.
- Bestehende Volumes, gemischte Speicherwege, einzelne Installations- und Spezialfunktionen sowie isolierte Zugriffe bei laufenden Spielen können weiterhin Hilfscontainer benötigen. Nicht auf einem fremden Docker-Host ohne gemeinsam zugänglichen Speicher aktivieren. Podman und NAS vor Einsatz separat prüfen.
- `npm run audit:storage -- --pool` prüft den Speicherweg mit temporären Daten im Projektordner. `--linux-pool` verwendet zusätzlich ein **vertrauenswürdiges lokales** Panel-Image aus `AUDIT_PANEL_IMAGE` mit Docker-Socket. Beide Tests verwenden künstliche Daten und starten kein Spiel.

### Bestehenden Server umstellen

Nach Einrichtung des Speicherorts **Meine Server → Backups → Speicher prüfen** öffnen. Erst „Speicher wechseln“ unterbricht einen laufenden Server. Die Schätzung reserviert rechnerisch zwei Kopien plus Zuschlag. Für die zusätzliche Sicherung verwendet Spielhafen ein klassisches lokales Docker-Volume. Vorher eine unabhängige Sicherung einschließlich externer Datenbanken anlegen. Nur auf einer lokalen Engine mit einem verwaltenden Panel arbeiten und parallele Änderungen über Docker oder andere Programme ausschließen.

Für die Übertragung aus dem bisherigen Volume laufen isolierte Prüf- und Kopiercontainer. Die Originaldaten werden schreibgeschützt eingehängt. Links, Spezialdateien, zusätzliche Netzwerke sowie abweichende Eigentümer oder Rechte können die Übertragung verhindern. Unter Windows können NTFS-Bind-Mounts Linux-Rechte abweichend abbilden. Bei einem Fehler die Rechte prüfen und das Original beibehalten.

Vor „Kopie behalten“ Welt, Start und Logs prüfen. „Zurück zum Original“ verwendet den alten Datenstand. Spätere Änderungen bleiben in der getrennten Kopie und werden nicht zusammengeführt. Externe Datenbanken wechseln nicht mit. Nach Bestätigung endet die direkte Rückkehr. Alte Container, Volumes und Sicherheitskopien bleiben erhalten. Bei einer Unterbrechung unter Backups den Status prüfen. Während der Prüfung keine Container manuell starten, umbenennen oder löschen.

### Paneldaten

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

### SQL-Import und Schemaänderungen

Unter „Sicherungen & Import“ kannst du SQL-Dateien für `game` prüfen und als Sicherung ablegen.
Tabellen, Views, Routinen, Trigger und Events werden gemeinsam mit „Alles ersetzen“ übernommen.
Beim Prüfen laufen geplante Events nicht. Nach der Wiederherstellung entscheidet der
Event-Status zusammen mit dem Scheduler der Zieldatenbank über die Ausführung.
Den Scheduler kannst du im selben Reiter nach Eingabe des Admin-Passworts ein- oder
ausschalten. Dazu startet die Datenbank kurz neu. Die Einstellung bleibt im vorhandenen
Datenbankcontainer bei Neustarts erhalten.

Mit „Schema gezielt ändern“ kannst du eine einzelne `ALTER TABLE`-Anweisung für eine
InnoDB-Tabelle eingeben. Unterstützt sind beispielsweise neue Datentypen sowie Änderungen
an Spalten, Indizes und Fremdschlüsseln. Trenne zuvor schreibende Datenbank-Clients.
Spielhafen prüft die Anweisung an einer Kopie und legt vor der Anwendung eine
wiederherstellbare SQL-Sicherung ab.

## Aktualisieren

```bash
git pull
docker compose up -d --build
```

Vor größeren Updates im Panel vollständige Server-Backups anlegen.

## Sicherheit und Grenzen

- **Zugriffsschutz:** Anmeldung mit Argon2id-Passwort, optionaler Zwei-Faktor-Authentifizierung (Authenticator-App, zehn einmalige Wiederherstellungscodes) und widerrufbaren Sitzungen (12 Stunden). Fehlversuche werden dauerhaft je IP und Konto gebremst (ab 5 Fehlversuchen in 15 Minuten mit wachsender Wartezeit). Nativ und mit manueller `docker-compose.yml` lauscht das Panel standardmäßig nur auf `127.0.0.1`. Das Installationsskript veröffentlicht den Port auf `0.0.0.0`, damit der Setup-Link auch im Heimnetz funktioniert; der Host-Filter des Panels lässt nach der Einrichtung nur Loopback, die gewählte Zugriffsart (LAN/Domain) und ausdrücklich konfigurierte Hosts zu – fremde Host-Header werden mit `403` abgelehnt. Das VPS-Paket enthält für den öffentlichen Panel-Zugriff einen HTTPS-Reverse-Proxy.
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
- [`SETUP-INTERNALS.md`](SETUP-INTERNALS.md) – technische Referenz für Ersteinrichtung, Wege, Fehler-Modell, Relay/VPN-Container und Testrezepte (für Entwickler/KI-Agenten)
- [`GAME-INTEGRATION-GUIDE.md`](GAME-INTEGRATION-GUIDE.md) – Regeln für neue Spiele und Zugangsschlüssel
- [`SPIELEPLAN.md`](SPIELEPLAN.md) – Spieleliste und Wellen

## Lizenz

Der eigene Quellcode von Spielhafen steht unter der [GNU Affero General Public License, Version 3](LICENSE) (`AGPL-3.0-only`). Die Software wird ohne Gewährleistung im Umfang der Lizenz bereitgestellt.

Wer eine geänderte Fassung über ein Netzwerk betreibt, muss den Nutzern dieser Fassung gemäß Abschnitt 13 den zugehörigen Quellcode kostenlos zum Download anbieten. Passe dafür den Quellcode-Link im Panel an deinen veröffentlichten Stand an.

Für Bibliotheken, eingebundene Fremdskripte, Spielcover, Logos und Spielserver-Software Dritter gelten deren jeweilige Nutzungsbedingungen. Die Projektlizenz erteilt keine zusätzlichen Rechte an diesen Inhalten.
