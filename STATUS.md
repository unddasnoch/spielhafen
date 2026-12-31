# Spielhafen 2.0 · Etappe 14 · 31.12.2026

G14 offen. 12 Pflichtvarianten, 192 Fälle in `tests/g14-matrix.json`: 102 live, 25 teilweise, 34 offen, 24 externe/Clientprüfungen verschoben, 3 blockiert, 2 fehlgeschlagen, 2 nicht anwendbar. Valheim separat optional. Vorlauf und Inventar siehe `git show 4d1b7f9:STATUS.md`.

Einmalige Zustimmung für Minecraft, Factorio und anonymes SteamCMD Core Keeper verwendet. Wiederholungen zur Diagnose führten zu erneuten Downloads und frischen Testvolumes. Keine Portveröffentlichung. `scripts/g14-live.mjs` prüft die jeweilige Revision über TEST_REVISION. Keine automatische Wiederholung in CI.

- Java 26.4.1 Vanilla und Fabric 0.20.1, Paper 26.3 #278: Done, TCP 25565, Seed-Bytes 147258369 in entpackten Weltdateien vor/nach Kopier-Restore. SIGTERM 143. Keine vollständige NBT-Auswertung.
- Bedrock 1.26.71.1 und Preview 1.27.0.22: Online-Modus ohne Dienste fehlgeschlagen. Isoliert offline TCP6 19132, level.dat mit Seed, Restore, Exit 0. Fehlende Konfiguration separat mit Testprogramm Exit 42.
- Factorio Stable und Experimental beide 2.1.28 Build 88205. Nach Anpassung der Testkonfiguration UDP 34197, Seed über lokale RCON-Abfrage vor/nach Restore, Exit 0. Kein Versionswechsel.
- Core Keeper 27381648: zweimal UDP 7777, zweimal Exit 137 nach Stopp, kein Weltnachweis. Erste Diagnose: Signalweitergabe des Startskripts und Speichervorgang prüfen. Weitere Testinstallationen nur nach Freigabe.

Offen sind u. a. Updates, Rückkehr, Erweiterungen, Passwortwirkung und echte Beitritte. Keine durchgängige Go-Installation. `npm run check`, `npm run templates`, `npm test` (298 bestanden, 3 übersprungen), Matrixabgleich erfolgreich.
