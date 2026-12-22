# Enshrouded und Spielekatalog, 22.12.2026

Browserprüfung: acht Spielkarten, nur Battlefield 3 direkt im Katalog. [FiveM](https://docs.fivem.net/docs/server-manual/setting-up-a-server-vanilla/) und [BF3/VU](https://docs.veniceunleashed.net/hosting/setup-linux/) benötigen eigene Schlüssel. Satisfactory, Terraria und CS2 noch offen. CurseForge-Antrag teilweise ausgefüllt, nicht eingereicht.

Etappe 7: Experimenteller Enshrouded-Installer mit SteamCMD und Wine. Docker-Image gebaut, Lizenzdialog, Pausieren und Verwerfen im Browser geprüft. Typprüfung, Vorlagen und 48 Tests bestanden. Nutzer bestätigte beide Verträge für lokalen Test. Serverstart und Persistenz noch zu bestätigen.

**Etappe 6:** Nutzer bestätigte MPL 2.0 für lokalen Test. Offizielle Linux-Version 1.6.7.3218 per SHA-256 geprüft. Isolierter API-Test: GunGame und selbst kompiliertes Pawn-Skript mit Logmarker, jeweils UDP 17779 erfolgreich. Ungültige AMX und Wechsel im Betrieb abgelehnt. Kein GTA-Client-Beitritt getestet. Nächster Punkt: CurseForge-Antrag vorbereiten, keine Einreichung.

**Anbieter:** FTB (API und Linux-Installer erreichbar) bevorzugt. ATLauncher 145 öffentliche Treffer, Technic Tekkit-Server-ZIP erreichbar. Nur Metadaten und HTTP-Header geprüft, keine Installation dieser Anbieter. Quellen in PLAN.md. Weiter mit open.mp.

**Import:** .mrpack oder vollständiges Server-ZIP, 128 MiB Upload / 512 MiB entpackt. Versionen aus Manifest, variables.txt oder Loader-Dateinamen; keine Startskripte ausführen. Reine CurseForge-Verweise reichen nicht. Pure Vanilla Server per Datei hochgeladen, Entwurf fortgesetzt, 7 Mods, Done und Ping 1.21.1. Test-ZIP mit variables.txt: Config erkannt, start.sh ausgelassen. 47 Tests und Typprüfung bestanden. Als Nächstes Anbieterprüfung, open.mp, Antragsentwurf.

**Aktuell:** VanillaPlus 1.2-26.3: 18 Mods, Fabric 0.20.1, Java 25, Done (3.801s) im vollständigen Log und Ping 26.3. 279 REI-Rezeptfehler bleiben im Pack. Modrinth-Updates prüfen Datum, Serverfähigkeit, Loader und Minecraft-Version; passende aktuelle Minecraft-Version zuerst. API-Test Server Optimization 2.0 → 2.1: NeoForge für Fabric abgelehnt, Entwurf fortgesetzt, Backup, 11 Mods, max-players=17 und Ping 1.21.11 bestätigt. 46 Tests, Typ- und Vorlagenprüfung bestanden. Testressourcen entfernt. CurseForge-Antrag zurückgestellt, vor Etappe 6 Freigabe abwarten.

**Live-Diagnose:** Minecraft und Kategorien HTTP 200, Klasse 4471 bestätigt. Modpack-Suche HTTP 403 „Forbidden: API Key missing or invalid“, auch ohne Suchfilter. Tresor-Rundlauf und x-api-key unverändert. „Geprüft“ erfordert jetzt gültige Suchantwort. Neuer Live-Test: 403, Status gespeichert. 45 Tests und Typprüfung bestanden. Vor weiteren Arbeiten Drittanbieter-Freigabe und Speicherbedingungen klären; keine Downloads getestet.

**5b:** Eigene EULA-Zustimmung für temporäre Pack-Tests, unveränderte Revision. Pure Vanilla Server über API installiert: Fabric 0.16.5, Java 21, sieben Mods, Done (16.433s), Statusping 1.21.1. Mod-Entfernung im Betrieb abgelehnt. Browser: Suche, Versionswahl, Pack-Details und Popup bei fehlendem CurseForge-Key geprüft. Server Optimization 2.0 → 2.1 zweimal bestanden: Sicherung, 11 Mods, ScalableLux entfernen und hochladen im Stopp, max-players=17 und Ping 1.21.11 bestätigt. Testcontainer und Volumes entfernt. PokeClash: 39 Einträge beim Lesen des Manifests übersprungen. Zusätzlicher VanillaPlus-Test: Ping 26.3, REI-Rezeptfehler; Done in letzten 100 Zeilen nicht gefunden. Test sucht jetzt zusätzlich im Containerlog. 45 Tests bestanden, CurseForge nur mit simulierten Antworten. Freigabe abwarten.

**Startseite und Katalog:** Originalbilder lokal: GitHub-Avatare von PaperMC, PurpurMC, MinecraftForge, NeoForged, QuiltMC und Modrinth, Fabric API von Modrinth, Minecraft-Favicon und CurseForge-Favicon über Google. Alle neun Bildrouten mit Anmeldung HTTP 200. Rechte vor Veröffentlichung prüfen. Browser: Fabric-Karte öffnet zwölf Modrinth-Treffer. API: für Quilt, Forge und NeoForge jeweils zwölf Treffer. CurseForge ohne echten Schlüssel nicht live geprüft. Pack-Installation und Versionsprüfung folgen in 5b.

Panel aktualisiert und unter http://127.0.0.1:3000 gestartet, bestehendes Passwort. Nutzerinstanz 0b1ccf28df76 war gestoppt und bleibt gestoppt. EULA für isolierte Tests einschließlich Standarddateien, Upgrade und Rollback am 21.12.2026 erneut angenommen (SHA-256 73fedea04d8565306f0c5580c86b07c3bb12acd95b54f633b710bd1b332d4beb).

**Etappe 4:** Plan 5a/5b angepasst. Im Docker-Test: Standarddateien, manuelle und zeitgesteuerte Backups, Aufbewahrung, Upgrade 26.2 auf 26.3, Rollback mit identischen Weltprüfsummen, Startblockade und separat gestartete Weltkopie bestanden.

**Offline-Fix 2f9415c:** Bei leerer Online-Liste Notch auf echtem Paper 26.3 zu Whitelist, Operatoren und Bans hinzugefügt und wieder entfernt. Fünf ungültige Namen abgelehnt.

**Schlüsselverwaltung 9446163:** Typprüfung und Tresortest bestanden. Browser mit Zufallswert: Speichern, Maske, negative Live-Prüfung bei CurseForge und API-Löschung geprüft. Positiver Anbietercheck nur mit Testantwort; kein echter Key vorhanden. Zuordnung zum Entwurf und Übernahme je Server im Test geprüft. Noch kein aktuelles Spiel benötigt einen Token. ZFS nur nach 9 vorgemerkt.

**5a 65fd505:** Eigene EULA-Zustimmung für sieben temporäre Testserver. Alle sieben direkt installiert, Done-Log, Ping, Dateien und Stopp bestätigt. Browser: Vanilla installiert. API mit Standarddateien: sechs sofort erfolgreich. NeoForge nach Fehlern mit isoliertem Erststart ohne Portfreigabe erfolgreich: 26.3.0.119, Minecraft 26.3, Java 25, Done und Ping bestätigt. Testcontainer und Testvolumes entfernt. 39 Tests, Typ- und Vorlagenprüfung bestanden. Freigabe für 5b abwarten.
