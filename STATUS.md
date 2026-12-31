# Spielhafen 2.0 · Etappe 10 · Prüfstand abgeschlossen · 31.12.2026

`v2`, G09 siehe `git show 4ee8067:STATUS.md`. G10 offen. Keine Router-, Firewall- oder Produktivänderungen. Kein öffentlicher Test. Persönlicher Routerzugriff entfällt. A10.3/6: CheckedTable und RunHost als Adapter. Reale geräteseitige Sperre und Einbindung in laufende Hostverwaltung fehlen. Ohne sicheren Routeradapter bleiben Änderungen gesperrt.

T10.03 Teilprüfung: `scripts/check-gateway-lab.sh` dreimal lokal mit Race bestanden. Echte UDP- und HTTP-Kommunikation auf zwei Loopback-Adressen in Docker ohne Netzwerkanschluss, simulierte Routerantworten. PCP ANNOUNCE, NAT-PMP-Versionshinweis, UPnP-IGD-v1-Beschreibung, überlange Antwort und abweichendes Ziel geprüft. Keine Freigabe durch Protokollerkennung. Hostdienst noch nicht angebunden.

T10.05: UPnP GetSpecificPortMappingEntry im isolierten Netz geprüft. Passende manuelle Dauerregel bleibt ohne Besitznachweis. Keine Schreibaktion. `backend/internal/database/gateway_test.go` verwendet SQLite und einen simulierten Router. T10.09 zusätzlich mit echtem Prozessabbruch nach simulierter Antwort. T10.16 mit simuliertem Gegenprüfer. PCP/NAT-PMP-Pakettests in `internal/network/wire_test.go`. Kein Gerätenachweis.

`frontend/router.tsx` separat in Chrome DE/EN 320/1440 mit `node scripts/check-router-ui.mjs` und externem playwright-core geprüft. Dialog noch nicht an laufendes Panel angeschlossen. Docker-Build mit Go vet/Race, npm run check/templates, npm test (296 bestanden, 3 übersprungen). Keine Spiel-Downloads.

T10.09/16: Portänderung und mehr als 60 Sekunden alte Routerprüfung entwerten Status. Manuelle Zielanleitung in Chrome nur mit bestätigter LAN-Adresse. Go Race Datenbank/Netzwerk, TypeScript, Vorlagen und Chrome bestanden; npm test 296 bestanden, 3 übersprungen.

Ausdrücklich zurückgestellt: echte Router je Verfahren, Firewall- und Netzwechseltests, Unraid, externe Messung und echter Spielbeitritt samt bestätigtem Regelabbau. Geräteadapter und geschützte Produktivanbindung bleiben offen. G10 ohne Liveabnahme; Weiterarbeit an A11.1 freigegeben.
