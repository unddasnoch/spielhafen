# Spielhafen 2.0 · Etappe 10 in Arbeit · 31.12.2026

`v2`, G09 siehe `git show 4ee8067:STATUS.md`. G10 offen. Keine Router-, Firewall- oder Produktivänderungen. Kein öffentlicher Test. Nächster Schritt A10.3: nach Freigabe Routermodell, Firmware, Verfahren und sicheren Zugriff auf Regelbestand klären. Keine ungeprüfte Unterstützung anzeigen.

`backend/internal/database/gateway_test.go` verwendet SQLite und einen simulierten Router. T10-Fälle einzeln im Masterplan. T10.09 zusätzlich mit echtem Prozessabbruch nach simulierter Antwort. T10.16 mit simuliertem Gegenprüfer. PCP/NAT-PMP-Pakettests in `internal/network/wire_test.go`. UPnP-Transport ohne Gerätenachweis. Ohne vertrauenswürdigen Besitznachweis sind Schreibaktionen gesperrt.

`frontend/router.tsx` separat in Chrome DE/EN 320/1440 mit `node scripts/check-router-ui.mjs` und externem playwright-core geprüft. Dialog noch nicht an laufendes Panel angeschlossen. Docker-Build mit Go vet/Race, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Keine Spiel-Downloads.

Offen: Autorisierte Router je Verfahren, Hostadapter und geschützte Anbindung, Geräteabgleich, reale Firewall- und Netzwechseltests, Unraid, externe Messung und echter Spielbeitritt von außerhalb samt bestätigtem Regelabbau. Kein Wechsel zu Etappe 11 vor G10.
