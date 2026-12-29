# Arbeitsstand, Version 0.66.0, 29.12.2026

**Node-Flotte:** System → Nodes für alle Zugriffswege. Agent mit Node.js 24.7+, Kopplung per Einmalcode, Status und Widerruf. Entfernte Hosts brauchen HTTPS. Agent läuft im Vordergrund ohne Docker-Zugriff. Nächster Schritt: Dienstinstallation und externer HTTPS-Test, danach sichere Spielserver-Zuweisung und Migration per Backup.

**Geprüft 0.66.0:** Typprüfung, Vorlagen, Web-Build, 213 Tests mit OpenSSL. Echter Agent als separater Prozess am isolierten lokalen Testpanel: Kopplung, Ablehnung der Code-Wiederverwendung, Übersicht und Widerruf. Browser und zweiter physischer Host offen.

**VPS und CGNAT:** Unter „System → Weg & Zugriff“ erzeugt das Hauptkonto Docker-Compose-Pakete für den VPS und den Linux-Heimserver. Ein TLS-geschützter FRP-Tunnel veröffentlicht ausgewählte TCP-/UDP-Spielports. Caddy veröffentlicht bei VPS-PANEL und optional bei CGNAT die Panel-Anmeldung per HTTPS. Panel, Docker-Verwaltung und Spielserver bleiben auf dem Heimserver. Bei geänderten Spielports beide Pakete neu erzeugen und einspielen.

**Geprüft:** `npm run check`, `npm run templates`, `npm test` mit OpenSSL (213/213), Web-Build, Bash-Syntax und `git diff --check`. Isoliertes Docker-Netz mit den gepinnten Images: Compose, HTTPS über eine interne Test-CA, TCP, UDP, Ablehnung eines falschen Tokens und eines fremden TLS-Zertifikats. Chrome mit Test-API: Auswahl, Admin-Passwort und beide Downloads. Das Panel-Image erzeugt das Tunnelzertifikat auch mit seinem Standardbenutzer.

**Öffentliche Abnahme offen:** Auf einem echten VPS stehen DNS, Firewallfreigaben, öffentliche HTTPS-Zertifikatsausstellung und der Betrieb über einen realen CGNAT-Anschluss zum Test aus. Die Pakete wurden noch nicht produktiv ausgerollt.

**Vorherige Betriebsarbeiten:** 0.64.0 ergänzt zugewiesene Panel-Konten mit Lese- und Betriebsrechten. Rechte, Sitzungsisolation, Containeraktionen und Anmeldung in Chrome geprüft. SQL-Events und explizite Schemaänderungen aus 0.63.0 mit MariaDB und MySQL geprüft. Die persistente LAN-Firewall aus 0.62.0 wurde mit iptables im isolierten Container geprüft. Linux-Host-Neustart und NAS-Abnahme stehen aus.

**Weitere Betriebsetappen:** Externe VPN-/Relay-Live-Tests und Linux-/NAS-Abnahme. Clientbeitritte für Terraria/TShock, FiveM/ESX/QBCore, Rust/Oxide, CS2/Metamod/CounterStrikeSharp und BO3 stehen aus. Fremde TShock-6-Plugins sind pro Version zu prüfen.

**UI 0.61.x:** Direkter Katalogeinstieg, Serverdetails mit getrenntem Kopfbereich und Reitern (Chrome mit FiveM und NeoForge, 360/834/1280 px), Lesbarkeit, Tastaturfokus, reduzierte Bewegung, Schnellstart, Speicherstreifen, spielabhängige Einrichtung und FiveM-Ersatzportfeedback.

**Weitere UI-Punkte offen:** Formulare und Speicherstatus auf weiteren Seiten, Konsole und Logs, Leerzustände, weitere Katalogfilter und Coverprüfung, Minecraft-Vergleich, Bauplan-Dialoge, System-Zugriffsvergleich und Patch Notes. Vollständige Spielinstallationen und Screenreader-Abnahme stehen aus.
