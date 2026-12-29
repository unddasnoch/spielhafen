# Gameserver-Panel

## Gestaltungsregeln für neue und überarbeitete Oberflächen

- Gemeinsame Bausteine in `apps/panel/web/ui.tsx` und `style.css` verwenden. Einrichtungsformulare mit `SetupFlow`, zusammengehörige Bereiche mit `.setup-block`, Dialoge mit `.setup-dialog`. Reihenfolge: Überschrift, Voraussetzungen, Eingaben, Bestätigung, Aktionen.
- `StatusBox` für Rückmeldungen, `CheckList` für einzelne Voraussetzungen. Rot nur bei bestätigtem Fehler oder fehlender Voraussetzung, Grün bei bestätigtem Erfolg, Gelb für Risiken, neutral für laufende oder unbekannte Prüfungen. Immer Text und Symbol zusätzlich zur Farbe. Bei Problemen den nächsten Schritt nennen.
- Hinweise auf eigener Zeile. Nur verwandte Eingaben in `.setup-fields` nebeneinander; lange Felder mit `.full-field`, Checkboxen mit `.check-option`. Keine frei umbrechenden Gruppen aus Hilfetexten, Feldern und Schaltflächen. Technische Details aufklappbar halten.
- `ActionBar` für Aktionen, pro Schritt eine Hauptaktion. Nebenaktionen mit `quiet`. Bei gesperrter Hauptaktion den Grund sichtbar machen. Keine neuen individuellen Statusfarben oder Inline-Layouts.
- Schmale und breite Ansichten sowie Erfolg, Fehler und fehlende Messwerte im Browser prüfen. Texte auf Deutsch und Englisch bereitstellen.

## Projektstart
Zu Beginn jeder Sitzung zuerst STATUS.md lesen, danach PLAN.md (Architektur und Etappen) und DECISIONS.md (Gründe). Ziel: selbst gehostete Ein-Klick-Gameserver ohne Linux-Vorkenntnisse. Bei Arbeiten an Ersteinrichtung, Setup-Wegen, Host-Filter, Fehlermeldungen, Installationsskript oder Relay-/VPN-Integrationen zusätzlich SETUP-INTERNALS.md lesen (Datenmodell, Endpunkte, Fallstricke, Testrezepte).

- Im Projektordner mit Node ab 24.7 und Docker Linux: `npm ci`, `npm start`, http://127.0.0.1:3000. PaperMC-Kontakt im Panel speichern. Prüfen: `npm run check`, `npm run templates`, `npm test`, `npm run live` (CLI: `PAPER_CONTACT` auf eigene E-Mail oder HTTPS-Kontaktseite setzen). PowerShell ggf. `npm.cmd`.
- `node scripts/integration.ts` nur mit freiem Port 25565 und ausdrücklicher Nutzerzustimmung zum aktuellen Volltext für den Testserver (`TEST_EULA_REVISION` auf den bestätigten Hash setzen). Entfernt den temporären Testserver nach dem Lauf.
- Für Mehrserver-Tests mit eigener Zustimmung und freien Ports: `node scripts/multi.ts create`, dann `players`, `backups`, `restore`, `cleanup` als jeweiliges Argument. Nur im isolierten Testbestand verwenden. Der Zeitplantest setzt den Fälligkeitstermin vor. Vor dem Löschen immer Eigentümer und Container prüfen.
- Offizielle Anleitungen je Spiel prüfen. Keine stellvertretende EULA-Zustimmung, keine Geheimnisse in Logs, kein Shell-Zugriff über Nutzereingaben.
- Nach jedem größeren Schritt STATUS.md ersetzen (maximal eine Seite). Nur ausgeführte Tests als bestanden melden. Nach jeder Etappe auf Freigabe warten. Keine weiteren Doku-Dateien ohne Rückfrage.

## Pflichtaufgaben bei neuen Spielen

