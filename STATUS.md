# Arbeitsstand 1.15.0 – 30.12.2026

Etappe 3: Freiwillige Migration unter Backups. Lokaler Docker-Socket bzw. Windows Named Pipe, `PANEL_STORAGE_ROOT` aus Etappe 2 erforderlich. SQLite `storageMove:<kind>:<owner>` hält Phasen und Zuordnung fest. `migration.ts` prüft Platz, Eigentumslabels, Mounts, Dateiinhalte und Rechte, übernimmt die Containerkonfiguration und behält Original, separate Sicherheitskopie und Ziel. Externe Datenbanken bleiben separat. Keine produktive Migration und kein Neustart des lokalen Panels.

`npm run audit:migration`: Docker Desktop, isolierte Testvolumes und Node-Testcontainer mit Enshrouded-Zuordnung. Gestoppt/laufend, manuelle Rückkehr mit erhaltener Änderung, simulierter Startfehler und Abbruch nach Sicherung bestanden. Platzmangel rechnerisch geprüft. Kein harter Prozessabbruch, kein voller Datenträger, kein echter Clientbeitritt. Zeitstempel beim Kopieren mit 2 s Toleranz geprüft; Windows kann Linux-Rechte abweichend abbilden. Sondernetzwerke, weitere beschreibbare Mounts, Links und Spezialdateien gesperrt.

Einzelmessungen in ms (klassisch Windows / Pool Windows / Pool Linux-Panel auf Docker Desktop): Konfiguration lesen 599/232/91, speichern 1160/394/158, Backup 608/410/302, Restore 1364/1005/726. Kleine Testdaten. Kein Vergleich großer Welten. 242 Tests bestanden, 3 übersprungen; TypeScript, Vorlagen und Web-Bundle geprüft. Chrome: isolierte Komponente mit simulierten Zuständen bei 360 und 1280 px. Kein vollständiger UI-API-Durchlauf. `npm run live` blockiert durch fehlenden PAPER_CONTACT. NAS, Podman, native Linux-Hosts und reale Spielinstallationen offen.

Nach Freigabe Etappe 4 gemäß zentralem Plan. Keine automatische Entfernung alter Volumes oder Container.
