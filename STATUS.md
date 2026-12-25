# Arbeitsstand, Version 0.23.1, 25.12.2026

Katalogkarten heißen einheitlich „Weiter →“ (statt „Öffnen →“ / „FiveM verwalten →“). Tests: 94 bestanden.

## Bisher

Fünf tokenfreie Spiele integriert: **Minecraft Bedrock** (Release/Preview über offizielle Mojang-API, Ubuntu-Image, 53 Properties-Optionen), **Factorio** (Stable/Experimental, Headless-Download, 3 JSON-Editoren, Welt-Erstellung), **Windrose** (offizielles Linux-Image, TCP+UDP 7777, Direct-Connection-Konfiguration), **V Rising** (SteamCMD 1829350, Wine, Host-/Game-Settings, UDP 9876/9877, optional RCON) und **Sons of the Forest** (SteamCMD 2465200, Wine, `dedicatedserver.cfg` inkl. Custom-Settings, UDP 8766–8768). Neue generische Direct-Adapter (`bedrock`, `factorio`, `windrose`) mit gemeinsamen API-Routen und Setup-Seiten; `number`-Konfigurationstyp ergänzt; V Rising/Sons über bestehenden SteamCMD-/Wine-Unterbau.

Geprüft: 94 Tests, `npm run templates`, Typprüfung, Webbundle; Docker-Images aller fünf neuen Spiele gebaut; Windrose im Modul-Livetest gestartet (Welt geladen, Config mit Direct-Connection 7777 erzeugt, gestoppt, gelöscht); temporärer Panel-API-Test für GET/prepare/decline aller fünf Spiele bestanden. Offen: echte Downloads/Starts/Clienttests für Bedrock, Factorio, V Rising und Sons of the Forest (EULA-/Großdownload-Tests). Space Engineers und ARK: Survival Ascended bleiben trotz fehlendem Token wegen Wine+.NET-4.8 bzw. fehlendem offiziellen Linux/Proton und extremem Ressourcenbedarf zurückgestellt.

## Bisher

„Meine Server“ nutzt jetzt passende Spiel-Icons aus `/brands/` statt Initialen: alle SteamCMD-Titel, Terraria, Battlefield 3/VU, FiveM, open.mp, Enshrouded, CS2 sowie Minecraft nach Serverart (Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge); Initialen bleiben nur als Fallback für unbekannte Spiele. Tests: 88 bestanden.

## Bisher

Fallschnee im Weihnachtstheme auf sichtbare animierte Schneeflocken über die gesamte Seite umgestellt (36 Flocken, unterschiedliche Größe/Geschwindigkeit/Drift, `christmas.tsx` + `christmas.css`). Ursache für unsichtbaren Schnee gefunden: Das System meldet `prefers-reduced-motion: reduce`; die Ausblendung wurde entfernt, damit Flocken und Schneemann-Animationen auch dort laufen. Tests: 88 bestanden.

## Bisher

Temporäres Weihnachtstheme ergänzt (`christmas.css` + `christmas.tsx`, Aktivierung in `main.tsx` bis 31.12.2026 23:59:59): warme Farben, Lichterkette, Schneefall, Weihnachtsbaum im Kopfbereich sowie kleiner Schneemann unten links mit Schaufelanimation und durchgehender Schneedecke am unteren Rand. Entfernen: Imports/Dateien und die markierten Zeilen in `main.tsx` löschen; danach läuft es automatisch aus. Tests: 88 bestanden.

Docker-Wartung ergänzt: Auf der Startseite entfernt „Docker aufräumen“ ungenutzte eigene Spiel-Images (`spielhafen-*` außer Panel) und Build-Cache; Basis-Images, Container und Volumes bleiben unangetastet. Beim Löschen eines Servers wird das zugehörige Spiel-Image entfernt, wenn kein Container es mehr nutzt; täglich laufen zusätzlich dangling-Prune, Build-Cache-Prune (älter als 7 Tage) und das Entfernen verwaister eigener Spiel-Images (älter als 7 Tage). Einmalig aufgeräumt: 4 ungenutzte Spiel-Images (VU, Terraria, Valheim, FiveM Legacy) und Build-Cache entfernt, zusammen über 9 GB freigegeben; vorhandene Server-Container und Volumes unverändert. Tests: 88 bestanden.

