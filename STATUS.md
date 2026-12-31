# Spielhafen 2.0 · Etappe 15 · 01.01.2027

GitHub-Release v1.25.0 (e16719d), legacy 7272a7d, main und GHCR latest 56771ce. Entwicklung auf v2.

A15.1: Geschützter Inventarhandler für HTTPS-Sitzungen mit Rollenfilter, Backupzeit, OpenAPI und generiertem Client. Dockerfile.v2 mit Go-Race-Tests und migrierten Testdaten bestanden. Chrome DE/EN 320/1366 mit Testdaten; 200/403/503 simuliert. Laufzeit ohne eingebundene Sicherheitsinstanz antwortet mit 503. Offen: produktive Anmeldung und Datenbankanbindung, Live-Messwerte, Cover-Auslieferung und G15.

Linux/NAS: Installersyntax, Compose-Konfigurationen, Unraid-XML und Codehilfe (Chrome, DE/EN, 320/1366) geprüft. Native Installationen und externe Erreichbarkeit bleiben offen.

Standard nutzt die bestehende IPv4-Bindung neuer Spielserver für LAN und manuelle Routerweiterleitung. Verwaltungsports sind von den Hinweisen im Portmanager ausgenommen. Keine Routeränderung oder externe Beitrittsprüfung.

Netzwerkdiagramme: kontinuierliche Animation mit Pause, automatischer Unterbrechung außerhalb des Sichtbereichs und Unterstützung für reduzierte Bewegung.

Standard: Auf diesem Gerät und im Heimnetz. Netzwerkdiagramme in 80 Chrome-Layouts DE/EN inklusive reduzierter Bewegung geprüft. Projektlizenz für eigenen Code: AGPL-3.0-only. Fremdmaterial separat prüfen; Quellcode-Link bei Veröffentlichung auf den ausgelieferten Stand setzen.

System → Weg & Zugriff: Gemeinsame Modusauswahl, zusätzliche Hosting-Optionen, Relay-Startprüfung. Bestätigter Panel-Reset mit geprüfter SQLite-Kopie unter maintenance, erneuter Codeausgabe und Sitzungswiderruf. Reset nur in isolierter Testdatenbank geprüft. Chrome DE/EN 320/1366 mit Testantworten.

playit.gg: Automatischer Freigabetab und Ersatzlink in Chrome mit simulierten Antworten und blockiertem Pop-up geprüft.

Minecraft Java: Lizenz vor Formular, TCP-Port wählbar. Chrome DE/EN 320/1366 mit API-Testantworten: Reihenfolge und automatischer Wechsel vom fehlenden Tunnel zur Adresse ohne Neuladen geprüft. Keine echte Lizenzannahme oder neue Anbieterfreigabe.

Erststart: Neue Spielserver nach der Initialisierung stoppen, währenddessen „Wird installiert“ und Zugriffssperre. Prüfungen: 304 Tests bestanden, drei übersprungen; Chrome 320/1366 mit Testantworten, Docker-Testprozess mit Bereitschaftsmeldung und kontrolliertem Stopp. Echte Neuinstallation je Spiel offen. Ohne spezifisches Logsignal dient ein stabiler Listener als Näherung. playit.gg fordert neue Tunnel erst beim anschließenden regulären Start an.

Persönlicher Neustart unter Windows: `Frisch starten.cmd` bzw. `node scripts/fresh-panel.mjs`. Neubau mit frischen Volumes, Docker-Healthcheck, Prüfung der Ersteinrichtung und Browseraufruf erfolgreich ausgeführt. Bereinigung mit zusätzlichem Spielserver und Agent noch ungeprüft.

Automatische Tunnel: Einmalige Freigabe über self-managed Claim. Live /claim/setup mit WaitingForUserVisit, restlicher Ablauf mit Testantworten (Chrome DE/EN 320/1366, API-Adapter). 301 Tests bestanden, 3 übersprungen. Echte Kontofreigabe, Tunnelanlage und Beitritt offen. Automatische Anfragen nur für neue, laufende Server mit playit-Auswahl. Keine automatische Entfernung oder Wiederholung bei unklarer Anlage.

Spielzugriff: Live-Abfrage erfolgreich, keine Tunnel. Anlage für den freigegebenen Minecraft-Spielport abgelehnt (401 NotAllowedWithReadOnly). Agent erreicht den lokalen Spielport. Tunnel beim Anbieter anlegen, Adressen werden automatisch abgerufen. Gemeinsamer Adressblock in Chrome 320/1366 DE/EN mit Testantworten geprüft. Reale Adresszuweisung und externer Beitritt offen.

Neue Spielserver: LAN als Standard, playit.gg zusätzlich. Docker-Panel nutzt optional GAME_LAN_IP zur Anzeige der Hostadresse. TCP-Prüfcontainer über Loopback und eigene LAN-IP erreicht, Browser mit simulierten Netzwerkdaten 320/1366 geprüft. Zweites Gerät und externer Beitritt offen.

playit-Ersteinrichtung: Abschluss erfordert erfolgreichen Start und laufenden, zugeordneten Agenten. Chrome DE/EN 320/1366 mit simuliertem Start und Stopp geprüft. Anbieterstatus bleibt separat zu prüfen.

