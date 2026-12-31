# Spielhafen 2.0 · Etappe 14 · 31.12.2026

G14 offen. 13 Pflichtvarianten einschließlich Valheim, 208 Fälle in `tests/g14-matrix.json`: 115 live, 30 teilweise, 33 offen, 26 externe/Clientprüfungen verschoben, 2 blockiert, 2 nicht anwendbar. Vorlauf und Inventar siehe `git show 4d1b7f9:STATUS.md`.

Einmalige Zustimmung für Minecraft, Factorio und anonymes SteamCMD Core Keeper verwendet. Wiederholungen zur Diagnose führten zu erneuten Downloads und frischen Testvolumes. Keine Portveröffentlichung. `scripts/g14-live.mjs` prüft die jeweilige Revision über TEST_REVISION. Keine automatische Wiederholung in CI.

- Java 26.4.1 Vanilla und Fabric 0.20.1, Paper 26.3 #278: Done, TCP 25565, Seed-Bytes 147258369 in entpackten Weltdateien vor/nach Kopier-Restore. SIGTERM 143. Keine vollständige NBT-Auswertung.
- Bedrock 1.26.71.1 und Preview 1.27.0.22: Online-Modus ohne Dienste fehlgeschlagen. Isoliert offline TCP6 19132, level.dat mit Seed, Restore, Exit 0. Fehlende Konfiguration separat mit Testprogramm Exit 42.
- Factorio Stable und Experimental beide 2.1.28 Build 88205. Nach Anpassung der Testkonfiguration UDP 34197, Seed über lokale RCON-Abfrage vor/nach Restore, Exit 0. Kein Versionswechsel.
- Core Keeper 27381648: direkter Start mit Xvfb und TERM-Weitergabe. Nach dem früheren Exit 137 vier Stopps mit Exit 0. UDP 7777, GameInfo, fehlende Konfiguration Exit 42, bytegleiches Restore. Nach Neustart 44.703 Bytes Welt, .pugbackup identisch zur restaurierten Welt (44.486 Bytes). Herstellerlog enthielt Zugangsdaten, deshalb im neuen Starter unterdrückt. Testvolume entfernt.
- Valheim 27032955: anonyme Installation, UDP 2457, Hafen14 in fwl2, Stopp über SIGINT zweimal Exit 0, bytegleiches Restore, DB-Generation 1 → 2. Leeres Passwort Exit 44. Steam-Verbindung im isolierten Netz gescheitert. Beide Tests manuell in Docker ohne veröffentlichte Ports.

Offen sind u. a. Updates, Rückkehr, Erweiterungen, Passwortwirkung und echte Beitritte. Keine durchgängige Go-Installation. `npm run check`, `npm run templates`, `npm test` (298 bestanden, 3 übersprungen), Matrixabgleich erfolgreich.
