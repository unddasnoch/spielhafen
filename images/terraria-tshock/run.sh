#!/bin/bash
set -eu
SERVER=/data/server
case "${1:-}" in
install)
  TAG="${2:-}"
  SUM="${3:-}"
  ASSET="${4:-}"
  if [[ ! $TAG =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)*$ || ! $SUM =~ ^[0-9a-f]{64}$ || ! $ASSET =~ ^TShock-[0-9A-Za-z.-]+-for-Terraria-[0-9A-Za-z.-]+-linux-x64-Release\.zip$ ]]; then
    echo 'Ungültige TShock-Version, Prüfsumme oder Paketname.' >&2
    exit 41
  fi
  mkdir -p /data /data/worlds
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 134217728 \
    "https://github.com/Pryaxis/TShock/releases/download/${TAG}/${ASSET}" -o "$TMP/tshock.zip" || exit 43
  if ! printf '%s  %s\n' "$SUM" "$TMP/tshock.zip" | sha256sum -c - >/dev/null 2>&1; then
    echo 'Prüfsumme des TShock-Pakets stimmt nicht.' >&2
    exit 42
  fi
  unzip -q "$TMP/tshock.zip" -d "$TMP/zip" || exit 42
  TAR="$(find "$TMP/zip" -maxdepth 1 -type f -name '*.tar' | head -n 1)"
  test -n "$TAR" && test -s "$TAR" || exit 42
  mkdir -p "$TMP/server"
  tar -xf "$TAR" -C "$TMP/server" || exit 42
  test -s "$TMP/server/TShock.Server" || exit 42
  test -s "$TMP/server/ServerPlugins/TShockAPI.dll" || exit 42
  rm -rf /data/server.new /data/server.old
  mv "$TMP/server" /data/server.new
  if [ -d /data/server ]; then mv /data/server /data/server.old; fi
  mv /data/server.new /data/server
  rm -rf /data/server.old
  chmod -R u+rwX,go+rX /data/server
  chmod +x /data/server/TShock.Server
  if ! test -s /data/serverconfig.txt; then
    printf 'world=/data/worlds/World.wld\nautocreate=2\nmaxplayers=8\npassword=\n' > /data/serverconfig.txt
  fi
  ;;
start)
  test -s "$SERVER/TShock.Server" || { echo 'TShock-Serverdatei fehlt.' >&2; exit 41; }
  mkdir -p /data/worlds
  export TERM=xterm
  FIFO="/tmp/tshock-console"
  rm -f "$FIFO"
  mkfifo "$FIFO"
  exec 3<>"$FIFO"
  cd "$SERVER"
  ./TShock.Server -config /data/serverconfig.txt -port 7777 <&3 &
  CHILD=$!
  stop_server() {
    printf 'exit\n' >&3 2>/dev/null || true
    wait "$CHILD" 2>/dev/null || true
    exit 0
  }
  trap stop_server TERM INT
  set +e
  wait "$CHILD"
  CODE=$?
  set -e
  exit "$CODE"
  ;;
*) exit 1 ;;
esac
