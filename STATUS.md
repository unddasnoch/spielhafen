# Etappe 5b – Abnahme, 21.12.2026

**5b:** Eigene EULA-Zustimmung für temporäre Pack-Tests, unveränderte Revision. Pure Vanilla Server über API installiert: Fabric 0.16.5, Java 21, sieben Mods, Done (16.433s), Statusping 1.21.1. Mod-Entfernung im Betrieb abgelehnt. Browser: Suche, Versionswahl, Pack-Details und Popup bei fehlendem CurseForge-Key geprüft. Server Optimization 2.0 → 2.1 zweimal bestanden: Sicherung, 11 Mods, ScalableLux entfernen und hochladen im Stopp, max-players=17 und Ping 1.21.11 bestätigt. Testcontainer und Volumes entfernt. PokeClash: 39 Einträge beim Lesen des Manifests übersprungen. Zusätzlicher VanillaPlus-Test: Ping 26.3, REI-Rezeptfehler; Done in letzten 100 Zeilen nicht gefunden. Test sucht jetzt zusätzlich im Containerlog. 45 Tests bestanden, CurseForge nur mit simulierten Antworten. Freigabe abwarten.

**Startseite und Katalog:** Originalbilder lokal: GitHub-Avatare von PaperMC, PurpurMC, MinecraftForge, NeoForged, QuiltMC und Modrinth, Fabric API von Modrinth, Minecraft-Favicon und CurseForge-Favicon über Google. Alle neun Bildrouten mit Anmeldung HTTP 200. Rechte vor Veröffentlichung prüfen. Browser: Fabric-Karte öffnet zwölf Modrinth-Treffer. API: für Quilt, Forge und NeoForge jeweils zwölf Treffer. CurseForge ohne echten Schlüssel nicht live geprüft. Pack-Installation und Versionsprüfung folgen in 5b.

Panel aktualisiert und unter http://127.0.0.1:3000 gestartet, bestehendes Passwort. Nutzerinstanz 0b1ccf28df76 war gestoppt und bleibt gestoppt. EULA für isolierte Tests einschließlich Standarddateien, Upgrade und Rollback am 21.12.2026 erneut angenommen (SHA-256 73fedea04d8565306f0c5580c86b07c3bb12acd95b54f633b710bd1b332d4beb).

**Etappe 4:** Plan 5a/5b angepasst. Im Docker-Test: Standarddateien, manuelle und zeitgesteuerte Backups, Aufbewahrung, Upgrade 26.2 auf 26.3, Rollback mit identischen Weltprüfsummen, Startblockade und separat gestartete Weltkopie bestanden.

**Offline-Fix 2f9415c:** Bei leerer Online-Liste Notch auf echtem Paper 26.3 zu Whitelist, Operatoren und Bans hinzugefügt und wieder entfernt. Fünf ungültige Namen abgelehnt.

**Schlüsselverwaltung 9446163:** Typprüfung und Tresortest bestanden. Browser mit Zufallswert: Speichern, Maske, negative Live-Prüfung bei CurseForge und API-Löschung geprüft. Positiver Anbietercheck nur mit Testantwort; kein echter Key vorhanden. Zuordnung zum Entwurf und Übernahme je Server im Test geprüft. Noch kein aktuelles Spiel benötigt einen Token. ZFS nur nach 9 vorgemerkt.

**5a 65fd505:** Eigene EULA-Zustimmung für sieben temporäre Testserver. Alle sieben direkt installiert, Done-Log, Ping, Dateien und Stopp bestätigt. Browser: Vanilla installiert. API mit Standarddateien: sechs sofort erfolgreich. NeoForge nach Fehlern mit isoliertem Erststart ohne Portfreigabe erfolgreich: 26.3.0.119, Minecraft 26.3, Java 25, Done und Ping bestätigt. Testcontainer und Testvolumes entfernt. 39 Tests, Typ- und Vorlagenprüfung bestanden. Freigabe für 5b abwarten.
