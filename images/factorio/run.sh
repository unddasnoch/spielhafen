#!/bin/bash
set -eu
case "${1:-}" in
install)
  CHANNEL="${2:-stable}"
  case "$CHANNEL" in stable|experimental) ;; *) echo 'Ungültiger Factorio-Kanal.' >&2; exit 41 ;; esac
  mkdir -p /data/config /data/saves
  PACKAGE="$(mktemp /tmp/factorio-XXXXXX.tar.xz)"
  trap 'rm -f "$PACKAGE"' EXIT
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 314572800 \
    "https://factorio.com/get-download/${CHANNEL}/headless/linux64" -o "$PACKAGE" || exit 43
  tar -tJf "$PACKAGE" | grep -Eq '^factorio/bin/x64/factorio$' || exit 42
  rm -rf /data/factorio
  tar -xJf "$PACKAGE" -C /data || exit 42
  chmod +x /data/factorio/bin/x64/factorio || exit 42
  for file in server-settings.json map-gen-settings.json map-settings.json; do
    if [ ! -s "/data/config/$file" ]; then
      EXAMPLE="/data/factorio/data/${file%.json}.example.json"
      if [ -s "$EXAMPLE" ]; then cp "$EXAMPLE" "/data/config/$file"; fi
    fi
  done
  if [ -s /data/config/server-settings.json ]; then
    sed -i 's/"public": true/"public": false/' /data/config/server-settings.json || true
  fi
  ;;
start)
  test -x /data/factorio/bin/x64/factorio || { echo 'Factorio-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/config/server-settings.json || { echo 'Factorio-Konfiguration fehlt.' >&2; exit 42; }
  mkdir -p /data/saves
  if [ ! -s /data/.panel-rcon ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
  RCON_PASS="$(cat /data/.panel-rcon)"
  export HOME=/data
  cd /data
  if [ ! -s /data/saves/world.zip ]; then
    /data/factorio/bin/x64/factorio --create /data/saves/world.zip \
      --map-gen-settings /data/config/map-gen-settings.json \
      --map-settings /data/config/map-settings.json > /data/saves/create.log 2>&1 || {
      tail -n 20 /data/saves/create.log >&2
      exit 43
    }
  fi
  exec /data/factorio/bin/x64/factorio --start-server /data/saves/world.zip \
    --server-settings /data/config/server-settings.json --port 34197 \
    --rcon-bind 127.0.0.1:27015 --rcon-password "$RCON_PASS"
  ;;
*) exit 1 ;;
esac
