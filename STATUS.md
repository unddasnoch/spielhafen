# Spielhafen 2.0 · Etappe 03 · 30.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G01/G02 siehe `git show 9f1e70f:STATUS.md`. Nächste Aufgabe nach Freigabe: A04.1. Keine produktive Umschaltung, keine langen Downloads.

G03: Linux-Offlinebibliothek `backend/internal/database`. Nur mit exklusiver Sperre und verifiziertem Inventar verwenden. Testadapter liefern Stillstand und Weltrevision. Echte Docker-Kontrolle und Betriebsumschaltung folgen separat. Die Diagnoseanwendung öffnet keine Datenbank.

- T03.1: Leeres Schema, altes Einzelserverformat, Node-Testdaten mit WAL, drei Spieltypen und zwei verschlüsselten Werten. Vollständiger Vergleich der Alttabellen und Rückkehr zum unveränderten Original. Sitzungen bleiben inaktiv, Aufträge pausieren. Portdetails und Sonderressourcen bleiben im Altbestand bis zur Adapterintegration.
- T03.2/4: Schlüssel-, Schema-, Integritäts-, Platz-, Eigentums- und Inventarkonflikte sperren den Wechsel. Platzmangel und Docker-Bestand simuliert. Ohne Tresoreinträge ist die Richtigkeit eines 32-Byte-Schlüssels nicht nachweisbar.
- T03.3: Sieben echte Prozessabbrüche. Wiederholung erstellt eine neue Kopie; unvollständige Generationen bleiben erhalten. Geänderte Welten, Datenbanken oder Sicherungen sperren automatische Rückkehr.

Geprüft: `docker build -f deploy/Dockerfile.v2 -t spielhafen-v2:ci .` (inklusive Node-Fixture, go vet und Race-Tests), `node scripts/check-v2.mjs spielhafen-v2:ci`, govulncheck, npm run check/templates und npm test (296 bestanden, 3 übersprungen).
