# Spielhafen 2.0 · Etappe 06 · 31.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G05 siehe `git show 3d4fc6e:STATUS.md`. Nach grüner CI und Freigabe: A07.1. Keine produktive Umschaltung oder langen Downloads.

Lokale Diagnose `/panel inspect-system`, Planer unter `backend/internal/system`. Quellen und Grenzen siehe DECISIONS.md. Kein öffentlicher Diagnosezugang. Bestätigung über Umgebung, UI und dauerhafte Jobintegration folgen.

- T06.1: Testdaten Host 32 GiB, Engine 8 GiB, Bedarf 12 GiB: Reservierung verweigert, Docker-Desktop-Hinweis. Von 16 gleichzeitigen Anfragen bei 5 GiB Rest und je 3 GiB Bedarf genau eine zugelassen.
- T06.2: Docker Desktop Linux 29.10.2, Engine 16.728.842.240 Bytes, isolierter Panelprozess 256 MiB und 0,5 CPU. Host-RAM unbekannt, auch nach Plattformbestätigung. Fehlender Socket geprüft. ARM, fehlendes AVX2, Zeitversatz und veraltete Messwerte mit Testdaten geprüft.
- T06.3: `docker build --target limits-test -f deploy/Dockerfile.v2 -t spielhafen-v2:g06-limits .` und `node scripts/check-limits.mjs`. Nur am Testcontainer Limit extern von 256 auf 512 MiB erhöht. Derselbe laufende Prozess aktualisierte die Entscheidung für 384 MiB von gesperrt auf möglich. Kein Spieldownload.

Docker-Build mit Go vet/Race, check-v2, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Keine physische NAS- oder ARM-Abnahme.
