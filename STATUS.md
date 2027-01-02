# Spielhafen 2.2.2 · 02.01.2027

Lokale Server mit vorbereitetem playit.gg-Zugriff verwalten gespeicherte Adressen je Port und Protokoll. Zeitpläne unterstützen Intervalle, tägliche/wöchentliche Zeiten, Pause, sofortiges Ausführen und Löschen. ARK-Mod-IDs und das Entfernen von Mods sind angebunden. Live mit Docker Desktop geprüft: open.mp mit playit.gg-Zugriff, Adressvalidierung, Hinzufügen und Entfernen, Intervall- und Tagespläne, Pause, Fortsetzen und Löschen; Netzwerk- und Zeitplanoberfläche in Chrome. Mod-ID-Pfad nur mit Stub getestet. 308 Node-Tests bestanden, 3 übersprungen. Noch nicht veröffentlicht bis zum 2.2.2-Release.

Neuinstallation nach CasaOS-Deinstallation: Der Installer unterscheidet aktive Zuordnungen und zurückgebliebene Speicher. Bei entfernter App bietet er Wiederherstellung (mit gespeicherter Zuordnung) oder eine frische Einrichtung in separaten Ordnern an. Bei frischer Einrichtung bleibt die bisherige Zuordnung als `saved-<Kennung>.json` unter `/var/lib/spielhafen-cli` erhalten. Alte Konten und Welten werden dabei nicht übernommen. `check-reinstall.py` prüft Speichertrennung und Erhalt der Schlüssel mit simuliertem Docker; `check-casaos-lan.mjs` prüft Auswahl, Abbruch, Konflikte und die Vorlage mit echtem Docker Compose, HTTPS und Neustart. Keine native CasaOS-Abnahme.

CasaOS-Installerkorrektur: Der Editor ersetzt benannte Volumes mit YAML-Objekten durch `[object Object]`. Neue CLI-Installationen auf CasaOS verwenden zwei private Hostordner unter `/var/lib/spielhafen-casa`. `install.sh --repair-casaos` prüft die registrierte 2.1.3-Installation und verlangt `REPAIR CASAOS`, bevor das Panel angehalten und kopiert wird. Die ursprünglichen Volumes bleiben erhalten. Docker Compose mit 2.1.3, HTTPS und Neustart live geprüft; Editor-Ersetzung, CasaOS-CLI und Umstellung simuliert, Dateikopie und Vergleich real. Native Abnahme offen.

