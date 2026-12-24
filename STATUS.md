# Arbeitsstand, Etappe 12 erweitert, 24.12.2026

UI-Politur: Alle Einrichtungsassistenten (CS2, Enshrouded, Steam-Keyless-Titel, FiveM, open.mp) nutzen nun zentrierte Aktionszeilen unter dem Formular und ein einheitliches Zwei-Spalten-Eingaberaster. Der Tresor hat dieselbe Aktionszeile. Die Regeln stehen verbindlich in `STYLEGUIDE.md`; CSS-Overrides wurden aufgeräumt und Fokus-Stile ergänzt.

CS:GO Legacy ist als dreizehnter gemeinsamer SteamCMD-Titel experimentell hinzugekommen. App 740, UDP 27015, eigener Konfigurationseditor und Steam-GSLT im Tresor; der Token wird nur über temporäre, geschützte Containerdateien beim Start an den Server übergeben. Das freigegebene Profil richtet sich auf die Legacy-Clientvariante; der eingefrorene Server und die Client-/Token-Kombination müssen noch live getestet werden.

Der gemeinsame keylose SteamCMD-/Linux-Unterbau umfasst zwölf Token-freie Titel plus CS:GO Legacy mit GSLT: Palworld, Valheim, Satisfactory, Project Zomboid, 7 Days to Die, Unturned, Core Keeper, Soulmask, Rust, ARK: Survival Evolved, Conan Exiles und Arma Reforger. Jeder Titel besitzt eine validierte Vorlage, ein eigenes Start-/Installationsskript, eine Katalogseite und dieselbe Verwaltung wie die bisherigen Spiele: Start/Stopp, Portwechsel mit mehreren Offset-Ports, lokaler/LAN-Zugriff, vollständige Backups mit Wiederherstellung/Export sowie Dateibrowser und Logs in „Meine Server“. Freigegebene Konfigurationseditoren gibt es zusätzlich für Palworld, Valheim und Project Zomboid.

Die offiziellen SteamCMD-App-IDs, Ports und Startwege wurden am 24.12.2026 anhand der Hersteller- bzw. Community-Dokumentation geprüft. Ports mit Offset werden gemeinsam reserviert und geprüft. Valve- und Spiel-Lizenzen müssen weiterhin ausdrücklich bestätigt werden; es werden keine API-Keys oder Tokens erfunden. Unturned ist ohne Token direkt per IP spielbar, erscheint aber ohne GSLT nicht in der öffentlichen Liste. Rust/ARK/Conan/Arma starten mit Standardname und ohne vorkonfigurierte Admin-/Passwort-Geheimnisse.

Wichtig: Die zwölf neuen Integrationen sind statisch, durch Typprüfung, Vorlagenprüfung, Tests und Bundle-Build geprüft. Ein echter Docker-Download und Clientbeitritt wurde in diesem Lauf nicht ausgeführt und bleibt je Spiel als Abnahme offen. Die vorhandenen Integrationen (Minecraft Java, CS2, Enshrouded, open.mp, FiveM) bleiben unverändert.

Noch nicht integriert: Minecraft Bedrock, Factorio, Terraria, V Rising, Sons of the Forest, ARK: Survival Ascended, Windrose, Space Engineers, Hytale, Garry’s Mod, Don’t Starve Together, DayZ, Arma 3 und Battlefield 3/Venice Unleashed. Davon benötigen einige persönliche Tokens/Konten oder Steam-Login; die übrigen wurden wegen abweichendem Betriebssystem (Wine/Windows), eigenem Downloadweg oder fehlender abschließender Prüfung bewusst zurückgestellt.

Bestanden: `npm run check`, `npm run templates`, `npm test` (68), Webbundle-Build.
