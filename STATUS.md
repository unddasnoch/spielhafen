# Etappe 4 – zuerst Offline-Spieler, 21.12.2026

Git-Basis ead3193. Nutzerinstanz 0b1ccf28df76 bei Arbeitsbeginn gestoppt lassen. Lokales Panel http://127.0.0.1:3000. EULA für isolierte Tests einschließlich Standarddateien, Upgrade und Rollback erneut angenommen. Drei freie Eingabefelder und Vorschlagslisten typgeprüft, Docker-Test läuft.

**Geprüft:** 28 Tests, Typprüfung, Vorlagenprüfung, npm audit. Zwei temporäre Server nach ausdrücklicher EULA-Zustimmung vom 21.12.2026 (SHA-256 73fedea04d8565306f0c5580c86b07c3bb12acd95b54f633b710bd1b332d4beb). Parallel 26.2 auf 25566 und 26.3 auf 25567, unabhängige Steuerung, Portkonflikt, Sperren, Name/RAM/Port, Upgrade auf 26.3 mit Dateivergleich der 234,3-MiB-Kopie, Neustart, Containerwechsel mit gleichem Volume, Löschschutz und Löschung über API. Beide Testvolumes und Testbackup entfernt.

Browser: Kontakt, Metriken, Suche, Sperren, Stoppen und Bearbeiten, Speichern und Starten, Texteditor, UTF-8, Whitelist und Löschdialog. API: Logs, unbekannte Optionen, Kommentare nach kontrolliertem Stopp, Whitelist, OP, Ban und Aufheben. Nutzer trat Test B bei, Kick und temporärer Ban im Log bestätigt, Entsperrung geprüft.

**Offline-Fix:** Bei leerer Online-Liste Notch auf echtem Paper 26.3 zu Whitelist, Operatoren und Bans hinzugefügt und wieder entfernt. Fünf ungültige Namen abgelehnt. Nächster Schritt: Backups, Merge, Rollback und Plan 5a/5b.
