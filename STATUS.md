# Spielhafen 2.0 · Etappe 05 · 31.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G04 siehe `git show 89aa8b7:STATUS.md`. Nach grüner CI und Freigabe: A06.1. Keine produktive Umschaltung oder langen Downloads.

`backend/internal/engine` verwendet das Moby-SDK. Ping und Beobachtung sind im Go-Prozess angebunden. Schreibaktionen nur über interne Adapter, keine öffentlichen Verwaltungsrouten. Feste isolierte Testprofile, keine Übernahme bestehender Container. Siehe DECISIONS.md.

- T05.1: CI-Schritt für Docker-Stopp, Wiederanlauf, Pause und Neustart nur auf kurzlebigem GitHub-Runner. Lokales Docker Desktop nicht neu starten.
- T05.2: ID-Verwechslung und Namenskollision mit echten Testcontainern; falsches Label und Mount als geänderte Inspect-Daten geprüft.
- T05.3: Docker Desktop Linux 29.10.2, Race-Test mit vier parallelen Startanforderungen, Speicherlimit, Logs, Statistik, Pause, externem Stopp, Löschung, gemeinsamem Image und echtem OOM im begrenzten Testcontainer. Keine Spielserver oder öffentlichen Ports.

Lokale Prüfungen: Docker-Build, check-v2, gofmt/vet/Race, govulncheck, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Live-Test benötigt beide Images aus `deploy/Dockerfile.engine-test` und explizit `SH_ENGINE_TEST=1`. Ohne Freigabe keine weiteren Live-Tests auf bestehenden Installationen.
