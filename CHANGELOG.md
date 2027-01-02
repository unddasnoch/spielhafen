# Changelog

## [2.2.2] - 2027-01-02

### Added
- Verwaltung mehrerer gespeicherter playit.gg-Adressen je Port und Protokoll für lokale Server mit vorbereitetem playit.gg-Zugriff.
- Wiederkehrende Zeitpläne: Intervall, täglich oder wöchentlich, einmalig sowie Konsolenbefehle. Aufgaben lassen sich pausieren, fortsetzen, sofort ausführen und löschen.
- Mod-IDs für unterstützte ARK-Server eintragen und Mods entfernen. Mod-Dateien werden weiterhin über die alten Spieladapter verwaltet; der Upload im neuen Design ist noch offen.

### Changed
- Die Spielzugriffsauswahl zeigt für Servererstellung und Entwürfe wieder den passenden Netzwerkweg und die playit.gg-Option.

### Fixed
- Lokale Server zeigen gespeicherte playit.gg-Adressen getrennt von Heimnetzadressen an.

### Known issues
- Weitere Spiele, Mod-Uploads, gemeinsame Rollenverwaltung des lokalen Spielinventars und native CasaOS-Abnahme stehen aus.

## [2.2.1] - 2027-01-02

### Added
- Eigentümer können unterstützte lokale Spielserver direkt im Katalog installieren. Ein Servername, Pflichtports, Spielerlimits, Ressourcen und Versionsauswahl je nach Spiel. Entwürfe stehen separat als Beta unter Patch Notes.
- Die Serverdetails verbinden Steuerung, Konfiguration, Dateien, Sicherungen und einmalige Zeitpläne mit den lokalen Spieladaptern. Der komplette Ablauf wurde mit open.mp geprüft.
### Changed
- CasaOS: Neuinstallation mit getrennten Speicherorten oder Wiederherstellung. Panel-Updates über die Oberfläche benötigen die neue Host-CLI, systemd und `spielhafen web-updates`.
### Fixed
- Die Servererstellung zeigt nur ein Namensfeld. Neue CasaOS-Installationen verwenden private Hostpfade, damit der Editor keine Volume-Namen durch `[object Object]` ersetzt.
### Known issues
- Neue lokale Spiele verwenden ein separates Inventar. Vor Updates beide vollständigen Panel-Speicher getrennt sichern. Keine automatische Übernahme von 1.x. Weitere Spieltests, gemeinsame Rollenverwaltung und native CasaOS-Abnahme stehen aus.

## [2.1.3] - 2027-01-02

### Added
- Linux-Terminalinstallation mit `spielhafen status`, `start`, `stop`, `restart`, `update`, `uninstall` und `restore`. Die Deinstallation unterscheidet Panel, Paneldaten und bestätigte lokale Spielserver.

### Changed
- CasaOS wird für Heimnetz, lokalen Zugriff und VPS erkannt. Für lokales Panel und VPS bleibt die Docker-Portbindung auf Loopback beschränkt.

### Fixed
- Die automatisch registrierte CasaOS-App verwendet externe Docker-Volumes für Daten und Schlüssel, damit sich die App separat entfernen lässt.

### Known issues
- Die Verwaltung setzt eine neue Terminalinstallation voraus. Keine automatische Übernahme alter Container. Native CasaOS-Abnahme offen.

## Webinstaller · 2027-01-02

- Neue Heimnetzinstallationen auf CasaOS werden mit `casaos-cli` als App registriert. Die Importvorlage enthält Name, Logo und HTTPS-Adresse. Bestehende Legacy-Container bleiben unverändert.

## [2.1.2] - 2027-01-02

### Added
- Der Terminal-Installer bietet Heimnetz, nur diesen Rechner und VPS mit SSH-Tunnel an. Er zeigt die stabile Version vor der Installation an und verwendet den Digest aus dem GitHub-Release.

### Changed
- `latest` und `2` folgen der aktuellen stabilen 2.x-Version. Bestehende 1.x-Installationen vor dem nächsten Pull ausdrücklich auf `ghcr.io/unddasnoch/spielhafen:1.25.0` festlegen. Es gibt keine automatische Migration.

### Fixed

- CasaOS: LAN-IP, externer Port und Paneladresse gemeinsam konfigurieren. Der 2.x-Quellstand prüft einen optionalen `PANEL_PUBLIC_HOST` gegen `PANEL_ORIGIN`. Der 1.x-Quellstand vermeidet ungeprüfte Container-Links und erklärt bei HTTP 403 die Docker-Portbindung.
- Die Docker-Steuerung lehnt unbekannte Aktionen vor dem Docker-Zugriff ab und prüft bei isolierten Zielen zusätzliche Hostrechte, Geräte und Portfreigaben.
- Einheitliche HTTP-Schutzregeln für Panel, API und Fehlerantworten. Git und Docker schließen weitere private Dateitypen aus.
- Versionsangaben im Panel folgen der Paketversion. Die Live-Prüfung für Serverkennzahlen, Benutzer und Sitzungen folgt der neuen Navigation.

### Known issues
- Alte Containerkonfigurationen sind nicht direkt mit 2.x kompatibel. Native Plattformabnahme und allgemeine Spielinstallation bleiben offen.
## [2.1.1] - 2027-01-02

### Added
- Serverdetails: Seitenmenü mit Symbolen und den Gruppen Betrieb, Konfiguration und Wartung. Auf schmalen Bildschirmen steht eine gruppierte Auswahl bereit.

### Changed
- Meine Server: gleich große Zeilen mit Spielbild links, festen Spalten für Kennzahlen und Adressen sowie einem Zahnrad für Details und Einstellungen.
- Kompakte Serverkarten mit runden Online-/Offline-Anzeigen. Veraltete Messwerte bleiben grau und unbekannt; eine bestätigte Spielantwort erscheint separat.

### Fixed
- Die Navigation der Serverdetails bricht nicht mehr in mehrere ungleich lange Schaltflächenreihen um.

### Known issues
- Online bezeichnet den laufenden Container. Die externe Erreichbarkeit bleibt ungeprüft. Der Umfang der Serververwaltung entspricht 2.1.0.

## [2.1.0] - 2027-01-02

### Added
- Eigentümer können vorhandene playit.gg-Adressen pro Port und Protokoll speichern und wieder entfernen.

### Changed

- Meine Server: kompakte, einzeln kopierbare Spieladressen nach lokalem Zugriff, Heimnetz und playit.gg gruppiert. Mehrere Ports, TCP/UDP und Verwendungszweck bleiben sichtbar. Die API berücksichtigt Netzwerkrechte und blendet Verwaltungsports aus.

### Fixed
- Die Serverliste zeigt mehrere Zuordnungen an. Bei unbekannter LAN-IP bleibt der Port sichtbar.

### Known issues
- Gespeicherte Adressen werden nicht live mit dem Tunnelanbieter synchronisiert. Die allgemeine Spielinstallation und die native Plattformabnahme sind offen.

## [2.0.0] - 2027-01-01

### Added
- Unraid-Vorlage mit automatischer privater IPv4, Socket-Gruppe und Einrichtung leerer Appdata-Verzeichnisse.
### Changed
- Eigenständiges Go-Panel für Neuinstallationen mit React und HTTPS.
### Fixed
- Die Unraid-Einrichtung benötigt keine manuell eingegebene IP oder GID.
### Known issues
- Keine direkte 1.x-Migration. Katalogentwürfe ersetzen keine vollständige Spieleinstallation. Native Plattformabnahme und G24 offen.

### Entwicklung

- Added: Separates Kopierfeld für die Paketvorbereitung auf Debian und Ubuntu, einschließlich CasaOS mit APT.

- Added: Website-Schnellstart für Linux-Terminals mit privatem Einrichtungscode, optionalem LAN-Modus für CasaOS und separatem SSH-Zugang für VPS.

- Changed: Abgleich von README und Website mit dem gemeinsamen Spielinventar und dem geprüften Quellstand der Installationsanleitung.

- Added: Optionaler Offline-Testserver für open.mp im Katalog mit vorbereitetem Image und Volume, Eigentümerprüfung und Schutz gegen doppelte Erstellung.

- Fixed: Bei bestehendem TLS-Schlüsselvolume und fehlender aktiver Datengeneration bricht die Vorschau ab, bevor sie eine neue Ersteinrichtung anlegen kann.

- Added: Isolierte HTTPS-Neuinstallation der Go-Vorschau mit Compose, Linux-Vorprüfung und Tests zum Datenerhalt.
- Changed: „Bots & Dienste“ erklärt Discord-Bots und Java-Dienste im Panel.
- Known issues: Native NAS-Prüfungen und das veröffentlichte 2.0-Image stehen aus.

- Added: Optionale Hostverwaltung mit ausgehendem Go-Agenten, gegenseitiger TLS-Authentifizierung, Einmalkopplung, Widerruf und getrennten Start- und Stoppaufträgen.
- Added: Backend-Prüfstand für kontrollierte Umzüge zwischen vorab eingebundenen Speichern mit Vergleich und Rückkehrschutz.

- Added: Zehn Diagnosecodes mit Plattformhilfe, geschützte Vorschläge für Portgruppen und lokaler Diagnoseexport ohne Rohprotokolle.
- Changed: Wiederverbindung begrenzt und abbrechbar. Startversuche nach Abbrüchen werden begrenzt und bei kritischen Beobachtungen gesperrt.

- Added: Fünfstufige Ersteinrichtung für neue private 2.0-Testinstallationen mit lokalem Einmalcode, Fortsetzung nach Neustart und lokalem Java-Statustest. Die Modusauswahl öffnet keine Ports.

- Added: Responsive DE/EN-Navigation, Katalog mit Favoriten, Verlauf und Varianten, geschützte Entwürfe, Tresoransicht und animierte Netzwerkwege in der 2.0-Entwicklungsansicht.
- Changed: Bei Serverbestand öffnet sich die Serverliste. Entwürfe speichern normale Einstellungen und fordern Zugangsdaten erneut an.
- Known issues: Die 2.0-Katalogansicht speichert Vorbereitungen. Produktive Installationen, Netzwerkänderungen und Panel-Reset sind dort noch nicht aktiviert.

- Added: Benutzer- und Sitzungsverwaltung mit zeitlich begrenzten Einladungen, eigenen Rollen, Gerätewiderruf und Prüfprotokoll in der HTTPS-Entwicklungsansicht.
- Changed: Serverseitige Rechteprüfung nach Host, Server und Aktion. Der letzte Eigentümer bleibt geschützt. Widerrufene Sitzungen verlieren Zugriff auf Live-Daten und wartende gerätegebundene Aufgaben.

- Added: Getrennte Updatepläne für Panel, Spiele, Mods und Software mit gemeinsamer Rückkehr von Version und Daten. Eigentümer können die geschätzte Speicherfreigabe und Ausschlussgründe für erfasste Images prüfen.
- Changed: Abgebrochene Installationen werden protokolliert. Laufende und gestoppte Container, geteilte Layer und Rückkehrimages werden bei der Bereinigung berücksichtigt.

- Added: Go-Prüfstand für verschlüsselte Sicherungen, getrennte Panel- und Schlüsselarchive, private Wiederherstellungskopien und Rückkehrpunkte. Docker-Stopp und Wiederanlauf sowie Tagespläne mit Schutz vor doppelter Ausführung.

- Added: Serverkarten, rollenabhängige Detailansichten, HTTPS-Anmeldung und Live-Aktualisierung per SSE für aktivierte 2.0-Testdaten. Docker-Status, CPU, RAM, Volume-Größe und Minecraft-Java-Status werden getrennt erfasst.
- Changed: Statusverlauf und Konsolenauszug sind begrenzt. Die Oberfläche lädt nach Rückkehr in den Tab neu und zeigt fehlende Werte als unbekannt.
- Known issues: Die Ansichten sind lesend. Die Java-Abfrage benötigt eine erreichbare Docker-Bridge. Spielabhängige Daten anderer Adapter können fehlen.

## [1.25.0] - 2026-12-31

### Added
- Geführte Ersteinrichtung, playit.gg-Verknüpfung, animierte Netzwerkwege und geschützter Panel-Reset mit Datenbanksicherung.
### Changed
- Standard bereitet neue Spielserver für Heimnetz und manuelle Routerweiterleitung vor. Einrichtungshilfen für Debian, Ubuntu, CasaOS und Unraid.
### Fixed
- Relay-Modus erfordert einen gestarteten Agenten. Spieladressen berücksichtigen den Host statt der Docker-Bridge.
### Known issues
- Native NAS- und Linux-Prüfungen sowie externe Spielbeitritte stehen aus. Die separate Go-Oberfläche bleibt eine Entwicklungsvorschau.

## [2.0.0-dev] - 2026-12-31

- Added: Serverkarten für A15.1 mit separater Darstellung fehlender und veralteter Messwerte. Live-Anbindung offen.

- Debian/Ubuntu, CasaOS und Unraid: Einrichtungscode-Hilfe, Spieladressen und Docker-Vorlagen aktualisiert. Die README beschreibt die separate Image-Auswahl für den Entwicklungsstand.

- Changed: Standard zeigt Heimnetz und Internet per manueller Portfreigabe. Der Portmanager zeigt die Weiterleitungsziele für Spielports.

- Changed: Netzwerkdiagramme animieren den Datenfluss fortlaufend und bieten Pause und Fortsetzen.

- Changed: Standard zeigt Gerät und Heimnetz. Netzwerkdiagramme trennen Panel, Heimnetz und externe Zugänge mit wiederholbarer Animation.
- Added: Projektlizenz AGPL-3.0-only für eigenen Code, Lizenzdatei in den Panel-Images und Quellcode-Links.

- Changed: System → Weg & Zugriff verwendet die Modusauswahl der Ersteinrichtung. playit.gg erfordert auch beim Wechsel einen gestarteten Agenten.
- Added: Auf Ersteinrichtung zurücksetzen mit Datenbanksicherung, Admin-Passwort, gegebenenfalls zweitem Faktor und RESET-Bestätigung. Entfernt Panel-Konten, Sitzungen und Zugriffsprofil. Spielserver, Welten, Spielzugangsdaten und externe Tunnel bleiben erhalten.

- Changed: „Mit playit.gg verbinden“ öffnet die Freigabe direkt in einem neuen Tab. Bei blockierten Pop-ups bleibt der Link verfügbar.

- Changed: Minecraft Java zeigt zuerst die Lizenz und danach Name, TCP-Port, Spielerlimit und Whitelist. Portauswahl mit Prüfung und Entwurfsspeicherung.
- Fixed: Ausstehende playit.gg-Adressen werden automatisch nachgeladen, auch bei Rückkehr zum Tab.

- Changed: Neue Spielserver durchlaufen den Erststart und stoppen automatisch. Während der Initialisierung bleiben Serverdetails und Einstellungen gesperrt. Manuelle Starts bleiben unverändert.
- Fixed: Das Windows-Testskript erkennt Spielcontainer auch über die gespeicherte Docker-ID.

- Added: „Frisch starten.cmd“ für Windows-Testinstallationen. Öffnet die Ersteinrichtung erst nach Docker- und API-Prüfung. Alte Datenvolumes bleiben erhalten.

- Added: playit.gg einmalig als selbstverwalteten Agenten verbinden und Tunnel für neue, ausdrücklich ausgewählte Server beim Start anfordern.
- Fixed: Windows-Testport für TCP und UDP außerhalb fortlaufender dynamischer Reservierungen wählen.
- Known issues: Automatische Anlage nach Kontofreigabe noch nicht live bestätigt. Beim Löschen oder Portwechsel bleiben Anbietertunnel bestehen.

- Changed: Minecraft Java zeigt die Option zum Trennen entfernter Spieler erst bei aktiver Whitelist. Neue Server bieten Heimnetz und Heimnetz + playit.gg.
- Fixed: LAN und playit.gg stehen untereinander im selben Adressblock. Ohne Tunnel erscheinen Anbieterlink und lokales Ziel.
- Added: Automatischer Adressabgleich mit playit.gg in „Meine Server“ und „Ports“.
- Known issues: Der getestete Agentenschlüssel erlaubt nur Lesezugriff. Tunnel beim Anbieter anlegen. Externe Erreichbarkeit ungeprüft.

- Changed: Neue Spielserver verwenden standardmäßig Heimnetz (alle IPv4-Schnittstellen). playit.gg ergänzt den direkten LAN-Zugang. Bestehende Entwürfe behalten ihre Auswahl. Separate RCON-Ports bleiben bei neuer Portbindung auf Loopback.

- Fixed: In der playit.gg-Ersteinrichtung bleibt der Abschluss bis zum bestätigten Agentenstart gesperrt. Vor dem Speichern wird der Container erneut geprüft.

- Changed: Eigener Abschluss für playit.gg mit Containerstatus und Link zur Onlineprüfung. „Meine Server“ zeigt passende Tunnelziele, Protokolle und kopierbare Spieladressen. Tunnel werden bei playit.gg angelegt.

- Fixed: Katalogsuche vom Login getrennt. Automatisch eingetragene Kontonamen werden beim Öffnen verworfen, Zurücksetzen leert auch den Feldinhalt.

- Changed: Nur Konto, Modus und Einrichtung als Schritte. Bestätigung, Systemprüfung, Speichern und Ergebnis im selben Fenster. Bei blockierter Prüfung bleibt der Entwurf bearbeitbar.

- Changed: Terminalbefehle der Einrichtungshilfe kennzeichnen die Ausgabe mit `Code:`.

- Changed: Zentrierter Fortschrittsdialog beim Start des playit-Agenten, bei der Systemprüfung und beim Speichern. Prüfdetails und Abschlussübersicht sind einklappbar.

- Changed: „Modus ändern“ oben in Einrichtung, Systemprüfung und blockiertem Abschluss. playit.gg mit Docker-Assistent, Schlüsselbeispiel und getrennten Schritten für Spielhafen und Anbieter.

- Changed: Dezenter Button am Einrichtungscode mit Restzeit vom Server, Countdown-Ring und Erneuerung nach Ablauf.

- Fixed: Das Codefeld bleibt nach Ablauf editierbar und erkennt eine zwischenzeitliche Erneuerung bei Eingabe.

- Changed: Docker Desktop unter Windows zeigt drei Schritte mit einem CMD-Befehl, der den Panel-Container über den lokalen Port findet.

- Added: Ein kopierbarer Befehl pro Installationsweg ohne Eingabe des Containernamens. Beim Einrichtungslink wird der Code automatisch übernommen.

- Added: Bebilderte Codehilfe im bisherigen Einrichtungsassistenten für Docker Desktop, Unraid/NAS, lokale Ordner und Installationslinks (DE/EN).

- Fixed: open.mp verwendet beim Import den vollständigen Filterscript-Pfad. Neue TShock-Installationen übernehmen Spielerlimit und Passwort in die native Konfiguration.

- Added: Isolierte Versionswechsel, Fehlstartprüfungen, Testmods und Plugin-Ladeprüfungen für G14 sowie SteamCMD-Datenvergleich.

- Fixed: Core Keeper erhält das Stoppsignal direkt. Der Starter unterdrückt die Ausgabe der generierten Zugangsdaten. Neue Valheim-Images verwenden SIGINT zum Speichern und Beenden.

- Fixed: Bedrock startet bei fehlender oder leerer server.properties nicht mit Ersatzwerten.
- Added: Isolierte G14-Prüfungen für Java, Bedrock, Factorio und Core Keeper. Core Keeper zweimal Exit 137 beim Stoppen, Weltübernahme offen.

- Added: Variantenmatrix mit Katalogabgleich und isolierte Praxistests für Terraria und open.mp.
- Fixed: TShock bricht bei fehlender, leerer oder unlesbarer Serverkonfiguration vor dem Start mit Exit 42 ab.

- Added: Installationsassistent und Go-Auftragsadapter mit Lizenzprüfung, isoliertem Entpacken, Konfigurationsprüfung und kontrolliertem Erststart.
- Known issues: Installationswege über Testadapter geprüft. Produktive Anbieter, Langzeitdownloads und echte Spielstarts stehen aus.

- Added: Versioniertes Register mit 911 Feldzuordnungen, Formular- und API-Prüfung sowie kontogebundene Konfigurationsentwürfe ohne Passwortwerte.
- Known issues: Herstellerstandards und Wirkung je Spiel müssen separat bestätigt werden. Komponenten noch nicht produktiv angebunden.

- Added: Prüfstand für private Netzwerkbindungen, TLS-Tunnelsteuerung und getrennte Auswahl für Panel und Spiele.
- Known issues: Anbieteranbindung und externe Spielverbindungen über Tunnel noch offen.

- Changed: Manuelle Portanleitung nur mit bestätigter LAN-Adresse; veraltete Routerprüfung oder geänderte Ports entwerten den Erreichbarkeitsstatus.

- Added: Eigentumsprüfung und ereignisgesteuerter Abgleich bestehender Freigaben im Routerprüfstand.

- Added: Lokale Routererkennung im isolierten Prüfstand mit begrenzten Antworten und Prüfung der Gateway-Adresse.

- Added: Isolierter Prüfstand für Routerzustimmung, Freigabejournal, Rücknahme und Erreichbarkeitsnachweise.
- Known issues: Keine automatische Routerfreigabe aktiviert. Geräte- und externe Clientabnahme stehen aus.

- Added: Serverbezogene Portgruppen, TCP-/UDP-Konfliktprüfung, getrennte Panelprofile und Bestätigungsfrist für Zugriffswechsel.

- Added: Dauerhafte Aufträge, Fortschrittsmessung, begrenzte Wiederholungen und wiederaufnehmbare Speicherwechsel mit SQLite-Zuordnung.

- Added: Geprüfter direkter Volume-Zugriff, Versionsvergleich beim Speichern und wiederaufnehmbare Speicherkopie.
- Fixed: Abweichende Verzeichniszeiten auf Windows blockieren keine inhaltlich identische Kopie mehr.

- Added: Getrennte Systemmessung und Ressourcenplanung mit Reservierungen und zweisprachigen Hinweisen.

- Added: Isolierter Sicherheitsadapter mit Argon2id, MFA, Sitzungswiderruf und Tresorrotation.
- Added: Docker-SDK, Ereignisbeobachtung und begrenzte Containerverwaltung für isolierte Profile.
- Changed: Testdaten nutzen den echten Node-Argon2id-Algorithmus der Vorversion.
- Fixed: FiveM-Test wählt einen gemeinsam freien TCP- und UDP-Port.
- Known issues: Sicherheitsadapter und Anzeigehilfe sind noch nicht mit der Panel-Oberfläche verbunden.

## [2.0.0-dev] - 2026-12-30

- Added: Go-Diagnose, React-Client und Offline-Migrationsbibliothek für SQLite-Testkopien.
- Changed: Getrennter v2-Build und CI mit Race-Tests.
- Fixed: Eingebettete SQL-Migrationen werden aus dem richtigen Unterverzeichnis geladen.
- Known issues: Produktivumschaltung, Docker-Bestandsprüfung und Schreibsperre der laufenden Dienste sind noch nicht angebunden.

## [1.24.0] - 2026-12-30

### Added
- Im Katalog startet Tippen direkt die Suche. Pfeile springen nach dem Scrollen zum Anfang und Ende der Liste.

### Changed
- Sobald ein lokaler Spielserver vorhanden ist, öffnet das Panel „Meine Server“. „Start“ erscheint nur bei leerer Installation.

### Fixed
- Die Rücknavigation aus den Patch Notes berücksichtigt vorhandene Server.

### Known issues
- Die ausstehenden Spielserver-Livetests aus Etappe 10 bleiben pausiert.

## [1.23.13] - 2026-12-30

### Added
- Lokaler Test für drei mögliche Satisfactory-Dateipfade sowie fehlende Serverdateien.

### Changed
- Die Installationsprüfung berücksichtigt das Unreal-Unterverzeichnis `FactoryGame/Binaries/Linux`.

### Fixed
- Satisfactory bricht bei einer dort vorhandenen Serverdatei nicht mehr wegen einer fehlenden Datei im Hauptordner ab.

### Known issues
- Nur mit lokalen Testdateien geprüft. Ein erneuter Steam-Download und Spielstart stehen aus.

## [1.23.12] - 2026-12-30

### Added
- Palworld: Crossplay, Administratorpasswort, zufällige Pal-Verteilung, Basisgrenzen und zusätzliche Spielregeln nach der offiziellen Konfigurationsreferenz.
- Project Zomboid: Das vom Panel erzeugte Startpasswort für den Administrator lässt sich nach erneuter Anmeldung kurz anzeigen.

### Changed
- Palworld unterstützt Bruchwerte für Erfahrungspunkte und prüft beim Erstellen die Abhängigkeiten von Zufallsverteilung, Hardcore, Schnellreise und Sprachchat.

### Fixed
- Die Bearbeitung von Palworld-Einstellungen und die RCON-Einrichtung unterscheiden Felder von gleichnamigen Zeichenfolgen in Texten oder verschachtelten Listen.

### Known issues
- Die Wirkung aller Palworld-Einstellungen im Spiel ist noch offen. Nach einer Passwortänderung im Spiel gilt das angezeigte Zomboid-Startpasswort möglicherweise nicht mehr.

## [1.23.11] - 2026-12-30

### Added
- Offline-Prüfung der Startargumente für Valheim, Soulmask und Rust.

### Changed
- Neue Valheim-Konfigurationen starten ohne öffentlichen Listeneintrag. Der Start erfordert ein eigenes Passwort.
- ARK: Survival Evolved verwendet SessionName und MaxPlayers in den jeweiligen INI-Abschnitten. Gespeicherte Formulare behalten Name und Plätze.

### Fixed
- Fehlende INI-Werte werden im richtigen Abschnitt ergänzt. Ungültige Schalterwerte bestehen die Rückleseprüfung für „aus“ nicht mehr.
- Soulmask übergibt Passwörter mit Leerzeichen jeweils als ein Argument.

### Known issues
- Bereits erstellte Container behalten ihr Startskript. Bestehende ARK-Dateien werden nicht automatisch umgeschrieben. Die Wirkung im Spiel ist noch offen.

## [1.23.10] - 2026-12-30

### Added
- Windrose-Einladungscode nach erneuter Admin-Bestätigung unter Konfiguration anzeigen.

### Changed
- Einladungscodes müssen aus 6 bis 32 Buchstaben oder Ziffern bestehen. Neue Entwürfe speichern nur die Auswahl für einen eigenen Code.

### Fixed
- Die normale Konfigurationsansicht, der Dateibrowser und Panel-Logs schützen Einladungscodes. Neue Windrose-Container filtern entsprechende Konsolenzeilen.

### Known issues
- Alte Entwürfe können noch einen früher gespeicherten Code enthalten. Beim Laden wird er ausgelassen. Vorhandene Docker-Logs bleiben unverändert.

## [1.23.9] - 2026-12-30

### Added
- Isolierte Factorio-Livetests für Stable und Experimental prüfen Seed und Spielerlimit über die Serverkonsole.

### Changed
- Neue Factorio-Installationen verwenden für Kartenerstellung, Spielstart und Modverwaltung dasselbe Modverzeichnis. Bestehende Installationen behalten ihre Zuordnung.

### Fixed
- Die Factorio-Installation entpackt das Paket vor dem Austausch und übernimmt vorhandene Mods, Spielstände, Konfiguration und Skriptausgaben aus dem Programmordner. Die private Voreinstellung gilt nur für neu angelegte Servereinstellungen.

### Known issues
- Beide Kanäle lieferten dieselbe Version. Beitritte mit Spielclient, Drittanbieter-Mods und Versionswechsel sind offen.

## [1.23.8] - 2026-12-30

### Added
- Der Minecraft-Livetest prüft sieben Java-Varianten und beide Bedrock-Kanäle einzeln. Seed und Schwierigkeit werden aus der erzeugten Welt gelesen.

### Changed
- Die Bedrock-Einrichtung erklärt die Zulassungsliste und die Verwendung von TCP und UDP. Die vollständige Startmeldung mit den Servereinstellungen wird bei neuen Containern ausgefiltert.

### Fixed
- Neue Bedrock-Container binden auch den TCP-Port für die Verbindungsaufnahme und übernehmen bei aktuellen Paketen die UDP-Portzuordnung. Der Download verwendet HTTPS mit HTTP/1.1 nach beobachteten HTTP/2-Abbrüchen.