## Bisher

Terraria integriert (offizielles Paket von terraria.org, Version 1.4.6.2): Docker-Image mit Linux-Laufzeit, `serverconfig.txt`-Editor mit allen 37 dokumentierten Optionen (0/1-Booleans, Seed-Optionen, Journey-Rechte), Dateimanager, Backups und Logs. Kein API-Key/Token nötig. Live in Docker geprüft: Download, Installation, Weltgenerierung, „Listening on port 7777“, Stoppen mit „Saving before exit…“ und Löschen. Echter Clientbeitritt bleibt offen.

Battlefield 3 · Venice Unleashed ist experimentell integriert: BF3-Spielordner wird über Host-Ordnerauswahl (nur Ordner mit `bf3.exe`) schreibgeschützt eingebunden, `server.key` und EA-Token liegen verschlüsselt im Tresor, EA-Nutzungsvereinbarung wird mit Hash geprüft. Offizielles VU-Paket wird beim ersten Bedarf in ein Wine-Image gebaut; `Admin/Startup.txt` (alle dokumentierten `vars.*`/`vu.*`-Optionen) und `panel/vu.conf` sind editierbar, Ports 25200/UDP, 7948/UDP (+1) und 47200/TCP (+2). Docker-Image-Bau, Init-Konfiguration und Secret-Übergabe an den Container wurden geprüft; echte EA-Aktivierung, VU-Anmeldung und Clientbeitritt stehen als Live-Test aus (Nutzer testet BF3). Host-Ordnerauswahl benötigt Host-Sichtbarkeit des Panels; Container-Deployment muss den Ordner entsprechend bereitstellen.

Zusätzlich behoben: „Meine Server“ verschachtelte die Promise-Ergebnisse der SteamCMD-Titel falsch und zeigte nur einen Teil der Spiele. Jetzt werden alle SteamCMD-, Terraria-, VU-, Enshrouded- und CS2-Server vollständig aufgelistet. Mit temporärem PanelAPI-Livetest geprüft: Terraria-Installation, laufende Konfiguration lesbar/gesperrt, Konfiguration schreiben, Dateien, Backup erstellen/löschen, Start/Stopp/Löschen; VU-Vorbereitung, Host-Ordner-Auswahl, Key-/Token-Speicherung und Verwerfen.

Bestanden: `npm run check`, `npm run templates`, `npm test` (88), Webbundle-Build; Panel neu gestartet.

Löschcode-Regel verfeinert: Code ist der normalisierte Slug des Servernamens (`Mein FiveM-Server` → `mein-fivem-server`, `Valheim` → `valheim`), niemals Typ oder Port. Ports werden nicht mehr automatisch an Servernamen in „Meine Server“ angehängt; Port bleibt separat in Adresse/Fakten. Regel in AGENTS.md und STYLEGUIDE.md aktualisiert.

Minecraft-Einrichtung ist eine vollwertige Seite (kein Dialog): Setup-Guide, Meta-Chips, EULA-Schritt, Konfigurationskarte und optionaler Modpack-Overlay-Bereich; nach Installation automatische Navigation zu „Meine Server“. Forge/NeoForge-Overlay heißt jetzt klar „Optional: Modpack-Auswahl“ und ist auch nachträglich im Mods-Tab bestehender Server verfügbar (Upload bis 512 MiB, automatisches Backup, Ersetzen/Entfernen). Overlay-Apply auf Erstinstallation setzt bei fehlendem Pack-Baseline auch vorhandene Configs korrekt. Live-Docker-Test steht aus.

