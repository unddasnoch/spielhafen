# Serverübersicht und Serverwerkzeuge, 23.12.2026

„Meine Server“ fasst Minecraft, FiveM, open.mp, Enshrouded und CS2 in jeweils einer Karte zusammen. Das Zahnrad öffnet eine Detailansicht. Minecraft nutzt weiter die vorhandene Verwaltung mit Einstellungen, Spieler, Konsole und geplanten/manuellen Backups. Nicht-Minecraft zeigt Übersicht, Einstellungen, Konfiguration, Dateien, Terminal und Backups.

Die zuvor leere Detailseite wurde im Browser reproduziert und behoben: Eine laufende ältere API-Antwort hatte kein `details`-Feld; die React-Ansicht rief darauf `.map()` auf. Die Anzeige normalisiert nun alte/unvollständige Serverantworten. Zahnradseite und Tabs wurden danach live mit FiveM geprüft.

Für alle Servertypen gibt es jetzt echte Werkzeuge: Dateibrowser ist absichtlich schreibgeschützt, nur bei gestopptem Server, mit relativen Pfadprüfungen, Symlink-/versteckte-Dateien-Filter und begrenzter Textvorschau; verdächtige Zugangsdaten-Dateien werden nicht ausgegeben. Terminal zeigt echte, laufend aktualisierte Docker-Logs, begrenzt und um erkennbare Geheimniszeilen bereinigt; es gibt keine freie Shell. Backups erstellen bei gestopptem Server vollständige Docker-Volume-Kopien, prüfen freien Platz und vergleichen Quelle/Ziel; maximal 10 pro Server, einzeln löschbar. Sie verbleiben auf demselben Rechner. Restore und Export sind noch nicht implementiert. Der aktive FiveM-Server wurde nicht gestoppt, verändert oder gesichert; deshalb wurden Dateilesen/Backup-Erstellung nicht live ausgeführt. Live geprüft: Backup-Liste HTTP 200; Dateizugriff auf laufendem Server wird erwartungsgemäß abgelehnt; FiveM-Logs HTTP 200, Status weiter „läuft“.

Portänderung für FiveM/open.mp/Enshrouded/CS2 verlangt gestoppten Container, Portprüfung und erneute Prüfung vor Übernahme; das Datenvolume bleibt erhalten. Sichere Konfigurationseditoren außerhalb der vorhandenen Minecraft-/open.mp-Verwaltung bleiben offen.

Bestanden: `npm run check`, `npm run templates`, `npm test` (60), Webbundle-Build und `git diff --check`. Keine Docker-Backup- oder Dateischreiboperation am Live-Server ausgeführt.
