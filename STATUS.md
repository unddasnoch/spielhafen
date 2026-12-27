# Arbeitsstand, Version 0.41.0, 27.12.2026

**Sprache:** Standard `en`, System → Languages → Deutsch → Save language. `POST /api/language` speichert `en`/`de` zentral in SQLite. HTML setzt `lang` vor dem Laden des Bundles. Die JSX-Laufzeit übersetzt die Ausgabe über `english.json`. Neue Texte dort ergänzen. Unveränderte Daten mit `translate="no"` markieren. Isolierter Chrome-Test: Wechsel in beide Richtungen und Deutsch nach Neustart geprüft. Automatisch übersetzte Texte und zusammengesetzte Meldungen weiter redaktionell prüfen. Logs, Skripte und API-Rohdaten bleiben im Original.

**Tresor:** Nur Spiele mit Zugangsdaten. Vor der Einrichtung zeigt `serverKeys` den Bedarf an. Keine separaten Bauplanzeilen und kein Aufruf von `/api/plans` im Tresor.

**Aktuell:** Sechs experimentelle Docker-Profile in Spiele. Space Engineers als Test unter Baupläne → Integrieren. `kit-install.ts` prüft Optionen und Importordner, `images/managed-kit` enthält Linux-, Java- und Wine-Laufzeiten. GSLT, Klei und Hytale-Zugangsdaten über Tresor und temporäre Übergabe. Anbieter prüft Echtheit erst beim Start. Hytale-Token vor Neustart ggf. erneuern. Eigene Skripte bleiben Downloads; Integration setzt ein unterstütztes Profil voraus.

**Tests und nächste Schritte:** Typprüfung, Vorlagen, Bash-Syntax, API-Profilprüfung und Java 25 im Container geprüft. Echte Installationen, Spielbeitritte, vollständige Spieloptionen und Updates für manuelle Importe offen.

## Rückblick 0.39.0

**Katalog:** „Neues Spiel hinzufügen“ öffnet Baukasten, Skripteditor und JSON-Import. Spielbaupläne werden per `/api/plans` gespeichert, geteilt und bearbeitet. `/api/plans/check` prüft die Ports auf dem Panel-Rechner. Schema und Vorlagen: `packages/templates/blueprint.ts`, `server-kits.ts`. Kein Zugriff auf Shell oder Tresor beim Import. Keine Geheimnisse in den Klartext schreiben.

**Sieben Windows-Baupläne:** Garry’s Mod, Don’t Starve Together, Hytale, ARK: Survival Ascended, Space Engineers, DayZ und Arma 3. Jeweils konfigurierbares PowerShell-Skript zum Download, Anleitung und geschätzte Startwerte. Externe Ausführung, keine Verwaltung unter „Meine Server“. Anmeldung, zusätzliche Dateien und Manager je Spiel manuell. Spieloptionen sind eine Auswahl; für weitere Optionen lokale Konfiguration bzw. Skript bearbeiten.

**Tresor und Serverkarten:** Alle Katalogspiele und eigene Baupläne nach Spiel und Launcher mit Suche und Filter. Schlüsselfelder für integrierte Zugänge, Hinweise bei externen Verfahren. CS:GO-Legacy-Tokens jetzt zugeordnet. Serverübersicht gruppiert alle Hostports nach TCP und UDP.

**Geprüft:** `npm run check`, `npm run templates`, `npm test` (148 Tests), esbuild, Syntax aller sieben generierten PowerShell-Skripte. Chrome im isolierten Panel: alle Baupläne geöffnet, Baukasten → Kopieren → Einfügen → Import → erneut im Baukasten öffnen, Portprüfung, Tresor mit 34 Einträgen inkl. Testplan. Mobile Breite 390 px ohne horizontalen Überlauf. Anzeige FiveM und Rust mit simuliertem Inventar. Keine neuen Docker-Images angelegt.

**Offen:** Keine Live-Downloads, Scriptstarts, Logins oder Clientbeitritte für die sieben neuen Baupläne getestet. Frühere offene Themen: VPS/CGNAT-Automatik, Node-Agent, VPN/Relay mit echten Zugangsdaten, Linux-Installation und BO3-Clienttest.

**Vorher:** 0.38.1 Fortschritt je Entwurf, automatische freie Portgruppe; 0.38.0 kompakte Schrittleiste und Einzelprüfung je Port/Protokoll; 0.37.0 Katalogsuche; 0.35–36 automatische Portprüfung und gesperrte Installation bei Konflikt; 0.31–34 Setup, Live-Übersicht und Netzwerkdialog.
