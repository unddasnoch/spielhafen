# Spielhafen – Gameserver-Panel

Selbst gehostetes Panel für eigene Spielserver: Minecraft (Paper, Purpur, Vanilla, Fabric, Quilt, Forge, NeoForge und Modpacks), open.mp, Enshrouded, Counter-Strike 2 und FiveM (Legacy/Enhanced, experimentell). Ein Panel-Container liefert Oberfläche und API; jeder Spielserver läuft in einem eigenen Docker-Container mit eigenem Datenvolume.

## Voraussetzungen

- Linux x86-64 mit Docker Engine und Docker Compose (Plugin)
- 8 GiB RAM für Enshrouded/CS2 (Minecraft je nach Heap), freier Speicher für Spiele und Backups
- Zugriff auf `127.0.0.1:3000` auf dem Host (Standardbindung nur lokal)

## Installation auf einem Linux-Host

```bash
./deploy/install.sh
```

Das Script prüft Docker, ermittelt die Gruppe des Docker-Sockets (schreibt `DOCKER_GID` in `.env`), baut das Panel-Image und startet es. Danach:

1. `http://127.0.0.1:3000` öffnen.
2. Einrichtungscode aus der Ausgabe des Scripts (oder `docker compose logs panel | grep Einrichtungscode`) eingeben und ein Passwort setzen.
3. Im Katalog ein Spiel wählen und dem Installationsleitfaden folgen. Lizenzen, Schlüssel und Downloads werden nur nach ausdrücklicher Bestätigung verwendet.

Manuell ohne Script:

```bash
echo "DOCKER_GID=$(stat -c '%g' /var/run/docker.sock)" >> .env
docker compose up -d --build
docker compose logs panel | grep Einrichtungscode
```

Anderer Host-Port: `PANEL_PORT=3100 PANEL_PUBLIC_HOST=127.0.0.1:3100` in `.env` setzen (beide Werte zusammen).

## Daten und Sicherung

- `panel-data` (Volume `/data`): SQLite-Datenbank mit Servern, Einstellungen, Backups und verschlüsselten Zugangsdaten.
- `panel-key` (Volume `/keys`, Datei `panel.key`): separater Schlüssel zum Entschlüsseln der Zugangsdaten.

Beide Volumes gemeinsam sichern; ohne `panel.key` lassen sich gespeicherte Schlüssel nicht wiederherstellen. Server-Backups werden im Panel erstellt und können als `.tar.gz` exportiert werden.

## Aktualisieren

```bash
git pull
docker compose up -d --build
```

## Sicherheit und Grenzen

- Das Panel bindet standardmäßig nur an `127.0.0.1`. Ein Fernzugriff über TLS-Reverse-Proxy ist nicht Teil dieser Version.
- Der Docker-Socket wird in den Panel-Container eingebunden, damit das Panel Spielserver verwalten kann. Ein kompromittierter Panel-Prozess kann damit den Host übernehmen – nur vertrauenswürdige Quellen und Vorlagen verwenden.
- Spielserver laufen als unprivilegierte Benutzer ohne Capabilities in eigenen Containern und Volumes; das Panel führt keine freie Shell aus.
- FiveM bezieht ausschließlich offizielle FXServer-Artefakte und Cfx-Serverdaten, keine GTA-Spielinstallation. Enshrouded und FiveM sind als experimentell markiert.
- Keine stellvertretende Lizenzzustimmung; Downloads nur nach ausdrücklicher Freigabe.

## Entwicklung

Node.js ab 24.7 und Docker (Linux-Container):

```bash
npm ci
npm start          # http://127.0.0.1:3000
npm run check
npm run templates
npm test
```

Weitere Details: `PLAN.md`, `DECISIONS.md`, `STATUS.md`, `GAME-INTEGRATION-GUIDE.md`.