playit.gg: eigener Abschluss und Spieltunnel unter „Meine Server“. Chrome 320/1366 mit Testantworten für Abschluss, Portfilter, Speichern und Kopieren. Anbieterstatus, Tunnelanlage und externer Beitritt manuell; die öffentliche API (https://docs.playit.gg/openapi.json) dokumentiert nur Firewalloperationen.

Katalogsuche: Chrome DE/EN 320/1366 mit simuliertem Eintrag „admin“ nach dem Assistenten geprüft. Löschen über ×, Escape, Zurücksetzen und Tastatur erfolgreich. Persönliches Passwortmanager-Profil nicht getestet.

Verbindlich für jede persönliche Ersteinrichtungsprüfung: vorher Spielhafen-Testcontainer einschließlich Agenten und ihre Images entfernen, Panel neu bauen, neue leere Daten- und Schlüsselvolumes verwenden. Alte Daten getrennt erhalten, fremde Docker-Ressourcen unangetastet lassen. Kein automatischer Agentenstart.

Einrichtung: Fortschrittsdialog und kompakter Abschluss auf Port 3001. Chrome 320 DE mit reduzierter Bewegung und 1366 EN mit Animation, simulierte API für Agentenstart, Prüffehler, Wiederholung und Speichern. TypeScript, Vorlagen und 298 Tests bestanden, 3 übersprungen.

Moduswechsel und playit.gg-Hilfe: Web-Bundle auf Port 3001, neue Backend-Hinweise nur im Quellstand. Chrome DE/EN 320/1366 mit simulierten API-Antworten. Öffentliche Docker-Anleitung und Agent v2.1.1 geprüft, keine Anmeldung, kein Agentenstart oder Tunneltest.

Sichtprüfung: Codehilfe in der 1.x-Oberfläche auf `v2`, Vorschau in `spielhafen-frisch-panel-1` auf Port 3001 per kopiertem Web-Bundle. Bei Container-Neuerstellung aus dem alten Image entfällt die Vorschau. Chrome DE/EN 320/1366 geprüft. Ursprüngliches Panel gestoppt.

G14-Resttests zur persönlichen Abnahme verschoben. 13 Pflichtvarianten, 208 Fälle in `tests/g14-matrix.json`: 150 live, 24 teilweise, 26 externe/Clientprüfungen verschoben, 2 blockiert, 6 nicht anwendbar.

open.mp: eigener Pawn-Filterscript prüfte RCON aus/an/aus. TShock und tModLoader: Test-Hook `scripts/g14-terraria-probe.cs` als .NET-Standard-2.1-Bibliothek über G14_PROBE eingebunden. Spielerlimit 6 und Passwortstatus aus/an/aus in den Laufzeitwerten nachgewiesen. TShock übernimmt die Werte bei neuen Panelinstallationen. Bestehende eigenständige Konfigurationen bleiben unverändert.

Einmalige Zustimmung für Minecraft, Factorio und anonymes SteamCMD Core Keeper verwendet. Wiederholungen zur Diagnose führten zu erneuten Downloads und frischen Testvolumes. Keine Portveröffentlichung. `scripts/g14-live.mjs` prüft die jeweilige Revision über TEST_REVISION. Keine automatische Wiederholung in CI.

- Java 26.4.1 Vanilla und Fabric 0.20.1, Paper 26.3 #278: Done, TCP 25565, Seed-Bytes 147258369 in entpackten Weltdateien vor/nach Kopier-Restore. SIGTERM 143. Keine vollständige NBT-Auswertung.
- Bedrock 1.26.71.1 und Preview 1.27.0.22: Online-Modus ohne Dienste fehlgeschlagen. Isoliert offline TCP6 19132, level.dat mit Seed, Restore, Exit 0. Fehlende Konfiguration separat mit Testprogramm Exit 42.
- Factorio Stable und Experimental beide 2.1.28 Build 88205. Nach Anpassung der Testkonfiguration UDP 34197, Seed über lokale RCON-Abfrage vor/nach Restore, Exit 0. Kein Versionswechsel.
- Core Keeper 27381648: direkter Start mit Xvfb und TERM-Weitergabe. Nach dem früheren Exit 137 vier Stopps mit Exit 0. UDP 7777, GameInfo, fehlende Konfiguration Exit 42, bytegleiches Restore. Nach Neustart 44.703 Bytes Welt, .pugbackup identisch zur restaurierten Welt (44.486 Bytes). Herstellerlog enthielt Zugangsdaten, deshalb im neuen Starter unterdrückt. Testvolume entfernt.
- Valheim 27032955: anonyme Installation, UDP 2457, Hafen14 in fwl2, Stopp über SIGINT zweimal Exit 0, bytegleiches Restore, DB-Generation 1 → 2. Leeres Passwort Exit 44. Steam-Verbindung im isolierten Netz gescheitert. Beide Tests manuell in Docker ohne veröffentlichte Ports.

Zusatzlauf: Java Vanilla/Fabric 26.4 → 26.4.1, Paper 26.2 → 26.3, Zielantwort Hafen14/6; Factorio beide Kanäle 2.1.27 → 2.1.28. Fehlstarts und Rückkehr einschließlich open.mp und Bedrock geprüft. Eigene Erweiterungen in Fabric, Paper, Bedrock und Factorio geladen. Bedrock-Neuinstallation und SteamCMD-Validierung beider Spiele mit identischen Builds: Datenvergleich und Neustart bestanden, kein echter Versionswechsel. Kein Testmod für Core Keeper oder externer Loader für Valheim. Passwortwirkung, weitere Teilnachweise und Beitritte siehe Matrix. Keine durchgängige Go-Installation. `npm run check`, `npm run templates`, `npm test` (298 bestanden, 3 übersprungen), Matrixabgleich erfolgreich.
