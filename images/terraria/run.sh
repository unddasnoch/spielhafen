#!/bin/bash
set -eu
case "${1:-}" in
install)
  PACKAGE="${2:-}"
  case "$PACKAGE" in
    terraria-server-[0-9]*.zip) ;;
    *) echo 'Ungültiger Terraria-Paketname.' >&2; exit 41 ;;
  esac
  mkdir -p /data/terraria /data/worlds
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 209715200 \
    "https://terraria.org/api/download/pc-dedicated-server/${PACKAGE}" -o "$TMP/server.zip" || exit 43
  unzip -l "$TMP/server.zip" | grep -Eq '/Linux/TerrariaServer\.bin\.x86_64$' || exit 42
  unzip -q "$TMP/server.zip" -d "$TMP/out" || exit 42
  LINUX_DIR="$(find "$TMP/out" -maxdepth 2 -type d -name Linux | head -n 1)"
  test -n "$LINUX_DIR" || exit 42
  test -s "$LINUX_DIR/TerrariaServer.bin.x86_64" || exit 42
  cp -a "$LINUX_DIR/." /data/terraria/ || exit 42
  chmod +x /data/terraria/TerrariaServer.bin.x86_64 /data/terraria/TerrariaServer
  if [ ! -s /data/serverconfig.txt ]; then
    cat > /data/serverconfig.txt <<'EOF'
# Vom Panel verwaltete Terraria-Serverkonfiguration.
# world, worldpath, banlist und port werden für den Containerbetrieb gebraucht.
world=/data/worlds/World.wld
worldpath=/data/worlds/
banlist=/data/banlist.txt
port=7777
worldname=World
autocreate=2
seed=
difficulty=0
maxplayers=8
password=
motd=Willkommen auf dem Terraria-Server!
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
journeypermission_time_setfrozen=2
journeypermission_time_setdawn=2
journeypermission_time_setnoon=2
journeypermission_time_setdusk=2
journeypermission_time_setmidnight=2
journeypermission_godmode=2
journeypermission_wind_setstrength=2
journeypermission_rain_setstrength=2
journeypermission_time_setspeed=2
journeypermission_rain_setfrozen=2
journeypermission_wind_setfrozen=2
journeypermission_increaseplacementrange=2
journeypermission_setdifficulty=2
journeypermission_biomespread_setfrozen=2
journeypermission_setspawnrate=2
EOF
  fi
  ;;
start)
  test -s /data/terraria/TerrariaServer.bin.x86_64 || { echo 'Terraria-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/serverconfig.txt || { echo 'Terraria-Konfiguration fehlt.' >&2; exit 42; }
  mkdir -p /data/worlds
  export TERM=xterm
  FIFO="/tmp/terraria-console"
  rm -f "$FIFO"
  mkfifo "$FIFO"
  exec 3<>"$FIFO"
  cd /data/terraria
  ./TerrariaServer.bin.x86_64 -config /data/serverconfig.txt -port 7777 <&3 &
  CHILD=$!
  stop_server() {
    printf 'exit\n' >&3 2>/dev/null || true
    wait "$CHILD" 2>/dev/null || true
    exit 0
  }
  trap stop_server TERM INT
  wait "$CHILD"
  ;;
*) exit 1 ;;
esac
