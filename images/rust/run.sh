#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 258550 validate +quit
  test -s /data/RustDedicated || exit 41
  chmod +x /data/RustDedicated
  ;;
start)
  cd /data
  export LD_LIBRARY_PATH=/data:/data/RustDedicated_Data/Plugins/x86_64:${LD_LIBRARY_PATH:-}
  exec ./RustDedicated -batchmode -nographics +server.identity panel +server.hostname "Rust Server" +server.maxplayers 10 +server.level "Procedural Map" +server.worldsize 3000 +server.seed 12345 +server.port 28015 +server.queryport 28017 -logfile /dev/stdout
  ;;
*) exit 1 ;;
esac
