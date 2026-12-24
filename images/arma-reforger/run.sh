#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 1874900 validate +quit
  test -s /data/ArmaReforgerServer || exit 41
  chmod +x /data/ArmaReforgerServer
  mkdir -p /data/panel /data/profile
  if ! test -s /data/panel/config.json; then
    cat > /data/panel/config.json <<'JSON'
{
  "bindAddress": "0.0.0.0",
  "bindPort": 2001,
  "publicPort": 2001,
  "a2s": { "address": "0.0.0.0", "port": 17777 },
  "game": {
    "name": "Arma Reforger Server",
    "password": "",
    "passwordAdmin": "change-me-admin",
    "scenarioId": "{ECC61978EDCC2B5A}Missions/23_Campaign.conf",
    "maxPlayers": 16,
    "visible": true,
    "crossPlatform": true,
    "gameProperties": { "fastValidation": true, "battlEye": true },
    "mods": []
  }
}
JSON
  fi
  ;;
start)
  cd /data
  exec ./ArmaReforgerServer -config /data/panel/config.json -profile /data/profile -maxFPS 60
  ;;
*) exit 1 ;;
esac
