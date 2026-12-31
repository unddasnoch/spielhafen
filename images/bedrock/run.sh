#!/bin/bash
set -eu
case "${1:-}" in
install)
  URL="${2:-}"
  case "$URL" in
    https://www.minecraft.net/bedrockdedicatedserver/bin-linux/bedrock-server-*.zip) ;;
    https://www.minecraft.net/bedrockdedicatedserver/bin-linux-preview/bedrock-server-*.zip) ;;
    *) echo 'Ungültige Bedrock-Downloadadresse.' >&2; exit 41 ;;
  esac
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl --http1.1 -A 'Spielhafen/1 (Bedrock setup)' -fsSL --proto '=https' --tlsv1.2 --retry 2 --max-time 900 --max-filesize 262144000 -o "$TMP/server.zip" "$URL" || exit 43
  unzip -l "$TMP/server.zip" | grep -Eq ' bedrock_server$' || exit 42
  mkdir -p "$TMP/out"
  unzip -q "$TMP/server.zip" -d "$TMP/out" || exit 42
  test -f "$TMP/out/bedrock_server" || exit 42
  # Bei Updates vorhandene Konfiguration, Allowlist und Welten nicht überschreiben.
  for keep in server.properties allowlist.json permissions.json whitelist.json; do
    if [ -e "/data/$keep" ]; then rm -f "$TMP/out/$keep"; fi
  done
  if [ -d /data/worlds ]; then rm -rf "$TMP/out/worlds"; fi
  cp -a "$TMP/out/." /data/ || exit 42
  chmod +x /data/bedrock_server || exit 42
  ;;
start)
  test -x /data/bedrock_server || { echo 'Bedrock-Serverdatei fehlt.' >&2; exit 41; }
  if [ -s /data/server.properties ]; then
    sed -i -E 's/^server-port=.*/server-port=19132/' /data/server.properties
    grep -q '^server-port=' /data/server.properties || printf '\nserver-port=19132\n' >> /data/server.properties
  else
    echo 'Bedrock-Konfiguration fehlt oder ist leer. Vor dem Start wiederherstellen.' >&2
    exit 42
  fi
  if grep -q 'server-udp-ports' /data/server.properties; then
    HOST_PORT="${BEDROCK_HOST_PORT:-19132}"
    [[ "$HOST_PORT" =~ ^[1-9][0-9]{0,4}$ ]] && ((HOST_PORT <= 65535)) || exit 41
    if grep -q '^server-udp-ports=' /data/server.properties; then
      sed -i -E "s/^server-udp-ports=.*/server-udp-ports=$HOST_PORT:19132/" /data/server.properties
    else
      printf '\nserver-udp-ports=%s:19132\n' "$HOST_PORT" >> /data/server.properties
    fi
  fi
  export LD_LIBRARY_PATH=/data
  cd /data
  FIFO="/tmp/bedrock-console"
  rm -f "$FIFO"
  mkfifo "$FIFO"
  exec 3<>"$FIFO"
  ./bedrock_server <&3 > >(sed -u -E '/Contents of server\.properties|passcode|password|token/Id') 2>&1 &
  CHILD=$!
  stop_server() {
    printf 'stop\n' >&3 2>/dev/null || true
    wait "$CHILD" 2>/dev/null || true
    exit 0
  }
  trap stop_server TERM INT
  wait "$CHILD"
  ;;
*) exit 1 ;;
esac
