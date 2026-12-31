# Spielhafen 2.0 · Etappe 08 · 31.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G07 siehe `git show 317510a:STATUS.md`. Nach grüner CI und Freigabe: A09.1. Keine produktive Umschaltung oder langen Downloads.

SQLite-Warteschlange und Speicheradapter in `backend/internal/database/tasks.go` und `task_move.go`. Sperrstrategie, Fristen und Rückkehr in DECISIONS.md. Nur isolierte Datenbanken. Der Diagnoseprozess startet keine produktiven Aufträge.

- T08.1: 16 gleichzeitige Einreichungen mit gleicher Kennung ergaben einen Auftrag. Update gegen Wiederherstellung sowie Umzug gegen Backup gesperrt. Abbruch ließ fremde Reservierungen bestehen.
- T08.2: Separate Prozesse in zehn Zuständen beendet, auch zwischen Dateiänderung und SQL-Fortschreibung. Reale Testdateien mit exklusiver Neuerstellung, keine Wiederholung bereits abgeschlossener Schritte. Speicherplan nach erneutem Öffnen der Warteschlange ausgeführt, 20.480 Bytes erfasst, SQLite-Zuordnung umgeschaltet und nach Abbruch zurückgesetzt. Beide Kopien überprüft. Docker-Zuordnung im Testadapter.
- T08.3: Simulierte Netzwerkfehler, Ressourcenmangel, Bestätigung und Abbruch. Echte Bytezählung, Rate mit kontrollierter Uhr. Keine Verbindung zu Spielanbietern.

Tests: Go Race inkl. drei Wiederholungen der zentralen Auftragstests, Docker-Build mit go vet, check-v2, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Installations-, Update-, Backup- und Restore-Adapter sowie Bedienoberfläche folgen in ihren Etappen.
