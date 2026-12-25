# Arbeitsstand, Version 0.24.0, 25.12.2026

**Teil 1 von 3 umgesetzt: Automatisierte Aktionen mit Zeitschaltuhr.** Pro Server gibt es in den Serverdetails den Tab „Automation“ (auch für Minecraft): Aktionen mit Intervall (Minuten/Stunden), täglich/Wochentage (HH:MM) oder einmaligem Zeitpunkt; Schritte: Server starten/stoppen/neu starten oder Konsolenbefehl senden, jeweils mit optionaler Wartezeit danach (max. 600 s je Schritt, 900 s gesamt). Aktionen lassen sich anlegen, bearbeiten, pausieren, löschen und sofort ausführen; angezeigt werden nächste Ausführung und letzter Lauf inkl. Fehler. Der Scheduler läuft im Panel (15-s-Tick, SQLite `automation:tasks`), holt fällige Aktionen nach Panel-Neustart nach und deaktiviert Aktionen gelöschter Server. Konsoleneingabe gibt es jetzt auch im Terminal-Tab für Minecraft, Terraria, Bedrock (FIFO) sowie V Rising und Palworld (RCON laut Serverkonfiguration); andere Spiele werden klar abgelehnt. Beim Serverlöschen werden zugehörige Aktionen entfernt.

**Geprüft:** 100 Tests (`npm test`, davon 6 neue für Zeitpläne/Schrittvalidierung), `npm run check`, `npm run templates`, Webbundle. Live-Test mit temporärem Panel und echtem Terraria-Server: Validierungsfehler, Anlegen (Intervall 60 min), Update auf täglich Mo/Mi/Fr 04:00, Pausieren/Aktivieren, Konsolenbefehl, manueller Ablauf „say Automations-Test, 2 s warten, Neustart“ (Erfolg, Log enthält Befehl, Server wieder online), echte einmalige Ausführung durch den Scheduler-Tick (Erfolg, danach deaktiviert), Serverlöschung entfernt Aktionen. Keine Restcontainer/-volumes zurückgeblieben.

**Offen:** UI-Durchklick im Browser für die neue Automation-Seite; Konsoleneingabe für V Rising/Palworld nur statisch geprüft (RCON muss in der Serverkonfiguration aktiviert sein); weitere RCON-Spiele (Project Zomboid, Rust, ARK, Conan, 7DTD-Telnet) könnten später ergänzt werden.

## Teil 2 (geplant): Update-Prüfung und Updates
Geplant: effiziente Versionsprüfung je Spiel-Familie (SteamCMD-Builds, offizielle APIs für Bedrock/Factorio/Terraria/Windrose, Minecraft-Versionen), Update-Hinweis auf „Meine Server“ inkl. laufender Server, Ein-Klick-Update mit Stopp/Backup/Neustart und optional automatische Updates.

## Teil 3 (geplant): Modding
Geplant: einfaches Liste/Installieren/Entfernen von Mods in Spielen, in denen das sicher möglich ist (z. B. Minecraft JARs/Plugins + Modrinth, Factorio-Mod-ZIPs, Bedrock-Addons, 7 Days to Die, ggf. weitere).

## Bisher
- Version 0.23.0: Bedrock, Factorio, Windrose, V Rising und Sons of the Forest integriert; Windrose-Livetest bestanden, API-Flows aller fünf geprüft; 94 Tests. Version 0.23.1: Katalogbuttons heißen einheitlich „Weiter →“.
- Ältere Etappen: Minecraft Java (7 Arten + Modpacks), open.mp, Enshrouded, CS2, CS:GO Legacy, FiveM, Terraria, Battlefield 3/VU, 12+2 SteamCMD-Titel, Weihnachtstheme (läuft 31.12.2026 23:59:59 aus), Docker-Aufräumlogik, Spiel-Icons, grüne Start-/rote Stop-Buttons.
