# Spielhafen 2.0 · Etappe 12 · 31.12.2026

Branch `v2`, G11 siehe `git show 6f7c054:STATUS.md`. Vor A13.1 Freigabe abwarten. Keine Produktivmigration oder Spielserverdownloads.

- A12.1/2: `backend/internal/registry/catalog.json`, Version 1, 40 Vorlagen, 911 Feldzuordnungen inklusive 54 Geheimnisfeldern. Quelle 1.x-Vorlagen. Unbekannte Angaben explizit offen. Englisch ersatzweise technischer Schlüssel und generische Dateihilfe. FiveM ohne YAML-Konfigurationsoptionen. Kein vollständiger Herstellerabgleich.
- T12.1: 2.092 gemeinsame Testwerte, inklusive Grenzen und Auswahlwerten. Separat geprüft in React/Chrome (DE 320, EN 1440), Go-HTTP-Handler via httptest sowie temporären Dateien über TypeScript mit Rücklesen. Keine laufende Panel-API. Reproduktion: `SH_REGISTRY_VECTORS` auf temporären absoluten Dateinamen setzen, `node --test tests/registry.test.ts`, `node scripts/check-registry-ui.mjs` mit playwright-core und Chrome, in backend `go test -v ./internal/registry`. Testdatei danach entfernen.
- T12.2: Fremde INI-Sektion, Unicode, verschachtelte JSON-Listen und Leerzeichen erhalten. Doppelte Schlüssel und defekte Testdateien abgelehnt.
- T12.3: Pflicht- und optionale Zugänge, Tokenhinweis, alte ARK-Schlüssel, revisionsgesichertes Speichern und erneutes Öffnen in SQLite geprüft.

Go vet/Race, Docker-Build, check-v2, npm run check/templates, npm test (298 bestanden, 3 übersprungen). CI 52964599611 scheiterte im Docker-Lebenszyklusschritt. Imagebau und Test zur Diagnose getrennt. Offen: produktive Integration der Komponenten, tatsächliche Spielwirkung und zurückgestellte Netzwerkabnahmen.