### Known issues
- Bestehende Container behalten ihre bisherigen Portbindungen und Startskripte. Der Clientbeitritt und die Adressweitergabe hinter NAT sind offen.

## [1.23.7] - 2026-12-30

### Added
- Terraria-Sicherungen zeigen die gespeicherte Version auch vor der Wiederherstellung.

### Changed
- Manuelle Updateprüfungen holen die aktuelle TShock- und tModLoader-Version einmal je Variante ab.

### Fixed
- Die Schaltflächen für einzelne und gemeinsame Spielserver-Updates waren dauerhaft deaktiviert. Sie sind jetzt bei verfügbaren Updates bedienbar, sobald kein Vorgang läuft.
- Nach der Wiederherstellung lädt die Übersicht die Serverdaten neu.

### Known issues
- Bei älteren Sicherungen ohne Versionsangabe bleibt die wiederhergestellte Version unbestätigt.

## [1.23.6] - 2026-12-30

### Added
- `npm run audit:terraria -- tshock --upgrade` und `npm run audit:terraria -- tmodloader --upgrade` prüfen Versionswechsel und Wiederherstellung in isolierten lokalen Serverinstanzen.

### Changed
- Terraria prüft beim Update die aktuell angebotene Version gegen das zuvor ermittelte Ziel. Neue Sicherungen speichern die Spielversion für die Wiederherstellung.

### Fixed
- Die mitgelieferten TShockAPI-Dateien werden gemeinsam aktualisiert. Fehlermeldungen unterscheiden Plugin-Konflikte von ungültigen Archiven.

### Known issues
- Ältere Sicherungen enthalten keine Versionsangabe. Die Verträglichkeit einzelner Drittanbieter-Plugins und der Clientbeitritt sind ungeprüft.

## [1.23.5] - 2026-12-30

### Added
- TShock-Einrichtungscode in den Serverdetails nach erneuter Admin-Anmeldung für 20 Sekunden anzeigen.

### Changed
- Browser-Livetest unterstützt `--terraria-live --edition=tshock` und `--terraria-live --edition=tmodloader`.

### Fixed
- TShock-Updates übernehmen das Verzeichnis `tshock` mit Datenbank und Einstellungen sowie eigene Plugins. Konflikte mit neuen Paketdateien brechen das Update ab.
- TShock und tModLoader schützen bei unterbrochenen Updates verbliebene Serverordner. Einrichtungscodes aus Dateibrowser und Panel-Logs entfernen.

### Known issues
- Alte Container behalten ihr bisheriges Startskript und vorhandene Docker-Logs. Die neue Filterung im Startskript gilt für neu erstellte TShock-Container. Versionsübergreifende Plugin-Kompatibilität und Clientbeitritt sind ungeprüft.

## [1.23.4] - 2026-12-30

### Added
- Terraria: Die Serverübersicht zeigt den von der Weltgenerierung gemeldeten Gesamtfortschritt, sofern verfügbar.
- Optionaler Chrome-Livetest mit `node scripts/check-first-run.mjs --terraria-live` für einen isolierten Docker-Testbestand.

### Changed
- CPU- und RAM-Grenzen werden vor dem Erstellen der Spielcontainer geprüft. Beim Löschen entfallen auch die zugehörigen Ressourcenwerte.

### Fixed
- Fehler beim Einrichten von Ressourcen lösen die Bereinigung der neuen Instanz aus. Der Terraria-Netzwerkhinweis setzt keine Erreichbarkeit voraus.

### Known issues
- Die Fortschrittsanzeige setzt passende aktuelle Servermeldungen voraus. Spielclient und externe Erreichbarkeit bleiben separat zu prüfen.

## [1.23.3] - 2026-12-30

### Added
- open.mp: Spielerlimit zwischen 1 und 1000 bei Installation, im Entwurf und in der Konfiguration. Vorgabe bleibt 32.

### Changed
- Die Serverübersicht übernimmt das tatsächliche Limit aus der UDP-Antwort.

### Fixed
- Beim Wechsel des open.mp-Gamemodes bleibt die bestehende Konfiguration einschließlich Beitrittspasswort erhalten. Bei Lesefehlern wird der Wechsel abgebrochen.

### Known issues
- Die UDP-Abfrage bestätigt den gemeldeten Passwortstatus. Der Beitritt mit dem Spielclient steht aus.

## [1.23.2] - 2026-12-30

### Added
- Terraria, tModLoader und TShock: Die Übersicht prüft den TCP-Spielport im laufenden Container. Ein offener Port bestätigt keinen Beitritt.
- `npm run audit:terraria -- vanilla` (auch `tmodloader` oder `tshock`) prüft Download, Weltdatei und Neustart in Docker mit lokalem Testport.

### Changed
- Browserprüfung der gemeinsamen Spieloptionen in Deutsch und Englisch bei sieben Breiten.

### Fixed
- Doppelten Image-Build bei neuer Terraria-Installation entfernt. Passcode-Dateien und entsprechende Logzeilen schützen.

### Known issues
- Clientbeitritte und die vollständige Abnahme des übrigen Spielekatalogs stehen aus.

## [1.23.1] - 2026-12-30

### Added
- Aufklappbarer Bereich für optionale Spieleinstellungen bei der Servererstellung.

### Changed
- Namen, Ports, Zugang und Spielerlimits bleiben sichtbar. Sekundäre Beschriftungen sind dezenter.

### Fixed
- Unveränderte erweiterte Kit-Vorgaben verlängern die Zusammenfassung nicht mehr.

### Known issues
- Die Live-Abnahme der einzelnen Spielversionen steht weiter aus.

## [1.23.0] - 2026-12-30

### Added
- 18 Factorio-Rohstoffoptionen, eigener Bereich für Weltgenerierung, Übersicht gewählter Einstellungen und Beitrittshinweise für 39 Servertypen.

### Changed
- Installationsanzeige mit letzter Aktivität und gemessener Downloadrate. Containerzustand, Spielbereitschaft und ungeprüfte Beitritte getrennt anzeigen.

### Fixed
- Factorio übernimmt neue Weltdateien erst nach erfolgreicher Erstellung. Befehlsrechte als Boolean oder admins-only speichern. Bedrock-Weltnamen prüfen und 7-Days-Zufallskartenwerte an RWG binden.

### Known issues
- Herstellerabgleich, Live-Installationen und echte Beitritte sind unvollständig. Keine automatische externe Erreichbarkeitsprüfung.

## [1.22.0] - 2026-12-30

### Added
- Schreib- und Rücklesetests für 37 verwaltete Spieltypen sowie Minecraft Java.

### Changed
- FiveM erhält Ressourcenlimits vor dem Start. Bei Palworld bleibt deaktiviertes RCON aus, auch bei einer unveränderten Spielvorgabe.

### Fixed
- Neue Java-8- und NeoForge-Server starten zur Ermittlung von Vorgaben nicht mehr vorzeitig. Minecraft-Entwürfe unterstützen eigene Einstellungen.
- Bedrock behandelt den Debugger-Passcode als Zugangsdaten. Konfigurationsdateien werden nach dem Schreiben kontrolliert.

### Known issues
- Die Dateiprüfung belegt keine Übernahme durch jede Spielversion. Live-Abnahme und Abgleich mit den Herstelleroptionen stehen aus.

Alle wichtigen Änderungen werden hier dokumentiert. Das Projekt folgt `Major.Minor.Patch`.

## [1.21.0] - 2026-12-30

### Added
- Einstellungsentwürfe je Spiel und Variante speichern, laden und löschen. Zugangsschalter bleiben erhalten, Geheimnisse werden erneut eingegeben.
- Spielpasswörter anzeigen, erzeugen und kopieren. Unterstützte Rollenpasswörter sind nach erneuter Admin-Bestätigung 20 Sekunden sichtbar.

### Changed
- Optionale Passwortfelder erscheinen erst beim Einschalten. Die Passwortregeln gelten auch beim Bearbeiten der Konfiguration.

### Fixed
- Die open.mp-Zugänge werden vor der Installation geprüft. DayZ und ARK: Survival Ascended berücksichtigen ausdrücklich deaktivierten Beitrittsschutz bei neu konfigurierten Kits.

### Known issues
- Die Zwischenablage kann im LAN ohne HTTPS gesperrt sein. Dateien und Lizenzen müssen erneut ausgewählt bzw. bestätigt werden. Die spielinterne Wirkung erfordert je Variante einen Beitrittstest.

## [1.20.0] - 2026-12-30

### Added
- Willkommensseite für leere Installationen mit Systemprüfung, aktuellen Ressourcen, ersten Aufgaben und direktem Einstieg in den Katalog.
- System → Netzwerk zeigt gespeichertes Profil, Panel-Bindung, Spielserver, Dienstcontainer und aktive Standortverbindungen. Dienste lassen sich unabhängig vom Profil aufrufen.

### Changed
- Sobald ein lokaler Server vorhanden ist, erscheint die bisherige Live-Übersicht. Die Netzwerkübersicht startet keine öffentliche IP-Abfrage.

### Fixed
- Das Speichern eines Profils prüft, ob der aktuelle Host und die Browserherkunft weiterhin erlaubt bleiben. Bei schnellen Änderungen werden veraltete Prüfergebnisse verworfen.

### Known issues
- Externe Erreichbarkeit, manuell installierte Dienste und Beitritte müssen separat geprüft werden.

## [1.19.0] - 2026-12-30

### Added
- Modusabhängige Systemprüfung für Engine, Paneldaten, Speicher und Fleet sowie getrennte Abschlusszustände.
- Spieladressen für playit.gg dokumentieren, Standorte im Assistenten koppeln und VPS-Pakete beim Abschluss erstellen.

### Changed
- Panelzugriff über die VPN-Adresse ist bei neuer Einrichtung optional. Der VPS-Spielweg benötigt keine Domain.

### Fixed
- Fehlende lokale Voraussetzungen führen zum gespeicherten Entwurf. Die Fleet-Zentrale benötigt keine lokale Spiele-Engine.

### Known issues
- Agentenstatus und DNS bestätigen keinen Spielbeitritt. Bestehende Dienstcontainer ohne Eigentumslabel müssen vor Änderungen manuell geprüft werden.

## [1.18.0] - 2026-12-30

### Added
- Fünfstufige Ersteinrichtung mit Sprachwahl, Codeprüfung, Passwortanzeige, fünf Einstiegsmodi und gespeichertem Fortschritt.

### Changed
- Standard ist vorausgewählt und verzichtet bei der Systemprüfung auf die öffentliche IP-Abfrage. Einrichtungscodes stehen in der geschützten Setup-Datei statt im Panelprotokoll.

### Fixed
- Neue Konten behalten nach einem Neustart ihren Einrichtungsstand. Bestehende Installationen ohne Einrichtungsprofil bleiben eingerichtet.

### Known issues
- Zugangsdaten müssen nach Neuladen erneut eingegeben werden. Netzwerkdienste und externe Erreichbarkeit erfordern eigene Prüfungen.

## [1.17.0] - 2026-12-30

### Added
- Fünf responsive SVG-Netzwerkdiagramme mit Textalternativen im Assistenten und unter System.

### Changed
- Die VPS-Vorschau folgt der Auswahl für Spielports und HTTPS. Das Bewegungssymbol ist schon bei der Einrichtung verfügbar.

### Fixed
- Die Relay-Ansicht unterscheidet den lokalen Agentenstatus von der ungeprüften externen Erreichbarkeit.

### Known issues
- Die Diagramme erklären den Verbindungsweg. Sie führen keinen externen Verbindungstest aus.

## [1.16.0] - 2026-12-30

### Added
- Gemeinsame Optionsfelder mit Rücksetzsymbol, sichtbaren Schalterhinweisen und expliziter Auswahl bei unbekannten Spielvorgaben.

### Changed
- Einheitliche Formularabstände, Fokus und Dateiauswahl. Zeitpläne verwenden lokale Texteingaben mit Formathinweis.

### Fixed
- Unbekannte Wahrheitswerte erscheinen nicht mehr als ausgeschaltet. Text- und Zahlenfelder in Spielprofilen lassen sich direkt bearbeiten.

### Known issues
- Die Gestaltung geöffneter Auswahllisten hängt von der Unterstützung für CSS `base-select` ab.

## [1.15.0] - 2026-12-30

### Added
- Freiwilliger Speicherwechsel unter Backups mit Platzprüfung, Sicherung, SHA-256-Vergleich und Rückkehr zum Original.

### Changed
- Spieladapter berücksichtigen die in SQLite gespeicherte Volume-Zuordnung.

### Fixed
- Die Dateiverwaltung berücksichtigt das abweichende Windrose-Mountziel und benannte FiveM-Container.

### Known issues
- Lokale Docker Engine erforderlich. Sondernetzwerke, Links und abweichende Rechte können den Wechsel verhindern. Externe Datenbanken bleiben separat. Alte Container, Volumes und Sicherheitskopien belegen weiter Platz.

## [1.14.0] - 2026-12-30

### Added
- Optionaler gemeinsamer Speicher für neue Spielserver mit geprüftem Hostpfad, separaten Serverordnern und frei wählbarem Sicherungsort.
- Docker-Tests für Windows-Node und Linux-Panel mit echten Volumes, Dateiänderungen, Mod-Dateien und Wiederherstellung.

### Changed
- Bei eingerichtetem Speicher können gestoppte Server Konfiguration, Dateiverwaltung, Mod-Aktionen und Sicherungen ohne zusätzliche Docker-Container abwickeln.

### Fixed
- Die Konfigurationsansicht sperrt Zugriffe bei unbekanntem Serverstatus. Speicherzuordnungen und Kopien werden vor der Verwendung geprüft.

### Known issues
- Bestehende Volumes werden nicht migriert. Erstprüfung, einzelne Zugriffe bei laufenden Servern und Sonderwege benötigen weiterhin Hilfscontainer. NAS und Podman sind nicht live abgenommen.

## [1.13.0] - 2026-12-30

### Added
- Optionaler Direktzugriff auf vollständig eingebundene Spielvolumes im Linux-Panel für Dateibrowser, Konfiguration und Spieldatei-Logs.

### Changed
- Der Speichertest unterstützt einen Vergleichslauf mit `--direct` und einem vertrauenswürdigen lokalen Panel-Image.

### Fixed
- Für diese Zugriffe entfallen bei aktivem Direktzugriff die temporären Lese- und Schreibcontainer.

### Known issues
- Manuelle Einbindung nötig. Windows-Node, Sicherungen, Wiederherstellung und weitere Sonderwege verwenden weiterhin die bisherigen Verfahren.

## [1.12.2] - 2026-12-30

### Added
- `npm run audit:storage` misst Docker-Containerstarts für Verwaltungsaktionen in einem isolierten Enshrouded-Testbestand.

### Changed
- Der Test zählt Starts anhand der Docker-Ereignisse für das Testvolume und prüft die Wiederherstellung eines geänderten Werts.

### Fixed
- Keine Änderungen am laufenden Panel oder an bestehenden Spielserverdaten.

### Known issues
- Die Messung benötigt ein lokales `node:24-alpine` und eine synchronisierte Docker-Uhr. CPU und Speicher beziehen sich auf den Node-Testprozess.

## [1.12.1] - 2026-12-30

### Added
- „Aus festlegen“ deaktiviert auch standardmäßig aktive Funktionen.

### Changed
- Die Spielvorgabe lässt sich separat wiederherstellen.

### Fixed
- Schalter stehen ausschließlich links oder rechts.

### Known issues
- Den tatsächlichen Spielstandard kennt das Panel vor der Installation nicht bei jeder Option.

## [1.12.0] - 2026-12-30

### Added
- Einheitliche Schiebeschalter mit kurzen Hilfetexten und Tastaturfokus im gesamten Panel.

### Changed
- Die Kopfzeile zeigt die Bewegungseinstellung als Symbol. Die Spieloptionen trennen Eingabefelder und Schalter.

### Fixed
- Die Größe der Schalter bleibt auch in schmalen Formularen einheitlich.

### Known issues
- Die Hilfetexte am Schalter sind per Maus und über die zugängliche Beschreibung verfügbar. Touchgeräte zeigen Browser-Tooltips nicht zuverlässig an.

## [1.11.0] - 2026-12-30

### Added
- Der Erstellungsbereich „Zugang & Spieleinstellungen“ umfasst auch Enshrouded, CS2, Terraria und Battlefield 3. Minecraft Java bietet unter anderem Welt-Seed, Whitelist und Spielmodus.

### Changed
- Eigene Passwörter werden erst bei der Installation übertragen. Valheim verlangt ein eigenes Passwort. FiveM erlaubt die Wahl der Spielerplätze.

### Fixed
- Die Kit-Prüfung verwarf Einstellungen anderer Steam-Spiele. Die Installation ordnet sie jetzt den freigegebenen Dateien zu.

### Known issues
- Nach einem Neuladen müssen die neuen Einstellungen erneut gewählt werden. Spielstarts und Clientbeitritte sind noch nicht für alle Titel geprüft.

## [1.10.0] - 2026-12-29

### Added
- Serveroptionen können während der Erstellung einzeln aktiviert oder abgewählt werden.
- Passwortfelder haben einen sichtbaren Aktivierungsschalter und bleiben echte Passwortfelder.

### Changed
- Boolean-Optionen werden als Ein/Aus-Auswahl dargestellt.
- Nicht aktivierte Optionen werden vor der Installation nicht in die Konfiguration geschrieben.

### Fixed
- Die Erstellungsformulare behandelten Boolean-Werte teilweise als freie Textfelder und boten keine saubere Möglichkeit, Passwortschutz oder andere Optionen abzuwählen.

### Known issues
- Die tatsächliche Live-Erzeugung jeder einzelnen Spieldatei und jeder Spielbeitritt bleibt separat abzunehmen.

## [1.9.1] - 2026-12-29

### Added
- Der dezente Update-Hinweis erscheint auch bei lokalen Quellcode-Installationen.

### Changed
- Lokale Installationen kennzeichnen den manuellen Updateweg ausdrücklich, während GHCR-Installationen weiterhin den Selbstupdateweg zeigen.

### Fixed
- Die Panel-Aktualisierung war auf der Startseite bei einer lokalen Installation vollständig unsichtbar.

### Known issues
- Lokale Quellcode-Installationen müssen weiterhin per Git und Neustart aktualisiert werden.

## [1.9.0] - 2026-12-29

### Added
- Die Startseite zeigt bei GHCR-Installationen einen dezenten Hinweis zum Panel-Update.

### Changed
- Der Hinweis verweist auf den bestehenden sicheren Update-Ablauf unter System → Sicherheit.

### Fixed
- Die Update-Funktion ist nicht mehr ausschließlich in den Systemeinstellungen auffindbar.

### Known issues
- Der Hinweis prüft die Update-Fähigkeit, nicht automatisch die Verfügbarkeit einer neueren Version.

## [1.8.1] - 2026-12-29

### Added
- Der GHCR-Image-Test prüft zusätzlich den normalen Standardstart des veröffentlichten Containers.

### Changed
- GitHub Actions veröffentlicht das Panel-Image aus dem Dockerfile-Target `local`.

### Fixed
- `ghcr.io/unddasnoch/spielhafen:latest` startet wieder das Panel statt des NAS-Registry-Dienstes.

### Known issues
- Der neue GHCR-Lauf und der Unraid-Live-Test müssen nach dem Push noch abgeschlossen werden.

## [1.8.0] - 2026-12-29

### Added
- Unter System → Sicherheit gibt es „Panel aktualisieren“ für GHCR-Installationen.
- Der Update-Ablauf übernimmt Volumes, Ports, Umgebungsvariablen, Labels und Restart-Policy und prüft den neuen Container.

### Changed
- Selbstupdate ist auf `ghcr.io/unddasnoch/spielhafen:latest` festgelegt und nicht frei durch Nutzer eingabbar.

### Fixed
- Bei einem fehlgeschlagenen Containerstart wird der alte Panel-Container wiederhergestellt.

### Known issues
- Selbstupdate wurde statisch und per Typprüfung geprüft, aber noch nicht auf einer produktiven GHCR-Installation ausgeführt.

## [1.7.0] - 2026-12-29

### Added
- Auch Direct-Profile zeigen ihre freigegebenen Serveroptionen bereits beim Erstellen.
- Direct-Profile speichern gewählte Werte vor dem ersten Serverstart.

### Changed
- Die Direct-API speichert Erstellungsoptionen im fortsetzbaren Entwurf.

### Fixed
- Bedrock, Factorio, Windrose und Call-of-Duty-Profile verlieren beim Lizenzschritt keine eingetragenen Einstellungen.

### Known issues
- Konfigurationsdateien, die ein Anbieter erst nach einem erfolgreichen Serverstart erzeugt, müssen weiterhin über den Konfigurationsreiter initialisiert werden.

## [1.6.0] - 2026-12-29

### Added
- SteamCMD-Erstellungsassistenten zeigen die freigegebenen Servereinstellungen aller Vorlagen.
- Werte aus dem Erstellungsformular werden vor dem ersten Start in die jeweilige Konfiguration geschrieben.

### Changed
- Verschachtelte JSON-Optionen und Passwortfelder werden im Erstellungsformular mit ihrem vollständigen Pfad verarbeitet.

### Fixed
- Die Ersteinrichtung von Enshrouded erzeugt eine sichere Grundkonfiguration mit `userGroups`, bevor Passwörter geschrieben werden.

### Known issues
- Direct-Profile (Bedrock, Factorio, Windrose und CoD) erhalten die gemeinsame Erstellungsoptionen-UI in einer folgenden Etappe.

## [1.5.0] - 2026-12-29

### Added
- Der Reiter „Terminal · Serverprotokoll“ zeigt zusätzlich freigegebene Spieldatei-Logs und Crash-Dateien.
- Neue schreibgeschützte API-Endpunkte listen Logdateien und liefern begrenzte Tails aus dem Servervolume.

### Changed
- Logdateien werden nur aus bekannten Spiel-Logverzeichnissen gelesen und niemals bearbeitet.

### Fixed
- Logzugriff bleibt auf erlaubte relative Pfade, bekannte Endungen, reguläre Dateien und 64 KiB begrenzt.

### Known issues
- Die Dateiliste durchsucht je Spiel die bekannten Logverzeichnisse auf der ersten Verzeichnisebene.

## [1.4.0] - 2026-12-29

### Added
- Enshrouded-Gruppenpasswörter für Admin, Friend und Guest können in der JSON-Konfiguration sicher geändert werden.
- Gemeinsame Architekturprüfung für `x86_64`, `amd64` und `x64`.

### Changed
- Docker-/Podman-Hosts mit dem Alias `amd64` werden nicht mehr fälschlich abgelehnt.
- Spiel-Images werden bei einem Spielserver-Update neu gebaut, damit geänderte Dockerfiles bestehende Installationen erreichen.

### Fixed
- Valheim-Crossplay erhält `libpulse-mainloop-glib.so.0` über `libpulse-mainloop-glib0`.
- Enshrouded-Gruppenpasswörter ändern nur die ausgewählte Gruppe und erhalten übrige JSON-Felder.

### Known issues
- Die vollständige Erstellungsmaske für alle 783 Vorlagenoptionen und zusätzliche Spieldatei-Logs folgen in den nächsten Etappen.

## [1.3.1] - 2026-12-29

### Added
- Automatischer Test mit zwei frischen Installationen für getrennte Schlüssel und Einrichtungscodes.

### Changed
- Der Docker-Build nimmt nur definierte Projektdateien auf und trennt den Web-Build vom fertigen Image.

### Fixed
- npm-Cache und npm-Buildprotokolle verbleiben in der Build-Stufe.

### Known issues
- Ein vorhandenes Datenvolume bleibt bei Updates erhalten. Das Image allein setzt keine Installation zurück.

## [1.3.0] - 2026-12-29

### Added
- Unraid-Vorlage für das vorab geladene Image `spielhafen:latest` und eigener Docker-Build für den direkten NAS-Start.

### Changed
- Öffentliches GitHub-Repository und Installation ohne GitHub-Anmeldung.

### Fixed
- Die NAS-Variante startet standardmäßig mit automatischer Socket-Gruppenerkennung.

### Known issues
- Kein öffentlicher Registry-Pull: Das Docker-Image muss zunächst aus dem Release geladen werden. Native Unraid-Oberfläche noch nicht live geprüft.

## [1.2.2] - 2026-12-29

### Added
- Drei getrennte Installationswege pro Plattform mit Direktlinks.

### Changed
- Docker-Image aus TAR, Compose und Repository-Build mit lokalem Tag `spielhafen:latest` separat erklärt.

### Fixed
- Die Anleitung zeigt, wie ein geladenes Image direkt ohne Compose gestartet wird.

### Known issues
- Kein öffentlicher Registry-Download. GitHub-Zugang oder NAS-Paket erforderlich.

## [1.2.1] - 2026-12-29

### Added
- Schrittfolgen für den Compose-Editor in Unraid und den CasaOS-Import.

### Changed
- YAML-Inhalt und alternative Terminalbefehle lassen sich aufklappen.

### Fixed
- Die Anleitung für neue Unraid-Installationen verweist auf Compose Manager Plus.

### Known issues
- Die Klickwege sind anhand der Projektquellen geprüft. Tests auf NAS-Hardware stehen aus.

## [1.2.0] - 2026-12-29

### Added
- GitHub-Pages-Website mit Panel-Vorschau, FAQ und Installationsauswahl für Debian, Ubuntu, CasaOS, Unraid und Docker Compose.

### Changed
- NAS-Vorlagen lassen sich mit eigener LAN-IP herunterladen.

### Fixed
- Die Installationsbefehle setzen den Hostnamen inklusive Port passend zur eingegebenen Adresse.

### Known issues
- Zugang zum privaten Repository oder ein vorhandenes NAS-Paket erforderlich.

## [1.1.0] - 2026-12-29

### Added
- Eigenständige Compose-Dateien für CasaOS und Unraid mit lokalen Appdata-Verzeichnissen.

### Changed
- NAS-Start bereitet die Verzeichnisse vor und wechselt für das Panel auf UID 1000.

### Fixed
- Die NAS-Vorlagen ermitteln die Docker-Gruppe am Socket automatisch.

### Known issues
- Lokales Image vor dem Import laden und NAS-IP anpassen. Tests auf echten NAS-Systemen stehen aus.

## [1.0.2] - 2026-12-29

### Added
- Software-Banner mit Codefenster und Terminal.

### Changed
- TShock-Logo auf blauem Hintergrund mit Abstand zum Rand.

### Fixed
- Die Bildroute liefert das offizielle TShock-Logo aus.

### Known issues
- Die Einschränkungen für Dune aus 1.0.0 bestehen weiter.

## [1.0.1] - 2026-12-29

### Added
- Alphabetische Sortierung für Katalog und eigene Baupläne.

### Changed
- Software steht unter S.

### Fixed
- Neue Spiele werden automatisch nach Titel einsortiert.

### Known issues
- Die Einschränkungen für Dune aus 1.0.0 bestehen weiter.

## [1.0.0] - 2026-12-29

### Added
- Experimenteller Dune-Verbund mit sieben Diensten, gemeinsamem Netzwerkcontainer, RAM-Auswahl und CPU-Limit für die Spielwelt.

### Changed
- Dune wechselt von privilegiertem k3s zu unprivilegierten Docker-Containern. Bestehende k3s-Installationen lassen sich nur noch stoppen. Neue Installation mit Steam-Zustimmung, ohne Host-Freigabe.

### Fixed
- Die Systemprüfung ermittelt AVX2, Speicher und Architektur in der Docker-Umgebung.

### Known issues
- Keine automatische Migration. Download, Anmeldung, Weltstart, Datenbanksicherungen, Updates und Spielbeitritt mit echten Spieldaten stehen aus.

## [0.81.0] - 2026-12-29

### Added
- Gemeinsame Statusboxen, Prüflisten und Formulargruppen mit Symbol, Text und Farbe. Gestaltungsregeln für künftige Assistenten im Projekt festgehalten.

### Changed
- Dune trennt Systemprüfung, Serverdaten, Backups und Aktionen. Software, Hytale und die Dateiprüfung im Installer verwenden dieselben Bausteine.

### Fixed
- Die Dune-Einrichtung ordnet Texte und Eingaben unabhängig von der Fensterbreite in fester Reihenfolge an. Nicht geprüfte Linux-Werte werden neutral angezeigt.

### Known issues
- Ältere Formulare sind noch nicht vollständig auf die gemeinsamen Bausteine umgestellt.

