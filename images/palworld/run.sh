#!/bin/bash
set -eu
case "$1" in
install)
  /home/game/steam/steamcmd.sh +force_install_dir /data +login anonymous +app_update 2394010 validate +quit
  test -s /data/PalServer.sh || exit 41
  chmod +x /data/PalServer.sh
  test -s /data/Pal/Binaries/Linux/PalServer-Linux-Shipping || exit 42
  mkdir -p /data/Pal/Saved/Config/LinuxServer
  if ! test -s /data/Pal/Saved/Config/LinuxServer/PalWorldSettings.ini && test -s /data/DefaultPalWorldSettings.ini; then
    cp /data/DefaultPalWorldSettings.ini /data/Pal/Saved/Config/LinuxServer/PalWorldSettings.ini
  fi
  ;;
start)
  test -s /data/PalServer.sh
  cd /data
  exec ./PalServer.sh -port=8211 -players=32
  ;;
*) exit 1 ;;
esac
