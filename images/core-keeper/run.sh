#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 1963720 validate +quit
  test -s /data/_launch.sh || exit 41
  chmod +x /data/_launch.sh
  ;;
start)
  cd /data
  mkdir -p /data/data
  exec ./_launch.sh -datapath /data/data -world 0 -worldname "Core Keeper" -worldmode Normal -maxplayers 8 -port 7777 -ip 0.0.0.0
  ;;
*) exit 1 ;;
esac
