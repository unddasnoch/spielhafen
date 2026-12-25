# Anleitung für neue Spiele und Zugangsschlüssel

Diese Vorgaben gelten für jede neue Spielintegration und Erweiterung des Einrichtungsassistenten. Ziel: Nach kurzer, verständlicher Beschaffungshilfe und Eingabe eines tatsächlich benötigten Schlüssels soll das Panel den Rest möglichst selbstständig erledigen. Diese Anleitung ergänzt `PLAN.md`, `DECISIONS.md` und die vorhandenen Sicherheits-/Lizenzregeln; sie setzt keine davon außer Kraft.

## Verbindlicher Ablauf

1. **Vor der Implementierung offizielle Anforderungen prüfen.** Installationsweg, unterstützte Serverversion, Betriebssystem/Architektur, Ports, Speicher, Laufzeit, Lizenzen und alle Schlüssel/Tokens bei offiziellen Quellen recherchieren. Quelle und Prüfdatum dokumentieren. Drittanbieter- oder Community-Server nicht als offiziellen Weg ausgeben.
2. **Fehlende Zugangsdaten zuerst abfragen.** Beim Installationsbeginn Anforderungen automatisch ermitteln. Fehlt ein benötigter API-Key, Server-Key, Steam-Token oder vergleichbares Geheimnis, einen blockierenden In-App-Dialog öffnen. Bis zur Klärung darf kein Spieledownload, SteamCMD-Lauf, Image-Build, Container oder Installationsvolume gestartet werden.
3. **Schlüsselbeschaffung leicht verständlich erklären.** Für jedes Geheimnis anzeigen:
   - wofür es gebraucht wird und welcher Anbieter es erhält;
   - einen direkten Link zur offiziellen Erstellungs-/Verwaltungsseite;
   - kurze Schritte, wo der Nutzer den Schlüssel anfordert/kopiert;
   - erwarteten Typ, erforderlichen Geltungsbereich (Spiel/App/Server) und Format, sofern offiziell bekannt;
   - ob die Prüfung lokal, beim Anbieter oder erst beim Serverstart stattfindet.
4. **Im Dialog sicher erfassen und prüfen.** Geheimnisse nur in einem maskierten Passwortfeld annehmen. Keine Schlüssel im Chat, in URLs, Logs, Telemetrie, Docker-/Shell-Argumenten oder Browser-Speicher ablegen. Per vorhandenem verschlüsseltem Tresor speichern; Scopes so eng wie möglich (pro Anbieter oder Server). Doppelte Eingabe nur, wenn die jeweilige Anbieteranforderung es sinnvoll macht.
5. **Nach erfolgreicher Prüfung automatisch fortfahren.** Wenn der Schlüssel sicher gespeichert und durch einen offiziellen, nebenwirkungsarmen Anbietercheck bestätigt wurde, den unterbrochenen Assistenten automatisch fortsetzen. Den Nutzer nicht erneut nach bereits bekannten Angaben fragen. Bei ungültigem Schlüssel im Dialog bleiben, den Fehler knapp erklären und eine Korrektur ermöglichen. Prüfergebnis und Reichweite ehrlich ausweisen; ein Formatcheck ist keine Anbieterbestätigung.
6. **Automatisch vorbereiten und installieren.** Versionen, Laufzeit, freien Speicher, RAM, Ports, Downloadquelle und Prüfsummen selbst ermitteln. Vorhandene Arbeitsschritte automatisieren und den Fortschritt anzeigen. Keine Konsole, Docker-CLI, Dateipfade oder manuelle Konfigurationsdateien vom Nutzer verlangen, wenn das Panel es sicher übernehmen kann.
7. **Nach dem Start bis zum Beitritt führen.** Host/Port und passendes Clientverfahren anzeigen. Container läuft, Steam-Anmeldung, Bereitschaft und echter Spielerbeitritt sind unterschiedliche Zustände; niemals einen echten Beitritt behaupten, wenn er nicht getestet wurde.

## Nutzerbestätigungen und Grenzen

- Ein fehlender Key-Dialog darf keine ausdrückliche Lizenzzustimmung ersetzen. EULA, Nutzungsbedingungen und sonstige erforderliche Verträge müssen weiterhin vom Nutzer gelesen und bestätigt werden; keine Vorauswahl und keine stellvertretende Zustimmung.
- Vor großen Downloads Größe und Ziel nennen und die vorhandene ausdrückliche Downloadfreigabe beachten. Wenn der Nutzer diese Freigabe bereits eindeutig im Installationsablauf erteilt hat, nicht ohne Grund ein weiteres Popup verlangen.
- „Ohne weitere Handarbeit“ bedeutet: keine technischen Schritte, die das Panel automatisieren kann. Unvermeidbare Zustimmung, manuelle Beschaffung eines persönlichen Schlüssels und notwendige Entscheidungen bleiben beim Nutzer.
- Bei nicht erreichbarer offizieller Quelle, unklarer Lizenz, nicht belegtem Downloadweg oder unbekannter Schlüsselanforderung pausieren. Keine Schlüsselpflicht erfinden und keinen beliebigen Text als API-Key akzeptieren, nur um den Ablauf fortzusetzen.
- Wenn es keinen offiziell benötigten API-Key gibt, diesen Schritt auslassen und die tatsächlich geltenden Voraussetzungen anzeigen. „API-Key für jedes Spiel“ ist kein Grund, ein nicht existentes Geheimnis zu erfinden.

## UI- und Implementierungsvertrag

