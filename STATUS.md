# Spielhafen 2.0 · Etappe 04 · 31.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G03 siehe `git show a80d9cb:STATUS.md`. Nächste Aufgabe nach Freigabe: A05.1. Keine produktive Umschaltung, keine langen Downloads.

G04: Sicherheitsmodul unter `backend/internal/database`, Vertrauensgrenzen in DECISIONS.md. Nur kontrollierte Testadapter. Öffentliche Diagnose bleibt getrennt. Keine neuen Netzwerkfreigaben, keine produktiven Schlüssel berührt.

- T04.1: Node-Argon2id und verschlüsseltes TOTP in SQLite-Testkopie, Neuanmeldung, MFA-Einrichtung, Einmalcodes, Begrenzung, Einzelabmeldung, Ablauf, Rollenwechsel, Host/Origin/CSRF. HTTPS-Anfragen mit Go httptest.
- T04.2: Markierter Wert im Einzelabruf nach erneuter Authentifizierung, Sperre anderer Rollen/Server, Maskierung und Entfernung. Ausgabeadapter für Entwurf, Export, Diagnose, Startargumente und mehrzeilige Logs geprüft. Anzeigehilfe in Chrome mit virtueller Uhr (20 Sekunden) und Fokusverlust. Spielregeln exemplarisch für Valheim und Terraria; alle realen Spielpfade, Logquellen und UI-Anbindung in späteren Etappen prüfen.
- T04.3: Drei Prozessabbrüche bei Rotation mit anschließendem Lesen der Node-Testwerte und erneuter Rotation. Frühere Schlüssel bleiben erhalten.

Docker-Build inkl. go vet/Race, `node scripts/check-v2.mjs spielhafen-v2:ci`, npm run check/templates, npm audit und govulncheck. npm test nach Korrektur der UDP-Portwahl: 296 bestanden, 3 übersprungen.
