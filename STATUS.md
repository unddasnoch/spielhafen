# Spielhafen 2.0 · Etappe 10 in Arbeit · 31.12.2026

`v2`, G09 siehe `git show 4ee8067:STATUS.md`. G10 offen. Keine Router-, Firewall- oder Produktivänderungen. Kein öffentlicher Test. Persönlicher Routerzugriff entfällt. A10.3/6: CheckedTable und RunHost als Adapter. Reale geräteseitige Sperre und Einbindung in laufende Hostverwaltung fehlen. Ohne sicheren Routeradapter bleiben Änderungen gesperrt.

T10.03 Teilprüfung: `scripts/check-gateway-lab.sh` dreimal lokal mit Race bestanden. Echte UDP- und HTTP-Kommunikation auf zwei Loopback-Adressen in Docker ohne Netzwerkanschluss, simulierte Routerantworten. PCP ANNOUNCE, NAT-PMP-Versionshinweis, UPnP-IGD-v1-Beschreibung, überlange Antwort und abweichendes Ziel geprüft. Keine Freigabe durch Protokollerkennung. Hostdienst noch nicht angebunden.

T10.05: UPnP GetSpecificPortMappingEntry im isolierten Netz geprüft. Passende manuelle Dauerregel bleibt ohne Besitznachweis. Keine Schreibaktion. `backend/internal/database/gateway_test.go` verwendet SQLite und einen simulierten Router. T10.09 zusätzlich mit echtem Prozessabbruch nach simulierter Antwort. T10.16 mit simuliertem Gegenprüfer. PCP/NAT-PMP-Pakettests in `internal/network/wire_test.go`. Kein Gerätenachweis.

`frontend/router.tsx` separat in Chrome DE/EN 320/1440 mit `node scripts/check-router-ui.mjs` und externem playwright-core geprüft. Dialog noch nicht an laufendes Panel angeschlossen. Docker-Build mit Go vet/Race, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Keine Spiel-Downloads.

Offen: Autorisierte Router je Verfahren, Hostadapter und geschützte Anbindung, Geräteabgleich, reale Firewall- und Netzwechseltests, Unraid, externe Messung und echter Spielbeitritt von außerhalb samt bestätigtem Regelabbau. Kein Wechsel zu Etappe 11 vor G10.
