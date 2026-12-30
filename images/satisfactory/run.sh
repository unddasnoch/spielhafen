#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 1690800 validate +quit
  test -s /data/FactoryServer.sh || exit 41
  chmod +x /data/FactoryServer.sh
  # Unreal packages normally place the server binary below FactoryGame/Binaries.
  found=false
  for binary in /data/FactoryGame/Binaries/Linux/FactoryServer{,-Linux-Shipping} /data/FactoryServer-Linux-Shipping; do
    if [ -f "$binary" ] && [ -s "$binary" ]; then
      chmod +x "$binary"
      found=true
      break
    fi
  done
  [ "$found" = true ] || exit 42
  mkdir -p /data/FactoryGame/Saved/Config/LinuxServer
  if ! test -s /data/FactoryGame/Saved/Config/LinuxServer/Game.ini; then
    printf '[/Script/Engine.GameSession]\nMaxPlayers=8\n' > /data/FactoryGame/Saved/Config/LinuxServer/Game.ini
  fi
  ;;
start)
  cd /data
  exec ./FactoryServer.sh -Port=7777 -ReliablePort=8888 -ExternalReliablePort=7778 -unattended -log
  ;;
*) exit 1 ;;
esac