Serversteuerung für alle neuen Steam-Titel korrigiert: Start/Stopp/Löschen laufen über `/api/game/:id`. Fehlerberichte enthalten nun Detail, Anfragepfad und HTTP-Status. Adress-Kopieren zeigt einen Haken und bestätigt per Toast unten rechts; Clipboard-Fallback für nicht sichere Kontexte ergänzt. Typprüfung, 69 Tests, Bundle-Build und Browser-Ladeprüfung bestanden; Panel neu gestartet.

UI-Politur abgeschlossen: Einrichtungsassistenten nutzen ein gemeinsames Zwei-Spalten-Eingaberaster. Auf Desktop steht der Aktionsbutton rechts neben den zwei Feldern und bündig auf deren Unterkante; auf schmalen Bildschirmen rutscht er zentriert darunter. Der Tresor nutzt dieselbe Aktionszeile. Regeln stehen in `STYLEGUIDE.md`. CSS/JS werden mit der Panel-Version als Cache-Buster geladen; der Panel-Server wurde neu gestartet. Letzter Commit: `2d3fb13`.

CS:GO Legacy ist als dreizehnter gemeinsamer SteamCMD-Titel experimentell hinzugekommen. App 740, UDP 27015, eigener Konfigurationseditor und Steam-GSLT im Tresor; der Token wird nur über temporäre, geschützte Containerdateien beim Start an den Server übergeben. Das freigegebene Profil richtet sich auf die Legacy-Clientvariante; der eingefrorene Server und die Client-/Token-Kombination müssen noch live getestet werden.

Der gemeinsame keylose SteamCMD-/Linux-Unterbau umfasst zwölf Token-freie Titel plus CS:GO Legacy mit GSLT: Palworld, Valheim, Satisfactory, Project Zomboid, 7 Days to Die, Unturned, Core Keeper, Soulmask, Rust, ARK: Survival Evolved, Conan Exiles und Arma Reforger. Jeder Titel besitzt eine validierte Vorlage, ein eigenes Start-/Installationsskript, eine Katalogseite und dieselbe Verwaltung wie die bisherigen Spiele: Start/Stopp, Portwechsel mit mehreren Offset-Ports, lokaler/LAN-Zugriff, vollständige Backups mit Wiederherstellung/Export sowie Dateibrowser und Logs in „Meine Server“. Freigegebene Konfigurationseditoren gibt es zusätzlich für Palworld, Valheim und Project Zomboid.

Die offiziellen SteamCMD-App-IDs, Ports und Startwege wurden am 24.12.2026 anhand der Hersteller- bzw. Community-Dokumentation geprüft. Ports mit Offset werden gemeinsam reserviert und geprüft. Valve- und Spiel-Lizenzen müssen weiterhin ausdrücklich bestätigt werden; es werden keine API-Keys oder Tokens erfunden. Unturned ist ohne Token direkt per IP spielbar, erscheint aber ohne GSLT nicht in der öffentlichen Liste. Rust/ARK/Conan/Arma starten mit Standardname und ohne vorkonfigurierte Admin-/Passwort-Geheimnisse.

Wichtig: Die zwölf neuen Integrationen sind statisch, durch Typprüfung, Vorlagenprüfung, Tests und Bundle-Build geprüft. Ein echter Docker-Download und Clientbeitritt wurde in diesem Lauf nicht ausgeführt und bleibt je Spiel als Abnahme offen. Die vorhandenen Integrationen (Minecraft Java, CS2, Enshrouded, open.mp, FiveM) bleiben unverändert.

Noch nicht integriert: Minecraft Bedrock, Factorio, Terraria, V Rising, Sons of the Forest, ARK: Survival Ascended, Windrose, Space Engineers, Hytale, Garry’s Mod, Don’t Starve Together, DayZ, Arma 3 und Battlefield 3/Venice Unleashed. Davon benötigen einige persönliche Tokens/Konten oder Steam-Login; die übrigen wurden wegen abweichendem Betriebssystem (Wine/Windows), eigenem Downloadweg oder fehlender abschließender Prüfung bewusst zurückgestellt.

Bestanden: `npm run check`, `npm run templates`, `npm test` (69), Webbundle-Build.