Aktueller [Prüfstand für 2.2.1](#spielverwaltung-221): direkte Installation und getrennte Beta-Entwürfe. Der folgende Abschnitt beschreibt den vorherigen Stand.

Nach 2.1.3: Feldauswahl der 1.25.0-Erstellung gemeinsam genutzt. Ein Servername, editierbarer Basisport mit Pflichtports und sichtbare Spielerlimits im Katalog. Serverliste zeigt bekannte Kapazität auch ohne Live-Zahl. Chrome DE/EN 320–1440, TypeScript, 305 Node-Tests, Go Race/Vet und TestWorkspaceDrafts bestanden. Katalog bleibt Entwurfsverwaltung; Installation und Panelupdate per Weboberfläche fehlen. Kein neues Image.

Webinstaller: `--check` prüft Docker-Volumes, Container, CasaOS-Einträge und Installationspfade ohne Installation oder Löschung. Simulierte Restbestände und 19 Installerfälle sowie ein lesender Durchlauf am lokalen Docker-Socket ohne Konflikte bestanden. Befund auf dem CasaOS-Testrechner noch offen.

Linux-Terminal: Admin-CLI aus dem Panel-Image, externe Volumes mit Installationskennung, CasaOS in allen drei Modi. 19 simulierte Installerfälle und Chrome DE/EN bestanden. CLI unter Linux im Docker-Container mit isolierten Docker-Zielen: Start, Stopp, Neustart, Identitätsprüfung, Abbruch, Entfernung und Wiederherstellung mit gleichem Zertifikat. Vollständige Löschung mit synthetischem Inventar, simulierten Größen und echten Testvolumes geprüft. HTTPS-Wechsel von 2.1.2 auf lokalen 2.1.3-Build, Konto, Zertifikat, Entwurf und SSE bestanden. Go Race/Vet, TypeScript und 305 Node-Tests bestanden, drei übersprungen. Native CasaOS-App-Verwaltung einschließlich Entfernung und Update offen. Keine automatische Übernahme früherer Installationen.

Installer: Versionsanzeige, Zugriffsauswahl Heimnetz/lokal/VPS und nummerierte LAN-Auswahl. Elf simulierte Terminalfälle, TypeScript, 305 Node-Tests (3 übersprungen), Docker-Build mit Go Race/Vet und Abbruch bei alter Containerkonfiguration geprüft. Wechsel von `latest` auf die aktuelle 2.x-Version freigegeben. Für 1.x ausdrücklich `:1.25.0` verwenden.

CasaOS: Der Webinstaller registriert neue LAN-Installationen über `casaos-cli`. Der bisherige Legacy-Container bleibt unverändert. 18 simulierte Installerfälle einschließlich App-Registrierung, Abbruch und lokaler Installation bestanden. Generierte Compose-Konfiguration mit 2.1.2 auf Docker Desktop, isolierten Volumes, HTTPS und Neustart geprüft. Chrome DE/EN, manuelle CasaOS-Vorlage und Unraid-Prüfstand bestanden. Native CLI und Dashboard noch offen.

Docker-Zugriff: strengere Prüfung isolierter Ziele und frühzeitige Ablehnung unbekannter Aktionen. Lokale Race-Tests mit eigenen Docker-Zielen, Rollenmatrix, zwei TLS-Agenten auf einer Docker-Engine, Widerruf, HTTPS-Einrichtung und Neuerstellung bestanden. Keine Änderungen an bestehenden Containern.

Nach 2.1.1: HTTP-Schutzregeln über alle Routen vereinheitlicht und Ausschlüsse für private Dateien erweitert. Lokaler Docker-Build mit Go Race/Vet, govulncheck, npm audit, 305 Node-Tests (3 übersprungen), Chrome DE/EN, HTTPS mit Einladungen, Rechteentzug, Serverstatus, Entwurf und Adressverwaltung geprüft. Website und Linux-Installer: aktuelles Serverbild, korrekte Versionsangaben, SHA-256-Prüfung von prepare.sh und festes Image per Digest. Linux-Test unter Docker Desktop mit isolierten Namen, zufälligem Hostport und intern umgeleiteter HTTPS-Verbindung. Paketvorbereitung nur bis zur simulierten APT-Grenze geprüft. Kein neues Panel-Image veröffentlicht.

Serverdetails: Gruppierte Navigation mit Seitenmenü und mobiler Auswahl. Alle elf Bereiche mit Testantworten bei 320 und 1366 Pixeln in DE/EN geprüft. Keine Erweiterung der Verwaltungsfunktionen.

Nach 2.1.0: Gleich große Serverzeilen mit Spielbild links, ausgerichteten Kennzahlen, scrollbarer Adressliste und Zahnrad für die Detailansicht. Online und Offline beschreiben den aktuellen Containerzustand, die Spielantwort bleibt separat. Chrome DE/EN 320 bis 1920 mit Beispieldaten, Zeilengrößen, Statusfarben, Rechtewechsel und TypeScript geprüft.

2.1.0: Mehrere Adressen in den Serverkarten, Kopierfunktion, port- und protokollgebundene playit.gg-Zuordnungen im Netzwerk-Reiter für Eigentümer. Keine automatische Tunnelaktivierung oder Live-Erkennung. Upgrade-Test vom veröffentlichten 2.0.0-Image zum lokalen 2.1-Build mit leerer Testinstallation, Konto, Entwurf und TLS-Zertifikat bestanden. Chrome DE/EN, TypeScript, Clientgenerator, Regelkatalog, npm audit, Go Race/Vet und 305 Node-Tests bestanden (3 übersprungen). Native Plattformen, Gesamtprüfung, allgemeine Spielinstallation und produktive Automatisierung bleiben offen.

GHCR `2.1.0` und Commit-Tag identisch: `sha256:99e0f476fb043b23510abc574878f6c9101805dd173f78c07eb961ea1a743c33`. Beide veröffentlichten Images im Wechsel geprüft. `SH_RELAY_FIXTURE=1 SH_UPGRADE_20=1 node scripts/check-platforms.mjs` fügt einen isolierten Testdatensatz während des Stillstands ein. HTTPS und SSE: zwei Zuordnungen an verschiedenen UDP-Ports gespeichert, nach Neustart wieder gelesen und eine einzeln entfernt. Kein Tunnel eingerichtet. Unraid-XML, manuelle Werte und CasaOS-Compose mit veröffentlichtem 2.1-Image unter Docker Desktop geprüft.

## Frühere Prüfungen zu 2.0

**G23 läuft.** Isolierte 2.0-Installation mit eigenem TLS-Zertifikat, privaten Daten- und Schlüsselvolumes und lokalem Docker-Socket. Docker Desktop: `scripts/check-platforms.mjs` prüft Konto, lokalen TCP-Testdienst, Erhalt von Zertifikat und Entwurf nach Neuerstellung, Portkonflikt, fehlende und schreibgeschützte Mounts. Zwei Einzelmessungen ohne Spielserver: 8,18 und 22,63 MiB RAM nach Start, Image 28.196.155 Bytes. Kein Spiel heruntergeladen.

Weitere G23-Prüfungen vom 01.01.2027:

- T23.1: open.mp 1.6.7.3218 (32.109.734 Byte, Prüfsumme geprüft) auf Docker Desktop ohne externe Ports. Nach dem ersten Inventartest wurde ein zweiter Testserver vom Eigentümer im HTTPS-Katalog erstellt und gestartet. Der Prüfstand bereitet das Image und das Volume vor. UDP vor und nach Neustart sowie nach Neuerstellung des Panels geprüft. Keine direkte Datenbankbefüllung im zweiten Durchlauf. Allgemeine Spieleinstallation und echter Spielerbeitritt bleiben offen.
- T23.2: Veröffentlichtes 1.25.0 mit neuem Konto ohne Produktivdaten gestartet. Offline-Kopie auf 2.0 umgestellt und bytegleich zurückgekehrt. Erneut migriert, 2.0-Anmeldung geprüft, automatische Rückkehr nach Schreibzugriff blockiert. Anmeldung am unveränderten Original erfolgreich. XML-Download, manuelles Unraid-Formular und CasaOS-Compose getrennt ausgelesen; Laufzeit mit Ersatzvolumes, isoliertem Netz, HTTPS und Neustart geprüft.
- T23.3: Ersetzte Daten- oder Schlüsselvolumes führen zum Abbruch. Debian 12.15 mit simulierter Docker-CLI, acht Installer-Fälle. Go-Build mit Race und Vet sowie 305 Node-Tests bestanden, drei übersprungen.

T23.4: Fünf lokale Seiten in Chrome auf Deutsch und Englisch bei 320/390/768/1440 CSS-Pixeln. Navigation per Tastatur, Netzwerkwege, Dialoge, alle sechs Installationswege, Animationen und reduzierte Bewegung geprüft. Ausgewählte axe-Regeln einschließlich Kontrast: keine gemeldeten Verstöße. Lokale Ladeereignisse 13–128 ms, kein öffentlicher Leistungstest. Quellarchiv `3946505` vollständig abgerufen (HTTP 200, 4.384.640 Bytes). Die Website und README beziehen das Inventar aus dem gleichen Generator.

G23: native Plattformen und persönliche Abnahme offen. Spieltests nur unter 10 GB. GitHub und GHCR 2.0.0 wurden veröffentlicht. Keine Produktivmigration.

V2-Durchsicht nach 2.0.0: Die API gab höchstens eine Adresse aus. Jetzt werden gespeicherte Spiel-, Abfrage- und Sprachports sowie passende `relayAddresses` nur mit Netzwerkrecht ausgegeben. Ohne gespeicherte Portbindungen dienen Pflichtports des Spielprofils als Orientierung. Kein Live-Abgleich mit playit.gg. Katalogentwürfe, isolierter Testserver und Bereinigungsvorschau bleiben getrennt von allgemeiner Installation, automatischen Sicherungen und Updates. Unraid bindet die private Standardroute; ein IP-Wechsel erfordert unverändert eine Zertifikatsprüfung.

Prüfungen: Docker-Neuinstallation mit lokalem Build, Go-Race und Vet, Rechtewechsel, SSE, TypeScript, npm audit, 305 Node-Tests (3 übersprungen), Chrome DE/EN 320–1440. Mehrere Ports und Tunneladressen per Datenbanktest und Browser-Testantworten geprüft. Kein neuer Release.

## Etappe 22

**G22 im isolierten Docker-Prüfstand bestanden.** Vor Etappe 23 Freigabe abwarten. Zwei getrennte Agenten mit eigenen Identitäten, Datenträgern und Netzwerkumgebungen auf einer Docker-Desktop-Engine. Zwei physische Rechner mit unabhängigen Engines bleiben für die persönliche Abnahme offen.

- T22.1: Zwei Ziele namens Hafen mit Port 25565. Lokale TCP-Dienste und anschließend zwei echte Docker-Zielcontainer über den Go-Agenten gestartet und getrennt gestoppt. Keine veröffentlichten Ports. Chrome über HTTPS: Kopplung, 320 px und Widerruf geprüft.
- T22.2: Verbindung nach lokaler Aktion vor der Quittung abgebrochen, keine zweite Ausführung. Wartender Auftrag nach Rechteentzug verworfen. Umzug mit Testdateien, simuliertem Ausfall nach erster Datei, Fortsetzung, Startschutz, Vergleich, Wechsel, Rückkehr und Ablehnung abweichender Daten geprüft.
- T22.3: Widerruf im laufenden Prüfstand, falsche Identität, wiederverwendeter Code und Zertifikatsablauf mit vorgestellter Prüfuhr. Die lokalen Dienste liefen weiter.
- Docker-Build mit Go-Race-Tests, vet, TypeScript, Client, Vorlagen, Browser und 305 Node-Tests bestanden, drei übersprungen. Der Umzug ist eine Backendfunktion für vorab geprüfte Speicherorte. Eine Übertragung zwischen beliebigen Rechnern über das Panel bleibt offen.

## Etappe 21

**G21 im isolierten Prüfstand bestanden.** Vor Etappe 22 Freigabe abwarten. Zehn Diagnosecodes, Hilfen auf Deutsch und Englisch, Abbruch der Wiederverbindung, Schutz vor wiederholten Starts und lokaler JSON-Export.

- T21.1: Tatsächlich belegter TCP-Port im isolierten Netz; vollständige TCP/UDP-Alternative per Bind-Test geprüft, keine Reservierung. HTTPS-Vorschau mit Docker-Inventar, Rechte- und CSRF-Prüfung. Hostbelegung außerhalb von Docker bleibt vor einer Änderung separat zu prüfen.
- T21.2: Fünf Docker-Testcontainer mit kontrolliertem Exit und simulierten Meldungen zu Port, Netzwerk, Heap, Konfiguration und Welt. Chrome über HTTPS zeigte die erwarteten Hinweise; kein Wiederanlauf. Docker-OOM-Kennzeichen und Exit 137 getrennt im Go-Test geprüft. Kein realer Speichermangel ausgelöst, keine Welt beschädigt.
- T21.3: Zehn Downloads pro Sprache in Chrome und fünf HTTPS-Downloads auf Testmarker geprüft. Abbruch und Ausschöpfen der drei Wiederverbindungsversuche geprüft. Docker-Race-Build, vet, TypeScript, Client, Vorlagen, Browser und 305 Node-Tests bestanden, drei übersprungen.

## Etappe 20

**G20 im isolierten Prüfstand bestanden.** Freigabe vor Etappe 21 abwarten. Der lokale Testserver beantwortet die Java-Statusabfrage innerhalb des Panels. Eine spielbare Welt und eine persönliche Einsteigerprüfung bleiben offen.

- Chrome über HTTPS mit lokalem Testzertifikat: frischer privater Datenordner, deutsches Kontoformular bei 320 px, Browser geschlossen, Panel neu gestartet, englische Anmeldung, Fortsetzung, alle fünf Modi mit beiden simulierten Browser-Netzwerkzuständen und Wechsel zum Katalog. Reale externe Dienste wurden nicht verbunden.
- Go mit abgeschaltetem Netzwerk: Ablauf, konkurrierende Kontoanlage, Wiederaufnahme, Docker-Blocker, lokale Statusverbindung, bestehendes Adminprofil und erneute Einrichtung. Docker-Build mit Race-Tests und vet, Client, TypeScript, Vorlagen und Chrome-Regression bestanden. 305 Node-Tests bestanden, drei übersprungen.
- Website-Rebranding für Etappe 23 eingeplant. Die veröffentlichte Website bleibt bis zur gesonderten Freigabe unverändert.

## Etappe 19

**G19 im isolierten Frontend-Prüfstand bestanden.** Die veröffentlichte Oberfläche 1.25.0 bleibt unverändert. Seitenzuordnung und Einschränkungen siehe DECISIONS.md.

- React mit generiertem v2-Client: Home bei leerem Inventar, sonst Meine Server. Katalog, Datenbanken, Software, Tresor, System und Patch Notes. 40 Registereinträge plus Hinweis auf Dune. Dune und Space Engineers werden nur als Information angezeigt.
- Chrome DE/EN: 320, 390, 768, 1024 und 1440 Pixel bei einfacher und doppelter Skalierung (CDP mit halbierter CSS-Breite und doppeltem Pixelfaktor). Navigation beim ersten und letzten Server, Reload, Dialog, Suche, IME-Ereignis, Favoriten, Verlauf, Filter, Scrollpfeil und Passwortgenerator. Layouttests mit Testantworten, keine physische Mobilgeräteabnahme.
- HTTPS mit Docker: Entwurf gespeichert und nach Panelneustart wieder geöffnet. Passwort weder in der Anfrage noch im wiederhergestellten Eingabefeld. 40 Entwürfe mit 54 Geheimnisfeldern über die API nach erneutem Öffnen der Datenbank geprüft. Rollen, Widerruf, Live-Daten und Bereinigungsvorschau erneut geprüft.
- Docker-Build mit Go-Race-Tests, vet und Formatprüfung, TypeScript, Client, Vorlagen und 305 Node-Tests bestanden, drei übersprungen.
- Die Oberfläche bereitet Installationen vor. Produktive Installations-, Netzwerk- und Resetaktionen sowie vollständige Verwaltungsadapter bleiben offen. Keine Lizenzannahme, Veröffentlichung oder Produktivmigration.

## Etappe 18

**G18 im isolierten Prüfstand bestanden.** Schema 9 und HTTPS erforderlich. Keine automatische Produktivmigration.

- Rollen: Eigentümer, Admin, Serververwalter, Moderator, Beobachter, bisheriger Operator und eigene Rollen. 455 direkte API-Prüfungen (7 Rollen × 5 Zielkombinationen × 12 Aktionen und eine unbekannte Aktion), ergänzt um eine gültige entfernte Zuordnung und negative Gegenproben. Geprüft wurde die Autorisierung. Die Prüfung startet keine Spielaktionen.
- Einladungen: einmalige Annahme, Ablauf, erneute Verwendung und Kontenanmeldung geprüft. Eigene Rollen, Sitzungsübersicht, Widerruf, Auditlog sowie Schutz vor Löschung und Herabstufung des letzten Eigentümers.
- T18.2: Wartender gerätegebundener Auftrag nach Widerruf abgebrochen. Rollenwechsel, Neuzuordnung und Kontolöschung entziehen Sitzungen. Chrome über HTTPS: eigener Rollenname, Einladung, abgelehnte Wiederverwendung, eingeschränkte Sicht des zweiten Benutzers und Widerruf bei laufendem Stream.
- Docker-Build mit Go-Race-Tests, vet und Formatprüfung, OpenAPI-Client, TypeScript, Vorlagen und Chrome DE/EN geprüft. Node: 305 bestanden, drei übersprungen.
- Grenzen: Die Oberfläche weist einen lokalen Server je neuer Zuordnung zu. Entfernte Hosts wurden mit SQLite-Testdaten geprüft. Die produktive Anbindung weiterer Spielaktionen und die persönliche Abnahme bleiben ausstehend.

## Etappe 17

**G17 im isolierten Prüfstand bestanden.** Produktive Updateanbieter, Selbstupdate und automatische Bereinigung sind nicht aktiviert. Die HTTPS-Vorschau ist für Eigentümer mit Schema 8 verfügbar.

- T17.1: Vier getrennte Updatearten, jeweils Fehler vor und nach der SQLite-Änderung, fehlgeschlagene Funktionsprüfung und Erfolg. Ein eigener Testprozess liest Schema und Weltkennung. Zusätzlich echter Panelwechsel 8d2453c → G17 → 8d2453c mit getrennten Datenkopien, HTTPS-Anmeldung und Inventar in Chrome.
- T17.2: Zwei Docker-Container, davon einer gestoppt. Image bei zwei und einer Referenz geschützt, nach der letzten entfernt. Letzter Test: 244.089.628 B gesamt, 244.070.661 B geteilt, rechnerisch 18.967 B exklusiv. Keine Messung des tatsächlich freigewordenen Dateisystemplatzes.
- T17.3: 20 simulierte Build- und 20 Installationsreste, Schutz von Fremdimages, Fristen und Rückkehrimages. Installationsabbruch bei Download, Entpacken und Start mit Prüfdatei im Fremdverzeichnis. Keine globale Bereinigung.
- T14.13–14: vorhandene Nachweise aus `tests/g14-matrix.json` und G16 verwendet. Neun echte Versionswechsel, vier Prüfungen mit gleichem Build (Bedrock Release/Preview, Core Keeper und Valheim); 13 Rückkehrprüfungen. Keine neuen Spielinstallationen in G17. Die vier abweichenden Builds bleiben Teil der persönlichen Restabnahme.
- Go-Formatierung, vet, Race-Tests, Runtime-Build, Docker-Livetest, TypeScript, OpenAPI-Client, Vorlagen und Chrome DE/EN 320/1366 geprüft. Node: 305 bestanden, drei übersprungen.

## Etappe 16

**G16 im isolierten Prüfstand bestanden.** Die Go-Bausteine für Sicherungen, Tagesplanung und Wiederherstellung sind noch nicht im laufenden Panel aktiviert. Keine automatische Migration vorhandener Generationen.

- Geprüft: Getrennte Archive für SQLite-Testdaten und Schlüssel, Integritätsprüfung nach Wiederherstellung, 13 synthetische Dateistrukturen nach G14, beschädigte Archive, simulierte Platznot, entfernter Zielpfad, Zeitumstellung in Berlin, private Kopie und Rückkehr nach erneutem Öffnen der Queue. Docker-Build mit go vet und Race-Tests, TypeScript und 305 Node-Tests bestanden, drei übersprungen.
- Docker: TestEngineLive mit kontrolliertem Stopp und Wiederanlauf bestanden. Private Portzuordnung und Austausch in SQLite mit simuliertem Containeradapter. NAS-Ausfall über entfernten Zielpfad simuliert.
- T14.12 wiederholt: 13 echte Spielvarianten, verschlüsseltes Archiv ausgewählter persistenter Daten, Wiederherstellung in leerer Kopie, Dateivergleich und erneuter Spielstart. Keine externe Clientprüfung.
- Java Vanilla und Fabric 26.4 → 26.4.1, Paper 26.2 → 26.3 #278. Fabric- und Paper-Erweiterung aktiv. Bedrock Release 1.26.71.1 und Preview 1.27.0.22 mit Verhaltenspaket, offline.
- Terraria 1.4.6.1 → 1.4.6.2, tModLoader 2026.10.3.0 → 2026.10.3.1 und TShock 6.1.0 → 6.2.1: Welt Hafen14 und Seed 147258369. Factorio Stable und Experimental jeweils 2.1.27 → 2.1.28, gleicher Seed über RCON bestätigt.
- open.mp 1.5.8.3079 → 1.6.7.3218: Konfiguration, Skriptmarker und UDP-Antwort. Core Keeper 27381648 und Valheim 27032955: anonyme Installation, Wiederherstellung und zweite Speicherung nach erneutem Start.

## Etappe 15

**G15 im isolierten Prüfstand bestanden.** Entwicklung auf v2, main und GHCR latest bleiben bei 56771ce, legacy bei 7272a7d. GitHub-Release v1.25.0: e16719d.

- A15.1: Karten mit Cover, Docker-Zustand, Spielantwort, Spielern, Version, CPU/RAM, Volume-Größe, Netzwerk, Sicherung und Updatehinweisen. Fehlende Daten bleiben unbekannt.
- A15.2: 11 rollen- und datenabhängige Detailansichten. Lesender Zugriff, gefilterte Konsolenereignisse, Datei- und Mod-Verzeichnishinweise. Keine freien Befehle oder Dateiinhalte.
- A15.3: HTTPS-Login, OpenAPI-Client, SSE, erneute Rechteprüfung pro Sendung, begrenzter Verlauf, Rückkehr aus inaktiven Tabs. Software und unabhängige Datenbanken als Inventareinträge geprüft.

## Tests

- Dockerfile.v2: Formatierung, go vet, Race-Tests mit isolierter SQLite-Migration und Runtime-Build. TestEngineLive mit Docker: Eigentum, RAM und externer Stopp.
- T15.1: 100.000 Logereignisse, begrenzter Auszug mit Auslassungshinweis, langsamer Testschreiber, Stream-Limit und Widerruf geprüft.
- T15.2: Chrome gegen HTTPS-Testcontainer, echte CPU/RAM- und Volume-Messung, Java-Statusdienst mit zwei simulierten Spielern, 10.000 Testzeilen, inaktiver Tab, externer Docker-Stopp, Aktualisierung und Logout.
- T15.3: Rollenwechsel und Sitzungswiderruf in TLS-Tests. Browser DE/EN 320/1366 mit Testantworten. TypeScript, Vorlagen und 305 Node-Tests bestanden, drei übersprungen.

## Grenzen

Die Go-Ansicht braucht eine aktivierte Testgeneration und TLS (DECISIONS.md). Keine Produktivmigration oder Veröffentlichung. Die Spielabfrage setzt eine erreichbare Java-Bridge voraus; andere Spiele können nur Docker-Daten liefern. Keine echte Clientabnahme. G14: 150 live, 24 teilweise, 26 zurückgestellt, 2 blockiert und 6 nicht anwendbar (tests/g14-matrix.json). Persönliche Restprüfung bleibt offen.
Linux-Schnellstart (Website `install.sh`): Debian-Container mit Docker Desktop, echtem Build, TLS-Pinning und verdeckter Codeausgabe geprüft. Die HTTPS-Probe wurde im Test über die Container-IP geroutet, Windows-Loopback separat geprüft. Wiederholung bei vorhandenen Volumes verweigert. Native Linux-, VPS- und CasaOS-LAN-Tests offen.

Linux-Vorbereitung: Debian 12 im isolierten Container installierte Docker CE und Buildx aus der Docker-Paketquelle. Dienststart mangels systemd nicht möglich; die Vorbereitung prüft jetzt vor einer Neuinstallation auf systemd. Bestehende Engine mit simulierter Paketinstallation geprüft. Chrome DE/EN und NAS-Prüfstand bestanden.

01.01.2027 · v2.0.0 für getrennte Neuinstallationen. Unraid-XML und manuelle Werte erzeugen die HTTPS-Adresse aus der privaten Standardroute. Docker Desktop mit isolierter Bridge als Ersatznetz: HTTPS-Setup, UID 1000 und Zertifikat nach Neustart geprüft. Kein echter Unraid-Host. 305 Node-Tests bestanden, drei übersprungen; Go-Race, Vet, TypeScript, Chrome DE/EN, Compose-Neuinstallation und CasaOS-Prüfstand bestanden. G24, native Geräte und vollständige Spielinstallation offen. `latest` bleibt zum Schutz bestehender Installationen auf 1.x.

## Spielverwaltung 2.2.1

Der Katalog erstellt Server ohne gespeicherten Entwurf. „Entwürfe / Drafts · Beta“ steht getrennt unter Patch Notes. Die lokalen Adapter laufen im Panel-Container. Einschränkungen und Speicherorte siehe DECISIONS.md.

Live auf Docker Desktop mit isolierten Daten- und Schlüsselvolumes: `SH_TEST_IMAGE=spielhafen-v2:ci SH_GAMES=live SH_VERSIONS=1 node scripts/check-platforms.mjs`. Frische HTTPS-Einrichtung, Minecraft-Versionsliste und Lizenzprüfung ohne Annahme; open.mp 1.6.7.3218 über den Katalog installiert, lokale Bindung, Dateiliste, Konfiguration mit Zurückweisung eines alten Hashes, RAM-/CPU-Änderung, einmaligen Zeitplan angelegt und entfernt, Sicherung und Wiederherstellung mit zusätzlicher Sicherung, Start/Neustart/Stopp und erneute Anzeige nach Neuerstellung des Panels. Der Zeitplan wurde nicht ausgeführt. Entwurf und Zertifikat blieben erhalten.

TypeScript, OpenAPI-Generator, Docker-Build mit Go Race/Vet, Diagnosemodi und Chrome DE/EN 320–1440 bestanden. Node: 307 bestanden, 3 übersprungen. `scripts/check-web-update.py` prüft den Hostablauf mit simuliertem Docker, CasaOS und Release. Keine native systemd-/CasaOS-Abnahme und kein öffentliches Update.

Offen: gemeinsame Inventar- und Rollenverwaltung, vollständige Übernahme der 1.25.0-Abläufe (insbesondere BF3-Hostdateien für Venice Unleashed, Mod-Uploads, wiederkehrende Zeitpläne und Tunnel), Prüfung weiterer Spiele, Spielerbeitritte, Spielupdates und echte Hostupdates.
