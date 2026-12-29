# Arbeitsstand, Version 0.71.0, 29.12.2026

**Dateien und Einstellungen:** System → Nodes, lokal gestoppten Server auswählen und Inhalte suchen. Freigabe einer vorhandenen Begrüßungs-/Regeldatei oder eines unterstützten Konfigurationsfeldes für zehn Minuten. Nur lesen oder ein Schreibversuch. Host prüft Freigabe, Status und Dateihash. Eine Momentaufnahme pro Host, maximal 8 KiB. Keine freie Pfadwahl durch die Zentrale.

**Geprüft 0.71.0:** Typprüfung, Vorlagen, Web-Build, Diff, 215 Tests. `PANEL_MEMBER_DOCKER_TEST=1 node --test --test-name-pattern=Delegierte tests/auth-api.test.ts`: zwei lokale Panels mit isoliertem Docker-Testvolume, gesperrter Zugriff im Betrieb, Leserechte, Konflikt bei lokaler Änderung, Textänderung, Änderung von `maxplayers` bei unverändertem Passwort, Schutz vor Wiederverwendung. Browser, öffentlicher VPS und weitere Spielprofile offen.

**Fernkonsole:** Unter System → Nodes lokal einen zugewiesenen Server und optional Schnellbefehle freigeben. Maximal 15 Minuten, ein Server je Host, nur im Speicher. Zentrale zeigt gefilterte Logauszüge und je nach Spiel Spielerliste, Spielzeit oder Speichern. Logs können persönliche Daten enthalten. TShock nutzt den eigenen Konsolenpfad.

**Geprüft 0.70.0:** Typprüfung, Vorlagen, Web-Build, 215 Tests und Docker-Fernsteuerung mit Rechteprüfung. `NODE_TSHOCK_LIVE=1 node scripts/tshock-live.ts`: zwei lokale Panels mit TShock, Loganzeige, Leserechte, alte Freigabe und ungültiger Befehl abgelehnt, Weltdatei nach Fernspeicherung aktualisiert, Widerruf geprüft. Andere Spielkonsolen, Browser und öffentlicher VPS offen.

**Ferninstallation:** Unter System → Nodes ist eine Kopplung ohne Bestand möglich. Der lokale Administrator erlaubt für zehn Minuten einen Terraria-Installationsversuch auf einem festgelegten TCP-Port. Die Zentrale wählt Namen und Profil (Vanilla, tModLoader oder TShock). Installation mit lokaler Portbindung, automatischer Start und Freigabe zur Fernsteuerung.

**Geprüft 0.69.0:** Typprüfung, Vorlagen, Web-Build, 213 Tests mit OpenSSL und Docker-Fernsteuerungstest. `NODE_TSHOCK_LIVE=1 node scripts/tshock-live.ts`: zwei lokale Testpanels, TShock-Download, Installation, Start, Loopback-Portbindung, Profil, Plugin-Upload, Löschen. Freigabe nicht erneut verwendbar. Vanilla/tModLoader als Ferninstallation, externer VPS, Browser und Clientbeitritt offen.

**Node-Flotte:** Über System → Nodes im zentralen Panel einen Einmalcode erstellen, im lokalen Panel die HTTPS-Adresse der Zentrale, Code und bis zu 32 vorhandene Spielserver auswählen. Das lokale Panel meldet sich ausgehend und prüft jeden Start-, Stopp- oder Neustartauftrag gegen seine Freigabeliste. Schlüssel verschlüsselt im Tresor. Der separate Agent aus 0.67 dient ausschließlich dem Monitoring.

**Geprüft 0.68.0:** Typprüfung, Vorlagen, Web-Build, 213 Tests mit OpenSSL. `PANEL_MEMBER_DOCKER_TEST=1` mit `node --test --test-name-pattern=Delegierte tests/auth-api.test.ts`: Zwei lokale Panelprozesse über Test-Loopback, isolierter Docker-Testcontainer, Start/Neustart/Stopp und Rechteprüfung. Kein echtes Spiel, externer VPS oder Browser getestet.

