# Spielhafen 2.0 · Etappe 13 · 31.12.2026

Branch `v2`, G12 siehe `git show 56ca4b1:STATUS.md`. Nächster Einstieg nach Freigabe A14.1. Keine produktive Migration, Anbieteranmeldung, Lizenzannahme, Spielserverdownloads oder öffentlichen Freigaben.

`backend/internal/database/task_install.go` und `frontend/install.tsx` separat geprüft. 40 Vorlagen, 51 Registereinträge einschließlich Varianten, zwölf Quellenarten über einen gemeinsamen Testadapter. Lokale ZIP-Daten, SQLite-Aufträge, echte Dateien und eigene Go-Kindprozesse. Keine Herstellerprogramme.

- T13.1: Alte Testlizenz, fehlender Upload, Speicherplatz inklusive Entpacken, RAM, Architektur, Zugang, Portgruppe und unbestätigte Quelle: kein Downloadaufruf.
- T13.2: Abbruch während Übertragung, Entpacken und nach kontrollierter Welterstellung. Eigene Dateien beseitigt, fremde Datei erhalten, fremde Eigentumskennung blockiert. Pause und Fortsetzung mit erneutem Bezug. Falsche Prüfsumme, Pfadausbruch und symbolischer Link abgewiesen.
- T13.3: Getrennter Testprozess prüft Seed und Spielerlimit vor exklusiver Erstellung der Testwelt. Fehlerhaftes Rücklesen verhindert den Start. Netzwerk und Beitritt bleiben unbestätigt.

Chrome DE/EN 320/1440 mit `node scripts/check-install-ui.mjs`: Entwurf ohne Zugangswert, erneute Lizenzentscheidung nach Variantenwechsel, Übergabe und Pause. Go vet/Race, Docker-Build, check-v2, npm run check/templates und npm test (298 bestanden, 3 übersprungen). Offen: geschützte UI-/API-Verbindung, echte Adapter, dauerhafte Übernahme der Installation in die Serververwaltung und Langzeitbetrieb.
