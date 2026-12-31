# Spielhafen 2.0 · Etappe 15 · 01.01.2027

**G15 im isolierten Prüfstand bestanden.** Vor Etappe 16 Freigabe abwarten. Entwicklung auf v2, main und GHCR latest bleiben bei 56771ce, legacy bei 7272a7d. GitHub-Release v1.25.0: e16719d.

- A15.1: Karten mit Cover, Docker-Zustand, Spielantwort, Spielern, Version, CPU/RAM, Volume-Größe, Netzwerk, Sicherung und Updatehinweisen. Fehlende Daten bleiben unbekannt.
- A15.2: 11 rollen- und datenabhängige Detailansichten. Lesender Zugriff, gefilterte Konsolenereignisse, Datei- und Mod-Verzeichnishinweise. Keine freien Befehle oder Dateiinhalte.
- A15.3: HTTPS-Login, OpenAPI-Client, SSE, erneute Rechteprüfung pro Sendung, begrenzter Verlauf, Rückkehr aus inaktiven Tabs. Software und unabhängige Datenbanken als Inventareinträge geprüft.

## Tests

- Dockerfile.v2: Formatierung, go vet, Race-Tests mit isolierter SQLite-Migration und Runtime-Build. TestEngineLive mit Docker: Eigentum, RAM und externer Stopp.
- T15.1: 100.000 Logereignisse, begrenzter Auszug mit Auslassungshinweis, langsamer Testschreiber, Stream-Limit und Widerruf geprüft.
- T15.2: Chrome gegen HTTPS-Testcontainer, echte CPU/RAM- und Volume-Messung, Java-Statusdienst mit zwei simulierten Spielern, 10.000 Testzeilen, inaktiver Tab, externer Docker-Stopp, Aktualisierung und Logout.
- T15.3: Rollenwechsel und Sitzungswiderruf in TLS-Tests. Browser DE/EN 320/1366 mit Testantworten. TypeScript, Vorlagen und 305 Node-Tests bestanden, drei übersprungen.

## Grenzen

Die Go-Ansicht braucht eine aktivierte Testgeneration und TLS (DECISIONS.md). Keine Produktivmigration oder Veröffentlichung. Die Spielabfrage setzt eine erreichbare Java-Bridge voraus; andere Spiele können nur Docker-Daten liefern. Keine echte Clientabnahme. G14: 150 live, 24 teilweise, 26 zurückgestellt, 2 blockiert und 6 nicht anwendbar (tests/g14-matrix.json). Persönliche Restprüfung bleibt offen.
