#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +@sSteamCmdForcePlatformType linux +force_install_dir /data +login anonymous +app_update 443030 validate +quit
  if ! test -s /data/ConanSandboxServer.sh && ! test -s /data/ConanSandbox/Binaries/Linux/ConanSandboxServer; then exit 41; fi
  test -s /data/ConanSandboxServer.sh && chmod +x /data/ConanSandboxServer.sh
  test -s /data/ConanSandbox/Binaries/Linux/ConanSandboxServer && chmod +x /data/ConanSandbox/Binaries/Linux/ConanSandboxServer
  ;;
start)
  cd /data
  if test -s /data/ConanSandboxServer.sh; then
    exec ./ConanSandboxServer.sh -log -Port=7777 -QueryPort=27015 -MaxPlayers=10 -ServerName="Conan Exiles"
  fi
  exec ./ConanSandbox/Binaries/Linux/ConanSandboxServer -log -Port=7777 -QueryPort=27015 -MaxPlayers=10 -ServerName="Conan Exiles"
  ;;
*) exit 1 ;;
esac
