# Arbeitsstand 1.24.0 – 30.12.2026

Navigation und Katalog: Bei vorhandenen lokalen Spielservern direkt „Meine Server“ öffnen. Tastatursuche und Scrollpfeile sind auf den Katalog beschränkt.

Etappe 10 pausiert. Etappen 11 und 12 warten. Am 30.12. auf Nutzerwunsch alle langen Downloads gestoppt. Keine automatische Fortsetzung.

- Installiert, konfiguriert und zweimal ohne Netzwerk mit mindestens einem internen UDP-Socket gestartet: Valheim, Core Keeper, Unturned, Palworld, V Rising und ARK: Survival Ascended. Keine Clientbeitritte nachgewiesen.
- Installiert und konfiguriert: Don't Starve Together und Garry's Mod (Token fehlen). Project Zomboid und 7 Days to Die beendeten sich offline. Rust und Sons of the Forest ohne bestätigten Spielport im Testzeitraum.
- Satisfactory: Exit 42, Dateiprüfung erweitert, erneuter Download offen. ARK SE: SteamCMD Exit 8. Abgebrochen: Arma Reforger, Conan Exiles und CS2. Noch ausstehend: Soulmask, Space Engineers (vorbereitete Instanz erforderlich), CoD BO3, TF2 und CS:GO Legacy.
- Später pro Spiel einzeln mit `scripts/check-steam-live.mjs` fortsetzen. Herstellerabgleich, Wirksamkeit der Einstellungen und verbleibende Fehler vor Abschluss von Etappe 10 prüfen.

Palworld: Referenz https://docs.palworldgame.com/settings-and-operation/configuration/ für zusätzliche Optionen und Abhängigkeiten. Chrome DE/EN je 54 Zugangsfelder, 266 Formularlayouts. Projekt-Zomboid-Startpasswort über festen Leseweg, keine freie Pfadauswahl.

## Vorheriger Stand 1.23.11

Reihenfolge: Etappen 1–9 abgeschlossen. Etappe 10 in Arbeit. Etappen 11 und 12 warten auf den Abschluss der vorherigen Etappe. Frühere Einzeltests bleiben als Nachweise erhalten.

Etappe 10: INI-Abschnitte, Rückleseprüfung, ARK SE, Valheim und Soulmask überarbeitet. Steam-Livetests erst nach persönlicher Freigabe. Vollständiger Herstellerabgleich und Nachweis der tatsächlichen Spielwirkung pro Variante stehen aus.

## Vorheriger Stand 1.23.10

Etappe 12 offen. Windrose mit offizieller Linux-Version ohne Netzwerk gestartet. TCP- und UDP-Sockets auf 7777 im Container, gespeicherte Daten, gleiche WorldIslandId nach Neustart, Passwortschalter ein/aus und sechs Plätze in der Konfiguration bestätigt. Einladungscode nur über gesonderten Zugriff ausgelesen. Im Offlinebetrieb Meldungen zu LogNet, LogStreaming und LogStringTable. Kein Clientbeitritt oder externer Zugriff geprüft. Chrome DE/EN: je 53 Zugangsfelder und 266 Formularlayouts. Nächste Schritte: Steam-Spiele nach Lizenzfreigabe.

## Vorheriger Stand 1.23.9

Etappe 12 offen. Factorio Stable und Experimental (beide 2.1.28) mit eigener Freigabe lokal installiert und neu gestartet. RCON bestätigt Seed 824633 und 17 Plätze. Passwort gesetzt und entfernt, Konfiguration und geschützte API-Ausgabe geprüft. Friedlicher Modus und Eisenerz-Ergiebigkeit in der Datei geprüft. Kein Clientbeitritt. Offline-Test mit lokalem Testarchiv für Update und Sichtbarkeit bestanden. Nächste Schritte: weitere lizenzpflichtige Spiele nach Freigabe und Clientprüfungen.

