# Übergabe: Gameserver-Panel „Spielhafen“ (Stand 23.12.2026)

## Zuerst lesen
`AGENTS.md`, dann dieses Dokument, `SPIELEPLAN.md`, `PLAN.md` und `DECISIONS.md`. `STATUS.md` ist der Verlauf der bisherigen Tests.

## Ziel
Selbst gehostete Ein-Klick-Gameserver wie bei Nitrado oder G-Portal, aber simpler. Kein Bezahldienst. Andere sollen das Panel per Script oder Docker Compose installieren können, ohne Linux-Kenntnisse. Konsole hinter einer Oberfläche, fehlende Angaben per Popup (was, wofür, woher), EULA aktiv annehmen oder ablehnen, bei Updates eigene Einstellungen behalten.

Gewünschte Spiele: Minecraft mit Modpacks, CS2, CS:GO, Enshrouded, Battlefield 3 (Venice Unleashed), GTA San Andreas.

UI: kompakte Listen; Entfernen/Löschen immer rot (inaktiv ausgegraut rot); bei Online-Spielern rechts Op, Deop, Kick, Bann; eigener Konsolen-Tab mit Enter oder Senden-Icon.

## Technik
TypeScript, Fastify (`apps/panel/api/server.ts`), React (`apps/panel/web`), SQLite, Docker-CLI (`packages/docker`), YAML-Vorlagen (`templates`). Node ab 24.7.

## Stand
Geprüft bei der Übergabe (Node 22, ohne Docker): Git sauber, 51/51 Tests, Typprüfung und Vorlagen OK. Das Panel selbst wurde dabei nicht gestartet.

| Etappe | Inhalt | Stand laut STATUS.md / Nutzer |
|---|---|---|
| 1–3 | Vorlagen, Paper-Panel, Mehrserver | fertig, vom Nutzer getestet |
| 4 | Backups, Config-Merge, Rollback | fertig, Docker-Test von der KI |
| 5a/5b | Serverarten, Modrinth-Packs, Import | fertig; CurseForge offen (403) |
| 6 | open.mp | Server getestet, kein Client-Beitritt |
| 7 | Enshrouded (experimentell) | startet; Beitritt und Welt-Persistenz offen |
| 8 | CS2 | Installation und LAN-Start; Steam-Login und Beitritt offen |
| 9 | Veröffentlichung | **nicht begonnen** (`deploy/` ist leer) |
| 10 | CS:GO Legacy, Battlefield 3 (Venice Unleashed) | offen |

## Jetzt dran (in dieser Reihenfolge, je eine Aufgabe)

### A) Mitspieler zulassen
Die Spielports in `packages/docker/paper.ts`, `openmp.ts` und `enshrouded.ts` sind an `127.0.0.1` gebunden. Nur der Host-PC kann beitreten. Ebenfalls CS2 prüfen.
- Pro Server wählbar: „nur dieser PC“ (Standard) oder „Netzwerk“.
- Abnahme: Beitritt von einem zweiten Gerät.

### B) Panel im Container lauffähig machen
- `server.ts`: Listen-Adresse, Host- und Origin-Prüfung sind fest auf `127.0.0.1`. Konfigurierbar machen, Prüfung **nicht** entfernen.
- Erreichbarkeits- und Portprüfungen nutzen `127.0.0.1`. Im Panel-Container ist das nicht der Host.
- `docker run -v <Ordner>:...` (u. a. Import in `paper.ts`) meint Pfade auf dem **Host**, nicht im Panel-Container. Auf Volumes oder `docker cp` umstellen.
- Image braucht Docker-CLI und Socket. Datenordner und Schlüsseldatei (`PANEL_KEY_FILE`) dauerhaft speichern, getrennt voneinander.

### C) Etappe 9
`docker-compose.yml`, Installationsscript, Dockerfile, README. Abnahme: Neuinstallation auf leerem Linux-Host. Panel standardmäßig nur lokal; Fernzugriff nur mit TLS.

### Danach (Details und 30-Spiele-Liste: SPIELEPLAN.md)
1. Offene Live-Tests (Beitritt bei open.mp, Enshrouded, CS2).
2. Etappe 10. Danach optional ZFS-Snapshots.

## Eigene Mängelliste des Nutzers
- [ ] (hier eintragen)

## Arbeitsregeln
- Immer nur eine Aufgabe. Vorher Git-Commit, nachher `npm run check`, `npm run templates`, `npm test`.
- Funktionierendes nicht ohne Grund umbauen.
- Nur ausgeführte Tests als bestanden melden. Nach jeder Etappe auf Freigabe warten.
- Keine EULA stellvertretend annehmen, keine Geheimnisse in Logs, kein Shell-Zugriff über Nutzereingaben.
- `data/` nicht lesen, ändern oder weitergeben.
