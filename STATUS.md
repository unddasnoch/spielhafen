# Arbeitsstand 1.16.0 – 30.12.2026

Etappe 4: Gemeinsame Formulare in `ui.tsx` und `style.css`. Sichtbare Hilfen, rechts ausgerichtete 46 × 26 px große Schalter, zugänglicher Fokus, explizite Auswahl für unbekannte boolesche Vorgaben. `OptionField` für Erstellung und Kit-Profile mit Rücksetzsymbol, `BooleanSetting` für Konfiguration. Gemeinsame Dateiauswahl für SQL und Erweiterungen. Lokale Zeitangaben als Text mit Formatprüfung. Geöffnete Auswahlmenüs verwenden CSS `base-select`, soweit unterstützt.

Tests: `npm run check`, `npm run templates`, `npm test` (242 bestanden, 3 übersprungen). Web-Bundle erfolgreich, bestehende CommonJS-Warnung aus `vendor/snowflakes-comic.js`. `node scripts/check-controls.mjs` mit externem playwright-core über NODE_PATH und installiertem Chrome: isolierte Komponenten in DE/EN bei 360, 390, 768, 1024, 1366, 1920 und 2560 px, Tastatur, Touch-Emulation, Rücksetzen, lange Texte und Statusboxen. Keine vollständige Prüfung aller Dialoge, anderer Browser oder echter Spiele. Produktivpanel nicht neu gestartet, keine Bestandsdaten geändert.

Nach Freigabe Etappe 5: fünf dezente Netzwerkillustrationen mit statischer Alternative gemäß zentralem Plan.