- **Docker-Images aufräumen:** Nach jeder neuen Spielintegration – inklusive verworfener Test- und Versuchs-Builds – alle nicht mehr benötigten eigenen Docker-Images entfernen: ungenutzte `spielhafen-*`-Spiel-Images ohne Container, verworfene Varianten und dangling Images. Vor dem Abschluss `docker images` und `docker ps -a` prüfen. Fremde Images des Nutzers (z. B. `rust:*`, `eclipse-temurin:*`) und benötigte Basis-Images nicht löschen. Beim Löschen eines Servers muss das Panel das zugehörige Image selbst entfernen (`removeImageIfUnused`); die tägliche Bereinigung (`cleanupDocker`, 7 Tage) ist nur das Sicherheitsnetz.
- **Originale Spielecover verwenden:** Jede neue Spielkarte und jede Profilauswahl bekommt das originale Cover bzw. Key-Art des Spiels (offizielle Store-/Presse-Grafik, z. B. Steam-Header 460×215). Keine selbstgezeichneten, programmatisch erzeugten oder Text-Platzhalter. Ist kein offizielles Cover auffindbar, den Punkt offen ausweisen und den Nutzer fragen, statt still einen Platzhalter einzubauen. Ablage in `apps/panel/web/brands/` (JPEG/PNG) und Registrierung in `apps/panel/api/server.ts` (JPEG-/PNG-Liste beachten).

## Arbeitsweise und Übergabe

- **Immer committen:** Jede abgeschlossene Änderung wird committed und nach `origin/main` gepusht. Nie mit uncommitteten Änderungen überlassen.
- **Commit-Schema:** Jede Commit-Zeile beginnt mit `major(<bereich>): ...` oder `minor(<bereich>): ...`.
  - `major`: Breaking Changes, inkompatible Daten-/API-/Architekturänderungen, Entfernen bestehender Serverpfade.
  - `minor`: Neue Spiele, Funktionen, Dokumentation, Kompatibilitätsverbesserungen und normale Fehlerbehebungen.
- **Pflicht-Body im Commit** (kurz, aber vollständig):
  ```
  Was:
  - umgesetzte Änderungen

  Warum:
  - Zweck und betroffener Nutzerfluss

  Stand/Offen:
  - was getestet ist, welche Live-Tests noch fehlen

  Tests:
  - ausgeführte Befehle und Ergebnis
  ```
- **Versionsstand:** `package.json` nutzt Major.Minor.Patch (Start `0.1.0`). Jede neue Spielwelle oder größere Funktion erhöht Minor; Breaking Changes erhöhen Major.
- **CHANGELOG.md:** Jede Version mit Datum, `Added`, `Changed`, `Fixed` und `Known issues` ergänzen. Nur tatsächlich umgesetzte Inhalte eintragen.
- **STATUS.md ist das Übergabeprotokoll:** Zu Beginn der nächsten Sitzung zuerst lesen. Enthält aktuell laufende Arbeit, bewusst offene Punkte, letzte Tests und nächste Schritte. Maximal eine Seite, aber konkret.
- **Nichts als fertig markieren, was nur statisch geprüft wurde:** Live-Downloads und Clientbeitritt getrennt als offen benennen.
- **Keine Geheimnisse committen:** Keine `panel.key`, Datenbanken, `.env`, Tokens, Zugangsdaten, Backups oder personenbezogenen Nutzerdaten. Vor jedem Push `git status` prüfen.
- **Konfigurationen vollständig abbilden:** Vor jeder Spielintegration die offiziell dokumentierten Konfigurationen und Startparameter prüfen. Nicht nur ein Beispiel oder Minimum aufnehmen, sondern alle Einstellungen, die sicher über Dateien oder panelverwaltete Parameter abbildbar sind. Nicht abbildbare oder binäre Einstellungen (z. B. reine In-Game-Verwaltung) im Editor klar erklären.
- **Konfigurationen im Betrieb:** Vorhandene Konfigurationsdateien werden bei laufendem Server schreibgeschützt und ausgegraut angezeigt. Schreibzugriff ist ausschließlich bei gestopptem Server erlaubt. Bei Status „unbekannt“ wird nicht gelesen und nicht geschrieben.
- **Server löschen:** Der Löschcode wird als normalisierter Slug des Servernamens gebildet (z. B. `Mein FiveM-Server` → `mein-fivem-server`, `Valheim` → `valheim`). Keine Ports, keine Typ-Präfixe. Er wird ausschließlich im Löschfenster angezeigt und muss dort exakt eingegeben werden. Servernamen in der Übersicht enthalten ebenfalls keinen angehängten Port.
