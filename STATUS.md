# Arbeitsstand 0.76.0 – 29.12.2026

Hytale: Gerätecode oder manuelle Session-/Identity-Tokens im Lizenzdialog und im Tresor für vorhandene Server. Backend fragt den Anbieter ab, wählt bei einem Profil automatisch, speichert OAuth-Daten verschlüsselt und erzeugt beim Start eine Game Session. SQLite sperrt parallele Erneuerungen. Laufende Server werden alle 15 Minuten auf fällige OAuth-Erneuerung geprüft. Nach Ablauf erneut verbinden. Downloader separat anmelden und Dateien manuell bereitstellen.

Geprüft: npm run check, npm run templates, npm test (222 bestanden), esbuild. Hytale-Test mit simulierten Antworten inklusive Rotation und parallelen Starts. Offen: Browserdurchlauf, echter Download, Konto, Start, Langzeitbetrieb und Clientbeitritt.

Nach Freigabe: Team Fortress 2 und Dune: Awakening (Funcom dokumentiert Windows Pro/Hyper-V); Software-Karte mit .NET, Node.js, Python, Java, Ruby/Rails und GitHub-Updates bei Push. Ideen: Werkseinstellungen und saubere Deinstallation mit expliziter Datenauswahl. Bestehende Spielserver und Sicherungen erhalten.

Weitere offene Tests: VPS/CGNAT, DNS, Zertifikate, Firewall, Linux-Neustart, NAS, VPN/Relay und echte Spielclients. Terraria-Welttransfer und Tunnel zuvor isoliert geprüft. Vollständige Migration, weitere Ferninstallationsprofile, Minecraft-/SQL-Fernbackups und Konsolen bleiben offen.
