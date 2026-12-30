#!/bin/bash
set -eu
SERVER=/data/server
case "${1:-}" in
install)
  TAG="${2:-}"
  SUM="${3:-}"
  case "$TAG" in
    v[0-9][0-9][0-9][0-9].[0-9]*) ;;
    *) echo 'Ungültige tModLoader-Version.' >&2; exit 41 ;;
  esac
  if [[ ! $TAG =~ ^v[0-9]{4}\.[0-9]+(\.[0-9]+)*$ || ! $SUM =~ ^[0-9a-f]{64}$ ]]; then
    echo 'Ungültige tModLoader-Version oder Prüfsumme.' >&2
    exit 41
  fi
  mkdir -p /data /data/Mods /data/Worlds
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 209715200 \
    "https://github.com/tModLoader/tModLoader/releases/download/${TAG}/tModLoader.zip" -o "$TMP/tModLoader.zip" || exit 43
  if ! printf '%s  %s\n' "$SUM" "$TMP/tModLoader.zip" | sha256sum -c - >/dev/null 2>&1; then
    echo 'Prüfsumme des tModLoader-Pakets stimmt nicht.' >&2
    exit 42
  fi
  unzip -q "$TMP/tModLoader.zip" -d "$TMP/server" || exit 42
  test -s "$TMP/server/tModLoader.dll" || exit 42
  test -s "$TMP/server/tModLoader.runtimeconfig.json" || exit 42
  test -s "$TMP/server/Libraries/Native/Linux/libSDL2-2.0.so.0" || exit 42
  for path in "$SERVER" "$SERVER.old" "$SERVER.new"; do test ! -L "$path" || exit 42; done
  if [ ! -e "$SERVER" ] && [ -d "$SERVER.old" ]; then mv -T "$SERVER.old" "$SERVER"; fi
  if [ -e "$SERVER.old" ] || [ -e "$SERVER.new" ]; then
    echo 'Unvollständiges Update. Vorhandene Serverordner prüfen.' >&2
    exit 42
  fi
  stage="$(mktemp -d /data/.tml-update-XXXXXX)"
  trap 'rm -rf "$TMP" "$stage"' EXIT
  mv "$TMP/server" "$stage/next"
  chmod -R u+rwX,go+rX "$stage/next"
  if [ -d "$SERVER" ]; then mv -T "$SERVER" "$SERVER.old"; fi
  if ! mv -T "$stage/next" "$SERVER"; then
    if [ -d "$SERVER.old" ]; then mv -T "$SERVER.old" "$SERVER"; fi
    exit 42
  fi
  rm -rf "$SERVER.old"
  if [ ! -s /data/serverconfig.txt ]; then
    cat > /data/serverconfig.txt <<'EOF'
# Vom Panel verwaltete Terraria-tModLoader-Serverkonfiguration.
# world, worldpath, banlist und port werden für den Containerbetrieb gebraucht.
world=/data/Worlds/World.wld
worldpath=/data/Worlds/
banlist=/data/banlist.txt
port=7777
worldname=World
autocreate=2
seed=
difficulty=0
maxplayers=8
password=
motd=Willkommen auf dem tModLoader-Server!
worldrollbackstokeep=2
secure=0
language=en-US
upnp=0
npcstream=60
priority=1
slowliquids=0
seed_celebration=0
seed_theconstant=0
seed_notthebees=0
seed_notraps=0
seed_fortheworthy=0
seed_remix=0
seed_drunk=0
seed_zenith=0
EOF
  fi
  if [ ! -s /data/Mods/enabled.json ]; then printf '[]\n' > /data/Mods/enabled.json; fi
  ;;
start)
  test -s "$SERVER/tModLoader.dll" || { echo 'tModLoader-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/serverconfig.txt || { echo 'tModLoader-Konfiguration fehlt.' >&2; exit 42; }
  mkdir -p /data/Worlds /data/Mods /data/server/tModLoader-Logs
  if [ ! -s /data/Mods/enabled.json ]; then printf '[]\n' > /data/Mods/enabled.json; fi
  export TERM=xterm
  export LD_LIBRARY_PATH="$SERVER/Libraries/Native/Linux${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  ln -sf libSDL2-2.0.so.0 "$SERVER/Libraries/Native/Linux/libSDL2.so" 2>/dev/null || true
  FIFO="/tmp/terraria-console"
  rm -f "$FIFO"
  mkfifo "$FIFO"
  exec 3<>"$FIFO"
  cd "$SERVER"
  /opt/dotnet/dotnet tModLoader.dll -server -config /data/serverconfig.txt -tmlsavedirectory /data -nosteam <&3 &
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
