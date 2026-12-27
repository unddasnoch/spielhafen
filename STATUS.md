# Arbeitsstand, Version 0.41.1, 27.12.2026

**Oberfläche:** Standard `en`, Sprachwechsel unter System → Languages/Sprachen mit zwei Auswahlkarten und Speichern-Button. `POST /api/language` speichert `en`/`de` in SQLite; HTML-`lang` wird vor dem Bundle gesetzt. Die JSX-Laufzeit übersetzt Ausgaben über `apps/panel/web/english.json`; neue Texte dort ergänzen und unveränderte Daten mit `translate="no"` markieren. Die Sprache überlebt einen Panel-Neustart und gilt für Anmeldung und alle Browser.

**Behobene Layout- und Übersetzungsfehler 0.41.1:** `.version-box{width:auto}` verhindert den 22-px-Überstand der Patch-Notes-Versionskarte rechts (bei 781–1440 px). Sprachkarten sind linksbündig, auf schmalen Bildschirmen volle Breite. Space-Engineers-Dateihinweis, dynamische `kitImport`-/Optionsfehler, Singular/Plural im Katalog, `translate="no"` für Benutzernamen und Dateinamen, explizite `script-src 'self'`-CSP.

**Geprüft 0.41.1:** Typprüfung, Vorlagen, 152 Tests und Bundle erfolgreich. Isolierter Chrome-Test: Ersteinrichtung per UI, alle 32 Katalogseiten, alle Hauptreiter bei 1440/820/600/390/320 px ohne Überlauf, Tresor Speichern/Löschen, Bauplan-Import/Integration/Löschen, sechs neue Spielseiten, simulierte Serverkarten, Sprachwechsel EN→DE→Neustart→EN, Ab-/Anmeldung auf Deutsch, keine Page- oder Konsolenfehler. Keine echten Spielserver oder Docker-Installationen gestartet.

**Spiele:** Sechs experimentelle Docker-Profile und Space Engineers als integrierbarer Testbauplan; eigene Skripte bleiben Downloads. Pflicht-Tokens für Garry’s Mod, Don’t Starve Together und Hytale; Dateiimport für Hytale, DayZ, Arma 3, Space Engineers. Live-Installationen, Clientbeitritte, vollständige Optionen und manuelle Updates offen. Tresor zeigt nur Spiele mit Zugangsdaten.

**Offen:** Redaktionelle Prüfung automatisch übersetzter Texte (ältere Patch Notes, seltene dynamische Meldungen). Frühere Themen: VPS/CGNAT-Automatik, Node-Agent, echte VPN-/Relay-Anmeldungen, Linux-Installation, BO3-Clienttest.
