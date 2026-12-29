# Arbeitsstand, Version 0.61.0, 29.12.2026

**UI-Etappe 1:** Größere kleine Schrift, kontrastreichere deaktivierte Aktionen, sichtbarer Tastaturfokus. Schneepartikel hinter dem Panel, Schalter für reduzierte Bewegung pro Browser. Serverliste mit Status, Version (soweit bekannt), Adresse und beschrifteten Aktionen; Minecraft/NeoForge trennt Infrastruktur von `server.properties`. Startseite mit zuletzt genutztem Server und Schnellstart, vier Systemkarten plus Festplattenstreifen für das Dateisystem des Panel-Datenordners.

**Einrichtung:** Katalogdetails und Einrichten als eigene Aktionen. In der Einrichtung liegen CPU/RAM und Prüfübersicht vor der Hauptaktion. Assistenten zeigen nur tatsächlich benötigte Schritte, inklusive optionalem AMX-/ZIP-Pfad bei open.mp und Host-Ordner, Zugangsdaten und Lizenz bei VU. Portprüfung zeigt Ergebnis direkt am Feld; Ersatzports mit ursprünglichem Port und Konfliktgrund.

**Geprüft:** `npm run check`, `npm run templates`, `npm test` (209/209, lokale Loopback-Verbindungen freigegeben), esbuild-Bundle und `git diff --check`. Isoliertes Chrome mit API-Testdaten: Startseite, Festplattenwarnung, Bewegung, letzte Nutzung, Katalogdialog, FiveM-Portprüfung, open.mp-Auswahl, NeoForge-Reiter, BF3-Voraussetzungen, Terraria, 360/768/1280 px, Tastaturfokus und zugänglicher Port-Feldname. Das Paket baut mit dem bestehenden CommonJS-Hinweis für das Schneeskript.

**Offen bis zur Freigabe für Etappe 2:** Formulare und Speicherstatus auf weiteren Seiten, Konsole und Logs, einheitliche Leerzustände, weitere Katalogfilter und Coverprüfung, Minecraft-Vergleich, Bauplan-Dialoge, System-Zugriffsvergleich und Patch Notes. Vollständige Spielinstallationen, externe Downloads, Spielclientbeitritte und vollständiger Screenreader-Durchlauf bleiben offen. Die Tests haben keine Installation ausgelöst.

**Vorheriger Stand:** SQL-Import mit Views, Routinen, Triggern und additiven Schemaänderungen für MariaDB und MySQL ist serverseitig live geprüft. Ausstehende Host-/Client-/Relay-Prüfungen stehen in `PLAN.md` und `SETUP-INTERNALS.md`.
