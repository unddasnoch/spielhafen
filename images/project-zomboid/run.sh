#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 380870 validate +quit
  test -s /data/start-server.sh || exit 41
  chmod +x /data/start-server.sh
  ;;
start)
  cd /data
  export HOME=/data
  exec ./start-server.sh -servername panel -adminpassword change-me-admin
  ;;
*) exit 1 ;;
esac
