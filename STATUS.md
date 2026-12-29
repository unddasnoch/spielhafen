# Arbeitsstand 0.77.0 – 29.12.2026

Team Fortress 2: experimentelles SteamCMD-Profil 232250, GSLT App 440, UDP 27015, 32 Optionen. Dune: Awakening: Windows-Hostprüfung und lokale Checkliste, Installation und Betrieb extern über Funcom/Hyper-V. Keine automatische VM-Verwaltung.

Geprüft: npm run check, npm run templates, npm test (223 bestanden), esbuild, bash -n, Steam-Vertragsabruf ohne Zustimmung, Docker-Build und isolierter Start mit simuliertem SRCDS und Testwerten. Testimage entfernt. Windows-Abfrage separat geprüft. Offen: Browser, echter TF2-Download, Anmeldung und Beitritt, Dune-VM und Client.

Hytale: Gerätecode oder manuelle Session-/Identity-Tokens im Lizenzdialog und im Tresor für vorhandene Server. Backend fragt den Anbieter ab, wählt bei einem Profil automatisch, speichert OAuth-Daten verschlüsselt und erzeugt beim Start eine Game Session. SQLite sperrt parallele Erneuerungen. Laufende Server werden alle 15 Minuten auf fällige OAuth-Erneuerung geprüft. Nach Ablauf erneut verbinden. Downloader separat anmelden und Dateien manuell bereitstellen.

Geprüft: npm run check, npm run templates, npm test (222 bestanden), esbuild. Hytale-Test mit simulierten Antworten inklusive Rotation und parallelen Starts. Offen: Browserdurchlauf, echter Download, Konto, Start, Langzeitbetrieb und Clientbeitritt.

Nach Freigabe: Software-Karte mit .NET, Node.js, Python, Java, Ruby/Rails und GitHub-Updates bei Push. Ideen: Werkseinstellungen und saubere Deinstallation mit expliziter Datenauswahl. Bestehende Spielserver und Sicherungen erhalten.

Weitere offene Tests: VPS/CGNAT, DNS, Zertifikate, Firewall, Linux-Neustart, NAS, VPN/Relay und echte Spielclients. Terraria-Welttransfer und Tunnel zuvor isoliert geprüft. Vollständige Migration, weitere Ferninstallationsprofile, Minecraft-/SQL-Fernbackups und Konsolen bleiben offen.
