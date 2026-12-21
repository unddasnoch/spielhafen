# Etappe 3 – Abnahme, 21.12.2026

Git-Basis vor Ausbau: 49624ab. Das aktualisierte Panel läuft lokal auf http://127.0.0.1:3000. Bestehende Instanz 34c17999f4fe und Nutzerwelt erhalten, Minecraft-Ping 127.0.0.1:25565 Paper 26.3 bestätigt. Login mit bestehendem Passwort; eigenen PaperMC-Kontakt in der UI speichern. Für die Spielersteuerung der Altinstanz einmal im Panel „Neu starten“ wählen. Keinen Nutzer-Server ohne Auftrag löschen oder stoppen.

**Geprüft:** 28 Tests, Typprüfung, Vorlagenprüfung, npm audit. Zwei temporäre Server nach ausdrücklicher EULA-Zustimmung vom 21.12.2026 (SHA-256 73fedea04d8565306f0c5580c86b07c3bb12acd95b54f633b710bd1b332d4beb). Parallel 26.2 auf 25566 und 26.3 auf 25567, unabhängige Steuerung, Portkonflikt, Sperren, Name/RAM/Port, Upgrade auf 26.3 mit Dateivergleich der 234,3-MiB-Kopie, Neustart, Containerwechsel mit gleichem Volume, Löschschutz und Löschung über API. Beide Testvolumes und Testbackup entfernt.

Browser: Kontakt, Metriken, Suche, Sperren, Stoppen und Bearbeiten, Speichern und Starten, Texteditor, UTF-8, Whitelist und Löschdialog. API: Logs, unbekannte Optionen, Kommentare nach kontrolliertem Stopp, Whitelist, OP, Ban und Aufheben. Nutzer trat Test B bei, Kick und temporärer Ban im Log bestätigt, Entsperrung geprüft.

**Grenzen:** Ping kurz verzögert; Paper normalisiert beim Start Kommentare, fehlende eigene Zeilen werden beim Panel-Stopp vorangestellt. Editor nur für freigegebene Schlüssel. Schreibaktionen global serialisiert. Kein vollständiger Config-Merge oder Ein-Klick-Rollback. Nächster Schritt: OK für Etappe 4 abwarten.