## [0.80.1] - 2026-12-29

### Added
- Regressionstest für beide bekannten Hytale-Bestätigungsadressen und den zugehörigen Gerätecode.

### Changed
- Ein fehlender Bestätigungslink hat eine eigene Fehlermeldung.

### Fixed
- Die tatsächlich von Hytale gelieferte Adresse `https://oauth.accounts.hytale.com/oauth2/device/verify` wird akzeptiert. Der Anmeldetab wurde vorher sofort geschlossen.

### Known issues
- Die abschließende Kontobestätigung und der Spielbeitritt stehen noch aus. Der Downloader bleibt separat.

## [0.80.0] - 2026-12-29

### Added
- Lokale Wartung mit Bestätigung: `bash maintenance.sh reset` für Zugang und Ersteinrichtung, `bash maintenance.sh uninstall` für das Docker-Panel. Vor dem Reset wird die Panel-Datenbank gesichert und geprüft.

### Changed
- Unter System → Sicherheit stehen die Befehle und Hinweise für die Standardinstallation und den nativen Node-Reset.

### Fixed
- Keine weiteren Fehlerkorrekturen.

### Known issues
- Der Reset erhält Server, Spielzugänge, Fernverbindungen und Automatisierungen. Die Deinstallation erhält Daten, Schlüssel, Firewallregeln und laufende Spielserver. Native Installationen werden nicht automatisch entfernt.

## [0.79.0] - 2026-12-29

### Added
- Software-Karte für Node.js, Python, .NET, Java und Ruby/Rails. GitHub-Branch mit optionalem verschlüsseltem Lesetoken, automatischer Prüfung alle fünf Minuten und Rückkehr zum vorherigen Container bei Fehlstart.

### Changed
- Anwendungen unter „Meine Server“ starten, stoppen, aktualisieren oder löschen. Nur lokal veröffentlichte TCP-Ports.

### Fixed
- Die Dune-Freigabe wird auch an das Docker-Panel übergeben. Dort prüft Spielhafen den freien Speicher im Container-Dateisystem.

### Known issues
- Nur vertrauenswürdige Projekte mit festem Startprofil, maximal 64 MiB komprimiert. Beim Wechsel der Version gehen lokale Containerdateien verloren. Für Daten externe Speicher verwenden. Kurze Ausfallzeit beim Update. Live-Test nur für Node.js.

## [0.78.0] - 2026-12-29

### Added
- Experimentelle Linux-Einrichtung für eine Dune-Welt auf einem separaten Host mit Docker und k3s. Funcom-Token im Panel-Tresor, Status, Start, Stopp, Backup und Update.

### Changed
- Dune nutzt den Community-Container von Kurganprime (Stand 6231d7b) und erfordert lokale Freigabe mit `PANEL_DUNE_DEDICATED=1`. Der privilegierte Container kann auf den gesamten Host zugreifen.

### Fixed
- Die Dune-Karte prüft die Linux-Voraussetzungen statt Windows und Hyper-V.

### Known issues
- Nur ein dedizierter Linux-x86_64-Host mit lokalem Docker. Kein Live-Test mit Funcom-Konto. Keine integrierte Wiederherstellung, Kartenbearbeitung oder Löschung. Backups liegen lokal im Docker-Volume.

## [0.77.0] - 2026-12-29

### Added
- Experimentelles Team-Fortress-2-Profil mit SteamCMD, Steam-Token für App 440, Startkarte, Spielerlimit und erweiterten Spieloptionen.
- Dune: Awakening mit lokaler Checkliste, Prüfung des Panel-Rechners und Anleitung für Funcoms Windows-Werkzeug.

### Changed
- Baupläne unterstützen bis zu 64 Spieloptionen und Namen mit Unterstrichen.

### Fixed
- Die Prüfung von Spieloptionen akzeptiert jetzt auch 0, wenn die Vorlage dies erlaubt.

### Known issues
- TF2: Steam-Download, echte Anmeldung und Spielbeitritt offen. Dune: Installation und Verwaltung erfolgen extern mit Hyper-V. AVX2 und BIOS-Einstellungen manuell prüfen.

## [0.76.0] - 2026-12-29

### Added
- Hytale per Gerätecode verbinden, Spielprofil auswählen und beim Start eine Sitzung erstellen. Das Panel speichert rotierende OAuth-Tokens verschlüsselt je Server.

### Changed
- Installationsdialog und Tresor bieten Browser-Anmeldung oder manuelle Token-Eingabe. Der Downloader benötigt eine separate Bestätigung.

### Fixed
- Keine weiteren Fehlerkorrekturen.

### Known issues
- Downloader und Dateiimport bleiben manuell. Anmeldung, Start und Beitritt mit echtem Hytale-Konto stehen aus.

## [0.75.1] - 2026-12-29

### Added
- Regressionstest auf die korrekte Skalierung der Verlaufslinien (die Diagramme dürfen nicht am unteren Rand flach liegen bleiben).

### Changed
- Server- und Node-Ringe sind kleiner und dezenter (Radius 36, Strichstärke 7, Deckung 0,3); die Verlaufsdeckung liegt bei 0,46.

### Fixed
- Klammerfehler in der Verlaufsberechnung behoben: CPU, Arbeitsspeicher und Netzwerk zeigten die Diagrammlinien zuvor am unteren Kartenrand statt passend zur Auslastung. Dadurch wirkte die CPU-Kachel leer bzw. defekt.

### Known issues
- Beim ersten Laden ist nur ein Messpunkt vorhanden; die Verlaufslinien füllen sich mit den nächsten Aktualisierungen.

## [0.75.0] - 2026-12-29

### Added
- Die Kacheln der Live-Übersicht auf der Startseite zeigen halbtransparente Hintergrunddiagramme: CPU und Arbeitsspeicher als Verlauf, Netzwerk als Download-/Upload-Verlauf sowie Server und Nodes als Ringdiagramm passend zu den angezeigten Werten.
- Die Verläufe nutzen die letzten 24 Messwerte (ca. 96 Sekunden bei 4-Sekunden-Aktualisierung) und starten ohne erfundene Daten.

### Changed
- Diagramme sind rein dekorativ (`aria-hidden`), liegen hinter den Inhalten, nehmen keine Eingaben an und bleiben bei schmalen Fenstern innerhalb der Karten.

### Fixed
- Keine funktionale Änderung an den Kachelwerten oder der Netzwerk-Detailansicht.

### Known issues
- Beim ersten Laden ist nur ein Messpunkt vorhanden; die Verlaufslinien füllen sich erst mit den nächsten Aktualisierungen. Echte Verlaufsdaten werden nicht dauerhaft gespeichert.

## [0.74.2] - 2026-12-29

### Added
- Regressionstest für die einfache Bezeichnung „Arbeitsspeicher (RAM + JVM-Puffer)“.

### Changed
- Die Java-Speicherkarte heißt in der Oberfläche jetzt „Arbeitsspeicher (RAM + JVM-Puffer)“ (englisch „Memory (RAM + JVM buffer)“) statt „Java-Heap (Spielspeicher)“. Hinweise, ARIA-Bezeichnungen und die Speichern-Zeile in den Einstellungen nutzen dieselbe einfache Sprache.

### Fixed
- Die API-Meldung bei ungültigem Arbeitsspeicher nennt nicht mehr den technischen Begriff Java-Heap.

### Known issues
- Die technische Bedeutung (JVM-Heap) bleibt im Backend und in den kurzen Hinweisen zur automatischen Docker-Grenze erhalten.

## [0.74.1] - 2026-12-29

### Added
- Regressionstest auf die gemeinsame Platzierung von Heap- und CPU-Karte im selben Ressourcenraster.

### Fixed
- Java-Heap-Karte und CPU-Karte stehen in der Einrichtung und in „Meine Server“ → Einstellungen wieder nebeneinander im selben Ressourcenraster (vorher durch zwei getrennte Raster untereinander). Die Minecraft-Einrichtung nutzt dasselbe Raster.

### Changed
- `ResourceFields` kann eine führende Karte (z. B. `HeapField`) im selben Grid aufnehmen.

### Known issues
- Auf schmalen Fenstern unterhalb der Grid-Mindestbreite stapeln sich die Karten weiterhin automatisch.

## [0.74.0] - 2026-12-29

### Added
- Alle Java-Spiele nutzen dieselbe Java-Heap-Auswahl wie Minecraft: Regler mit Empfehlung, eigener Wert und automatisches Docker-Container-Limit (Java-Heap + 1024 MiB JVM-Puffer).
- Hytale und Project Zomboid erhalten die Heap-Auswahl in der Einrichtung, in „Meine Server“ → Einstellungen und im Hytale-Bauplan. Project Zomboid setzt `-Xms`/`-Xmx` in `ProjectZomboid64.json`, Hytale nutzt `SPIELHAFEN_JAVA_HEAP_MIB` (Fallback `HeapMiB`/altes `HeapGiB`).

### Changed
- Die rohe Eingabe „Java-Speicher (GiB/MiB)“ entfällt in Einrichtung, Konfigurationseditor und Bauplan; der kurze Hinweis nennt nur noch Java-Heap und den automatischen 1024-MiB-Docker-Puffer.
- Hytale speichert den Heap intern in MiB (`HeapMiB`); alte `HeapGiB`-Entwürfe und -Baupläne werden übernommen.

### Fixed
- Hytale und Project Zomboid zeigten zuvor sowohl eine allgemeine RAM-Auswahl als auch ein separates Java-Speicher-Feld, das Docker-Limit und tatsächlicher JVM-Heap konnten auseinanderlaufen.

### Known issues
- Bestehende Hytale-/Project-Zomboid-Container übernehmen den neuen Heap erst nach dem Neuerstellen des Containers (z. B. Speichern der Einstellungen bei gestopptem Server) bzw. nach erneutem Image-Build. Vollständige Spielstarts und Clientbeitritte bleiben offen.

## [0.73.0] - 2026-12-29

### Added
- Servername als Pflichtfeld auch bei der Einrichtung von SteamCMD-Spielen ohne Token (u. a. Palworld, Valheim, Satisfactory, Rust) sowie bei Counter-Strike 2 und Enshrouded. Damit haben alle Einrichtungsassistenten dasselbe Namensfeld.
- Eigene Servernamen für diese Spiele werden gespeichert, in „Meine Server“, in der Portübersicht und in der Node-Übersicht angezeigt.

### Changed
- Die Einrichtungshinweise für SteamCMD-Spiele und CS2/Enshrouded nennen die Namensvergabe.

### Fixed
- Bisher zeigten Keyless-Steam-Spiele, CS2 und Enshrouded immer den festen Spielnamen statt eines individuellen Servernamens.

### Known issues
- Bestehende Server ohne gespeicherten Namen zeigen weiterhin ihren Spielnamen. Der Name lässt sich bei diesen Spielen derzeit nur bei der Einrichtung festlegen.

## [0.72.0] - 2026-12-29

### Added
- Unter System → Nodes kann der lokale Administrator der Zentrale einmalig für zehn Minuten das Erstellen oder Wiederherstellen eines bestimmten Backups erlauben. Die Daten bleiben auf dem Spielhost.
- Terraria Vanilla und TShock: `World.wld` zwischen zwei gekoppelten Hosts kopieren. Der Zielhost prüft die Prüfsumme und sichert vor dem Ersetzen den bisherigen Stand.
- VPS-Spielportpakete für gekoppelte Hosts mit 16 getrennten Tunnelplätzen. Je Host werden nur ausgewählte Spielports freigegebener Server berücksichtigt.

### Changed
- Die Zentrale benötigt für den Spielporttunnel keine Weiterleitung der lokalen Panel-Anmeldung. Die bisherigen VPS- und CGNAT-Pakete bleiben verfügbar.

### Fixed
- Die Backup-Freigabe verfällt bei einem Wechsel der Datenbankzuordnung.

### Known issues
- Welttransfer bis 64 MiB, eine Welt je Zentrale für zehn Minuten. Nur vertrauenswürdige Quellen und passende Spielversionen verwenden. Plugins, Konten, Einstellungen und SQL werden nicht übertragen. Minecraft mit SQL lokal wiederherstellen.
- VPS- und Host-Pakete separat starten und freie Ports wählen. Nach Portänderung oder Widerruf laufende Tunnel auf beiden Hosts selbst aktualisieren bzw. stoppen. Öffentlicher VPS-Test steht aus.

## [0.71.0] - 2026-12-29

### Added
- Unter System → Nodes kann der lokale Administrator eine vorhandene `motd.txt`, `rules.txt`, `welcome.txt` oder eine unterstützte Einstellung eines gestoppten Servers für zehn Minuten freigeben. Für TShock werden auch `server/tshock/motd.txt` und `server/tshock/rules.txt` berücksichtigt.
- Standardmäßig ist die Ansicht schreibgeschützt. Optional erlaubt die Freigabe einen Schreibversuch. Die Zentrale gibt keinen Dateipfad vor.

### Changed
- Die Zentrale erhält nur das ausgewählte Feld einer Konfigurationsdatei. Vor dem Speichern prüft der Host den Serverstatus, die Freigabe und den ursprünglichen Dateistand.

### Fixed
- Der lokale Konfigurationshelfer prüft vor dem Schreiben nochmals, ob die Datei seit dem Lesen geändert wurde.

### Known issues
- Eine Freigabe pro Host, maximal 8 KiB. Der Inhalt ist eine Momentaufnahme. Änderungen vor Ort erfordern eine neue Freigabe. Bereits übertragene Daten können beim Empfänger verbleiben.

## [0.70.0] - 2026-12-29

### Added
- Unter System → Nodes lassen sich die letzten 100 Logzeilen (maximal 5.000 Zeichen) eines freigegebenen Spielservers für 15 Minuten mit der Zentrale teilen. Optional sind je nach Spiel feste Befehle für Spielerliste, Spielzeit und Speichern verfügbar.

### Changed
- Die Zentrale hält die letzte Logansicht kurz im Arbeitsspeicher. Die Freigabe erfordert das lokale Admin-Passwort und ist standardmäßig schreibgeschützt.

### Fixed
- Die TShock-Konsole und Spielerabfrage verwenden den TShock-eigenen Konsolenpfad.

### Known issues
- Logs können trotz Filterung persönliche oder vertrauliche Angaben enthalten. Ein Host teilt jeweils eine Konsole. Die Anzeige aktualisiert sich mit den Statusmeldungen. Freie Befehlseingabe ist nur lokal möglich.

## [0.69.0] - 2026-12-29

### Added
- Unter System → Nodes kann ein lokales Panel eine einzelne Terraria-Installation für zehn Minuten erlauben. Die Zentrale wählt Vanilla, tModLoader oder TShock und den Namen. Das lokale Panel prüft den Port, installiert mit den üblichen Ressourcenlimits und gibt den gestarteten Server für die Fernsteuerung frei.

### Changed
- Eine Kopplung ohne vorhandene Spielserver ist möglich. Der lokale Betreiber legt den TCP-Port fest. Der neue Server ist zunächst nur auf dem Host erreichbar.

### Fixed
- Die Übertragung von Servernamen berücksichtigt mehrteilige UTF-8-Zeichen an Paketgrenzen.

### Known issues
- Die Erlaubnis gilt für einen Versuch und verfällt bei einem lokalen Panel-Neustart. Bei einem Fehler den lokalen Serverbestand prüfen, bevor eine weitere Installation erlaubt wird. Weitere Spiele und öffentliche Portweiterleitung stehen aus.

## [0.68.0] - 2026-12-29

### Added
- Unter System → Nodes kann ein lokales Spielhafen-Panel bis zu 32 vorhandene Spielserver für ein zentrales Panel freigeben. Dessen Hauptkonto sieht den Zustand und kann Start, Stopp und Neustart anfordern.

### Changed
- Das lokale Panel baut die HTTPS-Verbindung selbst auf. Der Schlüssel liegt verschlüsselt im Tresor. Der separate Agent für Monitoring bleibt optional.

### Fixed
- Die Node-Ansicht unterscheidet die lokale Freigabe von der Kopplung eines reinen Monitoring-Agents.

### Known issues
- Ein zentrales Panel pro lokalem Panel. Änderungen der Freigabeliste erfordern erneute Kopplung. Ausstehende Befehle verfallen nach 30 Sekunden, beim Neustart des zentralen Panels gehen Aufträge verloren. Bereits begonnene Aktionen können nach Widerruf weiterlaufen.
- Installation auf entfernten Hosts, Konsole, Dateien und Migration sind noch offen.

## [0.67.0] - 2026-12-29

### Added
- Unter System → Nodes steht ein Linux-Installer für den Monitoring-Agent mit Docker Compose bereit. Die Kopplung bleibt im Docker-Volume erhalten.

### Changed
- Der Dienst startet mit Docker und versucht nach Verbindungsfehlern erneut, das Panel zu erreichen.

### Fixed
- Die interaktive Eingabe des Einmalcodes wird im Terminal ausgeblendet.

### Known issues
- Docker Compose ab 2.23.1 und eine erreichbare HTTPS-Adresse sind erforderlich. Der Agent hat keinen Zugriff auf die Docker-Verwaltung. Die Spielserver laufen weiterhin auf dem Panel-Host.

## [0.66.0] - 2026-12-29

### Added
- Unter System → Nodes lassen sich Hosts per Einmalcode koppeln und entfernen. Der Agent meldet Betriebssystem, CPU-Anzahl und Arbeitsspeicher.

### Changed
- Die Startseite zählt gekoppelte Hosts und zeigt ihren Verbindungsstatus unabhängig vom Zugriffsweg.

### Fixed
- Die Node-Anzeige verwendet den Zeitpunkt der letzten Meldung statt eines festen Platzhalters.

### Known issues
- Für entfernte Hosts sind HTTPS und ein laufender Agent mit Node.js 24.7+ erforderlich. Automatischer Dienststart, Spielserver-Zuweisung und Migration folgen separat.

## [0.65.0] - 2026-12-29

### Added
- VPS-PANEL und CGNAT erzeugen passende Docker-Compose-Pakete für den VPS und den Linux-Heimserver. Ein authentifizierter FRP-Tunnel leitet ausgewählte TCP-/UDP-Spielports weiter. Caddy übernimmt HTTPS für eine Domain des Nutzers.

### Changed
- VPS-PANEL veröffentlicht die Anmeldung über den VPS. Panel, Docker-Verwaltung und Spielserver bleiben auf dem Heimserver.

### Fixed
- Die VPS-Adressprüfung beschreibt eine erfolgreiche DNS-Auflösung als solche. Der interne Panel-Port wird im VPS-Paket nicht öffentlich veröffentlicht.

### Known issues
- Ein eigener Linux-VPS, DNS und passende VPS-Firewallfreigaben sind erforderlich. Die öffentliche Zertifikatsausstellung und der Betrieb über einen echten CGNAT-Anschluss stehen zur Abnahme aus.

## [0.64.0] - 2026-12-29

### Added
- Unter „System → Panel-Konten“ kann das Hauptkonto delegierte Konten anlegen, Server zuweisen, Passwörter zurücksetzen und Konten entfernen.
- „Lesen“ zeigt zugewiesene Server. „Betrieb“ kann sie zusätzlich starten, stoppen und neu starten. Eigene Sitzungen und Zwei-Faktor-Authentifizierung stehen beiden Rollen zur Verfügung.

### Changed
- Die Anmeldung akzeptiert einen Benutzernamen. Das bestehende Hauptkonto meldet sich weiterhin als `admin` oder mit leerem Benutzernamen an.

### Fixed
- Berechtigungen und Serverzuweisungen werden serverseitig kontrolliert. Passwort- und Rechteänderungen delegierter Konten widerrufen betroffene Sitzungen und offene Anmeldeschritte.

### Known issues
- Delegierte Konten haben Zugriff auf Serverstatus, die freigegebenen Start-/Stopp-Aktionen und das eigene Konto. Weitergehende Rollen und ein zweites Volladmin-Konto stehen aus.

## [0.63.0] - 2026-12-29

### Added
- SQL-Events werden beim Import, in SQL-Sicherungen und bei der Wiederherstellung übernommen.
- Eine ausdrücklich bestätigte `ALTER TABLE`-Anweisung für eine InnoDB-Tabelle kann an einer Testkopie geprüft und anschließend angewendet werden. Die Sicherung vor der Änderung bleibt zum Wiederherstellen verfügbar.

### Changed
- Die Datenbankansicht zeigt den Event-Scheduler und kann ihn nach erneuter Anmeldung ein- oder ausschalten. „Alles ersetzen“ weist auf die mögliche Ausführung aktivierter Events hin.

### Fixed
- Die Testdatenbank für Import, Zusammenführen und Schemaänderungen lädt SQL mit deaktiviertem Event-Scheduler.

### Known issues
- Der Scheduler der Zieldatenbank entscheidet, ob aktivierte Events ausgeführt werden. Importierte SQL-Objekte mit fremdem `DEFINER` bleiben an die Rechte der Datenbank gebunden. Die Scheduler-Einstellung gilt für den vorhandenen Datenbankcontainer. Die Schemaaktion unterstützt eine Anweisung pro Vorgang.

## [0.62.0] - 2026-12-29

### Added
- `./install.sh --lan-firewall-persistent` richtet auf Linux mit systemd und Docker-iptables einen Dienst ein, der die LAN-Regel mit `docker.service` lädt.

### Changed
- Die LAN-Regel verwendet eine eigene Kette für weitergeleitete IPv4-DNAT-Verbindungen. Bereits aufgebaute Verbindungen und private Quellnetze durchlaufen weiterhin die vorhandenen Firewall-Regeln.

### Fixed
- Die LAN-Regel wird vor einem abschließenden `RETURN` in `DOCKER-USER` geprüft. Ohne aktive Docker-iptables-Kette meldet der Installer den Fehler.

### Known issues
- Ein echter Linux-Host-Neustart steht zur Prüfung aus. IPv6, das native nftables-Backend von Docker und NAS-Firewalls benötigen eigene Regeln.

## [0.61.2] - 2026-12-29

### Added
- Eigener Kopfbereich für Servername, Status und Start-/Stopp-Aktionen in den Serverdetails.

### Changed
- Die Überschrift „Meine Server“ und „Server anlegen“ erscheinen in der Serverliste. In den Details führt „Zurück zu Meine Server“ dorthin.

### Fixed
- Die Reiter haben mehr Abstand, eine klar erkennbare Auswahl und umbrechende Zeilen bei schmalen Fenstern.

### Known issues
- Vollständige Spielinstallationen und Clientbeitritte stehen für die UI-Etappe weiterhin aus.

## [0.61.1] - 2026-12-29

### Added
- Enter öffnet bei einem einzelnen Suchtreffer die Spieleinrichtung direkt.

### Changed
- Spielkarte und „Einrichten“ führen direkt zur Spieleinrichtung.

### Fixed
- Der zusätzliche Bestätigungsdialog beim Öffnen einer Spieleinrichtung ist entfernt.

### Known issues
- Vollständige Spielinstallationen und Clientbeitritte stehen für die UI-Etappe weiterhin aus.

## [0.61.0] - 2026-12-29

### Added
- Startseite mit zuletzt genutztem Server, Schnellstart und Festplattenspeicher des Panel-Datenordners.
- Schalter für reduzierte Bewegung und Zusammenfassung von Version, Zugriff, Ports und Ressourcen bei der Einrichtung.

### Changed
- Größere kleine Schrift, kontrastreichere deaktivierte Aktionen und sichtbarer Tastaturfokus.
- Serverkarten zeigen Version und Status als Text. Minecraft trennt die Infrastruktur unter „Einstellungen“ von den Spieloptionen unter „Konfiguration“.
- Katalog bietet Details und Einrichten als eigene Aktionen. Installationsassistenten zeigen die tatsächlichen Schritte und platzieren die Hauptaktion nach den Ressourcen.

### Fixed
- Schneepartikel liegen hinter den Formularen. FiveM erklärt eine Portbelegung und einen automatischen Wechsel am Eingabefeld.

### Known issues
- Vollständige Spielinstallationen und Clientbeitritte sind für diese UI-Etappe offen. Konsole, Leerzustände, weitere Katalogfilter, System und Patch Notes folgen in der nächsten Etappe.

## [0.60.0] - 2026-12-28

### Added
- SQL-Importe unterstützen jetzt neben Tabellen und Daten auch **Views, gespeicherte Funktionen/Prozeduren und Trigger**. Events bleiben gesperrt. Die Testdatenbank und das Spiel-Datenbankschema bleiben getrennt; Backups enthalten Routinen nun über `--routines`.
- **Additive Schema-Migrationen beim Zusammenführen:** Fehlende Spalten vorhandener Tabellen werden automatisch ergänzt, wenn sie nullable sind oder einen unterstützten Standardwert besitzen. Bestehende Daten und Spalten bleiben unverändert; Typänderungen, Löschen von Spalten, Index-/Fremdschlüsseländerungen werden nicht vorgenommen. Ergebnis meldet ergänzte Spalten in API und UI.
- MySQL-Datenbankcontainer starten mit `--log-bin-trust-function-creators=1`, damit Routinen und Trigger in der isolierten Datenbank ohne SUPER-Rechte angelegt werden können (MariaDB entsprechend).

### Changed
- `database-live.ts` prüft jetzt zusätzlich Schema-Migrationen und Objekte (View, Prozedur, Funktion, Trigger) inklusive Backup/Restore für MariaDB und MySQL. SQL-Importfehler zeigen den MySQL-/MariaDB-Fehlertext an.
- SQL-Importtexte in der Oberfläche beschreiben Views/Routinen/Trigger und additive Spaltenmigrationen.

### Fixed
- MariaDB-quotierte Standardwerte aus `information_schema` werden vor dem Erzeugen von `ALTER TABLE ... ADD COLUMN` normalisiert.

### Known issues
- SQL-Events bleiben ausgeschlossen; Schema-Migrationen sind nur additiv (keine Typänderungen, Löschungen, Index- oder Fremdschlüsseländerungen). Trigger/Routinen können auf MySQL/MariaDB je nach DEFINER-Rechten des Quellskripts abweichen. Views/Routinen/Trigger können nicht mit „Ergänzen/Zusammenführen“ kopiert werden, nur mit „Alles ersetzen“. SQL-Import bleibt für vertrauenswürdige Dateien bis 64 MiB gedacht.

## [0.59.0] - 2026-12-28

### Added
- Eigenes **Terraria TShock**-Profil im Katalog und Serverpanel. Installation des offiziellen TShock-Linux-Release passend zur Terraria-Version von GitHub mit SHA-256-Prüfsumme, eigenes Docker-Image mit .NET-9-Laufzeit, neue Welt mit ca. zwei Minuten Generierung, Start/Stopp, Updateprüfung und Backup über die vorhandene Terraria-Verwaltung. Ersteinrichtung erfolgt wie bei TShock üblich mit dem Setup-Code im Serverlog und `/setup` im Spiel.
- **TShock-Pluginverwaltung** im Reiter „Erweiterungen“ für das TShock-Profil: `.dll` oder ZIP mit mehreren `.dll`, Prüfung, Staging-Installation nach `server/ServerPlugins`, Schutz der `TShockAPI.dll`, Duplikatschutz und Backup/Rollback.
- **QR-Code für die Zwei-Faktor-Einrichtung** in „System → Sicherheit“; der otpauth-Link wird als PNG in der Oberfläche angezeigt, Schlüssel und Link bleiben zusätzlich kopierbar.
- **open.mp-RCON-Passwort ändern** im Serverreiter „Konfiguration“ bei gestopptem Server; das neue Passwort wird in der bestehenden `config.json` gespeichert und gilt nach dem nächsten Start.
- **Firewall-Hinweise im Installer** mit hostabhängiger Anleitung für Ubuntu/Debian (UFW), firewalld, Unraid und TrueNAS SCALE. Option `--lan-firewall` fügt auf Ubuntu/Debian eine idempotente DOCKER-USER-Regel hinzu, die veröffentlichte Docker-Ports nur aus lokalen/privaten Netzen erlaubt; nichts davon läuft im Panel-Container.

### Changed
- Erweiterungsmanager kennt nun zusätzlich das TShock-Profil; Terraria-TShock-Server erhalten den Reiter „Erweiterungen“, nicht aber den Datenbank-Reiter.
- `qrcode` als Abhängigkeit für die lokale QR-Erzeugung im Browser ergänzt.

