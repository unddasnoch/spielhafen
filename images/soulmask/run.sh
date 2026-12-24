#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +@sSteamCmdForcePlatformType linux +force_install_dir /data +login anonymous +app_update 3017300 validate +quit
  if ! test -s /data/StartServer.sh && ! test -s /data/WSServer.sh; then exit 41; fi
  test -s /data/StartServer.sh && chmod +x /data/StartServer.sh
  test -s /data/WSServer.sh && chmod +x /data/WSServer.sh
  ;;
start)
  cd /data
  if test -s /data/StartServer.sh; then
    exec ./StartServer.sh Level01_Main -server -log -forcepassthrough -SteamServerName="Soulmask" -MaxPlayers=10 -Port=8777 -QueryPort=27015 -EchoPort=18888
  fi
  exec ./WSServer.sh Level01_Main -server -log -forcepassthrough -SteamServerName="Soulmask" -MaxPlayers=10 -Port=8777 -QueryPort=27015 -EchoPort=18888
  ;;
*) exit 1 ;;
esac
