# Arbeitsstand 1.3.0 – 29.12.2026

Repository öffentlich. Unraid: lokales Image spielhafen:latest und deploy/spielhafen.xml. GitHub verweigert Workflow-Push mit der vorhandenen OAuth-Berechtigung. deploy/publish-image.yml muss als .github/workflows/image.yml aktiviert und das GHCR-Paket anschließend öffentlich gesetzt werden. Anonymen Pull vor Umstellung der Anleitung prüfen.

Website trennt Plattform und Installationsweg: TAR-Import, Compose und lokaler Build aus Git als spielhafen:latest.

NAS-Klickwege auf der Website mit Unraid Compose Manager Plus und CasaOS-Import abgeglichen. Älteres Unraid-Plugin separat erklärt. Echte NAS-Oberflächen noch offen.

Projektwebsite unter docs/ mit fünf Installationswegen und interaktiver Beispielansicht. Bei NAS-Änderungen `node scripts/pages-compose.mjs` ausführen. Nur die sechs öffentlichen Dateien aus docs/ in das separate Repository unddasnoch/spielhafen-site (main, Root) übernehmen. Kein automatischer Abgleich. Pages: https://unddasnoch.github.io/spielhafen-site/ – das Panel-Repository bleibt privat. Browserprüfung 360/768/1440 px, Installationsauswahl und IP-Ersetzung, 232 Tests und Typprüfung bestanden.

NAS: deploy/compose.casaos.yml und deploy/compose.unraid.yml verwenden das lokal geladene Image spielhafen-panel:1.1.0. Anleitung in README. Beide Compose-Konfigurationen mit Docker Desktop und isolierten Volumes geprüft: Healthcheck, UID 1000, Modus 0700 und API mit NAS-Hostheader erfolgreich. Echte NAS-Pfade und GUI-Import offen.

TShock-Logo mit der offiziellen README per SHA-256 abgeglichen und Bildroute ergänzt. Software hat ein eigenes SVG-Banner.

Katalog alphabetisch inklusive Software, eigene Baupläne separat alphabetisch. Suche priorisiert weiterhin passende Treffer.

Dune: experimenteller Wechsel von k3s auf sieben unprivilegierte Dienste mit gemeinsamem Netzwerkcontainer. CubeCoders AMPTemplates e3f0caa stellt Startskripte und eine lokale API-Nachbildung für die Spielprozesse. Keine Host-Freigabe, kein Docker-Socket. Alte Installationen nur stoppen, keine automatische Migration. Nur Spielports TCP 31982 und UDP 7777–7801. Backups sind PostgreSQL-Dumps, Zeitplan benötigt laufendes Panel.

Geprüft: Image-Build, Docker-Systemprüfung, Anlegen und Inspizieren aller Container, Netzwerkstart und -stopp, Schreibzugriff auf Weltvolume und gemeinsamer temporärer Speicher. Lokal AVX2, 15 GiB Docker-RAM, 946 GiB frei. Typprüfung, Vorlagen, Bundle und Compose geprüft.

Startreihenfolge und Stopp mit sieben simulierten Diensten im Docker-Test erfolgreich. SOFTWARE_LIVE=1 npm test: 230 bestanden im Wiederholungslauf nach FiveM-Porttestfehler.

Nächster Test: mindestens 20 GiB Docker-RAM, Steam-Zustimmung und Funcom-Token. Echter Download, Start, Clientbeitritt, Konfiguration, Backup, Restore und Update offen. Keine Freigabe für produktive Welten.

Weitere offene Punkte: Hytale-Kontofreigabe und Downloader, VPS-/Heimserver- und NAS-Abnahme, Software-Laufzeiten und persistente Daten, vollständige Migration und Werkseinstellungen. Gemeinsame UI-Regeln in AGENTS.md beachten. Bisherige Etappen und Einschränkungen im CHANGELOG.