### Fixed
- TShock-Start wartet auf sauberes Herunterfahren über die Konsole; der getestete Stopp liefert Exit-Code 0 und speichert die Welt.
- Neue UI-Texte für TShock, RCON und QR-Code auf Deutsch/Englisch ergänzt.

### Known issues
- TShock-Ersteinrichtung (`/setup <Code>`) und Plugin-Kompatibilität müssen vom Nutzer im Spiel bzw. mit echten TShock-Plugins geprüft werden; das Panel installiert keine TShock-Plugins aus einer Bibliothek. TShock-Weltgenerierung dauert etwa zwei Minuten.
- `--lan-firewall` gilt bis zum Neustart, ist nicht für Unraid/TrueNAS oder öffentliche VPS gedacht und ersetzt keine Host-Firewall-Persistenz. Es wurde nur syntaktisch geprüft, nicht auf einem echten UFW-/iptables-Host angewendet.
- SQL-Schema-Migrationen, Views, Prozeduren und Trigger bleiben offen. Echte Clientbeitritte für Terraria/TShock, FiveM/ESX, Rust und CS2 stehen weiterhin aus.

## [0.58.0] - 2026-12-28

### Added
- Erweiterungsmanager für Rust (Oxide/uMod): einzelne `.cs`-Dateien oder ZIPs mit mehreren C#-Plugins, statische Prüfung auf Plugin-Quellcode, Installation nach `oxide/plugins` mit Staging, Duplikatschutz und Backup/Rollback.
- Erweiterungsmanager für Counter-Strike 2 (CounterStrikeSharp): ZIP-Plugins im `addons/counterstrikesharp/plugins/<Name>/<Name>.dll`-Layout, `plugins/<Name>/…` oder `<Name>/<Name>.dll`; Installation nach `game/csgo/addons/counterstrikesharp/plugins/<Name>/` mit Duplikatschutz und Backup/Rollback.
- Beide Bereiche erscheinen im Serverreiter „Erweiterungen“ und prüfen vorab, ob das jeweilige Framework im Servervolume vorhanden ist.

### Changed
- Gemeinsame Erweiterungserkennung unterstützt jetzt fünf Spieltypen; SQL-Erkennung bleibt auf FiveM/open.mp beschränkt. Hinweise zu `configs`, `shared`, `gamedata` und fehlenden Frameworks auf Deutsch/Englisch.

### Fixed
- Pfadvalidierung für CS2-Pluginordner erlaubt sichere Dateinamen mit Leerzeichen, lehnt aber Traversal, versteckte Pfade und Symlinks weiterhin ab.

### Known issues
- Rust benötigt Oxide/uMod 2.0, CS2 Metamod + CounterStrikeSharp im Servervolume; das Panel installiert diese Frameworks nicht selbst und prüft sie nur über das vorhandene Verzeichnis. Kein Live-Spielstart mit echtem Rust-/CS2-Client; nur Testvolumes und statische Prüfung. TShock und weitere Spiele bleiben offen.

## [0.57.0] - 2026-12-28

### Added
- Offizielle FiveM-Bibliothek für `oxmysql`, `ox_lib` und `ox_inventory`. Releases werden direkt von den offiziellen GitHub-Repositories geladen, auf Größe und SHA-256-Prüfsumme geprüft und vor der Installation statisch analysiert.
- Automatische Abhängigkeitsauflösung: Beim Installieren von `ox_inventory` werden fehlende Bibliotheks-Abhängigkeiten wie `oxmysql` und `ox_lib` mitinstalliert. Manuell geprüfte Pakete zeigen einen Button zum automatischen Nachtragen fehlender Bibliotheks-Abhängigkeiten.
- Update-Prüfung und Update-Installation mit Versionsmetadaten im Servervolume; Backup und gemeinsamer Rollback über den vorhandenen Backup-Pfad.
- Manifeste mit `provide`/`provides` werden in der Abhängigkeitsprüfung berücksichtigt (z. B. `require` aus dem `ox_lib`-Paket).

### Changed
- `addFivemResources` kann vorhandene Ressourcen stagingbasiert ersetzen und bei einem Fehler wiederherstellen. Die Startliste bleibt dabei erhalten.
- Bibliothekseinträge mit Aliasnamen wie `mysql-async` werden auf das passende offizielle Paket aufgelöst.

### Fixed
- GitHub-Weiterleitungen umbenannter Repositories werden sicher über `api.github.com` verfolgt; Download-Adressen und Prüfsummen werden weiterhin validiert.

### Known issues
- Bibliothek derzeit nur für FiveM mit drei Einträgen; GitHub muss erreichbar sein. Keine Vorabversionen. Updates ersetzen Ressourcendateien, ändern aber keine bestehenden Konfigurationsinhalte. Echte ESX-/QBCore-Spielstarts und weitere Spiele bleiben offen.

## [0.56.0] - 2026-12-28

### Added
- FiveM-ZIP-Pakete mit mehreren Ressourcen. Kategorieordner wie `[esx]` und gemeinsame Sammelordner werden erkannt; jede Ressource landet als eigener Ordner unter `resources/`.
- Abhängigkeitsreihenfolge innerhalb eines Pakets. Deklarationen aus Manifesten und `@ressource/`-Verweise in Lua-Dateien werden ausgewertet; interne Abhängigkeiten gelten als erfüllt und die Startliste wird in topologischer Reihenfolge ergänzt.

### Changed
- Alle Ressourcen eines Pakets werden gemeinsam in einer stagingbasierten Aktion installiert und bei Fehlern zurückgerollt. Das Backup/Restore umfasst den gesamten Paketstand.
- Mehrdeutige Strukturen werden vor der Installation gesperrt: Manifest im Archivstamm zusammen mit weiteren Ressourcen, verschachtelte Ressourcen, doppelte Namen oder Abhängigkeitszyklen.

### Fixed
- Die Oberfläche zeigt Ressourcenliste und geplante Startfolge für Pakete mit mehreren Ressourcen in Deutsch und Englisch an.

### Known issues
- Statische Erkennung ist kein Sicherheitsnachweis. Fehlende externe Abhängigkeiten werden weiterhin nicht automatisch beschafft. Lua-Scans sind auf 4 MiB je Ressource begrenzt. Jede Ressource benötigt genau ein Manifest; automatische Reihenfolge nur innerhalb des Pakets, bestehende Startlisteneinträge bleiben davor.

## [0.55.0] - 2026-12-28

### Added
- Drei Übernahmemodi für manuelle SQL-Sicherungen und importierte Dateien: „Tabellen ergänzen“ übernimmt nur neue Tabellen und bricht bei Namenskonflikten ab. „Zeilen zusammenführen“ fügt fehlende Zeilen hinzu, ohne bestehende Werte zu überschreiben. „Alles ersetzen“ funktioniert wie bisher.
- Vorabprüfung von Spalten und Primärschlüsseln für das Zusammenführen. Bei Fehlern wird der vorherige Stand automatisch wiederhergestellt.

### Changed
- Das Zusammenführen nutzt eine wirkungslose Aktualisierung bei doppelten Schlüsseln statt `INSERT IGNORE`; ungültige Daten und Constraint-Fehler lösen dadurch die Rücksicherung aus. Die Tabellenübernahme wartet auf die Bereitschaft des Ziel-Clients.

### Fixed
- Tabellen-Dumps wurden wegen fehlender Standardeingabe am Quellcontainer nicht erzeugt. Die SQL-Übernahme ist jetzt auch bei mehrzeiligen `INSERT`-Anweisungen robust.

### Known issues
- Zusammenführen ändert nur fehlende Zeilen, keine vorhandenen Werte. Vorhandene Tabellen benötigen einen Primärschlüssel; Schemaabweichungen oder zusätzliche Pflichtspalten ohne Standardwert führen zur Rücksicherung. Weitere SQL-Objekte wie Views, Trigger oder Prozeduren bleiben außen vor.

## [0.54.0] - 2026-12-28

### Added
- Reiter „Erweiterungen“ bei FiveM, open.mp und Minecraft. Die Paketprüfung liest Manifeste und erkennt unter anderem deklarierte Abhängigkeiten, Windows-DLLs und SQL-Dateien, ohne enthaltenen Code auszuführen.
- FiveM-Einzelressourcen mit Startliste im Volume und optionaler oxmysql-Anbindung unter Datenbank → Verbindung. Die temporäre Konfiguration erhält die Zugangsdaten erst beim Start.
- SQL aus ZIP-Dateien separat als Sicherung vorbereiten. Vergleich einfacher CREATE-TABLE-Namen mit einer laufenden verknüpften Datenbank.

### Changed
- Im neuen Reiter werden Dateien beim Installieren erneut geprüft und vor der Änderung gesichert. Installationen starten den Server nicht.

### Fixed
- Die FiveM-Startkonfiguration wird erst nach vollständiger Übertragung aktiviert. Verbindungszeichenfolgen werden im verwalteten Serverlog ausgeblendet.

### Known issues
- Statische Erkennung ist kein Sicherheits- oder Versionsnachweis. Ein FiveM-Manifest je ZIP, maximal 32 MiB entpackt für die Installation. Minecraft-Plugin-Abgleich anhand von JAR-Dateinamen; nur Paper und Purpur. Keine automatische Beschaffung fehlender Abhängigkeiten. SQL-Wiederherstellung ersetzt die Datenbank.

## [0.53.0] - 2026-12-28

### Added
- Bis zu 20 zusätzliche SQL-Konten je Datenbank mit den Rechten Lesen, Schreiben oder Tabellenstruktur. Passwörter werden im Tresor gespeichert.
- Externe SQL-Dateien bis 64 MiB in einer temporären Datenbank prüfen und als Sicherung ablegen. Erst eine bestätigte Wiederherstellung ersetzt die Daten.
- Einzelne Tabellenwerte bearbeiten, einschließlich NULL. Der alte Wert und ein einfacher Primärschlüssel werden beim Speichern geprüft.

### Changed
- Datenbankdetails in Verbindung, Tabellen, Benutzer und Sicherungen & Import aufgeteilt. Die erste Benutzerverwaltung richtet während eines kurzen Datenbank-Neustarts ein lokales Verwaltungskonto ein.

### Fixed
- Die zentrale Aktualisierung lädt auch die ausgewählten Datenbankdetails neu. Schmalere Fenster verwenden ein einspaltiges Layout.

### Known issues
- Nur vertrauenswürdige SQL-Dateien mit Tabellen und Daten für `game` importieren. Keine Views, Routinen, Trigger oder Events. Die Vorschau begrenzt Spalten und Werte; zusammengesetzte Schlüssel und Binärdaten sind schreibgeschützt. Bestehende Benutzersitzungen nach Rechteänderungen durch Neustart beenden.

## [0.52.0] - 2026-12-28

### Added
- Hauptmenü „Datenbanken“ mit Übersicht, unabhängiger Erstellung und dauerhafter Zuweisung zu Minecraft, FiveM oder open.mp.
- Schreibgeschützte Tabellenvorschau mit Seitensuche, manuelle SQL-Sicherungen und SQL-Download.

### Changed
- Ressourcen und Tresorschlüssel behalten bei der Zuweisung ihre eigene ID. Der Server-Reiter bleibt verfügbar.

### Fixed
- Die Löschprüfung schützt manuelle SQL-Sicherungen vor versehentlichem Verlust.

### Known issues
- Keine zusätzlichen SQL-Benutzer, kein Import externer SQL-Dateien. Die Vorschau zeigt einfache Tabellennamen, maximal 50 Spalten und 256 Zeichen pro Wert. SQL-Dateien enthalten unverschlüsselte Daten.

## [0.51.0] - 2026-12-28

### Added
- Datenbank-Reiter für Minecraft, FiveM und open.mp: MariaDB oder MySQL, Status, Start/Stopp, Passwortwechsel und separater SQL-Import.

### Changed
- Neue Sicherungen mit Datenbank speichern SQL als separate Datei im Panel-Datenordner. FiveM und open.mp stellen beides gemeinsam wieder her. Minecraft behält beim Versionsrollback den aktuellen SQL-Stand.

### Fixed
- SQL-Sicherung per Stream ohne das bisherige 32-MiB-Limit. Korrigierte Parameterprüfung beim Export von Spiel-Backups.

### Known issues
- Plugin-Einstellungen manuell eintragen. Downloads und Minecraft-Klone enthalten keine SQL-Daten. SQL-Dateien sind unverschlüsselt; Panel-Datenordner schützen. Datenbank vor dem Import starten.

## [0.50.1] - 2026-12-28
### Added
- Interner Docker-Adapter und isolierter Live-Test für MariaDB 11.4 und MySQL 8.4.
### Changed
- Tresor unterstützt interne Datenbankpasswörter je Server.
### Fixed
- MariaDB startet im Test mit `mariadbd`.
### Known issues
- Noch keine Panel-Anbindung. Test-Dumps sind auf 32 MiB begrenzt. Das isolierte Bridge-Netz erfordert Unterstützung durch die Docker Engine.

## [0.50.0] - 2026-12-28

### Added
- **Port-Übersicht im Systembereich** als eigener Reiter „Ports“ (`GET /api/ports`, `apps/panel/web/ports.tsx`): alle reservierten Serverports je Server mit Hostport, Protokoll, optionalem Portnamen und internem Container-Port, tatsächlichen Docker-Listenern (aus `docker port`, alte und neue Ausgabeformate inklusive IPv6), Serverstatus, Netzwerkfreigabe („Nur dieser PC“ / „LAN / Netzwerk“) sowie Zusammenfassung (Serverports, veröffentlichte Listener, Konflikte, Panel-Port).
- Konflikt- und Warnhinweise: doppelt reservierte Ports bzw. Kollision mit dem Panel-Port, „Frei“/„Fremd belegt“ bei gestoppten Servern, öffentliche Bindung (`0.0.0.0`/`::`) trotz „Nur dieser PC“, fehlende Docker-Listener bei laufendem Container und unbekannter Serverstatus. Aktualisiert sich alle 7 Sekunden und per „Aktualisieren“-Schaltfläche.
- `parseDockerPortOutput` und `isWildcardBind` in `packages/docker/network.ts` (getestet für Legacy- und neue Docker-Ausgabe).

### Changed
- **System-Reiter in Tabs aufgeteilt:** „Weg & Zugriff“, „Ports“, „Systemcheck“, „Sicherheit“ und „Sprache“ statt einer langen Fläche. Jeder Tab zeigt nur seinen Bereich; die Speichern-Fußzeile für Weg/Zugriff bleibt im Tab „Weg & Zugriff“, der Prüfen-Button oben bleibt für alle Tabs erreichbar.
- Neue Oberflächentexte auf Deutsch und Englisch.

### Fixed
- Keine bekannten Fehler geändert; die Portübersicht ergänzt die bestehende automatische Portprüfung um eine dauerhafte Gesamtansicht.

### Known issues
- Die Port-Übersicht ist eine Momentaufnahme (Auto-Aktualisierung alle 7 s); Konflikte werden nur zwischen Panel-Reservierungen und Panel-Port erkannt, fremde Programme werden bei gestoppten Servern über die Frei-Prüfung, bei laufenden Servern nur über die tatsächlichen Docker-Listener sichtbar.
- Listener erscheinen erst, wenn der Container läuft und Docker die Ports veröffentlicht hat; die Host-Firewall bleibt separat zu verwalten.

## [0.49.0] - 2026-12-28

### Added
- **Terraria tModLoader** als eigenes Profil und eigene Katalogkarte neben Vanilla-Terraria (offizielles Cover/Startseiten-Banner): Das Panel lädt das aktuelle tModLoader-Release von GitHub (Version und SHA-256-Prüfsumme aus der Release-API), startet es mit der .NET-8-Laufzeit aus dem Image über `-tmlsavedirectory /data -nosteam` und legt Welten unter `Worlds/` sowie Mods unter `Mods/` im Docker-Volume ab.
- **Mods-Reiter für tModLoader:** `.tmod`-Dateien hochladen (TMOD-Header wird geprüft: Signatur, tModLoader-Version, interner Name, Mod-Version, Dateiliste; max. 128 MiB), auflisten mit Version/Größe/tModLoader-Build, über `Mods/enabled.json` aktivieren oder deaktivieren und mit Bestätigungsdialog entfernen. Erneutes Hochladen ersetzt die Datei; ein abweichender Dateiname wird als Hinweis gemeldet.
- Update-Prüfung und Ein-Klick-Update für tModLoader über das neueste GitHub-Release (bestehender Backup-/Rollback-Ablauf der Terraria-Verwaltung); installierte Version wird als `Terraria tModLoader <Version>` angezeigt.
- Konsolen-FIFO `/tmp/terraria-console` im tModLoader-Startskript, damit der Terminal-Reiter des Panels `say`/`exit` usw. an den Server senden kann.

### Changed
- `TerrariaWorld` hat ein optionales Feld `edition` (`"tmodloader"`; fehlt bei Vanilla). Serverliste (Name, Banner, Details), Update-Bezeichnungen und das Löschen des Images berücksichtigen die Edition; Vanilla-Terraria bleibt unverändert.
- Terraria-Installerfehlermeldungen sind neutral formuliert; die Startseite enthält das tModLoader-Banner (offizielles Steam-Header-Bild, 460×215).
- Neue Oberflächentexte auf Deutsch und Englisch.

### Fixed
- Keine bekannten Fehler in der bestehenden Terraria-Integration geändert; tModLoader bringt eine eigene, getrennte Image- und Startlogik mit (`images/terraria-tmodloader`, `spielhafen-terraria-tmodloader:1`).

### Known issues
- Live geprüft wurde ein echter tModLoader-Server (Installation, Weltgenerierung, TCP-Port, Konsolenbefehl, sauberer Stopp) sowie die Mod-Verwaltung mit synthetischen `.tmod`-Dateien; das Laden echter Workshop-Mods und ein echter Clientbeitritt mit tModLoader stehen aus.
- Steam-Lobby/Serverliste ist nicht aktiv (`-nosteam`), Spieler treten über IP und Port bei. Workshop-Downloads per `install.txt`/`install-mods` sind nicht integriert; `.tmod`-Dateien werden aus dem Modpack des Spielers hochgeladen.
- Das Image liefert .NET 8; falls eine künftige tModLoader-Version eine neuere .NET-Hauptversion verlangt, muss das Image angepasst werden. TShock ist weiterhin nicht integriert.

## [0.48.0] - 2026-12-27

### Added
- Mod-Verwaltung für **ARK: Survival Evolved** und **ARK: Survival Ascended** im Reiter „Mods“: Mod-IDs eintragen, auflisten und entfernen (geordnete Liste, erste ID = höchste Priorität), jeweils nur bei gestopptem Server.
  - ARK SE: Steam-Workshop-IDs; das Panel schreibt `ActiveMods` in `GameUserSettings.ini`, der Start erzeugt `[ModInstaller]` (`ModIDS=…`) in `Game.ini` und die Startoption `-automanagedmods`. Das Startskript richtet das von ARK erwartete SteamCMD unter `Engine/Binaries/ThirdParty/SteamCMD/Linux` ein und leitet Workshop-Downloads in das Servervolume (`/data/Steam/steamapps`).
  - ARK ASA: CurseForge-Projekt-IDs; das Panel pflegt `Mods` in `panel/server.properties` (Startoption `-mods=`); das Feld im Config-Editor erlaubt jetzt 256 Zeichen.
- Optionale Titel-Anreicherung der ARK-Mod-Liste: Steam-Workshop-Titel über die öffentliche Steam-Web-API (ohne Key), ASA-Mods über die CurseForge-API, sofern ein CurseForge-API-Key im Tresor liegt; ohne Key oder bei Fehlern bleiben die reinen IDs stehen. ARK-Einträge verlinken auf die Workshop-/CurseForge-Seite, wenn bekannt.
- Mod-ID-Eingabe im Mods-Reiter („Mod per ID hinzufügen“) mit Ziffernvalidierung und Fehlermeldungen auf Deutsch/Englisch.

### Changed
- `modsSupported`/`MANAGED_MODS_KINDS` um beide ARK-Spiele erweitert; API-Aktion `add-id` für JSON-Mod-IDs (`POST /api/my-servers/:kind/:owner/mods?action=add-id {id}`).
- Konfigurations-Editor lehnt ungültige ARK-Mod-Listen ab (nur Zahlen-IDs, Kommas ohne Leerzeichen; leer deaktiviert alle Mods); leere Text-/Passwortfelder lassen sich jetzt in allen Config-Editoren speichern (z. B. letzte Mod entfernen, „leer = zufällig“).
- ARK-Start: ASA prüft `Mods` vor dem Start strikt; ARK SE bricht bei ungültiger `ActiveMods`-Liste mit klarer Meldung ab (Exit 44).

### Fixed
- ARK SE konnte bisher keine Mods nutzen (weder `ActiveMods` noch `-automanagedmods`); das ASA-Modfeld war nur ein rohes Textfeld ohne Liste oder Validierung.

### Known issues
- ARK SE mit `-automanagedmods` und ASA mit `-mods=` wurden nicht live mit echtem Steam-/CurseForge-Download getestet (sehr große Serverimages/Downloads); die Startskripte sind mit simuliertem Server-Binary und Containern geprüft. Bestehende ARK-SE-Container müssen für das neue Startskript neu erstellt werden.
- Mod-Karten (modded Maps, z. B. `ActiveMapMod`/`-MapModID`) und Ladepriorität per Drag-and-Drop sind nicht abgebildet; die Reihenfolge ergibt sich aus der Eintragsreihenfolge (Config-Editor). CurseForge-Titel erscheinen nur mit gespeichertem API-Key.
- Terraria/tModLoader ist weiterhin nicht integriert (Vanilla-Terraria unterstützt keine Mods).

## [0.47.0] - 2026-12-27

### Added
- Kontosicherheit im Reiter „System“: Passwort ändern, Zwei-Faktor-Authentifizierung (TOTP, kompatibel mit gängigen Authenticator-Apps) mit zehn einmaligen Wiederherstellungscodes sowie eine Sitzungsliste, in der einzelne oder alle anderen Sitzungen abgemeldet werden können.
- Anmeldung in zwei Schritten, sobald Zwei-Faktor aktiv ist: erst das Admin-Passwort, danach der 6-stellige App-Code oder ein Wiederherstellungscode. Der TOTP-Schlüssel liegt verschlüsselt im Tresor, Wiederherstellungscodes nur als Hash.
- Persistente Anmelde-Bremse pro IP und Konto: Fünf Fehlversuche in 15 Minuten sperren mit wachsender Wartezeit (30 s bis 15 min); der Zustand überlebt Panel-Neustarts.
- Mehrere gleichzeitige Sitzungen (bis 50, je 12 Stunden) mit Geräte-, IP- und Zeitangaben.

### Changed
- „Abmelden“ widerruft nur noch die aktuelle Sitzung; ein neuer Login wirft andere Geräte nicht mehr hinaus.
- Ein erfolgreicher Passwortwechsel widerruft alle Sitzungen und stellt der aktuellen Sitzung ein neues Cookie aus.
- Sitzungen, Zwei-Faktor-Daten und Anmeldeversuche liegen in SQLite (`settings.sessions`, `settings.twoFactor`, `settings.authThrottle`); die frühere Einzelsitzung wird automatisch übernommen.
- Neue Oberflächentexte sind auf Deutsch und Englisch verfügbar; der TOTP-Schlüssel wird als Base32-Schlüssel und `otpauth://`-Link angezeigt, nicht als QR-Code.

### Fixed
- Die Login-Bremse war zuvor global, nur im Speicher und nach einem Panel-Neustart zurückgesetzt; jetzt gilt sie dauerhaft und getrennt für IP und Konto.

### Known issues
- Nur ein Admin-Konto; weitere Benutzer und Rollen folgen erst, wenn das Panel aus dem Internet erreichbar sein soll.
- Kein QR-Code für die Authenticator-App; der Schlüssel wird zum Eintippen bzw. als Einrichtungs-Link angezeigt.

## [0.46.3] - 2026-12-27

### Added
- Keine neuen Funktionen; das Stopp-Symbol ist jetzt ein rotes Quadrat statt eines Pause-Symbols.

### Changed
- Alle Server-Stopp-Buttons (allgemeine Serverdetails und Minecraft/NeoForge) nutzen `.power-button.stop` mit rotem Quadrat; Hinweise nennen die rote Stopp-Schaltfläche statt Pause.

### Fixed
- Pause-Symbol und `.power-button.pause`-Styles entfernt, damit die Aktion eindeutig als Stoppen erkennbar ist.

### Known issues
- Keine neuen Einschränkungen; Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.46.2] - 2026-12-27

### Added
- Pflichtfeld RCON-Passwort beim Anlegen eines open.mp-Servers (8–32 Zeichen, nur Buchstaben und Zahlen, kein Standardplatzhalter) mit Hinweis und sofortiger Validierung.
- Das Passwort wird direkt in `config.json` des neuen Servers geschrieben und für die Panel-Konsole verwendet; bei späterem Gamemode-, AMX- oder Paketwechsel bleibt es erhalten.

### Changed
- API erwartet beim open.mp-Installieren `rconPassword` im JSON bzw. bei Uploads im Header `X-OpenMP-Rcon-Password` (nicht in der URL); `scripts/openmp.ts` erzeugt weiterhin ein zufälliges Passwort.
- Bestehende open.mp-Server ohne eigenes Passwort werden beim nächsten Start weiterhin automatisch mit einem Zufallspasswort eingerichtet.

### Fixed
- Gamemode- oder Paketwechsel überschreibt ein vorhandenes RCON-Passwort nicht mehr; vorher wurde `rcon.enable`/`password` auf `false`/leer zurückgesetzt und beim nächsten Start neu generiert.

### Known issues
- Das RCON-Passwort wird derzeit nur beim Anlegen gesetzt; bestehende Server behalten ihr bisheriges Passwort bzw. erhalten beim Start ein automatisches. Live-Tests weiterer Spiele und echte Clientbeitritte stehen weiterhin aus.

## [0.46.1] - 2026-12-27

### Added
- open.mp-Konsole bestätigt jetzt auch Befehle ohne Ausgabe wie `say`, `kick` oder `players` bei leerer Liste erfolgreich; der Helfer wartet kurz auf eine Antwort und wertet ein paketloses Ergebnis nach dem Senden als „Befehl gesendet“ (open.mp-RCON sendet für Befehle ohne Ausgabe kein Paket).
- Regressionstest für stille open.mp-Befehle (`say`, leere `players`-Liste) ergänzt.

### Changed
- Konsolenfehler im Terminal bleiben sichtbar, bis der nächste Befehl gesendet wird; der 3-Sekunden-Log-Refresh löscht sie nicht mehr. Erfolgreiches Senden entfernt den Fehler.
- Einrichtungshelfer erkennt neben `changeme` auch `changeme1`/`change-me` als open.mp-Standardplatzhalter und ersetzt sie durch ein zufälliges 32-Zeichen-Passwort; echte eigene Passwörter bleiben unverändert.

### Fixed
- Fehler „open.mp-RCON hat nicht geantwortet“ bei `say test` behoben; am laufenden open.mp-Container verifiziert: `echo test` und `cmdlist` liefern Ausgabe, `say test` und leeres `players` beenden mit Erfolg ohne Ausgabe.
- Fehlermeldung im Terminal verschwand nach 1–3 Sekunden durch den Log-Refresh; behoben durch getrennte Fehlerzustände.

### Known issues
- open.mp-RCON sendet für Befehle ohne Ausgabe kein Paket; diese Befehle brauchen etwa 1,5 Sekunden bis zur Bestätigung. Falsches Passwort und fehlende RCON-Aktivierung werden weiterhin sofort gemeldet. Live-Tests weiterer Spiele und echte Clientbeitritte stehen weiterhin aus.

## [0.46.0] - 2026-12-27

### Added
- Verbindliches Typografie-System über CSS-Tokens in `:root` (`--text-xs` 12 px bis `--text-h1` clamp 32–46 px, Gewichte 400/500/600/700/800, einheitliche Textfarben); alle Schriftgrößen und -gewichte in `style.css` nutzen diese Tokens.
- Neue Typografie-Regressionstests (`tests/typography.test.ts`): keine rohen Pixelgrößen oder Zwischengewichte, einheitliche Beschreibungsgröße sowie HeapField-/ResourceFields-Regeln.

