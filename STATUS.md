# Arbeitsstand 0.75.1 – 29.12.2026

**Diagramm-Fix 0.75.1:** Klammerfehler in der Verlaufsberechnung behoben (CPU/RAM/Netzwerk lagen zuvor flach am unteren Rand); Ringe für Server/Nodes kleiner und dezenter. Browser-Fixture erneut geprüft.

**Startseiten-Diagramme 0.75.0:** Die Live-Kacheln zeigen halbtransparente Diagramme im Hintergrund: CPU/RAM und Netzwerk (Download/Upload) als Verlauf der letzten 24 Messungen, Server/Nodes als Ringdiagramm. Nur dekorativ, Inhalte und Bedienung unverändert.

**Bezeichnung 0.74.2:** Die Karte heißt jetzt „Arbeitsspeicher (RAM + JVM-Puffer)“ (EN: „Memory (RAM + JVM buffer)“); Hinweise, ARIA und Speichern-Zeile in einfacher Sprache.

**Layoutfix 0.74.1:** Java-Heap- und CPU-Karte liegen wieder nebeneinander im selben `.resource-fields`-Raster (Einrichtung, Meine Server → Einstellungen, Minecraft-Einrichtung).

**Java-Spiele:** Minecraft, Hytale und Project Zomboid nutzen dieselbe Java-Heap-Auswahl (HeapField, 1–64 GiB, Regler/Eigen, Empfehlung) statt roher „Java-Speicher“-Eingabe. Docker-RAM folgt automatisch als Heap + 1024 MiB JVM-Puffer; der Hinweis im Feld ist kurz. Hytale nutzt `HeapMiB` (Alt: `HeapGiB`) und `SPIELHAFEN_JAVA_HEAP_MIB`, Project Zomboid setzt `-Xms`/`-Xmx` in `ProjectZomboid64.json`. Konfigurationseditor, Einrichtung und Hytale-Bauplan blenden das Rohfeld aus; Einstellungen speichern Heap + CPU und erzeugen den Container mit neuem Env neu.

**Neu 0.73:** Servername als Pflichtfeld auch bei Keyless-SteamCMD-Spielen (Palworld, Valheim, Satisfactory, Rust u. a.), CS2 und Enshrouded; eigene Namen werden gespeichert und in „Meine Server“, Port- und Node-Übersicht verwendet. Alle Einrichtungsassistenten nutzen `<SetupNameField>`. Drafts ohne Namen fallen auf den Spielnamen zurück.

**Geprüft 0.74:** `npm run check`, `npm run templates`, Web-Build, `npm test` (220/220). Isoliertes Testpanel: `prepare` speichert Heap und CPU und berechnet `memoryMiB = heap + 1024` für Hytale und Project Zomboid; Hytale-Konfig-API filtert `HeapGiB`/`HeapMiB` und lehnt direkte Heap-Änderungen ab. Docker-Test: Container-Neuerstellung setzt RAM-Limit, CPU, Restart-Policy und `SPIELHAFEN_JAVA_HEAP_MIB`. Browser-Fixture Hytale/Project Zomboid: kein Java-Speicher-Feld, HeapField mit Empfehlung 6 GiB, nur CPU-Karte, `prepare` sendet `heap` in MiB. Bash-Syntax beider geänderten `run.sh` bestanden. Project-Zomboid-Image/Heap-Datei nicht real gestartet.

**Ziel für den Praxistest:** Ein zentrales Panel auf dem VPS mit gültigem HTTPS und ein lokales Spielhafen-Panel auf dem Spielhost. System → Nodes: zentral Einmalcode erzeugen, lokal koppeln und Server auswählen. Der separate Docker-Agent aus 0.67 dient ausschließlich dem Monitoring.

**VPS:** Auf dem lokalen Panel unter Nodes Spielportpakete für Linux und Docker Compose generieren. Pro Spielhost einen eigenen Tunnelplatz 1–16 und freie öffentliche Spielports verwenden. Die Zentrale benötigt separat HTTPS. Beide Pakete manuell starten und bei Entkopplung, Portwechsel oder Löschung separat stoppen. Der ältere Weg VPS-PANEL unter Weg & Zugriff veröffentlicht ein zu Hause betriebenes Panel.

**Bisher:** Hoststatus, Start/Stopp/Neustart für zugewiesene Server. Ferninstallation für drei Terraria-Profile (TShock live geprüft). Zeitlich begrenzte Logansicht und feste Konsolenbefehle. Einzelne Textdateien und Konfigurationsfelder für gestoppte Server mit Konfliktprüfung. Remote-Backups, Terraria-Weltumzug und VPS-Spielporttunnel. Rollen, 2FA, Datenbanken, Erweiterungen, Portübersicht und LAN-Firewall vorhanden.

**Weitere Tests (vorher bestanden):** `NODE_WORLD_LIVE=1 NODE_TSHOCK_LIVE=1 node scripts/tshock-live.ts`: zwei TShock-Server, drei lokale Panelprozesse, Welttransfer und Ziel-Restore. `scripts/vps-tunnel-live.ts` mit und ohne `NODE_TUNNEL_LIVE=1`: TCP/UDP und TLS-Negativtests. `PANEL_MEMBER_DOCKER_TEST=1`: Delegierte, Backup/Restore, Dateifreigabe.

**Offen:** Öffentliche VPS-/CGNAT-Abnahme, DNS, Zertifikate, Firewall, Linux-Neustart und NAS, VPN/Relay und echte Spielclients (Terraria, FiveM, Rust, CS2, BO3, Hytale, Project Zomboid). Vollständige Servermigration, weitere Ferninstallationsprofile, Minecraft-/SQL-Fernbackup-Praxistests, weitere Spielekonsolen. UI: Formulare, Leerzustände, Katalogfilter, Minecraft-Vergleich, Patch Notes und Screenreader.