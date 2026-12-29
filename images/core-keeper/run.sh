#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 1963720 validate +quit
  test -s /data/_launch.sh || exit 41
  chmod +x /data/_launch.sh
  mkdir -p /data/data
  if ! test -s /data/data/ServerConfig.json; then
    printf '{"worldName":"Core Keeper","maxNumberPlayers":8,"worldMode":0,"seasonOverride":-1}\n' > /data/data/ServerConfig.json
  fi
  ;;
start)
  cd /data
  mkdir -p /data/data
  exec ./_launch.sh -datapath /data/data -world 0 -port 7777 -ip 0.0.0.0
  ;;
*) exit 1 ;;
esac