- Ein eigener Spiel-Setupdialog bleibt der zentrale Einstieg. Fehlende Secrets öffnen darin einen modal/blockierenden Schritt mit Link, Hilfetext, passendem Eingabefeld und Prüfstatus; kein neuer Tab und keine vom Browser blockierbare Popup-Funktion.
- Der Installationsendpunkt prüft serverseitig vor jedem Download und jeder ressourcenverändernden Docker-Aktion, dass alle verpflichtenden Secrets vorhanden und im verlangten Status sind. UI-Deaktivierung allein ist keine Zugangskontrolle.
- Anforderungen gehören in validierte Spielvorlagen bzw. einen typisierten Anbieteradapter. Verwende vorhandene Secret-Typen, wenn sie exakt passen; ergänze einen neuen Typ samt Format-/Scope-Regel, Tresorbehandlung und Tests, wenn nötig. Allgemeine `game-key`-/`server-key`-Felder dürfen nicht als Ersatz für eine ungeprüfte Anbieterspezifikation dienen.
- Globale Anbieter-API-Keys (zum Beispiel für einen Pack-Katalog) klar von spiel- oder instanzgebundenen Server-Tokens unterscheiden. Den Schlüssel nur an den dokumentierten Anbieter und nur für den erforderlichen Zweck senden.
- Nach Schlüsselannahme Installation ohne Neustart des Assistenten fortsetzen. Abbruch bleibt jederzeit möglich; temporäre Container/Volumes müssen eigentümergeprüft aufgeräumt werden. Bereits vorhandene Spielwelten, Schlüssel und Nutzerdateien nicht durch Installationsabbruch löschen.
- Schlüssel niemals in Prozessargumenten übergeben. Bevorzugt geschützte stdin, temporäre Konfiguration mit restriktiven Rechten oder einen vom Anbieter dokumentierten Secret-Kanal nutzen; temporäre Klartextkopien sicher begrenzen und anschließend entfernen.

## Abnahmekriterien für jede Integration

- Fehlender Key blockiert Downloads, SteamCMD, Image-Builds und Ressourcenanlage; der Dialog verlinkt die offizielle Bezugsseite und erklärt Zweck und Schritte.
- Ungültiger, widerrufener, falsch formatierter und gültiger Schlüssel haben getrennte Tests. Bei fehlender Anbieter-Prüfmöglichkeit wird der Status nicht fälschlich als „verifiziert“ markiert.
- Erfolg setzt die Einrichtung automatisch fort; Fehlschlag erlaubt erneute Eingabe ohne Datenverlust. Ein bereits gespeicherter gültiger Schlüssel wird passend zum Scope wiederverwendet.
- Schlüssel erscheinen weder in Logs noch URL, Browser-Speicher, Fehlermeldungen, Prozessargumenten oder Testausgaben.
- Lizenzablehnung, Ablehnung der Downloadfreigabe, Abbruch während Download/Setup und fehlgeschlagene Bereinigung sind geprüft. Kein echter Spieledownload in Tests ohne ausdrückliche Freigabe.
- Serverstart, Erreichbarkeit, Token-/Anbieteranmeldung und echter Clientbeitritt werden getrennt ausgewiesen und separat geprüft.
- **Originale Spielecover:** Jede neue Spielkarte und Profilauswahl nutzt das originale Cover/Key-Art des Spiels (offizielle Store-/Presse-Grafik, z. B. Steam-Header 460×215) in `apps/panel/web/brands/`; keine Platzhalter oder selbstgezeichneten Ersatzbilder. Fehlt ein offizielles Cover, wird das offen ausgewiesen und beim Nutzer nachgefragt.
- **Docker-Images aufgeräumt:** Nach der Integration sind nicht mehr benötigte eigene Images (Test-Builds, verworfene Varianten, ungenutzte `spielhafen-*`-Spiel-Images) entfernt und `docker images` sowie `docker ps -a` geprüft. Fremde Images und Basis-Images bleiben unangetastet.

## Battlefield 3 und GTA V

GTA V/FiveM ist nach Prüfung der offiziellen Cfx-Anleitung, Serverartefakte, Legacy/Enhanced-Unterschiede und Portal-Anleitung in Etappe 9 eingeplant (Quellen/Datum in `PLAN.md`). Cfx bestätigt einen Server-Registrierungsschlüssel, der als `sv_licenseKey` beim FXServer-Start verwendet wird; eine separate offizielle API-Prüfung wurde nicht bestätigt. Vor Umsetzung Creator Platform License Agreement erneut abrufen und Zustimmung einholen. GTA-Spielinstallation und GTA-Dateien dürfen nicht auf den Server geladen werden. Linux-FXServer ist laut Cfx ein Courtesy-Port.

Battlefield 3 (Venice Unleashed) ist am 24.12.2026 anhand der offiziellen VU-Dokumentation als experimentelle Integration umgesetzt: genau ein vom Nutzer über die Host-Ordnerauswahl bestimmter Ordner mit `bf3.exe` (keine Browser-Uploads, keine freien Pfadeingaben) wird allen BF3-Servern schreibgeschützt unter `/bf3` bereitgestellt. Die `server.key`-Datei und der EA-Anmeldetoken werden verschlüsselt im Tresor je Server gespeichert und nur beim Start über geschützte Containerdateien übergeben. Die EA-Nutzungsvereinbarung wird vor Installation mit Hash-Revision bestätigt. Terraria benötigt offiziell weder API-Key noch Token; das Panel lädt das offizielle Serverpaket von terraria.org.
