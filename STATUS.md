# Arbeitsstand 1.17.0 – 30.12.2026

Etappe 5: `network-map.tsx` und `network-map.css` zeichnen Standard, privates Netzwerk, öffentlichen Tunnel, eigenen VPS und Fleet als responsive SVGs. Integration in bestehende Wegauswahl, Systemprüfung, System und VPS-Konfiguration. Die bisherigen acht Setup-Pfade bleiben bis zur neuen Modusauswahl erhalten. Vorschau und tatsächlicher Agentenstatus sind getrennt. Spielports und HTTPS folgen im VPS-Formular der jeweiligen Auswahl. Keine Netzwerkänderungen.

Einmalige Animationen bis 1,44 s, Pause außerhalb des sichtbaren Bereichs oder in ausgeblendeten Tabs, statische Alternative bei reduzierter Bewegung im Betriebssystem oder Panel. Bewegungssymbol schon beim Einstieg verfügbar.

`npm run check`, `npm run templates`, `npm test` (242 bestanden, 3 übersprungen). Bundle erfolgreich mit bestehender CommonJS-Warnung aus `snowflakes-comic.js`. `node scripts/check-network-map.mjs` mit externem playwright-core über NODE_PATH und installiertem Chrome: 70 isolierte Diagrammansichten, DE/EN, sieben Breiten von 360 bis 2560 px, schnelle Wechsel, HTTPS/Spielports, Dauer, Scrollpause und beide Bewegungseinstellungen. Kein vollständiger Assistentendurchlauf und keine externe Verbindungsprüfung. Lokales Panel nicht neu gestartet.

Nach Freigabe Etappe 6 gemäß zentralem Plan: Konto, fünf Modi und wiederaufnehmbare Ersteinrichtung.
