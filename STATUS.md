# UI-Überarbeitung vor 5a – Abnahme, 21.12.2026

Panel aktualisiert und unter http://127.0.0.1:3000 gestartet, bestehendes Passwort. Nutzerinstanz 0b1ccf28df76 war gestoppt und bleibt gestoppt. EULA für isolierte Tests einschließlich Standarddateien, Upgrade und Rollback am 21.12.2026 erneut angenommen (SHA-256 73fedea04d8565306f0c5580c86b07c3bb12acd95b54f633b710bd1b332d4beb).

**Etappe 4:** Plan 5a/5b angepasst. Im Docker-Test: Standarddateien, manuelle und zeitgesteuerte Backups, Aufbewahrung, Upgrade 26.2 auf 26.3, Rollback mit identischen Weltprüfsummen, Startblockade und separat gestartete Weltkopie bestanden.

**Offline-Fix 2f9415c:** Bei leerer Online-Liste Notch auf echtem Paper 26.3 zu Whitelist, Operatoren und Bans hinzugefügt und wieder entfernt. Fünf ungültige Namen abgelehnt.

**UI-Test:** EULA separat für temporären Server angenommen. 36 Tests und Typprüfung bestanden. Browser gegen echtes Paper 26.3 auf 25588: Op/Deop mit wechselnder Sperre, Kick, Bann und Entbannung im Log bestätigt, beide Listen danach leer. Konsole: Enter, Icon, Live-Ausgabe, Verlauf ↑/↓ und wörtliches $HOME bestätigt. API GET/POST ohne Login 401. Im Stopp Eingabe und Senden gesperrt, API 400. Verlauf flüchtig, Ausgabe letzte 100 Zeilen. Nächster Schritt: OK für 5a abwarten.