### Changed
- Beschreibungen, Hinweise und Hilfssätze nutzen panelweit einheitlich 15 px mit Zeilenhöhe 1,55 und hellerer, gut lesbarer Textfarbe; Kartenüberschriften 20 px, Untertitel 18 px, Dialogtitel 24 px, Abschnittstitel bis 32 px.
- Kleine Metadaten, Badges und Chips wurden auf mindestens 12–13 px angehoben; Buttons und Formularlabels bleiben bei 16 px, `strong` erbt die Textgröße und setzt nur noch das Gewicht.
- Alle Minecraft-Loader (Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge) nutzen im Assistenten und in den Servereinstellungen dieselbe Java-Heap-Karte mit transparentem Container-Puffer; Bedrock hat wie bisher genau eine RAM-Karte (Container-RAM = Server-RAM, kein Java-Heap) und wurde im Browser geprüft.

### Fixed
- Kreuz-und-quer-Schriftgrößen (10–36 px, Gewichte 650/750/900, unterschiedliche Beschreibungsgrößen) vereinheitlicht; alte RamInput-Regeln aus dem Styleguide entfernt.

### Known issues
- Keine funktionalen Einschränkungen bekannt; Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.45.3] - 2026-12-27

### Added
- Bei Minecraft/NeoForge zeigt die Java-Heap-Karte jetzt direkt beim Einstellen des Reglers transparent das automatische Docker-Container-Limit inklusive 1024 MiB JVM-Extra-Puffer (z. B. 4 GiB Java-Heap → 5 GiB Container-Limit).

### Changed
- Die separate Container-RAM-Anpassung (eigener Wert/Unbegrenzt) entfällt in der Oberfläche; Minecraft verhält sich damit wie Pterodactyl/Crafty: genau eine RAM-Auswahl, der Docker-Puffer wird automatisch berechnet und offen angezeigt.
- Die CPU-Karte heißt wieder „CPU-Limit“ mit „CPU-Limit übernehmen“; die Gespeichert-Zeile nennt CPU, Java-Heap und automatisches Container-Limit.

### Fixed
- Backend normalisiert beim Speichern bzw. bei Heap-Änderungen jedes Minecraft-Container-RAM immer auf Java-Heap + 1024 MiB; alte eigene Container-RAM-Werte werden nicht mehr versteckt weitergeführt.

### Known issues
- Bestehende Container müssen nicht neu erstellt werden; ein früher eventuell gesetzter eigener Container-RAM-Wert wird beim nächsten Speichern oder Container-Neuaufbau auf den Automatikwert gesetzt. Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.45.2] - 2026-12-27

### Added
- Minecraft-/NeoForge-Einstellungen zeigen den Java-Heap jetzt als eigene Karte mit Regler und eigenem Wert (1–64 GiB) statt des alten Zahlenfelds; der Java-Heap wird auch im Minecraft-Einrichtungsassistenten so gewählt.
- Docker-Container-RAM steht bei Minecraft standardmäßig als klarer Automatikwert (Java-Heap + 1024 MiB) da und lässt sich nur bei Bedarf unter „Container-RAM separat anpassen“ auf einen eigenen Wert oder Unbegrenzt umstellen.

### Changed
- Die doppelte RAM-Darstellung (Java-Heap-Feld plus gleichwertiger Arbeitsspeicher-Slider) ist aufgeräumt: eine primäre RAM-Karte für den Spielspeicher, Container-RAM als nachrangige Docker-Option; die Speichern-Zeile nennt CPU, Java-Heap und Container-RAM.
- Die CPU-Karte heißt bei Minecraft „CPU & Container-RAM“; „Container-Limits übernehmen“ speichert CPU und optionales Container-RAM, der Java-Heap weiterhin mit „Speichern“ bzw. „Speichern und starten“.

### Fixed
- Verwechslung zwischen Java-Heap (Spielspeicher) und Docker-Container-RAM behoben; Hinweise erklären die automatische Beziehung und die 1024-MiB-Overhead-Grenze.
- Container-RAM-Validierung bleibt auch im eingeklappten Bereich wirksam; das alte RAM-Zahlenfeld wird für Minecraft nicht mehr verwendet.

### Known issues
- Bestehende Minecraft-Container müssen nicht neu erstellt werden; die angezeigten Werte kommen aus den gespeicherten Limits bzw. beim ersten Start aus den bisherigen Standardwerten. Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.45.1] - 2026-12-27

### Added
- Minecraft-/NeoForge-Serverdetails nutzen jetzt dieselbe Kopfzeile mit Status-Badge und Play-/Pause-/Neustart-Icons oben rechts wie alle anderen Server; die alten Start/Stopp-Buttons unter dem Titel entfallen.
- Der Reiter Einstellungen zeigt auch für Minecraft, Paper, Purpur, Fabric, Quilt, Forge und NeoForge die neuen CPU-/RAM-Karten mit Regler, eigenem Wert und „Unbegrenzt“ sowie den Schalter für automatischen Neustart.
- Java-Heap bleibt als separater Wert klar beschriftet; Container-RAM wird dagegen als Docker-Limit geprüft (mindestens Java-Heap + 1024 MiB oder unbegrenzt).

### Changed
- Minecraft-Ressourcenlimits werden über denselben Endpunkt wie bei allen anderen Spielen gespeichert und beim Neustart, Container-Neuaufbau, Update, Rollback, Pack-Update und Klonen beibehalten.
- Bei laufendem Server sind die Regler sichtbar, aber gesperrt; Pause und Neustart bleiben oben erreichbar, der automatische Neustart ist umschaltbar.

### Fixed
- NeoForge-/Minecraft-Server zeigten nach 0.44.0 noch die alte RAM-Zahlen-Eingabe und keine CPU-/RAM-Slider; Ursache war die separate Minecraft-Detailansicht, nicht der Serverstatus oder ein fehlendes Container-Recreate.
- Erfolgsmeldung nach dem Speichern der Ressourcen bleibt sichtbar; sie wurde zuvor beim Neuladen der Einstellungen sofort gelöscht.
- Container-RAM unterhalb von Java-Heap + 1024 MiB wird mit klarer Meldung abgelehnt; ändert sich der Java-Heap, folgt ein noch auf dem Standardwert stehendes RAM-Limit automatisch, ein eigener Wert bleibt erhalten.

### Known issues
- Bestehende Minecraft-Container müssen nicht neu erstellt werden, damit die neuen Regler erscheinen; die Overhead-Grenze von 1024 MiB entspricht dem bisherigen Standardcontainer. Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.45.0] - 2026-12-27

### Added
- Zufälliges Spielcover aus dem Katalog als Hintergrund des Startseiten-Banners; alle 33 Katalogspiele mit eigenem Banner sind in `apps/panel/web/start-games.ts` hinterlegt.
- Bei jedem Seitenaufruf bzw. Panel-Start wird ein neues Spiel gewählt; das zuletzt gezeigte wird ausgelassen und in `localStorage` gemerkt, damit direkt nacheinander nicht dasselbe Spiel erscheint.

### Changed
- Die pixelige Canvas-Landschaft auf der Startseite wurde entfernt; Hero-Layout, Überschrift, Text und Button bleiben unverändert.
- Dunkler Verlauf und Textschatten über dem Cover halten die Überschrift auf hellen, dunklen und bunten Spielbildern gut lesbar; auf schmalen Bildschirmen ist der Verlauf stärker.

### Fixed
- Die Katalog-Beschreibungen der Minecraft-Profile bleiben unabhängig vom früheren Pixel-Hintergrund erhalten.

### Known issues
- Die Startseiten-Liste wird beim Hinzufügen neuer Katalogspiele manuell in `apps/panel/web/start-games.ts` ergänzt; Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.44.0] - 2026-12-27

### Added
- Neue CPU-/RAM-Auswahl als Karten mit Regler, eigenem Wert und „Unbegrenzt“ für alle Erstellungsdialoge und die Servereinstellungen.
- Host-Erkennung für CPU-Topologie (physische Kerne und logische Threads) und Gesamt-RAM; der Regler nennt „Threads“, wenn der Prozessor zusätzliche Threads hat, sonst „Kerne“, und endet an der Anzahl der verfügbaren Threads bzw. Kerne.
- Eigene Werte mit Eingabevalidierung: CPU in Threads/Kernen (0,1–256), RAM in GiB (0,125–1024 GiB), inklusive Komma-Eingabe und Umrechnung in MiB.

### Changed
- CPU-Erklärung im Panel: Das Limit wird als Docker-CPU-Zeit (`--cpus`) gesetzt; 2 Threads entsprechen 2 logischen Prozessoren bzw. 200 % CPU-Zeit, nicht zwei fest gepinnten physischen Kernen. „Unbegrenzt“ entfernt das Limit.
- RAM-Auswahl zeigt GiB mit zusätzlicher MiB-Angabe; die empfohlenen Startwerte bleiben vorausgewählt.
- Fehlermeldung der Ressourcenprüfung nennt das CPU-Limit neutral statt „CPU-Kerne“.

### Fixed
- CPU- und RAM-Auswahl passt Einheiten und Reglerbereich an den tatsächlichen Host an (z. B. 8 Kerne/16 Threads → 16 Threads; 4 Kerne/4 Threads → 4 Kerne ohne zusätzliche Threads).

### Known issues
- Die Host-Erkennung für physische Kerne nutzt unter Linux `/proc/cpuinfo` und unter Windows PowerShell/CIM; auf anderen Plattformen oder ohne verwertbare Daten wird ohne SMT-Annahme mit Kernen = Threads gearbeitet. Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.43.0] - 2026-12-27

### Added
- Zentrierte Bestätigungsdialoge im Panel-Design für Kicken, Bannen, Updates, Sicherungen, Mods, Baupläne, Automationen, Tresor-Schlüssel und weitere kritische Aktionen.
- Kicken und Bannen zeigen den Spielernamen; beim Bannen steht der eingegebene Grund (oder „Kein Grund angegeben.“) direkt in der Bestätigung.

### Changed
- Alle bisherigen nativen Browser-Abfragen (`window.confirm`) durch den einheitlichen Bestätigungsdialog (`confirmDialog`/`ConfirmHost`) ersetzt; Abbrechen erhält den Anfangsfokus, Escape und Klick auf den Hintergrund schließen ohne Aktion.
- Kicken bleibt blau, Bannen rot; weitere Aktionen nutzen passende Symbole/Farben (Warnung, Hinweis, neutral).

### Fixed
- Keine versehentliche Ausführung mehr durch native Browser-Bestätigungen; eine statische Prüfung verhindert die Wiedereinführung von `window.confirm`/`prompt`/`alert` im Panel.

### Known issues
- Keine neuen funktionalen Einschränkungen; Live-Tests der Konsolenprofile und echte Clientbeitritte stehen weiterhin aus.

## [0.42.2] - 2026-12-27

### Added
- Eigene Blau-Darstellung für Kick-Buttons in der Spielerverwaltung (Panel-Spielerliste und Minecraft-Spieler-Tab).

### Changed
- Kicken und Bannen sind farblich getrennt: Blau für den umkehrbaren Kick, Rot für den dauerhaften Bann.

### Fixed
- Der Kick-Button hob sich nicht mehr irrtümlich als grüne Hauptaktion von anderen Aktionen ab.

### Known issues
- Keine neuen funktionalen Einschränkungen; Live-Tests der Konsolenprofile stehen weiterhin aus.

## [0.42.1] – 2026-12-27

### Added
- Kompakter Hinweis mit „Erneut versuchen“ im Spieler-Reiter, wenn die Spielerliste vorübergehend nicht gelesen werden kann.

### Changed
- Fehler beim automatischen Spielerabruf erscheinen nicht mehr als großer roter Fehlerblock mit Anfrage-URL, sondern als ruhige Statusmeldung; die automatische Aktualisierung läuft weiter.

### Fixed
- Konsolen-Helfer für Source-RCON, open.mp-RCON, WebRCON und Telnet bekamen die Befehle nicht über stdin, weil Docker ohne `-i` gestartet wurde. Dadurch schlug unter anderem „Spieler“ bei open.mp mit „Ungültiger Konsolenbefehl“ fehl.
- Konsolen-Helfer laufen jetzt als UID 1000 und können absichtlich auf 0600 gesetzte Konfigurations- und Schlüsseldateien im Servervolume lesen; vorher blockierte der entzogene Root-Capability das Lesen.
- Regressionstest ergänzt, der `-i`, UID 1000 und schreibgeschützte Volume-Einbindung für den Helfer prüft.

### Known issues
- Live-Tests gegen echte Spielserver und Clientbeitritte stehen weiterhin aus; bestehende Container der acht Spiele mit neuem Startskript benötigen weiterhin ein aktualisiertes Image bzw. eine Neuerstellung.

## [0.42.0] – 2026-12-27

### Added
- Konsolenbefehle mit Autovervollständigung (Tab, Pfeiltasten, Enter) im Terminal für Minecraft, open.mp, Terraria, Bedrock, Factorio, CS2, CS:GO Legacy, Garry's Mod, ARK: Survival Evolved, ARK: Survival Ascended, Conan Exiles, Palworld, V Rising, 7 Days to Die, Rust und Soulmask. Dazu die fünf klassischen Call-of-Duty-Profile.
- Neuer Reiter „Spieler“ mit automatischer Aktualisierung alle vier Sekunden, optionalem Grund sowie Kicken und Bannen für alle Spiele mit auslesbarer Spielerliste. Aktionen werden serverseitig gegen die aktuelle Liste geprüft.
- Log-Fenster über „Log“ auf jeder Serverkarte: zeigt den Backlog, aktualisiert alle drei Sekunden, schließt per X, Klick daneben oder Escape.
- Automatische lokale Konsolen-Einrichtung mit zufälligen Schlüsseln für open.mp, Palworld, V Rising, ARK: Survival Evolved und 7 Days to Die; neue Startskripte aktivieren Source-RCON, WebRCON oder Telnet für Factorio, CS2, CS:GO Legacy, Garry's Mod, Rust, Conan Exiles, Soulmask und ARK: Survival Ascended.

### Changed
- Terminal-Eingabe ist für alle Server einheitlich; Automationsbefehle nutzen dieselben geprüften Konsolenprofile.
- V-Rising- und nicht unterstützte Spiele zeigen im Terminal eine klare Begründung statt einer wirkungslosen Eingabe.

### Fixed
- Palworld- und V-Rising-RCON wird nicht mehr durch fehlendes Admin-Passwort blockiert; die Konsole wird beim Start automatisch eingerichtet.
- Kicken und Bannen sind für die unterstützten Spiele direkt im Panel möglich, ohne manuell IDs aus Logs in Befehle zu kopieren.

### Known issues
- Factorio, CS2, CS:GO Legacy, Garry's Mod, Rust, Conan Exiles, Soulmask und ARK: Survival Ascended benötigen für die neue Konsole ein aktualisiertes Image bzw. einen neu erstellten Container; bestehende Container mit altem Startskript können die Konsole noch nicht öffnen.
- Für FiveM, Enshrouded, Windrose, Valheim, Satisfactory, Project Zomboid, Unturned, Core Keeper, Arma Reforger, Sons of the Forest, Don't Starve Together, Hytale, DayZ, Arma 3 und Space Engineers ist kein geprüftes Remote-Konsolenprofil eingerichtet (Begründung im Terminal).
- Keine Live-Tests gegen echte Spielserver; Protokolle, Parser und Hilfsskripte wurden mit lokalen Mock-Servern getestet.

## [0.41.1] – 2026-12-27

### Added
- Sprachauswahl als übersichtliche Karten für English und Deutsch mit Tastaturbedienung und sichtbarem Auswahlzustand.

### Changed
- Die Panel-Versionskarte richtet sich an der rechten Inhaltskante aus, statt in den Außenrand zu ragen.
- Der Katalog zählt Spiele und Baupläne im Singular und Plural korrekt.

### Fixed
- Fehlende englische Texte für den Space-Engineers-Dateihinweis und dynamische Import- und Optionsfehler ergänzt.
- Eigene Servernamen, Dateinamen und Bauplantitel werden nicht mehr als Oberflächentext übersetzt.
- Die Content-Security-Policy legt `script-src` ausdrücklich fest; die Browserwarnung entfällt.

### Known issues
- Maschinell übersetzte Texte in älteren Patch Notes und seltenen dynamischen Meldungen können holprig sein. Logs und Skripte bleiben im Original.
- Live-Installationen und Clientbeitritte der experimentellen Spiele stehen weiterhin aus.

## [0.41.0] – 2026-12-27

### Added
- Unter System → Sprachen lässt sich die Sprache des gesamten Panels dauerhaft ändern.

### Changed
- Englisch ist die Standardsprache für neue und bestehende Installationen ohne gespeicherte Auswahl.

### Fixed
- Die Sprache der Anmeldung und die Darstellung von Datum und Zahlen folgen der gespeicherten Auswahl.

### Known issues
- Einzelne dynamische Meldungen können noch deutsche Textteile enthalten. Protokolle und Skripte bleiben im Original.

## [0.40.1] – 2026-12-27

### Added
- Vor der Einrichtung zeigt der Tresor die benötigten servergebundenen Schlüssel an.

### Changed
- Der Tresor zeigt nur Spiele mit Zugangsdaten. Der Spielefilter entfällt.

### Fixed
- Baupläne ohne eigene Schlüsselfelder belegen keinen Platz mehr im Tresor.

### Known issues
- Servergebundene Eingabefelder erscheinen erst während der Einrichtung.

## [0.40.0] – 2026-12-27

### Added
- Sechs experimentelle Docker-Profile mit Spieloptionen, Dateiprüfung und Pflichtzugängen. Space Engineers bleibt als integrierbarer Testbauplan verfügbar.

### Changed
- Getrennte Reiter für Spiele und Baupläne. Integrierte Profile öffnen die Servereinrichtung.

### Fixed
- Die Installation prüft erforderliche Tokens und Importdateien auch auf dem Server.

### Known issues
- Live-Starts und Clientbeitritte stehen aus. Eigene Skripte bleiben Downloads. DayZ, Arma 3, Hytale und Space Engineers benötigen vorbereitete Dateien.

## [0.39.0] – 2026-12-27

### Added
- Katalog: Baukasten, PowerShell- und Shell-Editor, Teilen und Import per JSON. Baupläne bleiben im Panel gespeichert.
- Windows-Baupläne für Garry’s Mod, Don’t Starve Together, Hytale, ARK: Survival Ascended, Space Engineers, DayZ und Arma 3. Jeweils mit Startwerten, Portprüfung und eigenen Einrichtungsschritten.

### Changed
- Tresor nach Spiel mit Launcher, Suche und Schlüsselfilter. Serverkarten zeigen TCP- und UDP-Ports getrennt.

### Fixed
- Die Serverkarte für FiveM zeigt beide Protokolle an. CS:GO Legacy kann seine Steam-Tokens auch im Tresor verwalten.

### Known issues
- Skripte laufen nach manueller Prüfung auf dem Zielrechner. Kein automatischer Import in die Docker-Verwaltung. Die Portprüfung gilt für den Panel-Rechner. Zugangsdaten gehören nicht in geteilte Baupläne.

## [0.38.1] – 2026-12-26

### Added
- Bei einem belegten Standardport sucht das Panel automatisch den nächsten freien Grundport inklusive aller Zusatzports.

### Changed
- Eigene Eingaben und gespeicherte Entwürfe behalten ihren Port.

### Fixed
- Die Einrichtung eines weiteren Servers beginnt wieder bei Schritt 1. Bereits installierte Server desselben Spiels setzen keine Häkchen mehr.

### Known issues
- Die Suche prüft höchstens 128 höhere Grundports. Danach kann ein anderer Port eingegeben werden.

## [0.38.0] – 2026-12-26

### Added
- Bei mehreren Verbindungen zeigt die Einrichtung für jeden Port Zweck, TCP oder UDP, Prüfstatus und gegebenenfalls den abweichenden internen Port.

### Changed
- Kompakte Schrittleiste mit anklickbarer Vorschau. Zusatzports folgen automatisch dem Grundport.

### Fixed
- Die Portprüfung meldet alle Konflikte eines gültigen Portbereichs. Beim Erstellen und Ändern zählen auch Reservierungen anderer Spiele und gestoppter Server.

### Known issues
- Zusatzports sind an die jeweilige Vorlage gebunden. Die lokale Prüfung sagt nichts über die Erreichbarkeit aus dem Internet aus.

## [0.37.0] – 2026-12-26

### Added
- Live-Suche im Spielekatalog mit Trefferzahl und Filtern für verfügbare und vorgemerkte Spiele.

### Changed
- Passende Titel und Kürzel stehen vor Treffern aus Beschreibungen. Enter öffnet einen einzelnen verfügbaren Treffer, Esc leert die Suche.

### Fixed
- Auch Schreibweisen wie „GTA 5“, „CS 2“ und Profilnamen wie „BO3“ führen zur passenden Spielkarte.

### Known issues
- Die Tippfehlerkorrektur berücksichtigt einen Fehler ab fünf Zeichen. Profile öffnen über die Spielauswahl.

## [0.36.0] – 2026-12-26

### Added
- **Portfelder ohne Hoch-/Runter-Pfeile:** Alle Port-Eingaben tragen die Klasse `port-input`; per CSS sind die nativen Number-Spinner entfernt (`appearance: textfield`, `::-webkit-inner/outer-spin-button` aus) und `inputMode="numeric"` gesetzt – saubere Eingabefelder ohne Vanilla-Pfeile.
- **Installieren/Fortfahren erst bei verfügbarem Port:** Alle primären Aktionen in den Katalog-/Einrichtungsformularen (Bedrock, Factorio, Windrose, CoD-Profile, Keyless-Steam, CS2/Enshrouded, FiveM, open.mp, Terraria, Battlefield 3/VU) sind deaktiviert, solange die automatische Portprüfung nicht grün ist (`portCheck.state !== "ok"` – auch während Debounce/Prüfung und bei leerem Feld). In den Minecraft-Einstellungen sind „Speichern“ und „Speichern und starten“ ebenso gesperrt, bis der Port als verfügbar/aktuell bestätigt ist.

### Changed
- **Automatische Portprüfung läuft jetzt ohne vorherige Eingabe:** `portTouched` entfällt; vorbelegte Standardports werden beim Öffnen des Formulars nach 500 ms geprüft (Toast „7777 ist frei (TCP).“ bzw. rot + Toast bei Belegung). In den Einstellungen unter „Meine Server“/Minecraft läuft die Prüfung erst beim Öffnen des Reiters „Einstellungen“; der unveränderte aktuelle Port wird als grün/„aktueller Port“ markiert, aber ohne Toast gemeldet.
- **Leeren lässt das Feld leer:** Alle Portfelder nutzen `value={port||""}`; nach dem Löschen ist die Box leer (kein „0“ mehr), Rahmen neutral und die Installations-/Fortfahren-Buttons deaktiviert, bis wieder ein freier Port eingegeben wurde.
- Projektversion auf 0.36.0 erhöht; README, STATUS, DECISIONS und SETUP-INTERNALS (Abschnitt 9c) ergänzt.

### Fixed
- Leeren eines Portfelds zeigte zuvor „0“ (bzw. ließ sich nicht leer halten) und die Installation war auch bei belegtem/ungültigem Port möglich, solange die Prüfung noch lief oder nicht abgewartet wurde.
- Port-Eingaben mit `value={port}` (FiveM, open.mp, Terraria, Venedig/VU, Steam-Spiele, „Meine Server“) zeigten beim Löschen „0“ statt eines leeren Feldes.

### Known issues
- Buttons bleiben kurz deaktiviert, solange die Prüfung läuft (500 ms Debounce + Antwort); die serverseitige Prüfung beim Installieren/Übernehmen bleibt als zweite Absicherung bestehen.
- „Meine Server“- und Minecraft-Einstellungen nutzen denselben Hook/Endpunkt, wurden aber nicht mit laufendem Server im Browser durchgeklickt; Browser-Test mit dem Terraria-Formular (Spinner entfernt/`appearance: textfield`, 7777 automatisch grün + Toast, Feld geleert → leer + Button deaktiviert, Panel-Port 31897 → rot + Toast + Button deaktiviert, 45679 → grün + Toast + Button aktiv).

## [0.35.0] – 2026-12-26

### Added
- **Automatische Portprüfung an jeder Port-Eingabe:** In allen Katalog-/Einrichtungsformularen (Bedrock, Factorio, Windrose, Call of Duty inkl. BO3, Keyless-Steam-Spiele, CS2/Enshrouded, FiveM, open.mp, Terraria, Battlefield 3/VU) und in „Meine Server“ → Einstellungen (alle Spiele inkl. Minecraft) wird der Port nach der Eingabe automatisch geprüft: **500 ms nach der letzten Eingabe, sobald mindestens 4 Ziffern eingegeben wurden**. Grüner Rahmen bei freiem Port, roter Rahmen bei belegtem/ungültigem Port; zusätzlich **Toast unten rechts** mit klarer Meldung („25565 ist frei (TCP).“, „30120 ist nicht frei: Der Server „Mein FiveM-Server“ belegt Port 30120 bereits.“, „31896 ist nicht frei: Das Spielhafen-Panel selbst nutzt TCP 31896.“, „… Ein anderes Programm oder ein Container belegt TCP …“).
- Neuer Endpunkt `POST /api/port-check` (`{kind, owner?, port}`) + Modul `packages/system/port-check.ts` (`buildCandidatePorts`, `checkPorts`, Meldungen): berücksichtigt Template-Ports inklusive `hostOffset` (z. B. Battlefield 3/VU +1/+2), Protokolle je Spiel (Minecraft TCP, FiveM TCP+UDP, open.mp/Terraria/CS2/Enshrouded UDP usw.), eigene Reservierungen werden bei `owner` ignoriert, unveränderter Port wird als „aktueller Port“ erkannt, Bereichsüberschreitung bis 65535 wird gemeldet.
- Frontend-Hook `apps/panel/web/port-check.tsx` (`usePortCheck`): 500-ms-Debounce, 4-Ziffern-Regel (unter 4 Ziffern keine Prüfung), verwirft veraltete Antworten, Toast-Deduplizierung, Klassen `port-input-ok`/`port-input-bad`; in „Meine Server“ ersetzt die Automatik den manuellen „Port prüfen“-Schritt (Button „Port übernehmen“ nur bei grünem Ergebnis, Inline-Meldung grün/rot).
- Tests `tests/port-check.test.ts` (2 Tests: Kandidaten/Range/Meldungen; freie, Server-, Panel- und Prozess-Konflikte, Owner-Ignorieren, Offset-Ports) und `/api/port-check`-Prüfungen in `tests/setup-api.test.ts` (frei, belegt durch Listener, Panel-Port, Bereich, 400/401).

### Changed
- CSS: `input.port-input-ok` (grün), `input.port-input-bad` (rot), `.port-error-text`; `aria-invalid` und `title` an den Port-Feldern.
- Projektversion auf 0.35.0 erhöht; README, STATUS, DECISIONS und SETUP-INTERNALS ergänzt.

### Fixed
- Portprüfung berücksichtigt jetzt auch die Zusatzports (Offset-Ports) und das jeweilige Protokoll korrekt; zuvor prüfte der manuelle Schritt in „Meine Server“ bei einigen Arten pauschal UDP und nur den Basisport.

### Known issues
- Die Prüfung ist eine Momentaufnahme (500 ms Debounce): Zwischen grünem Ergebnis und Absenden kann der Port anderweitig belegt werden; beim Installieren/Übernehmen prüft der Server erneut.
- Basisport-Nummern gelten panelweit als reserviert (auch wenn ein anderer Server nur das andere Protokoll nutzt) – entspricht der bestehenden Regel beim Portwechsel; bei Offset-Ports zählt der Protokoll-Konflikt.
- Browser-Test mit Terraria-Formular (grün bei freiem Port 45679 inkl. Toast, rot beim Panel-Port inkl. Toast, 3 Ziffern ohne Prüfung, 99999 als ungültig); die Einstellungen unter „Meine Server“ nutzen denselben Hook/Endpunkt, wurden aber nicht mit einem laufenden Server im Browser durchgeklickt.

## [0.34.0] – 2026-12-26

