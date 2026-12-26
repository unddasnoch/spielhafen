# Arbeitsstand, Version 0.38.1, 26.12.2026

**Zweiter Server:** Der Fortschritt im Katalog folgt dem aktuellen Entwurf und der laufenden Installation. Beim ersten Prüfen eines neuen Standardports sucht `auto:true` bis zu 128 höhere Grundports mit freier Portgruppe. Keine automatische Änderung bei manueller Eingabe, gespeichertem Entwurf oder in den Einstellungen.

**Geprüft 0.38.1:** Typprüfung, Vorlagen, Bundle und 146 Tests erfolgreich, inklusive API mit Testreservierungen, +1, Portgruppe und Obergrenze. Isolierter Chrome-Test mit simulierten Antworten: vorhandener Satisfactory-Server, Schritt 1 ohne Häkchen, 7779 grün, manuelle 7777 rot und gesperrt. Keine zweite echte Spielinstallation ausgeführt.

**Portgruppen und Einrichtung:** `PortList` zeigt je Hostport und Protokoll den Zweck, ggf. den internen Port und den Status. Grundport verschiebt Zusatzports nach `hostOffset`. `inspectPorts` liefert alle Konflikte, `requirePorts` prüft erneut vor Erstellung und Wechsel. Minecraft berücksichtigt bei der automatischen Vergabe alle Reservierungen. `SetupGuide` zeigt eine kompakte Schrittleiste mit Vorschau.

**Geprüft 0.38.0:** Typprüfung, Vorlagen, Bundle und 146 Tests erfolgreich. Chrome mit isoliertem Panel (1280/390 px): Satisfactory 7777 TCP/UDP und 7778 TCP → intern 8888, Konflikt nur auf Zusatzport sperrt Fortfahren, leer gesperrt, neue freie Gruppe aktiv. Vorschau bedienbar, kein horizontaler Überlauf. Keine echte Installation, kein Clientbeitritt und kein Portwechsel an einem bestehenden Server getestet. Zusatzports bleiben vorlagengebunden.

**Spielekatalog:** Lokale Live-Suche über Namen, Kürzel, Profile und Beschreibungen. Statusfilter, Trefferzahl, Esc zum Leeren, Enter bei einem verfügbaren Treffer. Ein Tippfehler ab fünf Zeichen. Profile wie BO3 führen zur Spielauswahl.

**Geprüft:** Typprüfung, Templates, Bundle und 145 Tests grün. Isolierter Chrome-Test der Katalogkomponente (390/1280): 33 Karten, „minecarft“ → 2, „BO3“ → Call of Duty inklusive Enter, unbekannter Begriff → 0. Filter und Navigation im angemeldeten Panel noch nicht live getestet.

**Port-Eingaben: keine Spinner, leeren erlaubt, Installieren erst bei grünem Port (0.36.0):**
- **Ohne Vanilla-Pfeile:** Alle 9 Portfelder (direct-game, steam-game, enshrouded, fivem, openmp, terraria, venice, server.tsx/Minecraft, my-servers.tsx) tragen `className="port-input …"`, `inputMode="numeric"`; CSS `input.port-input{appearance:textfield}` + `::-webkit-inner/outer-spin-button{-webkit-appearance:none;margin:0}`.
- **Leeren → Feld leer:** Alle Portfelder nutzen `value={port||""}` (vorher bei FiveM/open.mp/Terraria/VU/Steam-Spielen/MyServers `value={port}` → zeigte „0“). Nach dem Leeren bleibt die Box leer, Rahmen neutral, Buttons deaktiviert.
- **Installieren/Fortfahren gesperrt bis Port grün:** `disabled={… || portCheck.state!=="ok" || …}` in direct-game (Lizenz prüfen/Bedingungen aktualisieren), steam-game (Lizenz prüfen), enshrouded (Lizenzen prüfen), fivem (FiveM installieren), openmp (Installieren und starten), terraria (Installieren und starten), venice (Bedingungen laden/aktualisieren) und Minecraft-ServerPanel („Speichern“/„Speichern und starten“); „Meine Server“ sperrt „Port übernehmen“ über `portOk && port!==item.port`.
- **Prüfung ohne `portTouched`:** `usePortCheck` läuft für den vorbelegten Port automatisch (500 ms nach Laden/Eingabe, ab 4 Ziffern); Server-/Minecraft-Einstellungen prüfen erst bei offenem Reiter „Einstellungen“; `code:"unchanged"` (aktueller Port) zeigt grünen Rahmen, aber keinen Toast. Doku aktualisiert (README, SETUP-INTERNALS 9c, DECISIONS, CHANGELOG 0.36.0, STATUS).

**Geprüft (0.36.0):** `npm run check`, `npm run templates`, `npm test` (**143 Tests** unverändert grün), esbuild-Bundle. **Browser (Temp-Panel 31897, Terraria-Formular):** `appearance: textfield` (Spinner aus), Startport 7777 → automatisch `port-input port-input-ok`, grüner Rahmen, Toast „7777 ist frei (TCP).“, Button „Installieren und starten“ aktiv; Feld geleert → `value=""`, Klasse `port-input`, Button deaktiviert; 31897 → `port-input-bad`, roter Rahmen, Toast „… Das Spielhafen-Panel selbst nutzt TCP 31897.“, Button deaktiviert; 45679 → grün + Toast + Button aktiv; Screenshot ohne Pfeile mit grünem Rahmen und Toasts. Temp-Panel/Tab danach entfernt.

**Offen:** Buttons sind kurz gesperrt, solange Debounce/Prüfung laufen (~0,5 s); Server prüft beim Absenden weiterhin erneut. „Meine Server“-/Minecraft-Einstellungen nutzen denselben Hook/Endpunkt, wurden nicht mit laufendem Server im Browser geklickt. Unverändert offen: VPS-/CGNAT-Automatik (Etappe 2), Node-Agent (Etappe 3), Tailscale/playit.gg mit echten Keys/Tunneln, `install.sh` auf echtem Linux-Host, BO3/CoD-Live-Tests, Weihnachtstheme bis 31.12.2026.

## Bisher (erledigt)
- **0.35.0:** Automatische Portprüfung an jeder Port-Eingabe (500 ms Debounce ab 4 Ziffern, `POST /api/port-check`, `packages/system/port-check.ts`, `usePortCheck`, grün/rot + Toast, „Meine Server“ ohne manuellen Prüf-Button), 143 Tests.
- **0.34.0:** Netzwerk-Kachel klickbar → Dialog „Wer nutzt wie viel Netzwerk?“ (Host + Container-Liste mit ↓/↑-Raten, `GET /api/overview/network`).
- **0.33.0:** Startseite mit Live-Block (CPU, RAM, Netzwerk, Server, Nodes nur bei Node-Flotte), Patch Notes in eigenem Reiter, `GET /api/overview`.
- **0.32.0:** Weitere Setup-Wege (Eigene IPv4, Alles auf dem Server, Privates VPN/Tailscale·ZeroTier, Relay-Host/playit.gg, Node-Flotte), Relay-/VPN-Container + Bestätigungsdialoge, Fehler-Modell mit `hint`/`fix`, `SETUP-INTERNALS.md`.
- **0.31.0 und früher:** Installationsskript `./install.sh`, First-Time-Assistent, CPU-/RAM-Limits + Auto-Restart, Patch Notes/Version, Weihnachtsdeko, CoD-Paket inkl. BO3 (experimentell), Mod-/Update-/Automation-Funktionen.
