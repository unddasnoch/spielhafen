# Spielhafen 2.0 · Etappe 07 · 31.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G06 siehe `git show b770a16:STATUS.md`. Nach grüner CI und Freigabe: A08.1. Keine produktive Umschaltung oder langen Downloads.

`backend/internal/storage` und `engine.StorageVerifier`. Grenzen und Rückweg in DECISIONS.md. Nur isolierte Testdaten. Kein zusätzliches dauerhaftes Verwaltungsprogramm.

- T07.1: Echtes Docker-Volume über SDK und UID 1000 geprüft, falsches Mountziel abgewiesen. Fehlendes NAS durch getrenntes Verzeichnis simuliert. Bind-Pfade mit Testmetadaten, kein physischer NAS-Test.
- T07.2: UID 1000 auf 1-MiB-tmpfs und schreibgesperrtem Verzeichnis, Links, geschützte Dateien und Pfade, acht konkurrierende Schreibversuche bei einer Ausgangsversion. Nur eine Änderung zugelassen.
- T07.3: Kopie abgebrochen, Ziel neu geöffnet, fortgesetzt und SHA-256 verifiziert. Wechsel und Rückkehr über Testzeiger, verfälschtes Ziel gesperrt. Dauerhafte Auftragsintegration folgt. Keine echte Welt umgeschaltet.

Median von drei lokalen Läufen in ms, 1 MiB plus Konfiguration; Windows nativ / Linux-Container unter Docker Desktop: Lesen 3,71 / 0,21; Ersetzen 7,38 / 9,09; Plan und geprüfte Kopie 41,50 / 25,54; erneuter Vergleich 4,22 / 1,65. Verschiedene Dateisysteme; keine NAS-Prognose.

Go vet/Race, Docker-Build, check-v2, check-storage, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Native Windows-Schlüsselprüfung bleibt gesperrt. Keine allgemeine Docker-Bereinigung.
