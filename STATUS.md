# Arbeitsstand, Version 0.64.0, 29.12.2026

**Mehrbenutzer 0.64.0:** Unter „System → Panel-Konten“ verwaltet das Hauptkonto delegierte Konten und einzelne Serverzuweisungen. „Lesen“ sieht zugewiesene Server. „Betrieb“ kann sie starten, stoppen und neu starten. Die API sperrt alle übrigen Wege für delegierte Konten standardmäßig. Eigene Anmeldenamen, Passwörter, Sitzungen und optionale Zwei-Faktor-Authentifizierung. Das bisherige Hauptkonto bleibt mit oder ohne Benutzernamen `admin` verwendbar. Die getrennte Speicherung der delegierten Sitzungen schützt vor ihrer Verwendung als Admin-Sitzungen in älteren Versionen.

**Geprüft:** `npm run check`, `npm run templates`, `npm test` (211/211), esbuild und `git diff --check`. Auth-API: Serverzuweisung, erlaubte und gesperrte Methoden, Sitzungs- und 2FA-Isolation, Neustart, Passwortwechsel und Widerruf. Mit `PANEL_MEMBER_DOCKER_TEST=1` tatsächliches Starten, Neustarten und Stoppen eines verifizierten Testcontainers ohne Spielinstallation. Isoliertes Chrome mit echter Test-API für Admin-Anmeldung, Kontoanlage, Serverzuweisung und delegierte Anmeldung. Produktiver HTTPS-Zugriff und Betrieb auf einem zweiten Gerät stehen aus.

**Vorherige Betriebsarbeiten:** SQL-Events, Scheduler und explizite Schemaänderungen in 0.63.0 mit MariaDB und MySQL live geprüft. 0.62.0 ergänzt `--lan-firewall-persistent` für systemd und Docker-iptables. Echtes iptables im isolierten Container geprüft. Linux-Host-Neustart und NAS-Abnahme stehen aus.

**Weitere Betriebsarbeiten nach Etappenfreigabe:** VPS-/CGNAT-Automatik, Node-Agent, VPN-/Relay-Live-Tests, Linux-/NAS-Abnahme. Clientbeitritte für Terraria/TShock, FiveM/ESX/QBCore, Rust/Oxide, CS2/Metamod/CounterStrikeSharp und BO3 stehen aus. Auf diesem Arbeitsplatz wurde ein BO3-Steam-Manifest gefunden. Fremde TShock-6-Plugins sind pro Version zu prüfen.

**UI 0.61.x:** Direkter Katalogeinstieg; Serverdetails mit getrenntem Kopfbereich und Reitern (Chrome mit FiveM und NeoForge, 360/834/1280 px). Lesbarkeit, Tastaturfokus, reduzierte Bewegung, Schnellstart und Speicherstreifen umgesetzt. Einheitliche Einrichtung mit spielabhängigen Schritten und FiveM-Ersatzportfeedback.

**Weitere UI-Punkte offen:** Formulare und Speicherstatus auf weiteren Seiten, Konsole und Logs, Leerzustände, weitere Katalogfilter und Coverprüfung, Minecraft-Vergleich, Bauplan-Dialoge, System-Zugriffsvergleich und Patch Notes. Vollständige Spielinstallationen und Screenreader-Abnahme stehen aus.
