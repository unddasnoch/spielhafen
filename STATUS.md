# Arbeitsstand, Version 0.62.0, 29.12.2026

**Firewall-Etappe 0.62.0:** `./install.sh --lan-firewall-persistent` installiert optional einen systemd-Dienst für die IPv4-LAN-Regel einer lokalen Docker Engine mit iptables. Die Regel hat eine eigene Kette vor dem abschließenden `RETURN` und beschränkt weitergeleitete DNAT-Verbindungen. IPv6, das native nftables-Backend und NAS-Firewalls separat verwalten.

**Geprüft:** `npm run check`, `npm run templates`, `npm test` (209/209), Shell-Syntax, Installer-Hilfe, `bash tests/lan-firewall.test.sh` sowie echtes iptables in einem kurzlebigen Debian-Container mit eigenem Netzwerk-Namespace. Reihenfolge, Wiederanwendung und Rücknahme geprüft. Echter systemd-Start, Linux-Host-Neustart und NAS-Praxistest offen. Die produktive Host-Firewall wurde nicht verändert.

**Weitere Betriebsarbeiten nach Etappenfreigabe:** SQL-Events und explizite nicht-additive Migrationen, Mehrbenutzer/Rollen, VPS-/CGNAT-Automatik, Node-Agent, VPN-/Relay-Live-Tests, Linux-/NAS-Abnahme. Clientbeitritte für Terraria/TShock, FiveM/ESX/QBCore, Rust/Oxide, CS2/Metamod/CounterStrikeSharp und BO3 stehen aus. Auf diesem Arbeitsplatz wurde ein BO3-Steam-Manifest gefunden. Fremde TShock-6-Plugins sind pro konkreter Version zu prüfen.

**UI 0.61.x:** Direkter Katalogeinstieg; Serverdetails mit getrenntem Kopfbereich und Reitern (Chrome mit FiveM und NeoForge, 360/834/1280 px). Lesbarkeit, Tastaturfokus, reduzierte Bewegung, Schnellstart und Speicherstreifen umgesetzt. Einheitliche Einrichtung mit spielabhängigen Schritten und FiveM-Ersatzportfeedback.

**Weitere UI-Punkte offen:** Formulare und Speicherstatus auf weiteren Seiten, Konsole und Logs, Leerzustände, weitere Katalogfilter und Coverprüfung, Minecraft-Vergleich, Bauplan-Dialoge, System-Zugriffsvergleich und Patch Notes. Vollständige Spielinstallationen und Screenreader-Abnahme stehen aus.

**Vorheriger Betriebsstand:** SQL-Import mit Views, Routinen, Triggern und additiven Schemaänderungen für MariaDB und MySQL ist serverseitig live geprüft. Ein eigenes TShock-Testplugin wurde serverseitig geladen. Weitere Test- und Setupdetails stehen in `PLAN.md` und `SETUP-INTERNALS.md`.