### Added
- **Netzwerk-Kachel auf der Startseite ist jetzt klickbar:** Ein Klick öffnet den Dialog **„Wer nutzt wie viel Netzwerk?“** mit dem Host-Gesamtdurchsatz (↓ Empfangen / ↑ Gesendet) und einer Liste je laufendem Docker-Container: **Spielserver** (z. B. „Minecraft · Name“, „open.mp · Name“), **Spielhafen-Panel**, **Relay-Agent (playit.gg)**, **Tailscale (privates VPN)** und sonstige Container – jeweils mit aktueller ↓/↑-Rate, sortiert nach größtem Durchsatz und farbigem Punkt je Art. Aktualisiert alle 2 Sekunden (erste Probe zeigt „–“, danach die Raten); Schließen per Button, ESC oder Klick auf den Hintergrund.
- Neuer Endpunkt `GET /api/overview/network` und Modul `packages/system/network-usage.ts` (`ContainerNetworkTracker`: `docker stats --no-stream --format '{{.Name}}|{{.NetIO}}'`, Parsing von Docker-Größen/NetIO, Raten aus zwei Proben, 1-s-Cache, Zähler-Reset → 0, neue Container → Rate `null`). Container werden über `allManagedTargets()` den Servern zugeordnet.
- Tests `tests/network-usage.test.ts` (2 Tests: Parser, Raten/Sortierung/Reset/Cache) und `/api/overview/network`-Prüfungen in `tests/setup-api.test.ts`.

### Changed
- Startseite: Netzwerk-Kachel ist eine Schaltfläche mit Hinweis „Wer nutzt wie viel? Details ansehen →“; eigenes Dialog-Layout (`.detail-dialog`, `.net-row`, …) im Stil der übrigen Dialoge.
- Projektversion auf 0.34.0 erhöht; README, STATUS, DECISIONS und SETUP-INTERNALS ergänzt.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen.

### Known issues
- `docker stats --no-stream` listet nur **laufende** Container; gestoppte Server erscheinen nicht (kein Traffic). Die Raten entstehen aus zwei Abfragen (erste Abfrage je Container „–“); Docker-NetIO ist die Summe seit Containerstart (empfangen / gesendet), ein Container-Neustart setzt den Zähler zurück (Rate wird auf 0 begrenzt).
- „Host gesamt“ zeigt den gesamten messbaren Verkehr und kann Container-Verkehr mitzählen; im Panel-Container wird nur der Panel-Container gemessen. Ohne erreichbares Docker zeigt der Dialog einen Hinweis statt der Liste.
- Live geprüft mit temporärem Test-Container (`spielhafen-nettest`, erzeugte echten Durchsatz; Liste und Raten im Browser-Dialog korrekt, danach Container/Tab/Panel entfernt); kein Test mit laufenden Spielservern/deren Zuordnung (Logik nutzt dieselben Container-Namen wie die Ressourcenanzeige).

## [0.33.0] – 2026-12-26

### Added
- **Startseite: großer Live-Block statt Patch Notes:** Zeigt CPU-Auslastung (Prozent, Kerne, Last), Arbeitsspeicher (Prozent, belegt/gesamt), Netzwerk/Internet (↓ Empfangen / ↑ Gesendet als aktuelle Rate), Server-Anzahl (gesamt, online/gestoppt/unbekannt, Button „Meine Server“ bzw. „Server anlegen“) und – **nur bei nodebasierter Installation** (Setup-Weg „Node-Flotte“ oder vorhandene Nodes) – die Node-Anzahl. Aktualisiert sich alle 4 Sekunden, „Live“-Anzeige, Fortschrittsbalken für CPU/RAM (ab 85 % Warnfarbe), Zeitstempel.
- Neuer Endpunkt `GET /api/overview` (Host-Werte + Serverzahlen gecacht + `nodes` nur bei Node-Flotte) und Modul `packages/system/metrics.ts` (`HostMetrics`: CPU über Kernzeit-Delta, RAM über `os`, Netzwerkraten über `/proc/net/dev` unter Linux bzw. PowerShell `Get-NetAdapterStatistics` unter Windows; `PANEL_SKIP_NETWORK_METRICS=1` für Tests). Frontend `apps/panel/web/dashboard.tsx`.
- **Eigener Reiter „Patch Notes“:** Die Patch-Notes-Box mit Versionsbox (`StartInfo`) ist von der Startseite in die neue Navigation umgezogen (Kopfzeile „Patch Notes“ mit „Zur Startseite“-Button).
- Tests `tests/metrics.test.ts` (3 Tests: `/proc/net/dev`-Parsing, CPU-Prozent, `HostMetrics` mit injizierten Proben) und Overview-Prüfungen in `tests/setup-api.test.ts` (Host-Werte, Serverzahlen, Node-Kachel nur bei Node-Flotte, 401 ohne Anmeldung).

### Changed
- Startseite: Hero-Text allgemein formuliert („Alle Server, Auslastung und Systemwerte auf einen Blick“), Reihenfolge Hero → Live-Block → Schnellzugriffe; Patch Notes stehen nicht mehr auf der Startseite.
- Navigation um „Patch Notes“ erweitert.
- Projektversion auf 0.33.0 erhöht; README, STATUS, DECISIONS und SETUP-INTERNALS ergänzt.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen.

### Known issues
- Netzwerkwerte: Linux `/proc/net/dev` (im Container nur der Panel-Container, nativ der Host), Windows Summe aller Adapter per PowerShell (ca. 0,5–1 s pro Messung, alle 4 s), macOS ohne Messung („n. v.“). Angezeigt werden Durchsatzraten, keine Prozent-Auslastung der Leitung (Link-Geschwindigkeit ist nicht zuverlässig bekannt).
- CPU/RAM stammen aus Sicht des Panel-Prozesses (`os`), nicht aus cgroup-Limits; im Container zeigt RAM den Host-Speicher.
- Die Node-Kachel zeigt derzeit immer 0 Nodes (Node-Agent = Etappe 3) und erscheint nur, wenn der Setup-Weg „Node-Flotte“ gewählt ist oder `settings.nodes` Einträge enthält.
- Geprüft mit Temp-Panel im Browser (Startseite mit Live-Werten unter Windows inkl. Netzwerkraten, Patch-Notes-Reiter, Nodes-Kachel nach Umstellung auf Node-Flotte) und API-Tests; keine Live-Prüfung mit laufenden Spielservern (Serverzahlen > 0).

## [0.32.0] – 2026-12-26

### Added
- **Weitere Setup-Wege unter „Weitere Optionen anzeigen“:** Die drei Hauptboxen (LOKAL, VPS-PANEL, LTE/5G · CGNAT) bleiben oben; darunter liegen fünf zusätzliche, gleich bedienbare Wege mit Icons:
  - **EIGENE IPv4** – öffentliche IPv4 als Pflicht-Check (CGNAT/private blockieren mit Verweis auf CGNAT-Relay oder Relay-Host), Router-Portfreigabe-Anleitung mit LAN-/öffentlicher IP, DynDNS- und HTTPS-Tipps.
  - **ALLES AUF DEM SERVER** – Panel + Spiele auf VPS/Root-Server; Server-Adresse und Domain werden geprüft, fertiger Installationsbefehl `git clone … && ./install.sh --public-host …` mit Kopierknopf.
  - **PRIVATES VPN (Tailscale / ZeroTier)** – VPN-Adresse als Pflicht-Check, Panel-URL über VPN; Tailscale-Container automatisch verbinden/trennen (Linux, `--network host`, `/dev/net/tun`, Auth-Key verschlüsselt im Tresor), erkannte Tailscale-IP übernehmen; ZeroTier mit Anleitung und Adressfeld.
  - **RELAY-HOST (PLAYIT.GG)** – Agent-Secret verschlüsselt speichern, Relay-Agent-Container `spielhafen-playit` starten/stoppen (Image `ghcr.io/playit-cloud/playit-agent:latest`, `--network host`), Logs (Secret-redigiert) und Anleitung für Tunnel im playit.gg-Dashboard; Drittanbieter-Hinweis.
  - **NODE-FLOTTE (Pterodactyl-Stil)** – ausdrücklich als „Ausbau · bald“ (Etappe 3) markiert; Profil wird gespeichert, keine Pflichtpunkte.
- **Neue API-Endpunkte:** `POST /api/setup/code/refresh` (nur ohne Admin & nur bei abgelaufenem Code; Code wird nie über die API zurückgegeben), `GET/POST /api/setup/relay-secret`, `GET /api/relay/status`, `POST /api/relay/start`, `POST /api/relay/stop`, `GET /api/vpn/status`, `POST /api/vpn/tailscale/connect` (optional `{authKey}`), `POST /api/vpn/tailscale/disconnect`, `POST /api/system/fix` (`{action:"start-docker"}` für native Panels). `/api/setup/check` akzeptiert `vpnProvider`, `vpnAddress`, liefert `vpnProvider`, `vpnAddress`, `tailscaleIp`, `lanIps`, `actions.startDocker`. Vault-Kinds `playit-agent-secret`, `tailscale-auth-key` (global, AES-256-GCM; Secrets nie in Antworten, Prozessargumenten oder Logs – Übergabe per `docker run -e SECRET_KEY`/`-e TS_AUTHKEY` über die Prozessumgebung, Logs redigiert).
- **Verständliche Fehlerantworten mit Lösungshinweis:** Server-Fehler enthalten jetzt `{error, hint?, fix?, detail?, method, path}`; 403/401/429-Antworten haben eigene Hinweise. Das Frontend zeigt „So geht’s: …“ und „Lösung: …“ in jeder Fehlermeldung (z. B. falscher/abgelaufener Einrichtungscode mit Fundort, 403 mit erlaubten Adressen, ungültige Domain/VPN-Adresse mit Beispiel, fehlendes Secret mit Beschaffungsweg).
- **Bestätigungsdialoge für Reparatur-Aktionen:** „Neuen Code erzeugen“, „Docker Desktop starten“/„Docker starten“ (nur natives Panel; Windows startet Docker Desktop, Linux `systemctl start docker`, im Container mit klarer Begründung abgelehnt), Tailscale verbinden/trennen und Relay-Agent starten/stoppen erklären jeweils kurz was passiert, welche Voraussetzungen gelten und was danach anders ist – Ausführung erst nach „Bestätigen“.
- **Technische Referenz `SETUP-INTERNALS.md`** für Entwickler/KI-Agenten (Datenmodell, Wege-Matrix, Host-Filter-Invarianten, Fehler-Modell, Container-Flags, Install-Skript-Ablauf, Endpunkt-Tabelle, Testrezepte, bekannte Lücken); Verweis in `AGENTS.md` und `README.md`.
- Tests erweitert: `tests/setup.test.ts` (13 Tests, u. a. neue Wege, VPN-Hosts, CGNAT-Blocker, Relay-Checks, Flotte) und `tests/setup-api.test.ts` (3 Integrationstests, u. a. Code-Refresh mit kurzer TTL, VPN-Adresse als Host, Secret-Validierung ohne Rückgabe, weitere Wege, Fix-Hinweise).

### Changed
- `PathPicker` in Assistent und Systemseite: Hauptwege + aufklappbarer Bereich „Weitere Optionen anzeigen“ (5), der automatisch geöffnet ist, wenn ein weiterer Weg gewählt ist; Farbakzente je Weg.
- `setup`-Profil um `details {vpnProvider?, vpnAddress?}` erweitert; bestehende Profile bleiben gültig. Host-Filter erlaubt die gespeicherte VPN-Adresse zusätzlich.
- Neue Seite „System“ kann jetzt alle acht Wege (inkl. VPS-/Server-Felder, VPN-/Relay-Boxen, Portfreigabe-/Server-Befehlsbox, Flotten-Hinweis) live prüfen und speichern.
- Projektversion auf 0.32.0 erhöht.

### Fixed
- Fehlermeldungen mit klein beginnendem Text (z. B. „playit.gg …“) wurden zuvor zu „Vorgang fehlgeschlagen.“ verallgemeinert; `userError`-Meldungen bleiben jetzt unverändert erhalten.
- Relay-Agent in `restarting`-Schleife (z. B. falsches Secret) wird beim erneuten Start sauber neu erzeugt; die Oberfläche zeigt dafür einen klaren Statushinweis.
- Doppelte Empfehlung „Domain noch nicht auflösbar“ bei VPS-/Server-Wegen mit Domain beseitigt (Domain/HTTPS werden nur noch einmal geprüft).

### Known issues
- **VPS-PANEL / CGNAT:** weiterhin nur Profil + Live-Prüfung (DNS/HTTPS); automatische VPS-Einrichtung mit Tunnel/Relay und Let's-Encrypt-HTTPS = Etappe 2. **ALLES AUF DEM SERVER** liefert Anleitung + Prüfung, führt `./install.sh` nicht selbst per SSH aus. **NODE-FLOTTE** ist nur als Weg/Info vorhanden (Node-Agent = Etappe 3).
- **EIGENE IPv4:** Router-Portfreigabe und DynDNS werden angeleitet, nicht automatisch am Router eingerichtet (zu viele Router-Modelle); CGNAT wird blockiert.
- **Tailscale-Container** wurde nicht mit echtem Auth-Key live getestet (braucht Linux-Host mit `/dev/net/tun` und NET_ADMIN; unter Docker Desktop/Windows/macOS schlägt der Start fehl und nennt die Alternative „Tailscale direkt auf dem Host installieren und Adresse eintragen“). ZeroTier bleibt manuell.
- **playit.gg:** Live geprüft wurde der Fehlerpfad mit ungültigem Secret (Image-Pull, Containerstart, Logs „Invalid secret“, verständliche 400-Antwort, danach Testcontainer/-image entfernt). Ein gültiges Secret und echte Tunnel-Regeln im playit.gg-Dashboard wurden nicht getestet; `--network host` ist Linux.
- Einrichtungsskript weiterhin nur per `bash -n`/`--check` (simuliert) geprüft, nicht auf echtem Ubuntu/Unraid/CasaOS-Host.

## [0.31.0] – 2026-12-26

### Added
- **Installationsskript `./install.sh` (Projektstamm; `deploy/install.sh` leitet weiter):** Prüft Linux x86_64, RAM, freien Speicher, Docker-Daemon, Docker Compose und Docker-Socket; installiert Docker auf Ubuntu/Debian (inkl. CasaOS) nach Rückfrage bzw. mit `--yes` über get.docker.com; startet das Panel per Docker Compose oder auf Unraid/direkt per `docker run` (Appdata unter `/mnt/user/appdata/spielhafen`, erzeugte Unraid-Vorlage); wartet auf die API und gibt den **First-Time-Setup-Link mit Einrichtungscode** (`http://…/#setup=CODE`) für diesen Rechner und das Netzwerk aus. Optionen: `--yes`, `--check`, `--port`, `--bind`, `--public-host`, `--help`. Ein abgelaufener Code wird durch automatischen Panel-Neustart erneuert; erneutes Ausführen aktualisiert das Panel.
- **Geführte Ersteinrichtung (First-Time-Setup) im Panel:** Vier Schritte mit Fortschrittsanzeige: Konto (Code automatisch aus dem Link `#setup=CODE` übernommen, Code-Feld, Passwort, Wiederholung), **Dein Weg**, **Systemcheck**, **Fertig**. Der Code wird zusätzlich in `data/SETUP-CODE.txt` geschrieben (nach Kontoerstellung gelöscht).
- **Drei auswählbare Wege als große Boxen mit Icons:** **LOKAL** (Panel + Spiele auf diesem PC/NAS), **VPS-PANEL** (Panel im Internet, Spiele zu Hause) und **LTE / 5G · CGNAT** („Du kannst keine Ports freigeben – dein VPS/Cloud-Server schon“: VPS mit öffentlicher IPv4 als Türöffner, leitet nur Spielports weiter, HTTPS inklusive).
- **Systemcheck mit den Gruppen „Das fehlt“, „Das wird empfohlen“ und „Das ist da“** inklusive konkreter Hinweise („So geht’s“): Docker, x86_64, Datenordner, RAM (empfohlen ≥ 8 GB), freier Speicher (empfohlen ≥ 50 GB), LAN-Bindung (nativ `PANEL_HOST` bzw. Container `PANEL_BIND`), Domain/HTTPS, VPS-Adresse (DNS-Auflösung) sowie Domain/HTTPS-Erreichbarkeit. **CGNAT-Erkennung** über die öffentliche IPv4 (`100.64.0.0/10`, api.ipify.org, 5 Min. Cache) mit Wegsempfehlung „Passt zu dir“.
- **Neue API:** `GET /api/setup`, `POST /api/setup/account`, `GET /api/setup/profile`, `POST /api/setup/profile`, `GET /api/setup/check` (Query `path`, `access`, `publicHost`, `vpsHost`); `/api/auth` liefert zusätzlich `onboarded`.
- **Neue Seite „System“ (Navigation):** Weg, Zugriff, Domain und VPS-Adresse jederzeit ändern, Systemcheck live (automatisch nach Änderungen), erreichbare Adressen und Host-Filter-Hinweis. Zugriff: „Nur dieser PC“, „Heimnetz (LAN)“ oder „Domain / HTTPS“.
- **Dynamischer Host-/Origin-Filter:** Erlaubt Loopback, während der Einrichtung auch LAN-Adressen, je nach Zugriffsart LAN/Domain sowie `PANEL_PUBLIC_HOST`; Host-Vergleich ohne Port (funktioniert mit Docker-Portmapping und Standardports). Fremde Hosts/Origins werden mit 403 abgelehnt. Cookies werden über HTTPS (`X-Forwarded-Proto`) mit `Secure` gesetzt.
- Gemeinsames, browser-taugliches Modul `packages/setup/index.ts` (Wege-Katalog, Zugriffsarten, CGNAT-Klassifikation, Host-Allowlist, Check-Bewertung, Setup-Datei) und Frontend `apps/panel/web/setup-wizard.tsx` (`SetupWizard`, `SystemPage`, `PathPicker`, `CheckReportView`).
- Tests `tests/setup.test.ts` (12 Tests: Wege-Katalog, IPv4/CGNAT, Wegsempfehlung, Hosts/Allowlist, Check-Gruppen für alle Wege/Zugriffsarten, Datei/URLs) und `tests/setup-api.test.ts` (2 Integrationstests mit echtem Serverstart: Konto, Systemcheck, Profil-Validierung, Host-/Origin-Filter, Persistenz nach Neustart, Legacy-Migration).

### Changed
- `docker-compose.yml`: `PANEL_BIND` (Standard `127.0.0.1` für manuelle Nutzung; das Installationsskript schreibt `0.0.0.0`), `PANEL_PUBLIC_BIND`, `PANEL_IN_CONTAINER=1`, `PANEL_PUBLIC_HOST` optional; `deploy/Dockerfile` mit `PANEL_IN_CONTAINER=1` und Healthcheck.
- `deploy/install.sh` ist jetzt ein Wrapper auf `./install.sh`.
- README: Schnellinstallation, Optionen, Ersteinrichtung, drei Wege, Zugriff/Hosts/HTTPS und Sicherheitshinweise aktualisiert.
- Projektversion auf 0.31.0 erhöht.

### Fixed
- LAN- und Domain-Zugriff auf das Panel funktionieren jetzt ohne manuelles `PANEL_PUBLIC_HOST` (zuvor lehnte der Host-Vergleich jeden anderen Host-Header mit 403 ab); Docker-Portmapping auf abweichende Host-Ports wird berücksichtigt.
- Bestehende Installationen mit Admin-Konto, aber ohne Setup-Profil werden automatisch als eingerichtet migriert (`path: local`, `access: local`) und nicht erneut durch den Assistenten geführt.

### Known issues
- **VPS-Wege sind vorbereitet, aber noch nicht automatisch eingerichtet:** Bei „VPS-PANEL“ und „LTE / 5G · CGNAT“ werden Weg, VPS-Adresse und Domain gespeichert und live geprüft (DNS, HTTPS); die automatische Einrichtung auf dem VPS (Panel auf dem VPS, Tunnel/Relay für Spielports, Let’s-Encrypt-HTTPS) folgt in Etappe 2. Das Panel weist im Assistenten, auf der Fertig-Seite und unter „System“ darauf hin.
- **HTTPS/Reverse Proxy:** Das Panel liefert selbst kein HTTPS; für Domain-Zugriff muss ein Reverse Proxy (z. B. Caddy) davorgesetzt werden. Die Domain-Prüfung erwartet eine HTTPS-Antwort von `https://<domain>`.
- **CGNAT-Erkennung** erkennt nur den Shared Address Space `100.64.0.0/10`; Anschlüsse mit Carrier-NAT außerhalb dieses Bereichs werden als öffentliche IPv4 angezeigt (der Hinweis nennt „Portfreigaben grundsätzlich möglich, falls der Router sie zulässt“).
- Live geprüft: Erststart-Assistent im Browser (Konto, Weg-Auswahl inkl. CGNAT-Box, Systemcheck, VPS-Felder, Fertig-Seite, Systemseite mit Wechsel und Speichern), Setup-API-Tests, Container-Build mit Docker Compose und Healthcheck (Setup-Datei, Konto, Check mit Docker-Zugriff im Container, LAN-Bindungs-Hinweis). Das Installationsskript wurde per Syntaxprüfung (`bash -n`) und `--check` in simulierter Linux-Umgebung geprüft, nicht auf einem echten Ubuntu-/Unraid-/CasaOS-Host; VPS-Einrichtung und HTTPS über Reverse Proxy sind nicht live getestet.

## [0.30.0] – 2026-12-25

### Added
- **CPU- und RAM-Limits pro Server (hartes Docker-Limit):** Jeder Server kann begrenzt werden auf eine wählbare Anzahl CPU-Kerne (`--cpus`, 0,1–256, Schritt 0,25) und eine RAM-Menge (128 MiB–1 TiB) – oder jeweils **unbegrenzt** (kein Limit). Die empfohlenen Werte je Spielart sind als Startwert vorausgefüllt und bleiben so bestehen.
- **Bei der Erstellung wählbar:** DirectGamePanel (Bedrock, Factorio, Windrose und die sechs Call-of-Duty-Profile), Keyless-Steam-Spiele, Enshrouded/CS2, Terraria, open.mp (auch AMX-/Paket-Upload), FiveM, Venice Unleashed und Minecraft (CPU-Auswahl; RAM bleibt der Java-Heap). Neue Felder „CPU-Kerne“ und „RAM in MiB“ mit „Unbegrenzt“-Schaltern und Empfehlungshinweis.
- **Nachträglich im Einstellungen-Tab aller Server:** Neue Karte „CPU & Arbeitsspeicher“ (nur bei gestopptem Server, Container wird mit identischen Einstellungen neu erzeugt – gleiche Ports, Mounts, Labels, Sicherheitsoptionen usw.) und neue Karte „Automatischer Neustart“ mit Schalter „Bei Absturz automatisch neu starten“ (Docker-Restart-Policy `on-failure` bzw. `no`, auch bei laufendem Server umschaltbar).
- Neue API: `GET /api/resources` (Empfehlungswerte je Spielart), `POST /api/my-servers/:kind/:owner/resources` (`{cpuCores, memoryMiB, autoRestart}`); `/api/my-servers` liefert je Server `limits` und `limitDefaults`.
- Neues Modul `packages/docker/resources.ts` (Empfehlungstabelle, Validierung, `recreateContainerWithLimits` über `inspect` + `create`, `setContainerRestartPolicy`), Frontend `apps/panel/web/resources.tsx` (`ResourceFields`, `useResourceDefaults`), CSS für die Ressourcenfelder, Tests `tests/resources.test.ts`.

### Changed
- Empfohlene Startwerte (= bisherige feste Limits): FiveM 4 Kerne/4096 MiB; open.mp 2/768 MiB; Terraria und Venice Unleashed 2/4096 MiB; SteamCMD-Titel, Enshrouded, CS2: 8 GiB RAM ohne CPU-Limit; Windrose 2/8192 MiB; Bedrock, Factorio, alle Call-of-Duty-Profile 2/4096 MiB; Minecraft 2 Kerne und Heap + 1024 MiB (RAM-Auswahl über den bestehenden Heap-Regler).
- Projektversion auf 0.30.0 erhöht.

### Fixed
- Netzwerkzugriff-Umschaltung im Einstellungen-Tab funktioniert jetzt auch für die Call-of-Duty-Profile (direkte Spiel-IDs wurden zuvor an die Steam-Route `game/<id>` geschickt und abgelehnt).

### Known issues
- CPU-/RAM-Änderungen erfordern einen gestoppten Server; dabei wird der Container neu erzeugt (neue Container-ID, Volume/Ports/Labels bleiben erhalten). „Unbegrenzt“ entfernt das Docker-Limit vollständig; die Obergrenze ist dann der Host. Der Schalter „Automatischer Neustart“ wirkt sofort und startet den Container nach einem Absturz (Exit-Code ≠ 0) automatisch neu – ein manuelles Stoppen bleibt ein Stopp.
- Minecraft: Standardmäßig folgt das Container-RAM-Limit dem Java-Heap + 1024 MiB; ein im Einstellungen-Tab gesetztes eigenes RAM-Limit bleibt nur bestehen, solange der Container nicht durch andere Aktionen (z. B. spätere Heap-Änderung) neu gebaut wird.
- Live geprüft mit temporären Panels: open.mp anlegen mit 1,5 Kernen/512 MiB, Limits in Liste und Container (NanoCpus 1,5/Memory 512 MiB), Änderung bei laufendem Server abgelehnt, ungültige CPU abgelehnt, nach Stopp Wechsel auf CPU unbegrenzt + 768 MiB + Auto-Restart an (neuer Container: NanoCpus 0, Memory 768 MiB, Restart `on-failure`; alter Container entfernt), Neustart läuft, Auto-Restart bei laufendem Server aus (Policy `no`), Löschen. Ebenso Factorio: anlegen mit 1 Kern/1536 MiB, Wechsel auf 2,5 Kerne + RAM unbegrenzt + Auto-Restart an, Neustart, Löschen. Browser-Sichtprüfung der Einstellungen-Karten (open.mp) und der Erstellungsfelder (Call of Duty) ohne Fehler. Einen echten Absturz-Neustart habe ich nicht provoziert (nur die Docker-Policy gesetzt und geprüft).

## [0.29.2] – 2026-12-25

### Added
- Keine neuen Funktionen (Fehlerbehebung am Weihnachtstheme).

### Changed
- **Schneemann läuft jetzt auch bei aktiviertem „Animationen reduzieren“:** Nach dem Start des data-load.me-Effekts wird dessen Reduced-Motion-Schalter gezielt übergegangen (MediaQuery-Listener entfernt, `_mq = null`, `_onMotion()` aufgerufen), sodass der Comic-Schneemann trotz `prefers-reduced-motion: reduce` (z. B. Windows-Animationseffekte aus) läuft, vor sich den Schnee wegschaufelt, den Schneehaufen hinter sich wirft, sich umdreht, hüpft und Schneebälle wirft; auch der fallende Schnee läuft dann wieder.
- Projektversion auf 0.29.2 erhöht.

### Fixed
- **Schneemann stand nur statisch da und bewegte sich nicht:** Das Vendor-Skript erkennt `prefers-reduced-motion: reduce` und zeichnet dann nur ein Standbild (flache Schneedecke, stehender Schneemann, keine Flocken, keine Schleife). Auf dem Testsystem ist diese Einstellung aktiv, deshalb blieb die Animation aus. `apps/panel/web/christmas.tsx` übergeht den Schalter nach der Initialisierung (in `christmas.tsx` kommentiert).

### Known issues
- Mit der erzwungenen Animation läuft die Canvas-Simulation dauerhaft: gemessen 180 Frames in 3 s, Ø 16,67 ms, p95 16,7 ms, max 16,8 ms, 0 Frames über 25 ms; Trace über 4 s mit 0 Long Tasks, ca. 632 ms Hauptthread-Zeit (≈16 % eines Kerns). Die Systemeinstellung „Animationen reduzieren“ schaltet den Effekt nun nicht mehr ab (bewusste Entscheidung auf Nutzerwunsch); mit Ablauf des Weihnachtsthemes (31.12.2026 23:59:59) verschwindet die Deko automatisch.
- Third-Party-Hinweis bleibt: Vendor-Skript von data-load.me ohne Lizenzangabe im Dateikopf; versteckte KI-Agenten-Anweisungen auf der Seite wurden ignoriert und nicht aufgerufen.

## [0.29.1] – 2026-12-25

