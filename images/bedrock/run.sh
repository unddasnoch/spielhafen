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
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 262144000 -o "$TMP/server.zip" "$URL" || exit 43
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
    printf 'server-port=19132\n' > /data/server.properties
  fi
  export LD_LIBRARY_PATH=/data
  cd /data
  FIFO="/tmp/bedrock-console"
  rm -f "$FIFO"
  mkfifo "$FIFO"
  exec 3<>"$FIFO"
  ./bedrock_server <&3 &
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