## Vorheriger Stand 1.23.8

Etappe 12 offen. Isolierte Minecraft-Tests mit einmaliger Zustimmung: Vanilla, Fabric, Quilt und Forge 26.4.1 sowie Paper, Purpur und NeoForge 26.3. Seed 824633 und Schwierigkeit „hard“ aus Weltdaten, 17 Plätze per Statusabfrage, lokaler Port, Stopp, Start und Neustart bestätigt.

Bedrock Release 1.26.71.1 und Preview 1.27.0.22: Erststart und Neustart, Seed und Schwierigkeit aus level.dat, Spielerlimit in server.properties, TCP/UDP-Bindung an Loopback geprüft. HTTP 404 auf / bestätigt nur einen antwortenden HTTP-Dienst. Keine UDP-Spielsitzung und kein Clientbeitritt belegt. Keine Änderung an alten Spielcontainern. Weitere Spiele benötigen eigene Lizenzfreigaben.

## Vorheriger Stand 1.23.7

Minecraft Paper 26.3 Build 278: isolierter, ausdrücklich freigegebener Testserver mit `node scripts/integration.ts` lokal gestartet. Entwurf nach Prozessneustart, EULA-Revisionsprüfung, Statusabfrage, Stopp, Start und Neustart bestanden. Container und Volume entfernt. Seed, Schwierigkeit und Spielerlimit im Auftrag übergeben, Wirkung in der Welt nicht ausgelesen. Kein Clientbeitritt. Keine dauerhafte Lizenzfreigabe.

`node scripts/openmp.ts`: isolierter API-Livetest mit GunGame, selbst kompiliertem AMX und ZIP. UDP bestätigt 17 Plätze und Passwortschutz für alle drei Starts. RCON und Beitrittspasswort in der Serverdatei geprüft. Ungültige Spielerlimits und AMX abgewiesen. TypeScript bestanden. Minecraft-Paper benötigt persönliche EULA-Zustimmung und Kontaktangabe.

Etappe 12 offen. Chrome mit isolierter Panel-API und Docker: TShock 6.1.0 → 6.2.1 und tModLoader 2026.10.3.0 → 2026.10.3.1 aktualisiert, Sicherung in den Serverdetails ausgewählt, wiederhergestellt und alte Versionsanzeige bestätigt. Aufruf: `node scripts/check-first-run.mjs --terraria-live --edition=tshock --upgrade` bzw. `--edition=tmodloader`. Einzelupdate ausgeführt; Sammelupdate nur auf Bedienbarkeit geprüft (tModLoader). Clientbeitritte, weitere Spiele und externe Infrastruktur bleiben offen.

## Vorheriger Stand 1.23.6

Etappe 12: Docker-Livetests TShock 6.1.0 → 6.2.1 und tModLoader 2026.10.3.0 → 2026.10.3.1 mit Sicherung, Versionswechsel, Neustart, Rückkehr und erneutem Start. Binärdatei und Welt-ID geprüft. TShock-Konflikt bei mitgelieferten Metadaten behoben. Tests nutzen die Docker-Adapter und Testdateien, keine echten Drittanbieter-Plugins oder Spielclients. Die neue Versionsanzeige nach manueller Wiederherstellung ist noch nicht im Browser geprüft.

## Vorheriger Stand 1.23.5

Etappe 12: TShock 6.2.1 und tModLoader 2026.10.3.1 mit erneutem Einspielen derselben Version und Neustart getestet. Welt-ID, Konfiguration, Plugin-/Mod-Testdatei und bei TShock SQLite-Datenbank erhalten. TShock über Chrome installiert, falsches Admin-Passwort abgewiesen, Code mit no-store und Zeitlimit geprüft. Keine verwertbare Prozentmeldung bei TShock. Kein Clientbeitritt, kein Versionssprung.

## Vorheriger Stand 1.23.4