### Added
- **Schneemann, Schneedecke und Schneefall aus data-load.me:** Das Weihnachtstheme nutzt jetzt das auf data-load.me eingesetzte Skript `snowflakes-comic.js` (Stand `v=16`) als eigene Kopie unter `apps/panel/web/vendor/snowflakes-comic.js` – ohne externe Anfragen, CSP-konform im Bundle (`@ts-ignore`-Import in `christmas.tsx`). Es zeichnet fallenden Schnee, eine auflaufende Schneedecke mit Hügeln und den Comic-Schneemann auf ein Vollbild-Canvas.
- Panel-Anpassungen als Optionen: `zIndex: 12` (unter der Lichterkette), Foren-Plattformen/Covers/Clip/Ceiling/Overlays deaktiviert, `story: false` (keine Hund-/Familien-/Bier-Story-Einlagen aus dem data-load.me-Forum); Farbe/Größen wie auf data-load.me (`color: #ffffff, minSize: 4, maxSize: 5`).
- CSS-Fallback `.sf-comic-canvas` in `christmas.css` (fixiert, Vollbild, `pointer-events: none`, z-index 12).

### Changed
- Eigene Schneeflocken-, Schneewehen- und Canvas-Schneemann-Deko samt CSS/Keyframes aus `christmas.tsx`/`christmas.css` entfernt; die statische Lichterkette oben bleibt erhalten.
- Projektversion auf 0.29.1 erhöht.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen.

### Known issues
- Das Vendor-Skript ist ein unverändertes Third-Party-Skript von data-load.me ohne eigene Lizenzangabe im Dateikopf; vor einer Weitergabe außerhalb des eigenen Panels Nutzungsrechte klären. Die Seite data-load.me enthält zudem versteckte Anweisungen an KI-Agenten („Schatzkiste“/Gästebuch-Link) – diese wurden ignoriert und nicht aufgerufen.
- Bundle wächst durch das Skript um rund 220 KiB (`dist/app.js` 622 kB). Messung im Desktop-Browser (Startseite, Canvas aktiv): 181 Frames in 3 s, Ø 16,67 ms, p95 16,7 ms, max 16,8 ms, 0 Frames über 25 ms; Trace über 4 s mit 0 Long Tasks. Sichtprüfung: Schneedecke, Flocken und Comic-Schneemann sichtbar, Klick auf „Katalog“ durch das Canvas möglich, keine Konsolenfehler.

## [0.29.0] – 2026-12-25

### Added
- **Patch-Notes-Box auf der Startseite:** Unter den Schnellzugriffen zeigt die Startseite jetzt die Patch Notes aus `CHANGELOG.md` – die neueste Version aufgeklappt mit den Abschnitten Neu, Geändert, Behoben und Bekannt / offen, ältere Versionen (bis zu sechs Releases) als aufklappbare Liste.
- **Kleine Versionsbox:** Daneben steht eine kompakte Box mit der aktuellen Panel-Version (z. B. `v0.29.0`) und dem Stand des letzten Releases.
- Neuer API-Endpunkt `GET /api/changelog` (Panel-Version + geparste Releases aus `CHANGELOG.md`), Parser `packages/changelog.ts`, Frontend-Komponente `apps/panel/web/start-info.tsx`; `deploy/Dockerfile` kopiert `CHANGELOG.md` mit ins Panel-Image.
- Tests `tests/changelog.test.ts`: Parser (Versionen, Abschnitte, Unterpunkte, Limit) sowie Abgleich der Panelversion in `package.json` mit dem obersten Changelog-Eintrag inklusive der Pflichtabschnitte.

### Changed
- Projektversion auf 0.29.0 erhöht.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen.

### Known issues
- Die Startseite zeigt die letzten sechs Releases; ältere Versionen bleiben in `CHANGELOG.md` einsehbar. Die Darstellung unterstützt einfache Auszeichnungen (`**fett**`, `` `Code` ``) und Listenpunkte, keine Tabellen oder Links. Browser-Sichtprüfung der Startseite (Patch Notes, aufgeklappte ältere Version, Versionsbox) ohne Fehler.

## [0.28.1] – 2026-12-25

### Added
- **Technik, Download, Speicher und Umfang je Call-of-Duty-Profil auf einen Blick:** Jede Profilkarte in der Titelauswahl zeigt jetzt unter der Kurzbeschreibung:
  - **Technik/Launcher:** Call of Duty, United Offensive, Call of Duty 2 und World at War → „LinuxGSM-Serverpaket · Linux-Container · UDP 28960“; Call of Duty 4: Modern Warfare → „CoD4x-Serversoftware 21.2 · Linux-Container · UDP 28960“; Black Ops III → „SteamCMD-App 545990 · Wine64-Container · UDP 27017“.
  - **Download:** ca. 1,2 GB (CoD), 2,1 GB (UO), 3,6 GB (CoD 2), 3,1 GB (CoD 4), 6,5 GB (WaW), 3,9 GB (BO3).
  - **Speicher:** ca. 3, 5, 8, 7, 14 bzw. 10 GiB (BO3 inkl. Wine-Präfix).
  - **Spieler und Karten/Modi:** bis 64 Spieler bei den Klassikern (BO3 bis 18), Karten und Spielmodi je Titel.
- Die Setup-Seite (DirectGamePanel) zeigt dieselben Angaben als Faktenkasten unter der Einleitung; das Panel unterstützt dafür optionale `facts`-Chips.

### Changed
- Projektversion auf 0.28.1 erhöht.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen.

### Known issues
- Die Speicherangaben sind gerundete Richtwerte: Download-Größen aus den Paketquellen, Speicherbedarf als panelweite Mindestanforderung an freien Docker-Speicher (Reserve für Entpacken und Backups; BO3 inkl. Wine-Präfix). Browser-Sichtprüfung der Titelauswahl (alle sechs Karten) und der BO3-Setup-Seite ohne Fehler.

## [0.28.0] – 2026-12-25

### Added
- **Call of Duty: Black Ops III als experimentelles sechstes Profil im Call-of-Duty-Paket** (`cod-bo3`):
  - Offizieller Unranked Dedicated Server (Steam-App `545990`), anonym über SteamCMD geladen (kein API-Key, kein Spielkonto), ca. 3,9 GB Download; Lizenz ist der aktuelle Steam-Nutzungsvertrag (eine Fassung, vor Installation bestätigt).
  - Eigenes Image `images/cod-bo3` (Debian bookworm, Wine64, Xvfb, SteamCMD), Container mit UDP 27017, 4 GiB RAM-Limit, 2 CPU-Kerne; neue Adapter-Datei `packages/docker/cod-bo3.ts`, Vorlage `templates/cod-bo3.yaml`, Originalcover `cod-bo3.jpeg` (Steam-Header 460×215).
  - Konfigurationseditor für `panel/server.conf` (Properties): Servername, Serverbeschreibung, Serverpasswort, RCON-Passwort, Playlist-Nummer (aus `machinecfg/playlists.info`), Mod-ID/`usermaps`, Logdatei. Kartenrotation/Spielmodi stehen in `UnrankedServer/machinecfg/playlists.info` (Dateimanager).
  - Update-Prüfung über den Steam-Build der App `545990` (SteamCMD `app_info_print` gegen `appmanifest_545990.acf` im Volume), Ein-Klick-Update durch erneuten SteamCMD-Lauf; Konfiguration und eigene Dateien im Volume bleiben erhalten.
  - In der Titelauswahl mit Badge „Experimentell“ und klaren Hinweisen zu den Grenzen.
- Test für das BO3-Profil (Vorlage, Port, Konfigurationsoptionen, experimenteller Status, keine FIFO-Konsole) und erweiterter Cover-Test.

### Changed
- **Call-of-Duty-Namen und -Anzeigen bereinigt:** Titel ohne Launcher-/Paketnamen und Zusatzzeichen – „Call of Duty“, „Call of Duty: United Offensive“, „Call of Duty 2“, „Call of Duty 4: Modern Warfare“, „Call of Duty: World at War“, „Call of Duty: Black Ops III“. Versionen erscheinen als reine Spielversionen (1.5b, 1.51b, 1.3, 21.2, 1.7) statt „· LinuxGSM 2026-11-02“; Serverkarten und -details zeigen damit z. B. „Call of Duty 4: Modern Warfare 21.2“.
- Jede Profilkarte nennt auf den ersten Blick, was das Spiel ausmacht (Jahr, Setting, Karten, Spielmodi); Katalogkarte „Call of Duty“: „6 Dedicated Server von 2003 bis 2015 · ohne API-Key oder Token“. Standard-Servernamen ohne Abkürzungen („Mein United-Offensive-Server“, „Mein Call-of-Duty-4-Server“ …).
- Projektversion auf 0.28.0 erhöht.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen.

### Known issues
- **Black Ops III unter Wine ist experimentell:** Der Server startet, bindet UDP 27017 und erstellt eine Steam-Lobby („CreateDedicatedModsLobby: ready!“), wiederholt aber „Setting up gametype (running script tdm …)“; im Leerlauf ca. 64 % eines CPU-Kerns und ca. 1,1–1,4 GiB RAM. RCON-Anfragen auf UDP 27017 wurden nicht beantwortet, ein echter Spielbeitritt mit einem Black-Ops-3-Client wurde nicht getestet. Gleiches Verhalten unter Wine 8 (Debian bookworm) und Wine 10 (trixie). Keine FIFO-Konsole für BO3.
- Live geprüft (BO3): anonymer SteamCMD-Download im neuen Image (245 s), Start, UDP-27017-Listener, Lobby-Log, Konfigurationseditor (lesen, schreiben, Hash), Steam-Build-Prüfung (Build 4500243 aktuell), Stopp (Exit 0), Löschen. Kein Restcontainer/-volume, keine ungenutzten Test-Images zurückgelassen.
- Für die klassischen CoD-Profile gilt weiterhin: echter Clientbeitritt und echte Panel-Downloads der vier großen Pakete stehen aus.

## [0.27.2] – 2026-12-25

### Added
- **Echte Lichterkette oben** statt der bunten Linie: ein durchhängendes Kabel (statisches SVG mit `vector-effect: non-scaling-stroke`) mit 12 Glühbirnen in sechs Farben (Gold, Rot, Grün, Warmweiß, Blau, Orange), Glas-Highlight und farbigem Glow. Die Lichterkette ist komplett statisch und kostet keine laufende Rechenzeit.

### Changed
- **Schnee unten geglättet:** Die gemusterten Kreise sind durch zwei weiche, weit gespannte Schneewehen ersetzt (reine CSS-Verläufe mit großen Ellipsen-Radien, statisch) – eine sanft geschwungene Schneelandschaft ohne Muster.
- **Schneemann weiter optimiert:** Die drei Canvas-Teile werden jetzt auf ihre tatsächlichen Teilbereiche zugeschnitten (Körper 124×208, Schaufel 100×92, Schneehaufen 104×44 Backing-Pixel statt drei voller 288×256-Flächen). Das sind 39.568 statt 221.184 Pixel – rund 82 % weniger Canvas-Speicher und kleinere Compositor-Ebenen bei identischem Aussehen; bewegt wird weiterhin nur per CSS-Transform.
- Projektversion auf 0.27.2 erhöht.

### Fixed
- Keine Fehlerbehebungen an bestehenden Funktionen (reine Weiterentwicklung des Weihnachtsthemes).

### Known issues
- Das Weihnachtstheme bleibt temporär bis 31.12.2026 23:59:59 aktiv.
- Geprüft im Desktop-Browser (Startseite): 181 Frames in 3 s, Ø 16,67 ms, p95 16,7 ms, max 16,8 ms, 0 Frames über 25 ms; Trace über 4 s mit 198 Ereignissen (vorher 910) und 0 Long Tasks; auf Hardware ohne GPU-Beschleunigung nicht gesondert gemessen.

## [0.27.1] – 2026-12-25

### Added
- **Pflichtaufgaben bei neuen Spielen** in `AGENTS.md` und `GAME-INTEGRATION-GUIDE.md`: (1) Nicht mehr benötigte eigene Docker-Images (Test-/Versuchs-Builds, ungenutzte `spielhafen-*`-Spiel-Images, dangling Images) nach jeder Spielintegration aufräumen und `docker images`/`docker ps -a` prüfen; fremde Images und Basis-Images bleiben unangetastet. (2) Originale Spielecover/Key-Art für jede neue Spielkarte und Profilauswahl verwenden (offizielle Store-/Presse-Grafik, z. B. Steam-Header 460×215), keine selbstgezeichneten oder Text-Platzhalter; wenn kein Originalcover auffindbar ist, nachfragen statt still einen Platzhalter einbauen.
- Test in `tests/cod.test.ts`, der prüft, dass die sechs CoD-Markenbilder als originale 460×215-JPEGs vorliegen und keine PNG-Platzhalter mehr existieren.

### Changed
- **Call of Duty nutzt originale Spielecover** (Steam-Header, 460×215): `call-of-duty.jpeg` (Call of Duty 2003), `cod.jpeg`, `cod-uo.jpeg` (United Offensive), `cod2.jpeg`, `cod4x.jpeg` (Call of Duty 4) und `cod-waw.jpeg` (World at War). Die Titelauswahl zeigt die Cover im Katalogkarten-Format; die bisherigen programmatisch erzeugten PNG-Platzhalter sind entfernt.
- **Weihnachtstheme ohne Ruckeln:** Der Schneemann besteht jetzt aus drei vorgerasterten Canvas-Bitmaps (Körper, Schaufel, Schneehaufen), die nur noch per CSS-Transform auf dem Compositor bewegt werden. Die Schneeflocken wurden von 36 auf 24 reduziert, nutzen einen weichen Radial-Verlauf statt Blur-Schatten und bleiben eigene Compositor-Ebenen; `ChristmasDecor` ist memoisiert, `prefers-reduced-motion` deaktiviert die Animationen.
- Projektversion auf 0.27.1 erhöht.

### Fixed
- Ruckeln von Schneefall und Schneemann: Ursache waren animierte SVG-Untergruppen (`<g>` für Schaufel und Schneehaufen), die in jedem Frame ein Neuzeichnen des SVGs auf dem Hauptthread erzwangen, zusammen mit 36 Flocken samt Blur-Schatten und den 3-Sekunden-Statusabfragen des Panels.
- Nicht mehr benötigte CoD-Test-Images (`spielhafen-cod-uo:1`, `spielhafen-cod2:1`, `spielhafen-cod4x:1`, `spielhafen-cod-waw:1`) entfernt; es bleibt kein ungenutztes eigenes Spiel-Image zurück.

### Known issues
- Das Weihnachtstheme bleibt temporär bis 31.12.2026 23:59:59 aktiv.
- Flüssigkeit im Desktop-Browser geprüft (Start-, Katalog- und Call-of-Duty-Seite: 181 Frames in 3 s, p95 16,7 ms, keine Frames über 25 ms, Trace ohne Long Tasks); auf Hardware ohne GPU-Beschleunigung nicht gesondert gemessen.

## [0.27.0] – 2026-12-25

### Added
- **Call of Duty als Paket** mit einer Katalogkarte „Call of Duty“ und Titelauswahl wie bei Minecraft Java. Enthalten sind fünf klassische Dedicated Server, die ohne API-Key, Token oder Spielkonto laufen (Linux-Container, UDP 28960, Server-Vollpakete aus dem LinuxGSM-Archiv mit MD5-Prüfung):
  - **Call of Duty (2003)** 1.5b (`cod`, `main/server.cfg`, 16 Karten, 6 Spielmodi, Waffenfreigaben)
  - **Call of Duty: United Offensive** 1.51b (`cod-uo`, `uo/server.cfg`, 27 Karten, 9 Spielmodi, Waffen- und Fahrzeugfreigaben)
  - **Call of Duty 2** 1.3 (`cod2`, `main/server.cfg`, 15 Karten, 5 Spielmodi, Modus-Limits)
  - **Call of Duty 4: Modern Warfare (CoD4x)** 21.2 (`cod4x`, `main/server.cfg`, 21 Karten, 7 Spielmodi, optionaler `sv_authtoken` für die öffentliche Serverliste)
  - **Call of Duty: World at War** 1.7 (`cod-waw`, `main/server.cfg`, 23 Karten, 10 Spielmodi, Sprachchat/Fast-Download)
  - Für alle fünf: Setup mit Lizenzprüfung (Activision-Nutzungsbedingungen, aktuelle Fassung wird vor der Installation geladen und muss bestätigt werden), automatische Installation mit Speicherprüfung, Konfigurationseditor, Dateien, Backups, Logs, „Meine Server“, automatische Update-Prüfung (panelweit gepinnte LinuxGSM-Pakete), Ein-Klick-Update (Paket erneut laden, `server.cfg` bleibt erhalten) und Konsolenbefehle über die FIFO-Konsole im Terminal-Tab (z. B. `status`, `map`, `quit`).
- Neues Konfigurationsformat `cod` für `set`/`seta`-Zeilen mit Anführungszeichen und `//`-Kommentaren; unbekannte Zeilen und Kommentare bleiben beim Speichern erhalten.
- Gemeinsame Adapter-Fabrik `packages/docker/cod.ts`, Vorlagen `templates/cod*.yaml`, Images `images/cod*/` (32-Bit-Laufzeitbibliotheken inkl. `libstdc++.so.5`), Brand-Bilder `call-of-duty.png` sowie `cod.png`, `cod-uo.png`, `cod2.png`, `cod4x.png`, `cod-waw.png`.

### Changed
- Projektversion auf 0.27.0 erhöht.

### Fixed
- Temporäre Downloadordner der CoD-Installationsskripte werden auch bei Fehlern entfernt; Fehlermeldungen der Installation nennen die letzte Logzeile.

### Known issues
- **Black Ops III (Unranked Dedicated Server, Steam-App 545990)** ist nicht enthalten: Das Tool lässt sich anonym per SteamCMD laden, startete im Test unter Wine64 aber nicht spielbereit (Playlist-/Gametype-Schleife, keine RCON-Antwort). Auf einem Windows-Host ist es weiterhin manuell betreibbar.
- MW3 Dedicated Server (Steam-App 42750) verlangt ein Steam-Konto mit Spielbesitz; weitere CoD-Titel (BO1/BO2/Ghosts/AW/IW/WWII/MWR/BO4+) haben keine frei zugänglichen offiziellen Dedicated Server.
- Echter Clientbeitritt wurde nicht getestet; Mitspieler benötigen das jeweilige Spiel in passender Version. CoD4x meldet ohne `sv_authtoken` lediglich, dass keine Registrierung auf der öffentlichen Serverliste erfolgt (Direktverbindung funktioniert).
- Die LinuxGSM-Pakete haben keine öffentliche Versions-API; die Update-Prüfung vergleicht nur mit der im Panel gepinnten Paketversion.

## [0.26.1] – 2026-12-25

### Changed
- **Aktionsbuttons einheitlich grün:** Primäre positive Aktionen („Installieren und starten“, „Annehmen und installieren“, „Starten“, „Speichern“, „Jetzt aktualisieren“, „Installieren“ im Modrinth-Katalog, „+ Server anlegen“, „+ Neue Aktion“, „Alle aktualisieren“, „Weiter →“ usw.) nutzen jetzt dasselbe kräftige Grün wie „Server starten“ (`#2fb97d`). Sekundäre Aktionen bleiben neutral (`.quiet`), Stopp-/Lösch-/Gefahrenaktionen rot (`.danger`).
- **Weihnachtstheme:** Die rote Überschreibung für Primärbuttons in `.form-actions`, Login und Tresor wurde entfernt; das Theme ändert nur noch Flächen, Rahmen und Deko, nicht die semantischen Buttonfarben (Grün = positiv, Rot = Gefahr/Stopp).
- **Serverdetails:** Die runden Start-/Stopp-Schalter sind jetzt ebenfalls eindeutig grün (Start) bzw. rot (Stopp); „Ablehnen“-Buttons in Lizenzdialogen sind als sekundär (`.quiet`) gestaltet.
- **Neue moderne Dateiauswahl (`FilePicker`) für alle sichtbaren Datei-Uploads** (Modpack-ZIP, manueller Download, Mod-/Plugin-JAR, Add-ons, Modlets, PZ-Mods, AMX, open.mp-Paket, server.key): klar erkennbare Drop-Zone mit Upload-Icon, Titel, Hinweis, Dateityp-Chips, Drag-&-Drop-Unterstützung, sichtbarem grünem „Datei auswählen“-Knopf sowie Dateiname und Größe nach der Auswahl; gesperrte Zustände (laufender Server) werden deutlich ausgegraut. Die versteckte Import-Schaltfläche „ZIP / .mrpack importieren“ bleibt unverändert.
- Projektversion auf 0.26.1 erhöht.

### Known issues
- Sichtprüfung im Browser (angemeldetes Panel): Katalog, open.mp-Seite mit Paket-Dateiauswahl, „Meine Server“ und Minecraft-Mods-Tab inkl. Modrinth-Ergebnissen und deaktivierten Dateiauswahlen bei laufendem Server. Drag-&-Drop und Tastaturbedienung der Dateiauswahl wurden nicht automatisiert getestet.

## [0.26.0] – 2026-12-25

### Added
- **Einheitliche Mod-Verwaltung** mit eigenem „Mods“-Tab in den Serverdetails für alle Spiele mit sicher unterstütztem Modding:
  - **Minecraft Java (alle Arten außer Vanilla):** Mods (Fabric/Quilt/Forge/NeoForge) bzw. Plugins (Paper/Purpur) auflisten, hochladen, einzeln aktivieren/deaktivieren (`.jar` ↔ `.jar.disabled`) und entfernen. Der Tab erscheint jetzt auch für Paper/Purpur als Plugin-Verwaltung.
  - **Modrinth-Katalog für Minecraft:** Suche nach passenden Mods/Plugins für Loader und Minecraft-Version des Servers, Ein-Klick-Installation inklusive automatischer Auflösung benötigter Abhängigkeiten (z. B. KubeJS → Rhino, Fabric API, Architectury API), Download nur von `cdn.modrinth.com` mit Größen- und SHA-512-Prüfung; bereits vorhandene Dateien werden nicht überschrieben, Fehler rollen bereits installierte Dateien zurück.
  - **Minecraft Bedrock:** Add-ons (`.mcpack`, `.mcaddon`, `.zip`) werden anhand ihrer `manifest.json` in Behavior- und Resource-Packs zerlegt, installiert, für die Welt (`level-name`) aktiviert/deaktiviert und entfernt; Welt-Pack-Listen (`world_behavior_packs.json`/`world_resource_packs.json`) werden automatisch gepflegt.
  - **Factorio:** Mod-ZIPs (mit `info.json`) werden geprüft, als `<name>_<version>.zip` abgelegt, in `mod-list.json` aktiviert, einzeln umgeschaltet und entfernt; Mod-Updates ersetzen die alte Version; fehlende Abhängigkeiten und Factorio-Versionsabweichungen werden gemeldet.
  - **7 Days to Die:** Modlet-ZIPs (mit `ModInfo.xml`) werden nach `Mods/<Name>/` entpackt, mit Name/Version/Autor gelistet und entfernt.
  - **Project Zomboid:** Mod-ZIPs (mit `mod.info`) werden nach `Zomboid/mods/<Name>/` entpackt, mit Mod-ID gelistet und entfernt; die Serverkonfiguration `panel.ini` hat neue Felder `Mods`, `WorkshopItems` und `Map` zur Aktivierung.
- Neue sichere Volume-Schreibfunktion (validiertes tar.gz in Hilfscontainer) für Mod-Archive; Uploads auf 128 MiB begrenzt, ZIP-Prüfung auf Pfadtraversal, Symlinks, Verschlüsselung, Dateizahl und entpackte Größe.
- Beim Löschen eines Servers werden jetzt auch die zugehörigen verwalteten Backup-Volumes und Backup-Einträge entfernt (betrifft die Sicherungen, die u. a. durch Updates entstehen) – keine verwaisten Sicherungs-Volumes mehr.
- „Mod-Portal öffnen“-Link je Spiel (Factorio-Mod-Portal, 7DTD-Mods, Steam Workshop für PZ); Erklärtexte zu Aktivierung und Grenzen direkt im Mods-Tab.

### Changed
- Minecraft-Modliste liefert jetzt Einträge mit Größe und Aktivstatus statt reiner Dateinamen; bestehende Upload-/Entfernen-Routen bleiben kompatibel.
- Projektversion auf 0.26.0 erhöht.

### Known issues
- Kein Mod-Management für Spiele ohne sicheren automatischen Weg (u. a. Valheim/BepInEx, Palworld, Satisfactory, Rust/Oxide, ARK/Conan-Workshop-IDs, Enshrouded, V Rising, Sons of the Forest, Windrose, Terraria, CS2, FiveM, open.mp, VU) – dort erscheint bewusst kein Mods-Tab.
- Factorio-Mods werden nicht automatisch vom Portal heruntergeladen (erfordert Factorio-Konto); Upload aus `mods.factorio.com` ist der vorgesehene Weg. 7DTD/PZ-Mods müssen einzeln hochgeladen werden und werden nicht automatisch in der Serverkonfiguration aktiviert (PZ: Felder `Mods`/`WorkshopItems`/`Map`).
- Live geprüft mit synthetischen Docker-Volumes: Minecraft-Mod-Helfer (hochladen, deaktivieren/aktivieren, entfernen, Client-only-Ablehnung), echter Modrinth-Download (Fabric API inkl. SHA-512) und Abhängigkeitsplan (4 Dateien), Factorio-Helfer (hinzufügen, Abhängigkeitswarnung, mod-list.json, Update, entfernen), Bedrock-Add-on (2 Packs, Welt-Aktivierung, Entfernen), 7DTD-Modlet und PZ-Mod; Panel-API-Test für PZ (my-servers modsSupported, GET, Upload, abgelehntes Toggle, Entfernen, ungültiges ZIP). Echte Serverstarts/Clienttests mit Mods (Minecraft, Bedrock, Factorio, 7DTD, PZ) stehen aus.

## [0.25.0] – 2026-12-25

### Added
- **Update-Prüfung** für alle Spiele mit öffentlicher Versionsquelle:
  - Minecraft Java (Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge): neuer Build/Loader derselben Version und neue Minecraft-Versionen (Modpack-Server: nur gleiche Version, da das Pack die Version bestimmt).
  - Alle 17 SteamCMD-Titel (Palworld, Valheim, Satisfactory, Project Zomboid, 7 Days to Die, Unturned, Core Keeper, Soulmask, Rust, ARK: SE, Conan Exiles, Arma Reforger, CS:GO Legacy, V Rising, Sons of the Forest, CS2, Enshrouded): neueste Build-ID gebündelt über SteamCMD `app_info_print` (ohne Spieldownload), installierte Build-ID aus dem SteamCMD-Appmanifest.
  - Terraria (offizielle Paketliste), Minecraft Bedrock (Release/Preview), Factorio (Stable/Experimental), Windrose (Docker-Hub-Digest des offiziellen Images).
- **Update-Anzeige in „Meine Server“:** Karten zeigen „Update verfügbar“ als klickbaren Button – auch bei laufenden Servern – sowie eine Leiste mit Anzahl verfügbarer Updates, „Jetzt auf Updates prüfen“ und „Alle aktualisieren“.
- **Update-Karte in den Serverdetails** (auch bei Minecraft): installierte und verfügbare Version, letzte Prüfung, Hinweis/Fehler, „Jetzt aktualisieren“, „Jetzt auf Updates prüfen“ und Schalter „Automatisch aktualisieren“ je Server.
- **Ein-Klick-Update:** stoppt laufende Server, erstellt vorher automatisch eine Sicherung (bei vollem Backup-Limit wird die älteste Sicherung entfernt), installiert das Update und startet den Server wieder, wenn er lief. Schlägt das Update oder der Start fehl, wird der vorherige Stand automatisch aus der Sicherung wiederhergestellt (bei Startfehler bleibt der Server gestoppt).
- **Automatische Updates:** Hintergrundprüfung beim Start, alle 6 Stunden und bei Bedarf beim Öffnen von „Meine Server“ (Ergebnisse in SQLite zwischengespeichert). Ist „Automatisch aktualisieren“ aktiv und ein Update verfügbar, führt das Panel das Update selbstständig aus; fehlgeschlagene Versuche werden nach 6 Stunden wiederholt, derselbe Zielstand nicht in einer Schleife.
- Update-Wege je Spiel: Minecraft tauscht JAR/Loader im vorhandenen Volume und den Container aus; Bedrock und Factorio laden das neue offizielle Paket (Konfiguration/Welten bleiben erhalten); SteamCMD-Titel, CS2 und Enshrouded führen ihr Installationsskript im Volume aus; Terraria lädt das neue Paket; Windrose zieht das offizielle Image, baut das Server-Image neu und ersetzt den Container.
- Neue Funktionen `checkUpdate`/`update` in den Direct-Adaptern, `updateGame`, `updateWorld`, `terrariaUpdate`, `updateInstance`, `planMinecraftUpdate`, `fetchSteamBuilds`, `readSteamBuilds`; SteamCMD-Hilfsimage `images/steamcmd`.

