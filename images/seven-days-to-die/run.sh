#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 294420 validate +quit
  test -s /data/startserver.sh || exit 41
  chmod +x /data/startserver.sh
  test -s /data/7DaysToDieServer.x86_64 || exit 42
  mkdir -p /data/panel /data/userdata
  if ! test -s /data/panel/serverconfig.xml && test -s /data/serverconfig.xml; then cp /data/serverconfig.xml /data/panel/serverconfig.xml; fi
  ;;
start)
  cd /data
  exec ./startserver.sh -configfile=/data/panel/serverconfig.xml -UserDataFolder=/data/userdata -logfile /dev/stdout
  ;;
*) exit 1 ;;
esac