Etappe 12: Terraria Vanilla über Chrome und isolierte Panel-API live geprüft. Ungültiges RAM-Limit vor Image-Build abgewiesen, Installation abgebrochen, Formular erhalten und erneut installiert. Seed, Größe, lokaler Port und Passwort im Auftrag geprüft, Passwort in der Serverdatei bestätigt. Weltfortschritt, TCP-Listener, Stopp und Löschen geprüft. Keine Spielclient-Anmeldung. Test: `node scripts/check-first-run.mjs --terraria-live`.

## Vorheriger Stand 1.23.3

Etappe 12: open.mp 1.6.7.3218 lokal mit 17 Plätzen gestartet. UDP meldet Passwortschutz bei GunGame, nach Wechsel auf Derby und anschließend offene Anmeldung nach Abschalten. Test: `node scripts/check-openmp-access.mjs`. Kein Clientbeitritt. Weitere Varianten und externe Netzwerkwege offen.

## Vorheriger Stand 1.23.2

Etappe 12, Teilabnahme: Terraria 1.4.6.2, tModLoader 2026.10.3.1 und TShock 6.2.1 real heruntergeladen und lokal gestartet. Weltname, Seed, Größe, Schwierigkeit und identische Welt-ID nach Neustart aus der Weltdatei geprüft. TCP-Listener im Container geprüft. Kein Clientbeitritt.

Chrome: 532 Layouts gemeinsamer Optionsfelder (38 Typen × 7 Breiten × DE/EN, Testdaten), 52 Zugangsfelder je Sprache, 70 Netzwerkansichten, 14 Steuerungsansichten. Docker: Migration und Rückkehr in vier Fällen; Direktzugriff unter Linux im Container. Herstellerabgleich, andere Live-Welten, externe Netzwerke und native NAS-Abnahme offen.

## Vorheriger Stand 1.23.1

Servererstellung: optionale Spielregeln standardmäßig eingeklappt. Name, Port, Zugang und Spielerlimits sichtbar. Lokales Panel inzwischen über Docker Compose mit eigenen Daten- und Schlüsselvolumes; diese bei Updates erhalten.

## Vorheriger Stand 1.23.0

Etappen 10/11: Weltoptionen und Abhängigkeiten, Factorio-Kartenerstellung, Zusammenfassung, Fortschritt, getrennte Statusangaben und Beitrittshinweise. Testskript scripts/check-factorio-start.sh verwendet einen Ersatzprozess ohne Spieldownload.

Offen: vollständiger Herstellerabgleich und Versionsvorgaben, echte Weltstarts, Installationsabbrüche und Clientbeitritte je Variante. Für den Minecraft-Livetest fehlen PAPER_CONTACT und TEST_EULA_REVISION. Keine Lizenzannahme oder Änderung der laufenden Installation.

## Vorheriger Stand 1.22.0

Etappe 10, Teilstand: Rücklesen nach dem Schreiben, Minecraft-Initialisierung, FiveM-Startreihenfolge, Palworld-RCON und Bedrock-Passcode. Chrome DE/EN: 52 Zugangsfelder. Docker: Enshrouded vor dem Start. Formatprüfungen mit Testdaten für 37 Spieltypen und Minecraft Java.

Offen: Herstellerabgleich pro Version, fehlende Optionen und Abhängigkeiten, Live-Weltgenerierung und Clientbeitritt. Keine Lizenzannahme, keine Änderung der laufenden Installation.

## Vorheriger Stand 1.21.0

Etappe 9: Einstellungsentwürfe per ausdrücklicher Speicheraktion in SQLite, getrennt von laufenden Installationsentwürfen. Spielpasswörter und Token werden nicht in den Einstellungsentwurf übernommen. Optionale Felder ausblenden und löschen, Pflichtzugänge validieren, Rollenpasswörter geschützt anzeigen.

