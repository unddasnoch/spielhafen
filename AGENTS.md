# Gameserver-Panel
Zu Beginn jeder Sitzung zuerst STATUS.md lesen, danach PLAN.md (Architektur und Etappen) und DECISIONS.md (Gründe). Ziel: selbst gehostete Ein-Klick-Gameserver ohne Linux-Vorkenntnisse.

- Im Projektordner mit Node ab 24.7 und Docker Linux: `npm ci`, `npm start`, http://127.0.0.1:3000. PaperMC-Kontakt im Panel speichern. Prüfen: `npm run check`, `npm run templates`, `npm test`, `npm run live` (CLI: `PAPER_CONTACT` auf eigene E-Mail oder HTTPS-Kontaktseite setzen). PowerShell ggf. `npm.cmd`.
- `node scripts/integration.ts` nur mit freiem Port 25565 und ausdrücklicher Nutzerzustimmung zum aktuellen Volltext für den Testserver (`TEST_EULA_REVISION` auf den bestätigten Hash setzen). Entfernt den temporären Testserver nach dem Lauf.
- Für Mehrserver-Tests mit eigener Zustimmung und freien Ports: `node scripts/multi.ts create`, dann `players`, `backups`, `restore`, `cleanup` als jeweiliges Argument. Nur im isolierten Testbestand verwenden. Der Zeitplantest setzt den Fälligkeitstermin vor. Vor dem Löschen immer Eigentümer und Container prüfen.
- Offizielle Anleitungen je Spiel prüfen. Keine stellvertretende EULA-Zustimmung, keine Geheimnisse in Logs, kein Shell-Zugriff über Nutzereingaben.
- Nach jedem größeren Schritt STATUS.md ersetzen (maximal eine Seite). Nur ausgeführte Tests als bestanden melden. Nach jeder Etappe auf Freigabe warten. Keine weiteren Doku-Dateien ohne Rückfrage.
