# Etappe 4 – Abnahme, 21.12.2026

Panel aktualisiert und unter http://127.0.0.1:3000 gestartet, bestehendes Passwort. Nutzerinstanz 0b1ccf28df76 war gestoppt und bleibt gestoppt. EULA für isolierte Tests einschließlich Standarddateien, Upgrade und Rollback am 21.12.2026 erneut angenommen (SHA-256 73fedea04d8565306f0c5580c86b07c3bb12acd95b54f633b710bd1b332d4beb).

**Geprüft:** 35 Tests, Typprüfung, Vorlagenprüfung, UI-Build, npm audit, Zugriffsschutz (Backups GET und POST ohne Login: 401). Abschließender Docker-Integrationstest: Neuinstallation Paper 26.3/277, Login, Stopp, Start und Neustart bestanden. Testcontainer und Testvolumes entfernt.

**Offline-Fix 2f9415c:** Bei leerer Online-Liste Notch auf echtem Paper 26.3 zu Whitelist, Operatoren und Bans hinzugefügt und wieder entfernt. Fünf ungültige Namen abgelehnt.

**Etappe 4:** Plan 5a/5b angepasst. Isolierte Paper-Standarddateien für 26.2/135 und 26.3/277 in der Test-DB geprüft. Manuelle Sicherung, vorgezogener Fälligkeitstermin im echten Scheduler, Limit 2, Upgrade mit erhaltenen Nutzerwerten, Rollback mit identischen Weltprüfsummen, Startblockade und separat gestartete 26.2-Weltkopie bestanden. Browser: Zeitplan, manuelles Backup, ungültiger Name, Offline-Whitelist.

**Grenzen:** Paper integriert server.properties. JSON, YAML, INI und Konflikte per automatischem Test; das echte Upgrade erzeugte keinen Konflikt. Backups lokal im selben Docker-System, bei laufendem Server kurzer Stopp. Zeitplan aus, Standardlimit 5 je Server. Nächster Schritt: OK für Etappe 5a abwarten.