**Nächste Schritte:** Backups und Migration, weitere Spielprofile für Ferninstallation und Dateiverwaltung. Das bestehende VPS-Tunnelpaket setzt das Panel auf dem Heimserver voraus; für ein Panel auf dem VPS ist die Integration offen.

**Geprüft 0.67.0:** Typprüfung, Vorlagen, Web-Build, 213 Tests mit OpenSSL. Lokales Testpanel und separater Agent: Kopplung, Code-Wiederverwendung abgelehnt, Übersicht und Widerruf. `scripts/agent-live.ts`: Shell-Syntax, Docker Compose mit HTTPS-Testgegenstelle, Kopplung, Container-Neustart und Wiederverbindung nach Netztrennung. Interaktive Linux-Installation, Host-Neustart, Browser und externer VPS offen.

**VPS und CGNAT:** Unter „System → Weg & Zugriff“ erzeugt das Hauptkonto Docker-Compose-Pakete für den VPS und den Linux-Heimserver. Ein TLS-geschützter FRP-Tunnel veröffentlicht ausgewählte TCP-/UDP-Spielports. Caddy veröffentlicht bei VPS-PANEL und optional bei CGNAT die Panel-Anmeldung per HTTPS. Panel, Docker-Verwaltung und Spielserver bleiben auf dem Heimserver. Bei geänderten Spielports beide Pakete neu erzeugen und einspielen.

**Geprüft:** `npm run check`, `npm run templates`, `npm test` mit OpenSSL (213/213), Web-Build, Bash-Syntax und `git diff --check`. Isoliertes Docker-Netz mit den gepinnten Images: Compose, HTTPS über eine interne Test-CA, TCP, UDP, Ablehnung eines falschen Tokens und eines fremden TLS-Zertifikats. Chrome mit Test-API: Auswahl, Admin-Passwort und beide Downloads. Das Panel-Image erzeugt das Tunnelzertifikat auch mit seinem Standardbenutzer.

**Öffentliche Abnahme offen:** Auf einem echten VPS stehen DNS, Firewallfreigaben, öffentliche HTTPS-Zertifikatsausstellung und der Betrieb über einen realen CGNAT-Anschluss zum Test aus. Die Pakete wurden noch nicht produktiv ausgerollt.

**Vorherige Betriebsarbeiten:** 0.64.0 ergänzt zugewiesene Panel-Konten mit Lese- und Betriebsrechten. Rechte, Sitzungsisolation, Containeraktionen und Anmeldung in Chrome geprüft. SQL-Events und explizite Schemaänderungen aus 0.63.0 mit MariaDB und MySQL geprüft. Die persistente LAN-Firewall aus 0.62.0 wurde mit iptables im isolierten Container geprüft. Linux-Host-Neustart und NAS-Abnahme stehen aus.

**Weitere Betriebsetappen:** Externe VPN-/Relay-Live-Tests und Linux-/NAS-Abnahme. Clientbeitritte für Terraria/TShock, FiveM/ESX/QBCore, Rust/Oxide, CS2/Metamod/CounterStrikeSharp und BO3 stehen aus. Fremde TShock-6-Plugins sind pro Version zu prüfen.

**UI 0.61.x:** Direkter Katalogeinstieg, Serverdetails mit getrenntem Kopfbereich und Reitern (Chrome mit FiveM und NeoForge, 360/834/1280 px), Lesbarkeit, Tastaturfokus, reduzierte Bewegung, Schnellstart, Speicherstreifen, spielabhängige Einrichtung und FiveM-Ersatzportfeedback.

**Weitere UI-Punkte offen:** Formulare und Speicherstatus auf weiteren Seiten, Konsole und Logs, Leerzustände, weitere Katalogfilter und Coverprüfung, Minecraft-Vergleich, Bauplan-Dialoge, System-Zugriffsvergleich und Patch Notes. Vollständige Spielinstallationen und Screenreader-Abnahme stehen aus.
