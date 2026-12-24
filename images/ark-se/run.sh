#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 376030 validate +quit
  test -s /data/ShooterGame/Binaries/Linux/ShooterGameServer || exit 41
  chmod +x /data/ShooterGame/Binaries/Linux/ShooterGameServer
  mkdir -p /data/ShooterGame/Saved/Config/LinuxServer
  if ! test -s /data/ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini; then
    printf '[ServerSettings]\nServerName=ARK Server\nMaxPlayers=10\nDifficultyOffset=1.0\nTamingSpeedMultiplier=1.0\n' > /data/ShooterGame/Saved/Config/LinuxServer/GameUserSettings.ini
  fi
  ;;
start)
  cd /data/ShooterGame/Binaries/Linux
  export LD_LIBRARY_PATH=./linux64:./:${LD_LIBRARY_PATH:-}
  exec ./ShooterGameServer "TheIsland?listen?Port=7777?QueryPort=27015" -server -log
  ;;
*) exit 1 ;;
esac
