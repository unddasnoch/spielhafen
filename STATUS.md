# Spielhafen 2.0 · Etappe 14 in Arbeit · 31.12.2026

`v2`, G13 siehe `git show c56c64c:STATUS.md`. G14 offen, nächster Schritt A14.2 nach Lizenz-/Testentscheidung. Kein produktiver Wechsel, keine öffentliche Freigabe, keine Anbieteranmeldung. Testressourcen entfernt.

A14.1: 37 Karten, nach Gruppierung 40 Spiel-IDs wie Website 3799dd8. 39 verwaltete Typen, Dune gesondert. `tests/g14-matrix.json`: 60 Zeilen inklusive optionaler Profile. Von 208 ursprünglichen Fällen 42 live, 5 teilweise, 9 Metadaten, 117 blockiert, 26 zurückgestellt, 2 nicht anwendbar, 7 offen. Valheim (1,91 GB) optional. Matrix per `node scripts/g14-matrix.ts --site --check` geprüft.

- `scripts/g14-terraria.ts`: Vanilla 1.4.6.1 → 1.4.6.2, tModLoader 2026.10.3.0 → .1, TShock 6.1.0 → 6.2.1. Offline-Starts, TCP 7777, Seed 147258369 im Weltkopf, Restore und Update mit Bytevergleich, fehlende Konfiguration Exit 42 und Wiederanlauf. TShock-Startschutz ergänzt. Limit nur aus Datei belegt.
- `scripts/g14-openmp.ts`: 1.5.8.3079 → 1.6.7.3218, Wiederherstellung, Spieldatenmarker. UDP-Antworten bestätigten Namen, Limits 12/13/14 und Passwortstatus aus/an/aus. `scripts/openmp-rcon-live.ts` mit Testdatei bestanden.
- npm run check/templates und npm test (298 bestanden, 3 übersprungen). Spiele über vorhandene Docker-Skripte, keine durchgängige Go-Installation.

Minecraft Java und Bedrock: aktuelle EULA-Zustimmung fehlt. Factorio: Nutzungsbedingungen offen, beide Kanäle 2.1.28. Core Keeper: SteamCMD und Steam-Bedingungen offen. Ohne Zustimmung keine Installation. Weitere Nachweise für Passwortwirkung, Erweiterungen, Fehlstart und echte Clients siehe Matrix.
