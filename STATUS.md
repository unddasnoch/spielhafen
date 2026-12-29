# Arbeitsstand 0.79.0 – 29.12.2026

Software-Karte: Node.js, Python, .NET, Java und Ruby/Rails aus GitHub-Archiven, verschlüsselter Lesetoken, optionaler 5-Minuten-Abgleich für laufende Instanzen. Lokaler Port, TCP-Startprüfung, bei Fehlstart alten Container starten. Kein persistenter App-Speicher. Geprüft: öffentlicher GitHub-Commit und Archiv, SOFTWARE_LIVE=1 node --test tests/software.test.ts (Node-Start, Update, Rückkehr). Private Repositories und übrige Laufzeiten offen.

Dune: Linux-Installation mit Kurganprime-Container 6231d7b, k3s, Tresor, Start/Stopp, Backup und Update. Privilegiert, nur auf separatem Linux-Host mit PANEL_DUNE_DEDICATED=1 und Zustimmung. Lokaler Rechner gesperrt: Windows und 15,6 GiB Docker-RAM. Image-Build, k3s-Version, Skriptsyntax, Typen, Vorlagen und Bundle geprüft. Offen: echter Download und Token, Welt, Updates, Backup, Beitritt, weitere Konfiguration und Restore.

Team Fortress 2: experimentelles SteamCMD-Profil 232250, GSLT App 440, UDP 27015, 32 Optionen.

Geprüft: npm run check, npm run templates, npm test (223 bestanden), esbuild, bash -n, Steam-Vertragsabruf ohne Zustimmung, Docker-Build und isolierter Start mit simuliertem SRCDS und Testwerten. Testimage entfernt. Windows-Abfrage separat geprüft. Offen: Browser, echter TF2-Download, Anmeldung und Beitritt, Dune-VM und Client.

Hytale: Gerätecode oder manuelle Session-/Identity-Tokens im Lizenzdialog und im Tresor für vorhandene Server. Backend fragt den Anbieter ab, wählt bei einem Profil automatisch, speichert OAuth-Daten verschlüsselt und erzeugt beim Start eine Game Session. SQLite sperrt parallele Erneuerungen. Laufende Server werden alle 15 Minuten auf fällige OAuth-Erneuerung geprüft. Nach Ablauf erneut verbinden. Downloader separat anmelden und Dateien manuell bereitstellen.

Geprüft: npm run check, npm run templates, npm test (222 bestanden), esbuild. Hytale-Test mit simulierten Antworten inklusive Rotation und parallelen Starts. Offen: Browserdurchlauf, echter Download, Konto, Start, Langzeitbetrieb und Clientbeitritt.

Ideen: Werkseinstellungen und saubere Deinstallation mit expliziter Datenauswahl. Bestehende Spielserver und Sicherungen erhalten.

Weitere offene Tests: VPS/CGNAT, DNS, Zertifikate, Firewall, Linux-Neustart, NAS, VPN/Relay und echte Spielclients. Terraria-Welttransfer und Tunnel zuvor isoliert geprüft. Vollständige Migration, weitere Ferninstallationsprofile, Minecraft-/SQL-Fernbackups und Konsolen bleiben offen.
