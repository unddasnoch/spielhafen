# Arbeitsstand 1.19.0 – 30.12.2026

Etappe 7: Modusabhängige Systemprüfung, lokale Bereitschaft, offene Netzwerkwege und Fleet getrennt ausgewertet. Optionale VPN-Hostfreigabe und VPS-HTTPS, öffentliche Spieladressen manuell dokumentierbar. Der Pooltest benötigt einmal pro Speicherort und Prozess einen kurzlebigen, netzlosen Prüfcontainer für die Schreibrechte der Spiel-UID. Klassische Volumes werden erst am konkreten Server geprüft.

Abnahme: TypeScript, Vorlagen und Tests (243 bestanden, 3 übersprungen). Isolierte Chrome-Durchläufe DE/EN einschließlich der Prüfseiten aller fünf Modi. Externe Anbieter, echte Portweiterleitungen und Kopplung über getrennte Standorte bleiben ungeprüft. Keine produktiven Dienste geändert.

## Vorheriger Stand 1.18.0

Etappe 6: Konto → Modus → Einrichtung → Systemprüfung → Abschluss. `first-run.tsx` und `setup-wizard.tsx`: DE/EN, Passwortfelder mit separater Sichtbarkeit, Stärkehinweis, fünf Modi mit Standard als Vorgabe. Code im URL-Fragment wird entfernt und serverseitig geprüft. Datei `data/SETUP-CODE.txt`, keine Codeausgabe im Panel-Log. `install.sh` zeigt den Link nur bei interaktiver Ausgabe. Standard fragt keine öffentliche IP ab.

API: `setupPending` trennt neue Konten von Altinstallationen. `setupDraft` enthält nur den aktuellen Schritt, Modus, Panelzugriff, Adressfelder und VPN-Anbieter. Geheimnisse sind von Entwürfen ausgeschlossen. Bei Abschluss speichert das Panel Profil und `networkChoices` und entfernt den Entwurf. Die bisherigen Wege unter System bleiben kompatibel.

Abnahme: `npm run check`, `npm run templates`, `npm test` (242 bestanden, 3 übersprungen), Git Bash `bash -n install.sh`. `node scripts/check-first-run.mjs` mit externem playwright-core über NODE_PATH und installiertem Chrome: zwei isolierte Panel-Instanzen nacheinander, DE/EN, Link und manuelle Eingabe, Passwortvergleich, fünf Karten und Konto bei sieben Breiten, VPS-Adressentwurf nach Neuladen und Prozessneustart, Rückkehr und Abschluss in Standard. Web-Build mit bestehender CommonJS-Warnung aus `snowflakes-comic.js`. Keine Installationsausführung auf Fremdgeräten, keine externen Netzwerkdienste aktiviert, produktives Panel nicht neu gestartet.
Nächster Schritt: Etappe 8 – Einsteiger-Startseite und System → Netzwerk.
