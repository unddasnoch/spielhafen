# Spielhafen 2.0 · Etappe 11 · Prüfstand · 31.12.2026

`v2`, G10 siehe `git show 8d8f5cf:STATUS.md`. Geräte- und externe Clientabnahmen zurückgestellt. Keine Anbieteranmeldung, Netzänderung oder Spielinstallation. Vor Etappe 12 Freigabe abwarten.

- T11.1: `TestVPNTrust` prüft Tailscale, ZeroTier und WireGuard mit Testprofilen und simulierten Listenern. Verbindungsverlust, falsches Netz, Wiederverbindung, unabhängiger Panelwiderruf. Lokale Schnittstelleninventur im Buildcontainer.
- T11.2: `TestRouteControl` mit lokalem TLS-Testserver: ungültiges Zertifikat, abgelaufener Schlüssel, fehlende Protokollunterstützung, Ausfall, erneuter Verbindungsversuch, ausstehender und bestätigter Widerruf.
- T11.3 Teilprüfung: zwei getrennte TCP/UDP-Zuordnungen im Steuerprotokoll; Widerruf einzeln bestätigt. Kein Spielverkehr über reale Anbieter.
- `scripts/check-router-ui.mjs` Chrome DE/EN 320/1440: private Panelauswahl, Anbieterfehler und bewusste Auswahl. Go vet, dreimal Go Race Netzwerk, TypeScript und Vorlagen bestanden. npm test 296 bestanden, drei übersprungen.

Offen: Produktive Agenten für Playit/VPS, dauerhafte Zuordnung und Wiederanlauf nach Prozessende, Host-/Tresor-/UI-Anbindung, echte VPN- und Tunnelverbindungen und externer Beitritt. Keine Liveabnahme.
