# Gameserver-Panel – Architektur und Etappen

Etappe 11a, 24.12.2026 (CS:GO Legacy): [Valve Developer Community – Dedicated Servers](https://developer.valvesoftware.com/wiki/Counter-Strike:_Global_Offensive/Dedicated_Servers), [Steam Application IDs](https://developer.valvesoftware.com/wiki/Steam_Application_IDs) und [CS:GO Legacy Client-Hinweise](https://developer.valvesoftware.com/wiki/Counter-Strike:_Global_Offensive). SteamCMD lädt App 740; der Linux-Server startet über `srcds_run -game csgo` auf UDP 27015. Für öffentliche Server ist ein GSLT verpflichtend, der über geschützte stdin in eine flüchtige Container-Konfiguration gelangt. Die klassische Client-Brücke nutzt die eingefrorene Legacy-Variante; moderne Clientvarianten und der spätere Standalone-App-Weg sind getrennt zu testen. Integration als experimentell markiert.

Etappe 12, 24.12.2026: [Palworld](https://docs.palworldgame.com/getting-started/requirements), [Valheim](https://valheim.com/support/a-guide-to-dedicated-servers), [Satisfactory](https://satisfactory.wiki.gg/wiki/Dedicated_servers), [Project Zomboid](https://pzwiki.net/wiki/Dedicated_server), [7 Days to Die](https://7daystodie.wiki.gg/wiki/Server), [Unturned](https://docs.smartlydressedgames.com/en/stable/servers/server-hosting.html), [Core Keeper](https://corekeeper.atma.gg/en/How_to_setup_a_dedicated_server), [Soulmask](https://steamcommunity.com/app/2646460), [Rust](https://wiki.facepunch.com/rust/Creating-a-server), [ARK: Survival Evolved](https://ark.wiki.gg/wiki/Dedicated_server_setup), [Conan Exiles](https://www.conanexiles.com/dedicated-servers/) und [Arma Reforger](https://community.bistudio.com/wiki/Arma_Reforger:Server_Config) geprüft. Der gemeinsame SteamCMD-/Linux-Unterbau integriert diese zwölf Titel mit Vorlage, Startskript, Port-Offsets, Backups, Dateibrowser und Konfigurationseditor (Palworld, Valheim, Project Zomboid). Keine der zwölf benötigt einen vorab vom Nutzer zu beschaffenden API-Key oder Token für den lokalen Start; Unturned erscheint ohne optionalen GSLT nur nicht öffentlich. Die eigentliche Docker-Installation und der Clientbeitritt je Spiel stehen als Live-Abnahme aus. Pocketpairs Docker-Desktop-Warnung bleibt in der Oberfläche sichtbar.

Etappe 13, 24.12.2026: Terraria und Battlefield 3 (Venice Unleashed) geprüft und umgesetzt. Terraria: [Offizieller Dedicated-Server-Download](https://terraria.org/api/download/pc-dedicated-server/terraria-server-1462.zip), [offizielle Paketliste](https://terraria.org/api/get/dedicated-servers-names/), [Server-Dokumentation](https://terraria.wiki.gg/wiki/Server); Linux-Server 1.4.6.2, TCP 7777, kein API-Key/Token, `serverconfig.txt` mit allen dokumentierten Optionen. Battlefield 3/VU: [VU-Voraussetzungen](https://docs.veniceunleashed.net/hosting/prereq/), [Linux-Setup](https://docs.veniceunleashed.net/hosting/setup-linux/), [Konfiguration](https://docs.veniceunleashed.net/hosting/config/), [Startargumente](https://docs.veniceunleashed.net/general/args/), [Serverbefehle](https://docs.veniceunleashed.net/hosting/commands/), [EA-Nutzungsvereinbarung](https://www.ea.com/legal/user-agreement); VU-Client `vu.zip` von veniceunleashed.net, Wine, Host-Ordner mit BF3-Dateien nur schreibgeschützt, `server.key`, EA-Token und Standardports 25200/UDP, 7948/UDP, 47200/TCP.

Aktueller Umsetzungs- und Teststand: STATUS.md.

## Aufbau und Etappen

Etappe 8, 22.12.2026: [Valve Developer Community](https://developer.valvesoftware.com/wiki/Counter-Strike_2/Dedicated_Servers) über Suchindex geprüft (Direktzugriff mit Bot-Prüfung), [Steam-Metadaten](https://store.steampowered.com/api/appdetails?appids=730), [GSLT](https://steamcommunity.com/dev/managegameservers). App 730, SteamCMD, Linux cs2.sh, UDP 27015. Mindestplatz 100 GiB inklusive Reserve für die im Store angegebenen 85 GB. GSLT per stdin in temporäre Konfiguration statt als Prozessargument. Anmeldung mit echtem Token separat prüfen.

Etappe 9, FiveM-Quellen am 23.12.2026 geprüft: [Vanilla-FXServer-Anleitung](https://docs.fivem.net/docs/server-manual/setting-up-a-server-vanilla/), [Artefakt-Auswahl](https://docs.fivem.net/docs/server-download/), [Legacy/Enhanced-Unterschiede](https://docs.fivem.net/docs/developers/legacy-vs-enhanced/), [Registrierungsschlüssel erstellen](https://support.cfx.re/hc/en-us/articles/16539369935900-How-to-create-a-server-registration-key-for-your-FiveM-RedM-server), [Creator Platform License Agreement (PDF)](https://runtime.fivem.net/platform-license-agreement-12-sept-2023.pdf). Linux-FXServer ist laut Cfx ein Courtesy-Port. Legacy und Enhanced haben getrennte Artefakte und unterschiedliche Serverdateinamen/Änderungen; der Nutzer muss die Client-Ausgabe wählen. Am Prüftag zeigte der offizielle Downloadbereich Legacy Recommended Build 38435 und Enhanced Linux Build 182; diese beiden Downloads sind für den ersten Test fixiert und müssen vor künftigen Updates erneut gegen die offizielle Auswahl geprüft werden. Standard-Endpunkte TCP und UDP 30120, Beispielkonfiguration 48 Slots und OneSync. Der Schlüssel wird über Cfx Portal erzeugt und als `sv_licenseKey` verwendet. Kein offizieller nebenwirkungsarmer REST-Prüfweg bestätigt: Schlüssel im verschlüsselten Tresor vor dem Setup verlangen, nur lokale Formprüfung anzeigen und erst Serverstart/-logs als Authentifizierungsprüfung bewerten. Vor Downloads vollständiges offizielles Lizenz-PDF bytegenau hashen, Revision speichern und ausdrückliche Zustimmung verlangen. Nur offizielle FXServer-Artefakte und das offizielle, auf Commit `bb4991a608977650e59c647961dcf39d7ea98599` fixierte `cfx-server-data` beziehen; keine GTA-Spielinstallation oder GTA-Dateien auf Panel/Server laden. Der Schlüssel wird aus dem Tresor nur in eine restriktive temporäre Datei geschrieben, in ein Container-tmpfs kopiert und nicht im persistenten Server-Volume abgelegt.

Etappe 7, geprüft 22.12.2026: [Enshrouded-Installation](https://enshrouded.zendesk.com/hc/en-us/articles/16051370691485-Dedicated-Server-Installation-on-Steam), [Server-FAQ](https://enshrouded.zendesk.com/hc/en-us/articles/16056312924957-Dedicated-Server-FAQ), [Konfiguration](https://enshrouded.zendesk.com/hc/en-us/articles/16055441447709-Dedicated-Server-Configuration), [Steam-App 2278520](https://store.steampowered.com/api/appdetails?appids=2278520). Keen unterstützt Windows. Wine im Linux-Container ist experimentell. UDP 15637, vollständiges Datenverzeichnis als Docker-Volume.

Etappe 6, geprüft 22.12.2026: [Installation](https://open.mp/docs/server/Installation), [Linux](https://open.mp/docs/server/LinuxServerInstallation), [Konfiguration](https://open.mp/docs/server/config.json), [Release 1.6.7.3218](https://github.com/openmultiplayer/open.mp/releases/tag/v1.6.7.3218). Linux x86 auf amd64, lokales UDP, RCON aus, kein Internet-Listing. Manueller Gamemode-Wechsel nur gestoppt. Eigene Pawn-Skripte sind ausführbarer Code; nur vertrauenswürdige AMX-Dateien verwenden.

Anbieterprüfung 22.12.2026 (ohne Integration):
- [FTB](https://www.feed-the-beast.com/blog/p/ftb-api): Drittanbieter-API mit eigenem User-Agent erlaubt. StoneBlock 3 und [Linux-Serverinstaller](https://docs.feed-the-beast.com/docs/support/Guides/Server) erreichbar. Bevorzugter Kandidat, Installer isolieren und [Mod-Bedingungen](https://www.feed-the-beast.com/policies/modpacks-mods-policy) beachten.
- [ATLauncher](https://wiki.atlauncher.com/api-docs/v1/public/packs/): GET /v1/packs/full/public liefert 145 Einträge, 60 öffentliche Anfragen/Minute. Keine bestätigte generelle Serverpaket-Freigabe; [Bedingungen](https://atlauncher.com/terms-of-service) vor Integration klären.
- [Technic](https://api.technicpack.net/): Tekkit-Metadaten mit Build-Parameter und offizieller Server-ZIP-Link erreichbar; ohne Parameter HTTP 401. Drittanbieter-Nutzungsrecht nicht bestätigt. Keine Launcher-Identität vortäuschen.

Quellen für 5b, geprüft am 21.12.2026: [Modrinth-Format](https://support.modrinth.com/en/articles/8802351-modrinth-modpack-format-mrpack), [CurseForge-API](https://docs.curseforge.com/rest-api/), [Mojang-Versionsmanifest](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json). Die Installation verwendet die genaue Loader-Version aus dem Pack. CurseForge benötigt eine prüfbare Mod-Liste im Serverarchiv. Ohne Downloadfreigabe werden Originaldateien per Upload mit Prüfsumme angefordert. Nur manuell ausgewählte vertrauenswürdige Packs installieren.

Quellen für 5a, geprüft am 21.12.2026: [Paper Fill](https://docs.papermc.io/misc/downloads-service/), [Purpur](https://purpurmc.org/docs/purpur/installation/), [Vanilla](https://www.minecraft.net/en-us/download/server), [Fabric](https://fabricmc.net/use/server/), [Quilt](https://quiltmc.org/en/install/server/), [Forge](https://files.minecraftforge.net/net/minecraftforge/forge/), [NeoForge](https://docs.neoforged.net/user/docs/server/).
`templates/minecraft.yaml` gruppiert die sieben Profile. Die Auswahl beginnt bei Minecraft 1.20 und hängt vom Anbieter ab. Forge verwendet empfohlene Builds, NeoForge numerische Releases. Versionswechsel bestehender Instanzen unterstützt derzeit nur Paper.

| Etappe | Verzeichnis | Ergebnis und Abnahmetest |
|---|---|---|
| 1 | `packages/templates`, `templates`, `scripts`, `tests` | YAML einlesen, Typen prüfen, fehlerhafte Vorlagen ablehnen |
| 2 | `apps/panel/api`, `apps/panel/web`, `packages/docker`, `packages/sources`, `images/runtime` | Login, fortsetzbarer Popup-Assistent, EULA inklusive Ablehnung und Textänderung, Fill v3, Java-Automatik, RAM-Feld, Paper installieren, verbinden, stoppen, erneut starten; Persistenz prüfen |
| 3 | `apps/panel`, `packages/config`, `packages/docker` | Mehrserververwaltung, Ports, Kontakt, RAM, Version mit Upgrade-Sicherung, Live-Daten, Logs, gruppierte Properties mit Suche, Editor und Spielerverwaltung; zwei echte Server testen |
| 4 | `packages/config`, `apps/panel/api`, `tests` | Backup, Vorschau, Konfliktentscheidungen und Rollback; Dateiinhalte und Weltprüfsummen bei Erfolg und Abbruch vergleichen |
| 5a | `packages/sources`, `templates`, `apps/panel` | Serverart beim Anlegen wählen: Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge. Kompatible Minecraft-, Loader- und Java-Version automatisch ermitteln. Jede Art nach aktueller offizieller Anleitung echt installieren und starten. |
| 5b | `packages/sources`, `apps/panel` | Modpacks zuerst Modrinth, danach CurseForge mit eigenem API-Key. Nur serverfähige Inhalte passend zu Loader und Version anzeigen. RAM und freien Speicher inklusive Entpacken vorab prüfen. Java nach Loader-Anforderungen, nie nach Paper-Tabelle (Forge 1.12.2: Java 8). |
| 6 | `templates`, `apps/panel` | GTA San Andreas Multiplayer über open.mp; eigene Gamemodes sicher hochladen und starten |
| 7 | `images/runtime`, `templates` | Enshrouded als Windows-Server mit Wine/Proton; Start, Verbindung und Persistenz prüfen |
| 8 | `packages/sources`, `templates` | CS2: freien Platz auf Zielvolume vor Download prüfen, Steam-Token abfragen; Mangel und ungültige Eingaben testen |
| 9 | `templates`, `packages/sources`, `packages/docker`, `packages/secrets`, `apps/panel` | FiveM (GTA V Legacy oder Enhanced): vor Download Ausgabe wählen, aktuelle Cfx-Artefakte und Lizenzrevision prüfen, Cfx-Registrierungsschlüssel blockierend abfragen/verschlüsselt speichern, FXServer isoliert installieren und starten. Keine GTA-Dateien beziehen. Status für Container, FXServer-Bereitschaft, Cfx-Schlüsselauthentifizierung und echten Clientbeitritt getrennt ausweisen. Zunächst nur Linux-Courtesy-Port und entsprechend als experimentell behandeln. |
| 10 | `deploy`, Projektwurzel | Erste Veröffentlichung: docker-compose.yml, Installationsscript, Image-Build, README; Neuinstallation auf leerem Linux-Host prüfen |
| nach 10 | Optional: ZFS auf Linux | Nur vormerken: Auf Linux-Hosts mit ZFS Snapshot-Backups anbieten. Bisherige Backups bleiben Standard. Für konsistente Snapshots den Server kurz anhalten oder Speichervorgänge pausieren und anschließend fortsetzen. Zusätzlich Export auf anderes Laufwerk oder anderen Rechner ermöglichen. |
| 11 | `templates`, `packages/sources`, `apps/panel` | CS:GO Legacy und Battlefield 3 (Venice Unleashed, eigene Spieldateien und Keys) nur nach Machbarkeitsprüfung, in der UI als „Experimentell“ markieren. Für Battlefield 3 ausschließlich einen vom Nutzer explizit ausgewählten Host-Ordner vorsehen: keine Browser-Uploads und keine freien Pfade, schreibgeschützt in alle BF3-Server mounten, gemeinsam nutzbar. Ordnerinhalt/Lizenzweg vor Umsetzung prüfen |

Plugins (Paper/Purpur) und Mods (Fabric, Quilt, Forge, NeoForge) getrennt verwalten. Vanilla bietet beides nicht an. Wechsel der Serverart legt eine neue Instanz mit eigenem Volume an. Die bestehende Instanz bleibt erhalten.

Nach jeder Etappe, einschließlich 5a, Testergebnisse und offene Punkte vorlegen und Freigabe abwarten. Vor jeder Spielintegration aktuelle offizielle Anleitungen prüfen, Quellen und Datum festhalten. Keine unbestätigten Downloadwege anbieten.

## Ein-Klick-Installation und Popups ab Etappe 2

Verbindliche Vorgaben für Zugangsschlüssel, blockierende In-App-Dialoge und automatisches Fortsetzen neuer Spiele: [GAME-INTEGRATION-GUIDE.md](GAME-INTEGRATION-GUIDE.md).

„Tresor“ und Installationsdialog verwenden denselben Speicher. CurseForge gilt panelweit, Steam-Tokens pro Server. Nur ein positiver Anbietercheck ergibt „geprüft“. Verschlüsselte SQLite-Daten und die separate Schlüsseldatei unabhängig sichern. Beim Umzug die Originaldatei über `PANEL_KEY_FILE` einbinden. Ohne sie lassen sich gespeicherte Werte nicht wiederherstellen.

Automatisch ermittelbare Angaben selbst beschaffen. Vor dem Spieledownload Metadaten, Speicher, Laufzeit, Ports und alle bekannten Anforderungen prüfen. Der Nutzer bekommt pro Spiel einen sichtbaren Installationsleitfaden von Voraussetzungen und Konto/API-Key/Steam-Token über Lizenz und Installation bis zum Verbindungs-/Clienttest. Nur bei fehlenden Angaben ein Popup mit Bezeichnung, Zweck, Bezugslink, passendem Eingabefeld und sofortiger Prüfung zeigen. Lokale Formatprüfung und tatsächliche Anbieterbestätigung getrennt ausweisen. Bei später erkannten Anforderungen pausieren.

EULA-Popup mit Volltextlink, zwei gleichwertigen Schaltflächen „Annehmen“ und „Ablehnen“, ohne Vorauswahl oder automatische Bestätigung. Ablehnung beendet den Job und räumt temporäre Daten und Reservierungen auf. Aktive Installationen müssen jederzeit stoppbar sein: Fetches und Docker-Installer abbrechen, temporäre Container/Volumes entfernen und Abbruch sichtbar bestätigen. Der geprüfte Entwurf und verschlüsselte Zugangsdaten bleiben nach „Installation stoppen“ zum Fortsetzen erhalten; „Installation abbrechen“ verwirft den Entwurf getrennt. Schließen pausiert den Assistenten; Job, Schritt und geprüfte Eingaben persistent speichern und beim Fortsetzen erneut prüfen. Geheimnisse verschlüsselt mit getrennt verwaltetem Schlüssel halten, nur Referenzen im Job, keine Werte in Logs, URLs oder Startargumenten. Uploads isoliert prüfen, keine vom Nutzer bestimmten Zielpfade.

Zustimmung pro Nutzer, Lizenz-ID, URL und SHA-256 des maßgeblichen Lizenztexts mit UTC-Datum speichern. Bei geändertem Text vor Fortsetzung, Installation oder Update neu fragen. Bei unerreichbarem oder unklarem Lizenzstand pausieren.

### Paper: Auswahlvertrag

Geprüfte Quellen: [PaperMC Downloads Service](https://docs.papermc.io/misc/downloads-service/) und [Java-Tabelle](https://docs.papermc.io/paper/getting-started/) (21.12.2026).
Etappe 2: `https://fill.papermc.io/v3/projects/paper` zur Laufzeit mit identifizierendem User-Agent inklusive echter Kontaktadresse abrufen. Alle Versionsgruppen numerisch absteigend durchsuchen, je Version `/versions/{version}/builds` anhängen. Nur reguläre Releases und exakt `STABLE` berücksichtigen. Fehlt ein stabiler Build, ältere Version prüfen. Bei API-Fehler abbrechen und Wiederholung anbieten. `server:default` und SHA-256 prüfen, Auswahl am Job fixieren. Keine stillen Updates.

`packages/templates/paper.ts` prüft die Auswahlregeln offline. 26.x → Java 25, 1.20/1.21 → Java 21, ältere Versionen nach Tabelle. Unbekannte Versionsfamilien sperren. Im Panel `heapMiB` als editierbares Zahlenfeld vor Installation und bei späteren Änderungen anbieten. Standard 2048 MiB, Vorlagengrenzen 1024–65536 MiB, zusätzlich Host- und Containerlimit mit JVM-Reserve berücksichtigen. Änderung greift beim nächsten Start.

## Geplanter Betrieb

Ein Panel-Container liefert React und die Fastify-API unter derselben Origin aus. SQLite liegt auf einem persistenten Panel-Volume. Tabellen: Benutzer, Sitzungen, Server, Portreservierungen, Lizenzbestätigungen, Jobs, Releases, Standarddateien, Backups und Konfliktentscheidungen. Pro Server höchstens ein schreibender Job. Nach Neustart Jobzustand mit Docker und dem aktiven Release abgleichen.

Ersteinrichtung über kurzlebigen Einmalcode aus der lokalen Installation. Passwort mit Argon2id speichern, Anmeldung begrenzen, Sitzungen widerrufbar machen. HttpOnly-/SameSite-Cookies, Secure über HTTPS, CSRF-Schutz. Nur Einrichtung und Anmeldung öffentlich; auch Logs und Ereignisstreams erfordern Berechtigung. Standardmäßig lokal binden, Fernzugriff über TLS.

1. Nutzer wählt Spiel und bestätigt die verlinkte Lizenz ausdrücklich. Nutzer, Zeitpunkt, URL und Vorlagenstand speichern. Erst dann herunterladen oder `eula.txt` erzeugen.
2. API reserviert Ports und erzeugt interne IDs. Fortschritt als persistente Schritte: Vorbereiten → Herunterladen → Prüfen → Einrichten → Starten → Erreichbarkeit prüfen. Prozentwerte nur bei bekannter Gesamtgröße. Aufklappbares, begrenztes Log ohne Geheimnisse. Beispiel: „Der Port ist belegt. Wähle einen anderen Port oder lass das Panel einen freien suchen.“
3. Offizielle API auf konkrete Build-ID auflösen, Downloadziel und Prüfsumme prüfen. SteamCMD später mit fester Argumentliste, App-ID und eigenem Zielverzeichnis. Keine Spieldateien im Runtime-Image.
4. Pro Instanz ein eigener Container und ein eigenes benanntes Volume. Release-Dateien getrennt von persistenten Nutzerdaten halten. Ressourcen begrenzen, als unprivilegierter Benutzer starten, Capabilities entfernen, kein Host-Netzwerk. Status aus Docker, Bereitschaft und Spielerzahl über unterstützte Spielprotokolle; fehlende Werte als „unbekannt“ anzeigen.

### Vertrauensgrenzen

Nur das interne Docker-Modul darf den Socket ansprechen. Operationen wie `create(serverId)`, `start`, `stop`, `restart`, `stats`, `logs` verwenden intern erzeugte Namen, geprüfte Eigentümer-Labels und fest zugeordnete Images. Kein generischer Docker-Proxy, kein freies Exec, keine Hostpfade oder Shell-Strings. Spiele erhalten keinen Socket. Ein kompromittierter Panel-Prozess mit Socket-Zugriff kann dennoch den Host übernehmen.

Dateizugriff über einen fest definierten Helfer am jeweiligen Volume. Unter Linux relativ zu einem geöffneten Verzeichnis mit `openat2` und `RESOLVE_BENEATH | RESOLVE_NO_SYMLINKS | RESOLVE_NO_XDEV`. Nur reguläre Dateien, keine Mehrfachlinks, Größenlimit, atomarer Austausch und Versionsprüfung. Bei fehlender Unterstützung Zugriff verweigern. Editor zunächst nur für freigegebene Konfigurationsdateien. Weltpfade einschließlich abweichender Weltverzeichnisse zur Laufzeit ausschließen. YAML-Pfadprüfung allein genügt nicht.

## Vorlagenvertrag v2

Referenz: `templates/paper.yaml`. Verbindliche Regeln: `packages/templates/index.ts`.
Nur lokal geprüfte, schreibgeschützt bereitgestellte Vorlagen, keine Uploads aus dem Browser. Dateiname `<id>.yaml`, UTF-8, maximal 64 KiB, ein Dokument, keine Aliase. Bei Installation den geprüften Vorlagenstand festhalten.

| Feld | Bedeutung |
|---|---|
| `schema`, `id`, `name`, `experimental` | Version 2, eindeutige ID, Anzeigename und experimenteller Status. Legacy und VU erfordern `true`. |
| `source.kind` | `paper` (fill-v3, latest-stable, STABLE), `modpack` (provider modrinth/curseforge, loader auto), `steamcmd` (appId, optional branch), `openmp`, `venice-unleashed`. |
| `requirements` | Geordnete Liste mit eindeutiger `id`, `label`, `purpose`, HTTPS-`url` und `type`. Mindestens eine `eula` mit `revision: content-sha256`. Weitere Lizenzen separat bestätigen. |
| `type: secret` | `validator`: `curseforge-api-key`, `steam-token`, `server-key` oder `game-key`. Ausschließlich Abfragebeschreibung. |
| `type: upload` | `required` und `validator`: `gamemode`, `game-files` oder `key-file`. |
| `type: pack` | `validator: catalog` für Pack- und Versionsauswahl. |
| `diskMiB` | `auto` für Ermittlung durch Anbieteradapter oder positiver Mindestplatz in MiB. Bei CS2 Pflicht; bei unbekanntem Bedarf pausieren. |
| `runtime`, `start`, `heapMiB` | `java-auto`, `linux`, `wine` oder `proton`. Paper nutzt eine feste Argumentliste mit typisiertem Heap-Platzhalter. Weitere Spiele referenzieren geprüfte Startprofile. Java-Profile benötigen Heap-Feld mit Label, Minimum, Standard und Maximum. |
| `ports` | Logische ID, interner Port 1–65535 und `tcp` oder `udp`. Externe Ports verwaltet das Panel. |
| `protected` | Relative, von Änderungen ausgeschlossene Pfade; keine Freigabe anderer Dateien durch Weglassen. |
| `configs` | Relative Datei, `format`, optionale Formularfelder `options`. Nur deklarierte Dateien kommen für den Merge infrage. |
| `options` | `key` als Pfadsegmentliste, `label.de` und ggf. weitere Sprachen; `boolean`, `integer` mit Grenzen oder `choice` mit Werteliste. Standardwerte aus Originaldateien lesen. |

Bei `properties` ist der Schlüssel ein einzelnes Segment, bei `ini` optional mit Abschnitt davor, bei `json` und `yaml` ein verschachtelter Pfad. `unknown` erlaubt keine Formularfelder. Neue Spiele innerhalb vorhandener Quellen und Startprofile sollen allein per YAML hinzukommen. Weitere API-Protokolle, Binärtypen oder Startmechanismen benötigen zunächst eine geprüfte Erweiterung. Die synthetischen Beispiele in `tests/templates.test.ts` prüfen nur das Format. Die zugehörigen Adapter folgen in der jeweiligen Etappe.

## Update, Backups und Rollback (Etappe 4)

Manuelle und zeitgesteuerte Sicherungen sowie Upgrade-Backups teilen ein konfigurierbares Limit je Server (1–100, Standard 5). Laufende Instanzen für eine konsistente Kopie kurz stoppen und anschließend wieder starten. Zeitplan (0 = aus, sonst 1–720 Stunden), Sicherungsverzeichnis und nächste Fälligkeit in SQLite speichern. Nach Panel-Ausfall eine fällige Sicherung nachholen. Alte Sicherungen erst nach erfolgreicher Prüfung der neuen Kopie entfernen. Eine manuelle Senkung des Limits löscht überzählige Kopien nach Bestätigung. Docker-Volumes liegen auf demselben Host und schützen nicht vor dessen Ausfall.

Für jede konkrete Build-ID in einem leeren, isolierten Arbeitsbereich unveränderte Standarddateien erzeugen und mit Pfad, Format und Prüfsumme archivieren. Niemals eine vorhandene Nutzerdatei als Standard übernehmen. Falls die Erzeugung einen Start erfordert, nur nach Lizenzbestätigung und ohne Zugriff auf die echte Welt.

Vor jedem Update Server sauber stoppen, vollständiges Backup einschließlich Spielständen in separatem Speicher anlegen und prüfen. Bei Fehler abbrechen. Neue Version separat vorbereiten. Für jede Option alten Standard A, Nutzerstand U und neuen Standard N vergleichen. „Fehlt“ unterscheidet sich von `null`. Regeln in Reihenfolge:

1. Entfernter Standardschlüssel oder mögliche Umbenennung: Entscheidung anfordern, keine automatische Zuordnung. Beide Werte gegenüber A geändert: ebenfalls nachfragen.
2. Nur Nutzeränderung: U behalten, einschließlich eigener Schlüssel und bewusster Löschungen. Nur Standardänderung oder neue Option: N übernehmen. Sonst U beibehalten.
3. Bei unbekanntem Format, fehlendem Ausgangsstand, mehrdeutigen Schlüsseln oder nicht verlustfrei lesbaren Dateien die Originaldatei erhalten und manuelle Prüfung verlangen. Listen zunächst als einen Wert betrachten.

Konfliktdialog zeigt Pfad, Schlüssel, A/U/N und Auswahl pro Konflikt. Bis zur Freigabe bleibt das aktive Release unverändert. Vor Übernahme Nutzerstand erneut prüfen. Formatbewusst schreiben, Kommentare und unbekannte Inhalte erhalten. Release und Konfiguration über protokollierten Wechsel aktivieren. Bei Fehler vorherigen Stand reaktivieren.

Ein-Klick-Rollback stellt bei Paper `server.jar` und `server.properties` wieder her. Backup von Spielständen niemals automatisch zurückspielen. Das Spiel selbst kann beim Start Weltdaten migrieren; bei älterer Minecraft-Version Start blockieren und warnen. Die separate Aktion „Als neuen Server kopieren“ stellt eine vollständige Sicherung in ein neues Volume mit eigenem Port wieder her. Das Original bleibt erhalten.

## Lokale Prüfung

Node.js ab 24, `npm ci`, `npm run check`, `npm run templates`, `npm test`. Diese Prüfungen benötigen weder Docker noch einen Spieledownload.
