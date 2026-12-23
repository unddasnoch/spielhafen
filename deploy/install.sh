#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(uname -s)" != "Linux" ]; then
  echo "Dieses Installationsscript ist für Linux-Hosts gedacht." >&2
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker ist nicht installiert. Bitte Docker Engine und das Compose-Plugin installieren: https://docs.docker.com/engine/install/" >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker-Daemon ist nicht erreichbar. Bitte Docker starten und den Benutzer zur Docker-Gruppe hinzufügen." >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose (Plugin) fehlt. Bitte docker-compose-plugin installieren." >&2
  exit 1
fi
if [ ! -S /var/run/docker.sock ]; then
  echo "Docker-Socket /var/run/docker.sock nicht gefunden." >&2
  exit 1
fi

DOCKER_GID="$(stat -c '%g' /var/run/docker.sock)"
if [ -f .env ] && grep -q '^DOCKER_GID=' .env; then
  sed -i "s/^DOCKER_GID=.*/DOCKER_GID=$DOCKER_GID/" .env
else
  printf 'DOCKER_GID=%s\n' "$DOCKER_GID" >> .env
fi

docker compose up -d --build

if command -v curl >/dev/null 2>&1; then
  echo "Warte auf das Panel ..."
  for _ in $(seq 1 60); do
    if curl -fsS "http://127.0.0.1:${PANEL_PORT:-3000}/api/auth" >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

echo
echo "Panel läuft: http://127.0.0.1:${PANEL_PORT:-3000}"
echo "Einrichtungscode (15 Minuten gültig):"
docker compose logs panel | grep -m1 "Einrichtungscode" || echo "Kein Einrichtungscode gefunden. Falls das Panel schon eingerichtet ist: mit Passwort anmelden. Sonst: docker compose restart panel und Logs erneut prüfen."
