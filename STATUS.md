# Arbeitsstand 1.12.1 – 30.12.2026

Schalter ohne Mittelstellung. Spielstandard separat wählbar. Chrome mit Enshrouded: Start, Ein, Aus und Zurücksetzen (0/20/0/0 px), 360 und 1400 px geprüft. TypeScript, Bundle und sechs gezielte Tests bestanden.

Panelweit gemeinsame Switch-Komponente in ui.tsx, Bewegung als Symbol, Spieleinstellungen nach Eingaben und Schaltern gruppiert. Chrome: Katalogformulare (ohne Java-Unterprofile) bei 360 und 1400 px auf Schaltergröße und Überlauf geprüft, Tastatur, Zurücksetzen und Bewegung getestet. TypeScript, Vorlagen, Bundle und npm test (236 bestanden, 1 übersprungen) bestanden. Einzelne Verwaltungsdialoge und Touch-Tooltips nicht separat live geprüft. Port 3000 liefert 1.12.0 mit neuem CSS aus.

Lokales Panel auf Port 3000 von 1.0.2 auf 1.11.0 neu gestartet, Bundle geprüft. „Zugang & Spieleinstellungen“: neue Optionen werden beim Installieren übertragen, nach Neuladen neu wählen. Login und Lizenzen bleiben getrennt. Kit-Profile verwenden weiterhin die eigenen Startparameter. Chrome: Katalog, sechs CoD- und drei Terraria-Varianten geöffnet. `npm run check`, `npm run templates`, `npm test` (235 bestanden, 1 übersprungen), Bash-Syntax und Enshrouded-Dateitest im isolierten Docker-Volume bestanden. Offen: tatsächliche Spielstarts, Anbieter-Downloads, Clientbeitritte, Podman, GHCR-Selbstupdate. Dune-Token erst nach erfolgreicher Systemprüfung. Kein vollständiger Nachweis für alle Spieleinstellungen im Betrieb.

Gitleaks über die Git-Historie: zwei RFC-Testwerte und ein Übersetzungstext. Image 1.3.0: App und npm-Logs geprüft. Ab 1.3.1 separater Build ohne npm-Cache im Laufzeitimage. `node scripts/check-clean-image.mjs spielhafen:1.3.1` prüft zwei getrennte neue Installationen ohne Host-Socket: leere Daten, Ersteinrichtung, unterschiedliche Schlüssel und Codes. Für 1.3.0 und 1.3.1 erfolgreich.

Repository öffentlich. Unraid verwendet `ghcr.io/unddasnoch/spielhafen:latest`; `.github/workflows/image.yml` baut das Linux-amd64-Image, prüft eine saubere Neuinstallation und veröffentlicht Commit-Tag plus `latest`. Nach dem ersten Lauf muss der GHCR-Paketstatus anonym geprüft und bei Bedarf auf öffentlich gesetzt werden.

Website trennt Plattform und Installationsweg: Debian/Ubuntu/CasaOS behalten ihre Leitfäden. Unraid hat jetzt drei eigene Accordion-Wege: empfohlenes Docker-Image laden, Docker Compose und Repository/Selbstbau. Nur der erste ist geöffnet; das IP-Feld ist im Unraid-Bereich entfernt. Die Anleitung verwendet das normale Unraid-Formular mit Name, Repository, Network Type, Port, Pfaden, Privileged, Extra Parameters, Apply und Logs. Die XML-Vorlage enthält kein Adressfeld mehr.

NAS-Klickwege auf der Website mit Unraid Compose Manager Plus und CasaOS-Import abgeglichen. Älteres Unraid-Plugin separat erklärt. Echte NAS-Oberflächen noch offen.

Projektwebsite unter docs/ mit interaktiver Beispielansicht. Bei NAS-Änderungen `node scripts/pages-compose.mjs` ausführen. Die sechs öffentlichen Dateien aus docs/ in das separate Repository unddasnoch/spielhafen-site (main, Root) übernehmen. Kein automatischer Abgleich. Pages: https://unddasnoch.github.io/spielhafen-site/ – Unraid-Accordion bei Desktopbreite geprüft, `node --check docs/install.js` bestanden. Echte NAS-Oberflächen noch offen.

NAS: deploy/compose.casaos.yml und deploy/compose.unraid.yml verwenden das lokal geladene Image spielhafen:1.3.1. Anleitung in README. Lokaler Docker-Test mit isolierten Volumes: UID 1000 und API mit NAS-Hostheader erfolgreich. Echte NAS-Pfade und GUI-Import offen.

TShock-Logo mit der offiziellen README per SHA-256 abgeglichen und Bildroute ergänzt. Software hat ein eigenes SVG-Banner.

Katalog alphabetisch inklusive Software, eigene Baupläne separat alphabetisch. Suche priorisiert weiterhin passende Treffer.

Dune: experimenteller Wechsel von k3s auf sieben unprivilegierte Dienste mit gemeinsamem Netzwerkcontainer. CubeCoders AMPTemplates e3f0caa stellt Startskripte und eine lokale API-Nachbildung für die Spielprozesse. Keine Host-Freigabe, kein Docker-Socket. Alte Installationen nur stoppen, keine automatische Migration. Nur Spielports TCP 31982 und UDP 7777–7801. Backups sind PostgreSQL-Dumps, Zeitplan benötigt laufendes Panel.

Geprüft: Image-Build, Docker-Systemprüfung, Anlegen und Inspizieren aller Container, Netzwerkstart und -stopp, Schreibzugriff auf Weltvolume und gemeinsamer temporärer Speicher. Lokal AVX2, 15 GiB Docker-RAM, 946 GiB frei. Typprüfung, Vorlagen, Bundle und Compose geprüft.

Startreihenfolge und Stopp mit sieben simulierten Diensten im Docker-Test erfolgreich. SOFTWARE_LIVE=1 npm test: 230 bestanden im Wiederholungslauf nach FiveM-Porttestfehler.

Nächster Test: mindestens 20 GiB Docker-RAM, Steam-Zustimmung und Funcom-Token. Echter Download, Start, Clientbeitritt, Konfiguration, Backup, Restore und Update offen. Keine Freigabe für produktive Welten.

Umgesetzt: Architektur-Aliase `x86_64`/`amd64`/`x64` zentral akzeptiert, Valheim-Crossplay-Abhängigkeit ergänzt, Spiel-Updates bauen Images zuverlässig neu, Enshrouded-Gruppenpasswörter sicher editierbar, zusätzliche Spieldatei-Logs, Vorstart-Konfigurationen für SteamCMD- und Direct-Profile mit einzeln aktivierbaren Optionen, GHCR-Panel-Selbstupdate mit Rollback sowie ein dezenter Update-Hinweis auf der Startseite, der auch lokale Installationen sichtbar auf den manuellen Weg hinweist. GHCR-Test fand und korrigierte einen falschen Standard-Target im Workflow: veröffentlicht wird jetzt `local`, nicht `registry`. `npm run check`, `npm run templates` und `npm test` erfolgreich (233 bestanden, 1 übersprungen). Offen: neuer GHCR-Lauf, produktiver Selbstupdate-Lauf, Podman-Live-Abnahme und echte Spielbeitritte. Gemeinsame UI-Regeln in AGENTS.md beachten.