Prüfungen: Chrome DE/EN für 51 Vorlagen-Zugangsfelder mit Testdaten. Terraria-Entwurf im isolierten Panel mit Neustart und Löschen. Isoliertes Docker-Volume mit Enshrouded-Konfiguration. Echte Beitritte, kostenpflichtige Installationen und die Wirksamkeit jeder Spieloption bleiben separat zu prüfen.

## Vorheriger Stand 1.20.0

Etappe 8: Willkommensseite ohne lokale Server, Live-Übersicht ab dem ersten lokalen Server. System → Netzwerk mit gemessenen Zuständen, separaten Dienstaktionen, Portübersicht und Schutz gegen Aussperren beim Profilwechsel. Die lokale Instanz auf Port 3000 lieferte bei der Kontrolle weiterhin 1.12.1. Kein Neustart.

Chrome mit isolierten Daten in DE/EN: Willkommensseite und Netzwerk bei sieben Breiten, Dienstansichten, Fehler und Wiederholung, Katalog und Wechsel zur Live-Übersicht mit simuliertem Serverbestand. Keine externen Konten oder Tunnel aktiviert.

## Vorheriger Stand 1.19.0

Etappe 7: Modusabhängige Systemprüfung, lokale Bereitschaft, offene Netzwerkwege und Fleet getrennt ausgewertet. Optionale VPN-Hostfreigabe und VPS-HTTPS, öffentliche Spieladressen manuell dokumentierbar. Der Pooltest benötigt einmal pro Speicherort und Prozess einen kurzlebigen, netzlosen Prüfcontainer für die Schreibrechte der Spiel-UID. Klassische Volumes werden erst am konkreten Server geprüft.

Abnahme: TypeScript, Vorlagen und Tests (243 bestanden, 3 übersprungen). Isolierte Chrome-Durchläufe DE/EN einschließlich der Prüfseiten aller fünf Modi. Externe Anbieter, echte Portweiterleitungen und Kopplung über getrennte Standorte bleiben ungeprüft. Keine produktiven Dienste geändert.

## Vorheriger Stand 1.18.0

Etappe 6: Konto → Modus → Einrichtung → Systemprüfung → Abschluss. `first-run.tsx` und `setup-wizard.tsx`: DE/EN, Passwortfelder mit separater Sichtbarkeit, Stärkehinweis, fünf Modi mit Standard als Vorgabe. Code im URL-Fragment wird entfernt und serverseitig geprüft. Datei `data/SETUP-CODE.txt`, keine Codeausgabe im Panel-Log. `install.sh` zeigt den Link nur bei interaktiver Ausgabe. Standard fragt keine öffentliche IP ab.

API: `setupPending` trennt neue Konten von Altinstallationen. `setupDraft` enthält nur den aktuellen Schritt, Modus, Panelzugriff, Adressfelder und VPN-Anbieter. Geheimnisse sind von Entwürfen ausgeschlossen. Bei Abschluss speichert das Panel Profil und `networkChoices` und entfernt den Entwurf. Die bisherigen Wege unter System bleiben kompatibel.

Abnahme: `npm run check`, `npm run templates`, `npm test` (242 bestanden, 3 übersprungen), Git Bash `bash -n install.sh`. `node scripts/check-first-run.mjs` mit externem playwright-core über NODE_PATH und installiertem Chrome: zwei isolierte Panel-Instanzen nacheinander, DE/EN, Link und manuelle Eingabe, Passwortvergleich, fünf Karten und Konto bei sieben Breiten, VPS-Adressentwurf nach Neuladen und Prozessneustart, Rückkehr und Abschluss in Standard. Web-Build mit bestehender CommonJS-Warnung aus `snowflakes-comic.js`. Keine Installationsausführung auf Fremdgeräten, keine externen Netzwerkdienste aktiviert, produktives Panel nicht neu gestartet.
Nächster Schritt: Etappe 10 – vollständige Konfiguration je Spiel vor Weltgenerierung.
