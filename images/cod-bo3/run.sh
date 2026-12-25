#!/bin/bash
set -eu
CONF=/data/panel/server.conf
LOG=/data/UnrankedServer/identities/dedicatedpc/console_mp.log
write_default_config() {
  mkdir -p /data/panel
  if [ ! -s "$CONF" ]; then
    cat > "$CONF" <<'EOF'
name=Mein Black-Ops-3-Server
description=Privater Black-Ops-3-Server
password=
rcon_password=change-me-rcon
playlist=1
fs_game=usermaps
logfile=2
EOF
  fi
}
case "${1:-}" in
install)
  /home/game/steam/steamcmd.sh +@sSteamCmdForcePlatformType windows +force_install_dir /data +login anonymous +app_update 545990 validate +quit
  test -s /data/UnrankedServer/BlackOps3_UnrankedDedicatedServer.exe || exit 41
  test -d /data/UnrankedServer/zone || exit 42
  if [ ! -e /data/UnrankedServer/zone/default_dedicated.cfg ]; then
    printf '// Standardwerte werden ueber die Startparameter des Panels gesetzt.\n' > /data/UnrankedServer/zone/default_dedicated.cfg
  fi
  write_default_config
  mkdir -p /data/UnrankedServer/identities/dedicatedpc
  export WINEPREFIX=/data/.wine WINEARCH=win64 HOME=/data
  xvfb-run -a /usr/lib/wine/wine64 wineboot --init >/dev/null 2>&1 || true
  ;;
start)
  test -s /data/UnrankedServer/BlackOps3_UnrankedDedicatedServer.exe || { echo 'Black-Ops-3-Serverdatei fehlt.' >&2; exit 41; }
  write_default_config
  value() { sed -n "s/^$1=//p" "$CONF" | head -n 1; }
  NAME="$(value name)"; DESC="$(value description)"; PASS="$(value password)"; RCON="$(value rcon_password)"
  PLAYLIST="$(value playlist)"; FSGAME="$(value fs_game)"; LOGFILE="$(value logfile)"
  [ -n "$NAME" ] || NAME='Mein Black-Ops-3-Server'
  [ -n "$PLAYLIST" ] || PLAYLIST=1
  case "$LOGFILE" in 0|1|2) ;; *) LOGFILE=2 ;; esac
  export WINEPREFIX=/data/.wine WINEARCH=win64 WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml=" HOME=/data
  mkdir -p /data/UnrankedServer/identities/dedicatedpc
  : > "$LOG" 2>/dev/null || true
  tail -n +1 -F "$LOG" 2>/dev/null &
  TAIL=$!
  cd /data/UnrankedServer
  ARGS=(+set sv_playlist "$PLAYLIST" +set logfile "$LOGFILE" +set net_port 27017
    +set live_steam_server_name "$NAME" +set live_steam_server_description "$DESC"
    +set live_steam_server_password "$PASS" +rcon_password "$RCON")
  [ -n "$FSGAME" ] && ARGS+=(+set fs_game "$FSGAME")
  xvfb-run -a /usr/lib/wine/wine64 ./BlackOps3_UnrankedDedicatedServer.exe "${ARGS[@]}" &
  SERVER=$!
  stop_server() {
    /usr/lib/wine/wineserver -k >/dev/null 2>&1 || true
    kill "$SERVER" "$TAIL" 2>/dev/null || true
    wait "$SERVER" 2>/dev/null || true
    exit 0
  }
  trap stop_server TERM INT
  wait "$SERVER"
  kill "$TAIL" 2>/dev/null || true
  ;;
*) exit 1 ;;
esac
