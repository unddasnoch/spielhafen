#!/bin/bash
set -eu
case "$1" in
install)
  /home/game/steam/steamcmd.sh +force_install_dir /data +login anonymous +app_update 730 validate +quit
  test -s game/cs2.sh || exit 41
  chmod +x game/cs2.sh
  test -s game/bin/linuxsteamrt64/cs2 || exit 42
  cp /home/game/steam/linux64/steamclient.so /data/steamclient.so || exit 43
  ;;
start)
  umask 077
  mkdir -p "$HOME/.steam/sdk64"
  ln -sf /data/steamclient.so "$HOME/.steam/sdk64/steamclient.so"
  cd game
  if [ ! -s /data/.panel-rcon ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
  RCON_PASS="$(cat /data/.panel-rcon)"
  ln -sf /run/spielhafen/login.cfg csgo/cfg/spielhafen.cfg
  extra=""
  if test -s /data/panel/server.cfg; then
    mkdir -p csgo/cfg
    cp /data/panel/server.cfg csgo/cfg/panel.cfg
    extra="+exec panel.cfg"
  fi
  for ((n=0;n<300;n++)); do
    if test -s /run/spielhafen/login.cfg; then
      exec ./cs2.sh -dedicated -usercon -port 27015 +rcon_password "$RCON_PASS" +exec spielhafen.cfg $extra +map de_dust2 >/dev/null 2>&1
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
