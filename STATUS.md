# Arbeitsstand, Version 0.28.1, 25.12.2026

**Technik- und Speicherangaben je CoD-Profil (0.28.1):** Jede Profilkarte der Titelauswahl und die Setup-Seite (`DirectGamePanel`, neue optionale `facts`-Chips) zeigen jetzt Technik/Launcher, Download-Größe, Speicherbedarf, Spielerzahl und Karten/Spielmodi auf einen Blick. Stand:
- **Call of Duty** – LinuxGSM-Serverpaket · Linux-Container · UDP 28960 · Download ca. 1,2 GB · Speicher ca. 3 GiB · bis 64 Spieler · 16 Karten, 6 Spielmodi.
- **Call of Duty: United Offensive** – LinuxGSM-Serverpaket · Linux-Container · UDP 28960 · ca. 2,1 GB · ca. 5 GiB · bis 64 · 27 Karten, 9 Modi.
- **Call of Duty 2** – LinuxGSM-Serverpaket · Linux-Container · UDP 28960 · ca. 3,6 GB · ca. 8 GiB · bis 64 · 15 Karten, 5 Modi.
- **Call of Duty 4: Modern Warfare** – CoD4x-Serversoftware 21.2 · Linux-Container · UDP 28960 · ca. 3,1 GB · ca. 7 GiB · bis 64 · 21 Karten, 7 Modi.
- **Call of Duty: World at War** – LinuxGSM-Serverpaket · Linux-Container · UDP 28960 · ca. 6,5 GB · ca. 14 GiB · bis 64 · 23 Karten, 10 Modi.
- **Call of Duty: Black Ops III** (experimentell) – SteamCMD-App 545990 · Wine64-Container · UDP 27017 · ca. 3,9 GB Download · ca. 10 GiB inkl. Wine-Präfix · bis 18 Spieler · MP-Rotation über Playlist.

Download-Größen sind die Paketgrößen (LinuxGSM-Tarballs bzw. Steam-App 545990), der Speicherwert entspricht der panelweiten Mindestanforderung an freien Docker-Speicher (Reserve für Entpacken/Backups). CSS-Klassen `.cod-facts`/`.setup-facts` in `style.css`.

**Geprüft (0.28.1):** `npm run check`, `npm run templates`, 116 Tests, Webbundle (`app.js`/`app.css` 52,9 kB). Browser-Sichtprüfung (angemeldetes Panel): Titelauswahl zeigt alle sechs Karten mit vollständigen Faktenlisten (Technik, Download, Speicher, Spieler, Karten), Setup-Seite BO3 zeigt denselben Faktenkasten unter der Einleitung, keine Konsolenfehler/Alerts. Panel neu gestartet (0.28.1).

**Offen:** Unverändert: BO3 bleibt experimentell (Gametype-Schleife unter Wine, ~64 % eines CPU-Kerns und ~1,3 GiB RAM im Leerlauf, keine RCON-Antwort, kein Clientbeitritt getestet); klassische CoD-Profile: Clientbeitritt und echte Panel-Downloads der vier großen Pakete stehen aus. Speicherwerte sind Richtwerte, keine Live-Messung der Belegung nach Installation (außer BO3: dort ~3,6 GiB Serverdateien + Wine-Präfix beobachtet).

## Bisher (erledigt)
- **0.28.0:** Black Ops III als sechstes, experimentelles Profil `cod-bo3` im CoD-Paket (SteamCMD anonym, Wine64-Image, UDP 27017, Properties-Konfiguration `panel/server.conf`, Steam-Build-Update-Prüfung, Originalcover mit Badge „Experimentell“); CoD-Anzeigenamen bereinigt (reine Spieltitel ohne Launcher-/Paketnamen, reine Spielversionen 1.5b/1.51b/1.3/21.2/1.7, Profilkarten mit Jahr/Setting/Karten/Modi). BO3 live über Adapter getestet (Download 245 s, Build 4500243, Start/Lobby-Log, Konfiguration, Update-Check, Stopp, Löschen); unter Wine 8 und 10 gleiches Verhalten.
- **0.27.2:** Lichterkette oben (statisches Kabel, 12 Glühbirnen), glatte Schneewehen statt Musterkreisen, Schneemann-Canvas-Teile auf Teilbereiche zugeschnitten (82 % weniger Canvas-Pixel); 60 fps, Trace ohne Long Tasks.
- **0.27.1:** Weihnachtstheme ohne SVG-Repaints (Canvas-Bitmaps + Compositor-Transforms, `memo`); CoD-Platzhalter durch originale Steam-Header ersetzt; Pflichtaufgaben in `AGENTS.md`/`GAME-INTEGRATION-GUIDE.md` (Docker-Images aufräumen, originale Spielecover); ungenutzte CoD-Test-Images entfernt.
- **0.27.0:** Call of Duty als Paket mit fünf klassischen Profilen (LinuxGSM-Pakete, MD5, UDP 28960, Activision-ToU, Format `cod`, FIFO-Konsole, Update-Prüfung); `cod` komplett live getestet, die anderen vier mit vorbefüllten Volumes, Panel-API-Livetest.
- **0.26.x und früher:** Mod-Verwaltung inkl. Modrinth-Katalog (0.26.0), einheitlich grüne Primärbuttons/FilePicker (0.26.1), Update-Prüfung/Ein-Klick-Update/Auto-Updates (0.25.0), Automation (0.24.0), Bedrock/Factorio/Windrose/V Rising/Sons of the Forest (0.23.x) sowie ältere Etappen (Minecraft Java, open.mp, Enshrouded, CS2, CS:GO Legacy, FiveM, Terraria, Battlefield 3/VU, SteamCMD-Titel, Weihnachtstheme bis 31.12.2026 23:59:59).
