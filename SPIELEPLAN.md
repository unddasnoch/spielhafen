# Spieleplan: 30 Spiele (Ergänzung zu UEBERGABE.md, Stand 23.12.2026)

Dieser Plan ersetzt in UEBERGABE.md den Abschnitt „Danach“. Aufgaben A bis C bleiben zuerst dran.

## Auswahl
Es gibt keine offizielle Rangliste der One-Click-Hoster. Die Liste ist eine eigene Auswahl aus Hoster-Katalogen und bekannten Spielen; die Reihenfolge ist keine Beliebtheits-Messung.

**Laufzeit** ist eine Ersteinschätzung und vor jeder Integration an der offiziellen Anleitung zu prüfen.

## Die 30
| # | Spiel | Stand | Laufzeit / Besonderheit | Welle |
|---|---|---|---|---|
| 1 | Minecraft Java (inkl. Modpacks) | gebaut | Java | – |
| 2 | Counter-Strike 2 | Beitritt offen | SteamCMD, Linux, Token | – |
| 3 | Enshrouded | Beitritt offen | SteamCMD, Wine | – |
| 4 | GTA San Andreas (open.mp) | Beitritt offen | Linux | – |
| 5 | Palworld | neu | SteamCMD (App 2394010), Linux | 1 |
| 6 | Valheim | neu | SteamCMD, Linux | 1 |
| 7 | Satisfactory | nur Karte | SteamCMD, Linux | 1 |
| 8 | Terraria | nur Karte | Linux | 1 |
| 9 | Project Zomboid | neu | SteamCMD, Linux | 1 |
| 10 | 7 Days to Die | neu | SteamCMD, Linux | 1 |
| 11 | Factorio | neu | Linux | 1 |
| 12 | Rust | neu | SteamCMD, Linux, viel RAM | 2 |
| 13 | ARK: Survival Evolved | neu | SteamCMD, Linux, sehr groß | 2 |
| 14 | Garry's Mod | neu | SteamCMD, Linux, Token | 2 |
| 15 | Unturned | neu | SteamCMD, Linux | 2 |
| 16 | Don't Starve Together | neu | SteamCMD, Linux, Token | 2 |
| 17 | Core Keeper | neu | SteamCMD, Linux | 2 |
| 18 | Soulmask | neu | SteamCMD, Linux prüfen | 2 |
| 19 | Minecraft Bedrock | neu | Linux, eigener Ping | 2 |
| 20 | Hytale | neu | Java, Konto-Anmeldung prüfen | 2 |
| 21 | V Rising | neu | SteamCMD, Wine | 3 |
| 22 | Sons of the Forest | neu | SteamCMD, Wine | 3 |
| 23 | ARK: Survival Ascended | neu | SteamCMD, Wine/Proton, sehr groß | 3 |
| 24 | Conan Exiles | neu | SteamCMD, Wine | 3 |
| 25 | Windrose | neu | offizielles Docker-Image für Linux | 3 |
| 26 | Space Engineers | neu | Wine, aufwendig | 3 |
| 27 | DayZ | neu | SteamCMD, Steam-Konto und Linux-Stand prüfen | 4 |
| 28 | Arma 3 | neu | SteamCMD, Steam-Konto prüfen, Mods | 4 |
| 29 | Arma Reforger | neu | SteamCMD, Linux | 4 |
| 30 | GTA V (FiveM) | nur Karte | Linux, eigener Lizenzschlüssel | 4 |

Zusätzliche Wünsche außerhalb der 30: CS:GO Legacy, Battlefield 3 (Venice Unleashed).

## Reihenfolge
### D) Gemeinsamer Unterbau (vor dem ersten neuen Spiel)
Heute hat fast jedes Spiel eigenen Code. Für 30 Spiele braucht es:
1. **Ein SteamCMD-Adapter** (App-ID, Plattform, Anmeldung, Fortschritt, Speicherprüfung), ausgehend von `packages/docker/enshrouded.ts`.
2. **Vorlage pro Spiel** (`templates/<id>.yaml`): Ports (auch mehrere), RAM, Speicher, Startprofil, Konfigdateien, Lizenzen, Schlüssel.
3. **Basis-Images:** SteamCMD-Linux, SteamCMD-Wine, Java.
4. **Statusabfrage** als Bausteine: Log-Marker, Steam-Query (UDP), Minecraft-Ping.
5. **Eine Oberfläche**, die aus der Vorlage entsteht (Start/Stopp, Konsole/Log, Einstellungen, Backups).

Abnahme: Enshrouded läuft über den neuen Unterbau wie vorher. Danach Palworld allein per Vorlage plus kleinstem nötigen Zusatz.

### Wellen
- **Welle 1** (7 Spiele): beliebte, einfache Linux-Server. Danach veröffentlichen, nicht auf alle 30 warten.
- **Welle 2** (9 Spiele): weitere Linux-Server.
- **Welle 3** (6 Spiele): Wine oder Sonderweg.
- **Welle 4** (4 Spiele): Konten, Schlüssel oder viele Mods.

## Ablauf pro Spiel (immer nur eines)
1. Offizielle Anleitung prüfen, Quelle und Datum in PLAN.md notieren. Kein belegter Downloadweg: zurückstellen.
2. App-ID, Ports, RAM, Speicher, Lizenz und Schlüssel in die Vorlage.
3. Plan zeigen, Freigabe abwarten, dann bauen.
4. Tests: Installation, Start, **Beitritt mit echtem Client**, Neustart mit erhaltener Welt, Backup und Wiederherstellung, Entfernen.
5. Ohne Client-Test als „Experimentell“ markieren.
6. Git-Commit, STATUS.md aktualisieren.
