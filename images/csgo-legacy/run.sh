#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 740 validate +quit
  test -s /data/srcds_run || exit 41
  chmod +x /data/srcds_run
  mkdir -p /data/csgo/cfg
  rm -f /data/bin/libgcc_s.so.1
  mkdir -p /data/panel
  if ! test -s /data/panel/server.cfg; then
    printf '// Vom Panel verwaltete CS:GO-Einstellungen\nhostname "CS:GO Legacy Server"\nsv_lan 0\nmp_autoteambalance 1\nmp_limitteams 2\nmp_maxrounds 24\nmp_timelimit 0\n' > /data/panel/server.cfg
  fi
  printf '730' > /data/steam_appid.txt
  sed -i -E 's/^appID=[0-9]+/appID=730/' /data/csgo/steam.inf
  ;;
start)
  umask 077
  test -s /data/srcds_run || exit 41
  mkdir -p /run/spielhafen /data/csgo/cfg
  printf '730' > /data/steam_appid.txt
  sed -i -E 's/^appID=[0-9]+/appID=730/' /data/csgo/steam.inf
  ln -sf /run/spielhafen/login.cfg /data/csgo/cfg/spielhafen.cfg
  if [ ! -s /data/.panel-rcon ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
  RCON_PASS="$(cat /data/.panel-rcon)"
  extra=""
  if test -s /data/panel/server.cfg; then
    cp /data/panel/server.cfg /data/csgo/cfg/panel.cfg
    extra="+exec panel.cfg"
  fi
  for ((n=0;n<300;n++)); do
    if test -s /run/spielhafen/login.cfg; then
      cd /data
      exec ./srcds_run -game csgo -console -usercon -port 27015 +rcon_password "$RCON_PASS" -tickrate 128 +sv_lan 0 +game_type 0 +game_mode 1 +mapgroup mg_active +map de_dust2 +exec spielhafen.cfg $extra -net_port_try 1
    fi
    sleep 0.1
  done
  exit 1
  ;;
token)
  umask 077
  IFS= read -r token
  [[ $token =~ ^[0-9a-fA-F]{32}$ ]] || exit 1
  printf 'sv_setsteamaccount "%s"\n' "$token" > /run/spielhafen/pending
  mv /run/spielhafen/pending /run/spielhafen/login.cfg
  ;;
*) exit 1 ;;
esac
