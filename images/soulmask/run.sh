#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +@sSteamCmdForcePlatformType linux +force_install_dir /data +login anonymous +app_update 3017300 validate +quit
  if ! test -s /data/StartServer.sh && ! test -s /data/WSServer.sh; then exit 41; fi
  test -s /data/StartServer.sh && chmod +x /data/StartServer.sh
  test -s /data/WSServer.sh && chmod +x /data/WSServer.sh
  mkdir -p /data/panel
  if ! test -s /data/panel/soulmask.cfg; then
    printf 'name=Soulmask Server\nmaxPlayers=10\npve=true\nsaving=600\nbackup=900\n' > /data/panel/soulmask.cfg
  fi
  ;;
start)
  NAME='Soulmask Server'; MAX=10; PVE=true; SAVING=600; BACKUP=900
  while IFS='=' read -r k v; do
    k="$(printf '%s' "$k" | tr -d '\r')"; v="$(printf '%s' "$v" | tr -d '\r')"
    v="${v#\"}"; v="${v%\"}"
    case "$k" in name) NAME="$v";; maxPlayers) MAX="$v";; pve) PVE="$v";; saving) SAVING="$v";; backup) BACKUP="$v";; esac
  done < /data/panel/soulmask.cfg
  MODE=-pve; [ "$PVE" = false ] && MODE=-pvp
  cd /data
  LAUNCH=./WSServer.sh; test -s /data/StartServer.sh && LAUNCH=./StartServer.sh
  exec $LAUNCH Level01_Main -server -log -forcepassthrough -SteamServerName="$NAME" -MaxPlayers="$MAX" $MODE -Port=8777 -QueryPort=27015 -EchoPort=18888 -saving="$SAVING" -backup="$BACKUP"
  ;;
*) exit 1 ;;
esac
