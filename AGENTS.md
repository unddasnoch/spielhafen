# Gameserver-Panel
Zu Beginn jeder Sitzung zuerst STATUS.md lesen, danach PLAN.md (Architektur und Etappen) und DECISIONS.md (Gründe). Ziel: selbst gehostete Ein-Klick-Gameserver ohne Linux-Vorkenntnisse.

- Im Projektordner mit Node ab 24.7, Docker Linux und `PAPER_CONTACT` (eigene E-Mail oder HTTPS-Kontaktseite): `npm ci`, `npm start`, http://127.0.0.1:3000. Prüfen: `npm run check`, `npm run templates`, `npm test`, `npm run live`. PowerShell ggf. `npm.cmd`.
- `node scripts/integration.ts` nur mit freiem Port 25565 und ausdrücklicher Nutzerzustimmung zum aktuellen Volltext für den Testserver (`TEST_EULA_REVISION` auf den bestätigten Hash setzen). Entfernt den temporären Testserver nach dem Lauf.
- Offizielle Anleitungen je Spiel prüfen. Keine stellvertretende EULA-Zustimmung, keine Geheimnisse in Logs, kein Shell-Zugriff über Nutzereingaben.
- Nach jedem größeren Schritt STATUS.md ersetzen (maximal eine Seite). Nur ausgeführte Tests als bestanden melden. Nach jeder Etappe auf Freigabe warten. Keine weiteren Doku-Dateien ohne Rückfrage.
