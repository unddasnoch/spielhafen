# Spielhafen 2.0 – Etappe 02 · 30.12.2026

G02: Go-Grundsystem und React-Diagnoseseite, keine 1.x-Verwaltungsfunktionen angebunden. Entscheidungen in DECISIONS.md. Build: `docker build -f deploy/Dockerfile.v2 -t spielhafen-v2:g02 .` (inkl. gofmt, go vet und Race-Tests); `node scripts/check-v2.mjs spielhafen-v2:g02` (optional `V2_CHROME=1` mit playwright-core). Lokale Prüfungen bestanden: Liveness, 503 bei fehlender Engine und Wartung, ungültige Konfiguration isoliert, SIGTERM, Drain-Test, absichtlich geänderter Vertrag, Chrome DE/EN 320/1440, TypeScript, npm audit, govulncheck, 296 Node-Tests bestanden und 3 übersprungen. Nur simulierte gesunde Engine, kein produktiver Socket. Nächster Schritt nach Freigabe: A03.1, nur isolierte Kopien.

Entwicklungsbranch `v2`, Referenz `7272a7d` (1.24.0). Keine Änderung der laufenden Version. Vorgängerstand einschließlich pausierter Spielabnahmen: `git show 7272a7d:STATUS.md`.

T01.1: `scripts/inventory-v1.mjs` (TS_API auf separate typescript@5.9.3-Installation setzen) erzeugt `tests/inventory-v1.json`. 164 Routendeklarationen, 183 Methoden/Pfadmuster einschließlich dynamischer Adapter und einer Coverfamilie. 51 TSX-Module, 55 Timerstellen, 5 SQL-Tabellen, 39 verwaltete Typen, 40 YAML-Dateien. Statische UI-Ziele geprüft, dynamische Ausdrücke für spätere Vertragstests erfasst. Zuordnung ist ein Prüfauftrag, kein Funktionsnachweis. Dune und Software separat; Website gruppiert Varianten anders.

T01.2: 12 isolierte Läufe in `tests/baseline-v1.json`. Pro Lauf 20 authentifizierte Statusanfragen, echte Node-API und SQLite, simulierte Docker-CLI, gestoppte Testserver, 1 MiB Pool-Kopie mit Hashprüfung im tmpfs. Keine Aussage über echte Engine-Latenz oder NAS. Kurzes CPU-Fenster enthält Startnachlauf; für G24 längere Messung ergänzen. Status-Poll 3 s, Serverliste 5 s, Aktivität 1–3 s. 20 Server verursachten 400 CLI-Aufrufe pro 20 Statusabfragen.

Reproduktion im Projektverzeichnis (PowerShell):

```powershell
docker run --rm --network none --cpus=2 --memory=1g --tmpfs /tmp:exec,mode=1777 -e BASELINE_SANDBOX=1 -v "${PWD}/scripts/baseline-v1.mjs:/app/scripts/baseline-v1.mjs:ro" spielhafen-panel:local node scripts/baseline-v1.mjs
```

T01.3: vorher/nachher nur bestehendes gesundes Panel und zwei Panelvolumes. Kein Socket und keine produktiven Volumes im Benchmark. Kein erneuter Spiel-Download. Go über Docker. CI veröffentlicht ausschließlich `main`; `latest` nicht ändern.