### Changed
- Projektversion auf 0.25.0 erhöht.

### Known issues
- FiveM, open.mp und Venice Unleashed: keine automatische Update-Prüfung, da die Versionen panelweit festgelegt sind (in der Update-Karte klar erklärt).
- Live getestet mit temporärem Panel und echtem Terraria-Server: Prüfung, „kein Update“-Ablehnung, manuelles Update bei laufendem Server (Stopp, Backup, Update, Neustart), automatisches Update durch den 60-s-Tick inkl. Zustandsanzeige. Modulgeprüft: SteamCMD-Build-IDs für alle 17 Apps, appmanifest-Leser, Minecraft-Update-Pläne für alle 7 Arten, Bedrock-/Factorio-/Windrose-/Terraria-Prüfungen. Echte Update-Installationen mit Download/Start stehen für Minecraft, SteamCMD-Spiele, Bedrock, Factorio, Windrose, Enshrouded und CS2 als Live-Test aus.

## [0.24.0] – 2026-12-25

### Added
- **Automatisierte Aktionen mit Zeitschaltuhr** pro Server (Tab „Automation“ in den Serverdetails, auch für Minecraft): Aktionen anlegen, bearbeiten, pausieren, löschen und sofort ausführen.
- Zeitpläne: Intervall (Minuten/Stunden), täglich bzw. an ausgewählten Wochentagen (HH:MM) und einmalig (Datum/Uhrzeit). Die Ausführung läuft im Panel, wird in SQLite gespeichert und holt fällige Aktionen nach einem Panel-Neustart nach.
- Abläufe mit mehreren Schritten: Server starten, stoppen, neu starten und Konsolenbefehle senden, jeweils mit optionaler Wartezeit danach (max. 600 s pro Schritt, 900 s insgesamt) – z. B. `say`-Ansage, 60 s warten, dann Neustart.
- Konsoleneingabe im Terminal-Tab für unterstützte Spiele: Minecraft (bestehende FIFO-Konsole), Terraria und Minecraft Bedrock (Container-FIFO) sowie V Rising und Palworld (Source-RCON über die jeweilige Serverkonfiguration; RCON muss aktiviert sein).
- Letzter Lauf (Zeit, Erfolg/Fehler, Dauer) und nächste Ausführung werden pro Aktion angezeigt; fehlgeschlagene Aktionen werden nicht stillschweigend ignoriert.
- Beim Löschen eines Servers werden seine automatisierten Aktionen entfernt; fehlende Server werden im Scheduler automatisch deaktiviert.

### Changed
- Projektversion auf 0.24.0 erhöht.

### Known issues
- Konsolenbefehle werden für Spiele ohne sichere Konsole/RCON-Anbindung (u. a. Factorio, Windrose, Enshrouded, CS2, FiveM, open.mp, VU) im Scheduler abgelehnt und im Terminal-Tab klar als nicht verfügbar erklärt.
- Live geprüft mit Terraria: Anlegen, Validierung, tägliche/Intervall-Berechnung, Pausieren/Aktivieren, manueller Ablauf „say + 2 s warten + Neustart“, Konsolenbefehl und echte einmalige Ausführung durch den Scheduler-Tick; Serverlöschung entfernt die Aktionen.

## [0.23.1] – 2026-12-25

### Changed
- Katalogkarten: Die Aktionsbuttons heißen jetzt einheitlich „Weiter →“ statt „Öffnen →“ bzw. „FiveM verwalten →“.

## [0.23.0] – 2026-12-25

### Added
- **Minecraft Bedrock** als vollständige Integration: offizielles Mojang-Bedrock-Paket für Ubuntu Linux, Auswahl zwischen Release und Preview über die offizielle Download-API, EULA-Prüfung, `server.properties`-Editor mit allen dokumentierten Optionen, UDP 19132, Dateien, Backups und Logs.
- **Factorio** als vollständige Integration: offizieller Headless-Server über die offizielle Versions-API, Auswahl zwischen Stable und Experimental, Faktorio-Lizenzprüfung, automatische Welt-Erstellung, Editoren für `server-settings.json`, `map-gen-settings.json` und `map-settings.json`, UDP 34197, Dateien, Backups und Logs.
- **Windrose** über das offizielle Linux-Docker-Image: Direktverbindung über TCP und UDP, `ServerDescription.json`-Editor, automatische Einrichtung von Volume, Welt und Direct-Connection-Port 7777, Lizenzprüfung, Backups und Logs.
- **V Rising** (experimentell): SteamCMD-App 1829350 für Windows über Wine, Editoren für `ServerHostSettings.json` und `ServerGameSettings.json`, UDP 9876/9877, optionales RCON, Backups und Logs.
- **Sons of the Forest** (experimentell): SteamCMD-App 2465200 für Windows über Wine, `dedicatedserver.cfg`-Editor inklusive Custom-Game-Mode-Einstellungen, drei UDP-Ports für Spiel, Query und BlobSync, Backups und Logs.
- Neuer Konfigurationstyp `number` für Fließkommazahlen in JSON-Editoren (Factorio, V Rising, Sons of the Forest).
- Gemeinsame Adapter-Schnittstelle `packages/docker/direct.ts` für direkte Spiele sowie automatische Spiel-Icons und Katalogkarten für die neuen Titel.

### Changed
- Projektversion auf 0.23.0 erhöht.

### Known issues
- Minecraft Bedrock, Factorio, V Rising und Sons of the Forest: Docker-Images bauen und Konfigurationen/API-Flows sind geprüft; echte Installation, Serverstart und Clientbeitritt stehen als Live-Test aus (bei V Rising/Sons zusätzlich Wine-Test).
- Windrose: Modul-Livetest mit offiziellem Image, Weltstart, Direct-Connection-Konfiguration, Stopp und Löschen bestanden; echter Clientbeitritt bleibt offen.

## [0.22.9] – 2026-12-25

### Fixed
- „Meine Server“: Startbuttons sind jetzt wieder grün und Stopbuttons klar rot. Das Weihnachtstheme überschreibt diese Serversteuerungen nicht mehr.

## [0.22.8] – 2026-12-25

### Changed
- „Meine Server“ zeigt jetzt passende Spiel-Icons statt Anfangsbuchstaben: Spielcover/Brand-Bilder für alle integrierten Spiele, Minecraft-Serverarten mit ihrem jeweiligen Loader-/Serverlogo (Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge), SteamCMD-Titel, Terraria, Battlefield 3/VU, FiveM, open.mp, Enshrouded und CS2. Fallback auf Initialen nur noch bei unbekannten künftigen Spielen.

## [0.22.7] – 2026-12-25

### Changed
- Manueller Docker-Aufräumknopf und zugehöriger API-Endpunkt von der Startseite entfernt, damit Nutzer nicht versehentlich Images oder Cache löschen können.
- Automatische Image-Bereinigung bleibt bestehen: Beim Löschen eines Servers wird das zugehörige Spiel-Image entfernt, sofern es kein anderer Container mehr nutzt. Die tägliche Hintergrundbereinigung alter Build-Caches und verwaister eigener Spiel-Images bleibt unverändert.

## [0.22.6] – 2026-12-24

### Changed
- Schneemann deutlich langsamer: Laufanimation von 22 auf 65 Sekunden verlängert, Schaufel- und Schneehaufenanimation von 1,7 auf 3,4 Sekunden verlangsamt.

## [0.22.5] – 2026-12-24

### Changed
- Weihnachtsschneemann auf dreifache Größe vergrößert (138 × 126 px). Er läuft am unteren Rand nach rechts und wieder nach links, dreht dabei die Blickrichtung und schippt weiter mit animierter Schaufel Schnee.

## [0.22.4] – 2026-12-24

### Fixed
- Fallschnee und Schneemann-Animationen werden nicht mehr ausgeblendet, wenn Windows/Chromium `prefers-reduced-motion: reduce` meldet. Dadurch ist der Schnee auch auf Systemen mit deaktivierten Animationseffekten sichtbar.

## [0.22.3] – 2026-12-24

### Changed
- Weihnachtstheme: Fallschnee läuft jetzt als sichtbare Schneeflocken mit unterschiedlicher Größe, Geschwindigkeit, Drift und Startposition durch die gesamte Seite. Bei reduzierter Bewegung werden die Flocken ausgeblendet.

## [0.22.2] – 2026-12-24

### Changed
- Weihnachtstheme ergänzt: kleiner Schneemann unten links, der mit animiertem Schaufelzug einen Schneehaufen schippt, sowie eine durchgehende kleine Schneedecke über den gesamten unteren Seitenrand. Bei reduzierter Bewegung bleiben die Animationen aus.

## [0.22.1] – 2026-12-24

### Added
- Kleines temporäres Weihnachtstheme (warme Farben, Lichterkette oben, dezenter Schnee, Weihnachtsbaum im Kopfbereich). Läuft automatisch am 31.12.2026 ab und ist über `apps/panel/web/christmas.css` sowie die markierten Zeilen in `apps/panel/web/main.tsx` schnell entfernbar.

## [0.22.0] – 2026-12-24

### Added
- Docker-Wartung auf der Startseite: „Docker aufräumen“ entfernt nicht verwendete eigene Spiel-Images und nicht mehr benötigten Build-Cache. Laufende und gestoppte Server, Container, Daten-Volumes sowie Basis- und Panel-Images bleiben unangetastet.
- Automatisches Aufräumen: Beim Löschen eines Servers wird das zugehörige Spiel-Image entfernt, sofern es kein anderer Container mehr nutzt. Täglich werden außerdem verwaiste eigene Spiel-Images (älter als 7 Tage), dangling Images und Build-Cache älter als 7 Tage bereinigt.
- Neues Modul `packages/docker/cleanup.ts` mit Tests für die sichere Image-Auswahl.

### Changed
- Projektversion auf 0.22.0 erhöht.

## [0.21.0] – 2026-12-24

### Added
- Terraria als vollständige Integration: offizielles Dedicated-Server-Paket von terraria.org, automatische Versionsermittlung, Linux-Docker-Image, Installations-/Startskript, vollständige `serverconfig.txt` mit allen dokumentierten Optionen (inkl. Seed-Optionen, Weltgröße, Schwierigkeit, Sprache, Priorität und Journey-Berechtigungen), Konfigurationseditor, Dateimanager, Backups und Logs. Kein API-Key und kein Token erforderlich.
- Battlefield 3 · Venice Unleashed (experimentell): Host-Ordner-Auswahl für vorhandene BF3-Dateien (`bf3.exe`) mit schreibgeschützter Einbindung, verschlüsselter Upload der `server.key`-Datei, verschlüsselter EA-Anmeldetoken pro Server, EA-Nutzungsvereinbarung mit Revisionsprüfung, offizielles VU-Client-Paket im Wine-Image, Startkonfiguration (`Startup.txt`) und Launch-Optionen (`panel/vu.conf`), Konfigurationseditor, Dateimanager, Backups und Logs.
- Neue Konfigurationsformate `terraria` (0/1-Booleans) und `vu` (Befehle mit Anführungszeichen) sowie binäre verschlüsselte Speicherung für Server-Key-Dateien.

### Changed
- Spielkatalog führt Terraria und Battlefield 3 nicht mehr als vorgemerkt; beide besitzen vollständige Einrichtungsseiten.
- Projektversion auf 0.21.0 erhöht.

### Fixed
- „Meine Server“ listet jetzt alle integrierten Spiele vollständig auf; zuvor wurden durch eine falsche Promise-Verschachtelung nur die ersten SteamCMD-Titel und keine Terraria-/VU-Server angezeigt.

### Known issues
- Battlefield 3/VU: echte EA-Aktivierung, VU-Anmeldung und Clientbeitritt stehen als Live-Test aus; der EA-Token muss bei Ablauf manuell im Tresor ersetzt werden.
- VU-Host-Ordnerauswahl setzt voraus, dass das Panel die Host-Laufwerke sehen kann (lokaler Panel-Betrieb); für Container-Bereitstellung muss der Host-Ordner entsprechend bereitgestellt werden.
- Terraria: echter Clientbeitritt wurde noch nicht durchgeführt; der Serverstart, die Weltgenerierung, das Speichern beim Stoppen und das Aufräumen wurden live in Docker geprüft.

## [0.20.2] – 2026-12-24

### Changed
- Dauerhafte farbige Statuskante am oberen Rand der Serverkarten entfernt.
- Beim Hover erscheint die Umrandung vollständig und einheitlich rund um die Karte.

## [0.20.1] – 2026-12-24

### Changed
- „Meine Server“ zeigt fest maximal zwei Serverkarten pro Zeile; weitere Server erscheinen in der nächsten Zeile. Mobil bleibt eine Spalte.

## [0.20.0] – 2026-12-24

### Changed
- Löschcode wird aus dem Servernamen als Slug gebildet (`Mein FiveM-Server` → `mein-fivem-server`, `Valheim` → `valheim`) – ohne Ports oder Typ-Präfixe.
- Automatisch angehängte Ports aus Servernamen in „Meine Server“ entfernt (z. B. `Valheim · 2456` → `Valheim`); Port bleibt separat in Adresse und Fakten sichtbar.

## [0.19.0] – 2026-12-24

### Changed
- Server-Löschung verwendet jetzt einen generierten Löschcode `<typ>-<port>` (z. B. `valheim-2456`), der nur im Löschfenster sichtbar ist.
- Bestätigung erfolgt durch exakte Eingabe dieses Codes; funktioniert unabhängig von Servernamen und Sonderzeichen.
- Minecraft-Serverdetails nutzen denselben Löschcode (`minecraft-<port>`).

## [0.18.0] – 2026-12-24

### Changed
- Server-Löschen nutzt jetzt ein eigenes, zentriertes Bestätigungsmodal statt Browser-Prompt.
- Modal nennt den konkreten Servernamen, warnt vor dauerhaftem Verlust des Server-Volumes und verlangt die exakte Eingabe des Servernamens.
- Einheitliches Modal auch für Minecraft-Serverdetails; „Löschen“ bleibt deaktiviert, bis der Name exakt übereinstimmt.

## [0.17.0] – 2026-12-24

### Fixed
- Java-Versionslisten vollständig geöffnet: Paper ab 1.7.10, Purpur ab 1.14.1, Vanilla ab 1.2.5, Fabric ab 1.14, Quilt ab 1.14.4, Forge ab 1.7.10 und NeoForge ab 1.20.1.
- Paper-Java-Tabelle nutzt für 1.16.5 Temurin 17 statt des nicht verfügbaren Java-16-Images; Purpur übernimmt die Paper-Java-Zuordnung statt pauschal Java 21.
- Mojang-Metadaten ohne `javaVersion` (z. B. 1.6.x) fallen auf die korrekte Versionszuordnung (Java 8) zurück.
- Vanilla akzeptiert auch alte offizielle `launcher.mojang.com`-Server-URLs.
- NeoForge 1.20.1 über das Legacy-Artefakt `net.neoforged:forge` samt korrektem `unix_args.txt`-Pfad ergänzt.

## [0.16.1] – 2026-12-24

### Fixed
- Java-Auswahl normalisiert Mojang-Anforderungen auf verfügbare Eclipse-Temurin-LTS-Images: Java 8, 17, 21 und 25.
- Minecraft/Forge 1.17.1 mit offizieller Java-16-Anforderung nutzt automatisch Temurin 17, da kein `16-jre`-Image existiert.
- Unbekannte/alte Java-Anforderungen unter 8 werden klar abgelehnt statt mit falschem Image gestartet.

## [0.16.0] – 2026-12-24

### Fixed
- Forge-Versionsliste nutzt jetzt die vollständigen offiziellen Maven-Metadaten statt nur aktueller Recommended-Promotions.
- Unterstützt wieder ältere, viel gespielte Versionen ab 1.7.10 (u. a. 1.7.10, 1.8.9, 1.12.2, 1.16.5, 1.18.2, 1.19.2) sowie aktuelle Versionen.
- Legacy-Forge-Loader mit Versionssuffix (z. B. `10.13.4.1614-1.7.10`) werden korrekt erkannt und validiert.

## [0.15.0] – 2026-12-24

### Added
- Wiederverwendbare `RamInput`-Komponente mit nativer Combobox/Datalist für RAM-Presets von 1024 bis 16384 MiB (1 bis 16 GiB) und weiterhin freier Zahleneingabe.
- RAM-Eingabe in Minecraft-Einrichtung und Minecraft-Servereinstellungen vereinheitlicht.

## [0.14.0] – 2026-12-24

### Fixed
- Katalogkarten sind jetzt im gesamten oberen Bereich (Bild, Titel, Beschreibung) klickbar und öffnen zuverlässig das Spiel.
- Der untere Aktionsbereich bleibt separat; „Modpacks“ und andere Footer-Buttons lösen nicht mehr versehentlich die Karten-Navigation aus.
- Minecraft-Profilkarten führen per Klick auf Bild/Titel/Beschreibung direkt in die Einrichtung.

## [0.13.0] – 2026-12-24

### Changed
- Minecraft-Einrichtung ist jetzt eine vollwertige, scrollbare Seite statt eines kleinen Dialogs – mit eigenem Seitenkopf, Meta-Chips, Setup-Guide, EULA-Schritt und Konfigurationskarte.
- Nach erfolgreicher Minecraft-Installation wird wie bei allen anderen Spielen automatisch zu „Meine Server“ navigiert.

### Added
- Forge-/NeoForge-Modpack-Auswahl ist im Setup klar als „Optional: Modpack-Auswahl“ gekennzeichnet.
- Nachträglicher Overlay-Upload im Mods-Tab bestehender Forge-/NeoForge-Server mit automatischem Backup, Ersetzen und Entfernen.

## [0.12.0] – 2026-12-24

### Added
- Forge-/NeoForge-Overlay-Import: Standard-Loader-Server aus dem Panel plus optionales Modpack-ZIP mit `mods/`, `config/`, `defaultconfigs/`, `kubejs/`, `scripts/`, `serverconfig/`, `global_packs/`, `openloader/` und `datapacks/`.
- Overlay-Upload bis 512 MiB, Statusanzeige mit übernommenen/übersprungenen Dateien und Option zum Entfernen.
- Archivvalidierung gegen falsche Loader-/Minecraft-Version, Pfadausbruch, Duplikate, unsichere Dateien und übergroße Inhalte.

### Changed
- Lokale Modpack-Archive dürfen bis 1 GiB entpackt und 256 MiB je Datei groß sein; clientseitige Dateien wie `saves/`, `options.txt`, `libraries/` und `server.jar` werden beim Overlay verworfen.

## [0.11.0] – 2026-12-24

### Added
- Drei open.mp-Startoptionen: mitgeliefertes GunGame, einzelne AMX-Datei oder komplettes open.mp-Serverpaket als ZIP.
- Sicherer Paketimport mit Allowlist: nur `gamemodes/*.amx`, `filterscripts/*.amx`, `npcmodes/*.amx`, Linux-`plugins/*.so`, `components/*.so` und Daten unter `scriptfiles/`.
- Paketprüfung auf ZIP-Traversal, Duplikate, CRC, AMX-Format und 32-Bit-ELF; Quellcode, Compiler, Tooling, Windows-DLLs und versteckte Dateien werden verworfen.

### Removed
- Sinnlose Mozilla-MPL-Bestätigung und Lizenz-Gating bei open.mp entfernt.

## [0.10.0] – 2026-12-24

### Changed
- Dateiliste nutzt jetzt die volle verfügbare Breite.
- Beim Öffnen einer Datei wird der Dateibrowser vollständig durch den Editor ersetzt.
- Editor-Kopfzeile: „Zurück zu den Dateien“ links, Dateiname mittig, Speichern rechts; ungespeicherte Änderungen werden beim Zurückgehen abgefragt.

## [0.9.0] – 2026-12-24

### Added
- Zweigeteilter Dateimanager mit Dateiliste links und Editor/Ansicht rechts.
- Bearbeitbarer Texteditor für MD, TXT, JSON, YAML, INI, CFG, CONF, Properties, XML, TOML und CSV bei gestopptem Server.
- Optimistische Hash-Prüfung und atomares Speichern über temporäre Datei; Schutz vor Symlinks, versteckten Dateien, Binärinhalt und erkannten Zugangsdaten.

### Changed
- Dateiliste mit Typ-Badges, Aktivzustand, Pfadanzeige, Aktualisieren/Nach oben und klaren Leerzuständen.
- Editor mit Änderungsstatus, Verwerfen, Speichern und Toast-Bestätigung; Logs bleiben schreibgeschützt.

## [0.8.0] – 2026-12-24

### Changed
- Start/Stopp-Steuerung in den Detailkopf neben den Online-Status verschoben: dezente Play- und Pause-Icon-Buttons, jeweils nur im passenden Zustand aktiv.
- Redundante „Server stoppen“-Buttons aus Übersicht, Dateien und Backups entfernt; Hinweise verweisen auf den Pause-Button oben.

## [0.7.0] – 2026-12-24

### Added
- Wiederverwendbare UI-Bausteine `TabHeader`, `InfoTile`, `SettingCard`, `EmptyState` und `ActionBar` für alle Serververwaltungsseiten.
- Einheitliches Layout für Übersicht, Einstellungen, Backups, Konfiguration, Dateien und Logs.

### Changed
- Übersicht zeigt Status, Spieler, Port und Netzwerk als gleichmäßige Info-Kacheln, Verbindungsadressen und Serverdetails in eigenen Karten.
- Einstellungen in zwei klaren Karten für Spielport und Netzwerkzugriff mit Statuswerten und zentrierten Aktionszeilen.
- Backups als Statistik-Kacheln plus einzelne Backup-Karten mit Chips und sauber gruppierten Aktionen.
- Backup-Erstellung in den Tab-Header verschoben; Leerzustand statt einfachem Text.

## [0.6.0] – 2026-12-24

### Changed
- Konfigurationen werden bei laufendem Server schreibgeschützt und ausgegraut angezeigt; Bearbeitung bleibt nur bei gestopptem Server möglich.
- Konfigurationsumfang aller SteamCMD-Titel deutlich erweitert (Valheim, Palworld, Project Zomboid, CS2, CS:GO Legacy, Soulmask, Rust, ARK, Conan, 7 Days to Die, Unturned, Core Keeper, Arma Reforger).
- Boolean-Werte im Source-Editor werden korrekt als true/false gelesen und geschrieben.
- Projektregel ergänzt: keine Minimalbeispiele, sondern alle sicher abbildbaren Konfigurationen eines Spiels aufnehmen.

## [0.5.0] – 2026-12-24

### Added
- Konfigurationseditoren für alle SteamCMD-Spiele: Satisfactory, 7 Days to Die, Unturned, Core Keeper, Soulmask, Rust, ARK: Survival Evolved, Conan Exiles und Arma Reforger ergänzt.
- Neue Konfigurationsformate für XML-Properties (7 Days to Die), Zeilenbefehle (Unturned), Properties und INI.
- Tests stellen sicher, dass jeder SteamCMD-Titel mindestens eine freigegebene Konfigurationsdatei mit Optionen besitzt.

### Changed
- Rust-, Soulmask-, Conan- und ARK-Startskripte lesen ihre Basiswerte aus den panelverwalteten Konfigurationsdateien.

## [0.4.2] – 2026-12-24

### Fixed
- Kopieren versucht zuerst den synchronen Clipboard-Fallback innerhalb der Benutzeraktion und danach die moderne Clipboard-API. Dadurch bleibt die Browser-Freigabe erhalten und Kopieren funktioniert auch bei restriktiver Clipboard-Policy zuverlässig.

## [0.4.1] – 2026-12-24

### Added
- Globaler Toast unten rechts für Kopieraktionen und Fehler.
- Detaillierte API-Fehler mit Serverdetail, Anfragepfad und HTTP-Status.

### Fixed
- Serversteuerung der neuen Steam-Titel nutzt die korrekte Route `/api/game/:id`; „Not Found“ beim Stoppen/Starten behoben.
- IP- und Adress-Kopieren nutzt robusten Clipboard-Fallback, zeigt Haken und bestätigt per Toast.

## [0.4.0] – 2026-12-24

### Changed
- Setup-Seiten zeigen keine installierten Server mehr unter dem Einrichtungsformular.
- Nach erfolgreicher Installation werden Nutzer bei allen Spielen automatisch zu „Meine Server“ weitergeleitet.
- Netzwerkzugriff (lokal/LAN) wird jetzt zentral in den Servereinstellungen unter „Meine Server“ geändert.
- open.mp-Gamemode-Wechsel und AMX-Upload wurden in „Meine Server“ verschoben.

## [0.3.3] – 2026-12-24

### Fixed
- Öffentliche Asset-Pfade werden ohne Query-String geprüft. `/app.css?v=…` und `/app.js?v=…` liefern wieder `200` statt `401`; die weiße Seite nach dem Cache-Busting ist behoben.
- Favicon-Anfrage liefert sauber `204` statt einer fehlgeschlagenen geschützten Anfrage.

## [0.3.2] – 2026-12-24

### Changed
- Desktop-Setupformulare zeigen den Aktionsbutton wieder rechts neben den Eingabefeldern, nun sauber bündig auf deren Unterkante. Auf schmalen Bildschirmen bleibt der Button mittig darunter.

## [0.3.1] – 2026-12-24

### Fixed
- CSS und JavaScript werden mit der Panel-Version als Cache-Buster geladen, damit neue Oberflächen sofort nach dem Neustart sichtbar sind.
- Setup-Fieldsets erzwingen die Blockdarstellung mit höherer Spezifität; die Aktionszeile bleibt sicher unter den Eingabefeldern.

## [0.3.0] – 2026-12-24

### Added
- Verbindlicher `STYLEGUIDE.md` für einheitliche Ausrichtung, Abstände, Farben, Buttons, Formulare und Responsive-Verhalten.

### Changed
- Einrichtungsassistenten von CS2, Enshrouded, Palworld und weiteren Steam-Titeln auf zentrierte Aktionszeilen umgestellt.
- FiveM-, open.mp- und Tresor-Formulare vereinheitlicht: Eingaben im Raster, Aktionen mittig darunter.
- Globale Button- und Fokus-Stile konsolidiert; doppelte Layout-Overrides entfernt.

## [0.2.0] – 2026-12-24

### Added
- Experimentelle CS:GO-Legacy-Integration (SteamCMD App 740, Linux, UDP 27015) mit geschütztem Steam-GSLT im Tresor und eigenem Serverkonfigurationseditor.

### Known issues
- CS:GO Legacy ist ein eingefrorener Legacy-Dienst. Öffentliche Nutzung benötigt einen passenden Steam-GSLT; Spieler müssen die kompatible Legacy-Clientvariante verwenden. Docker-Download und Clientbeitritt sind noch nicht live getestet.

## [0.1.0] – 2026-12-24

### Added
- Gemeinsamer SteamCMD-/Linux-Unterbau für keylose Server mit Vorlagen, Port-Offsets, Backups, Dateibrowser und Logs.
- Neue Integrationsvorlagen und Startskripte für Palworld, Valheim, Satisfactory, Project Zomboid, 7 Days to Die, Unturned, Core Keeper, Soulmask, Rust, ARK: Survival Evolved, Conan Exiles und Arma Reforger.
- Docker-Compose-Schnellstart, Installationsscript und ausführliche README.
- Auffällige rote Fehlerboxen mit Warnsymbol im gesamten Panel.
- GitHub-Veröffentlichung unter `unddasnoch/spielhafen`.

### Changed
- „Schlüssel & Tokens“ wurde durchgehend in **Tresor** umbenannt.
- Mehrere Ports pro Spiel werden mit Offset gemeinsam geprüft und reserviert.
- Übergabe- und Commit-Konventionen in `AGENTS.md` festgeschrieben.

### Fixed
- „Not Found“-Fehler bei neu hinzugefügten Spielen durch Neustart der API und vollständige Route-Registrierung behoben.

### Known issues
- Live-Installation und Clientbeitritt der zwölf neuen SteamCMD-Spiele stehen noch aus.
- Weitere Spiele wie Minecraft Bedrock, Factorio, Terraria, Hytale, Garry’s Mod und Don’t Starve Together sind noch nicht integriert.
