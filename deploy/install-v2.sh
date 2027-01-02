#!/bin/sh
set -eu
echo "Spielhafen 2.2.2 · Linux amd64"
cd "$(dirname "$0")/.."
fail(){ echo "$1" >&2; exit 1; }
[ "$(uname -sm)" = "Linux x86_64" ] || fail 'Linux x86-64 erforderlich / Linux x86-64 required'
[ -S /var/run/docker.sock ] || fail 'Lokaler Docker-Socket fehlt / Local Docker socket missing'
[ -z "${DOCKER_HOST:-}" ] || fail 'Nur lokale Engine / Local engine only'
[ "$(docker context inspect --format '{{.Endpoints.docker.Host}}')" = unix:///var/run/docker.sock ] || fail 'Lokalen Docker-Kontext auswählen / Select local Docker context'
docker info >/dev/null || fail 'Docker-Rechte prüfen / Check Docker permissions'
docker compose version >/dev/null || fail 'Compose-Plugin installieren / Install Compose plugin'
export DOCKER_GID="$(stat -c %g /var/run/docker.sock)"
export PANEL_IP=127.0.0.1
export PANEL_HTTPS_PORT="${PANEL_HTTPS_PORT:-3443}"
case "$PANEL_HTTPS_PORT" in ''|*[!0-9]*|0*) fail 'Port: 1024–65535';; esac
[ "$PANEL_HTTPS_PORT" -ge 1024 ] && [ "$PANEL_HTTPS_PORT" -le 65535 ] || fail 'Port: 1024–65535'
command -v ss >/dev/null || fail 'iproute2 installieren / Install iproute2'
listeners="$(ss -H -ltn "sport = :$PANEL_HTTPS_PORT")"
[ -z "$listeners" ] || fail 'Port belegt / Port busy: PANEL_HTTPS_PORT=3444'
compose(){ docker compose --env-file /dev/null -p spielhafen-preview -f deploy/compose.v2.yml "$@"; }
compose config --quiet
for vol in spielhafen-preview_data spielhafen-preview_keys; do
 if docker volume inspect "$vol" >/dev/null 2>&1; then fail 'Vorschau vorhanden. Update-Anleitung prüfen / Existing preview. See update instructions'; fi
done
if [ "${1:-}" = --check ]; then echo "OK: Linux amd64, Docker, Compose, $PANEL_HTTPS_PORT"; exit 0; fi
docker pull ghcr.io/unddasnoch/spielhafen:2.2.2
compose up -d --pull never
echo "https://127.0.0.1:$PANEL_HTTPS_PORT · TLS: /keys/panel.crt · Code: /data/setup-code.txt"
