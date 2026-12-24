#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 1110390 validate +quit
  test -s /data/ServerHelper.sh || exit 41
  chmod +x /data/ServerHelper.sh
  mkdir -p /data/Servers/Panel/Server
  if ! test -s /data/Servers/Panel/Server/Commands.dat; then
    printf 'Name Panel Unturned\nMap PEI\nMaxPlayers 8\nPort 27015\nPerspective Both\n' > /data/Servers/Panel/Server/Commands.dat
  fi
  ;;
start)
  cd /data
  exec ./ServerHelper.sh +InternetServer/Panel
  ;;
*) exit 1 ;;
esac
