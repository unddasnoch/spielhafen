#!/bin/bash
set -eu
case "${1:-}" in
install)
  /home/game/steam/steamcmd.sh +@sSteamCmdForcePlatformType windows +force_install_dir /data +login anonymous +app_update 2465200 validate +quit
  test -s /data/SonsOfTheForestDS.exe || exit 41
  if [ ! -s /data/dedicatedserver.cfg ]; then
    cat > /data/dedicatedserver.cfg <<'EOF'
{
  "IpAddress": "0.0.0.0",
  "GamePort": 8766,
  "QueryPort": 8767,
  "BlobSyncPort": 8768,
  "ServerName": "Sons Of The Forest Server (dedicated)",
  "MaxPlayers": 8,
  "Password": "",
  "LanOnly": false,
  "SaveSlot": 1,
  "SaveMode": "Continue",
  "GameMode": "Normal",
  "SaveInterval": 600,
  "IdleDayCycleSpeed": 0.0,
  "IdleTargetFramerate": 5,
  "ActiveTargetFramerate": 60,
  "LogFilesEnabled": false,
  "TimestampLogFilenames": true,
  "TimestampLogEntries": true,
  "SkipNetworkAccessibilityTest": true,
  "GameSettings": {
    "Gameplay.TreeRegrowth": true,
    "Structure.Damage": true
  },
  "CustomGameModeSettings": {}
}
EOF
  fi
  ;;
start)
  test -s /data/SonsOfTheForestDS.exe || { echo 'Sons-of-the-Forest-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/dedicatedserver.cfg || { echo 'Sons-of-the-Forest-Konfiguration fehlt.' >&2; exit 42; }
  sed -i -E 's/"GamePort"[[:space:]]*:[[:space:]]*[0-9]+/"GamePort": 8766/; s/"QueryPort"[[:space:]]*:[[:space:]]*[0-9]+/"QueryPort": 8767/; s/"BlobSyncPort"[[:space:]]*:[[:space:]]*[0-9]+/"BlobSyncPort": 8768/' /data/dedicatedserver.cfg
  export WINEPREFIX=/data/.wine
  export WINEARCH=win64
  export WINEDEBUG=-all
  export WINEDLLOVERRIDES=mscoree,mshtml=d
  cd /data
  exec xvfb-run -a /usr/lib/wine/wine64 /data/SonsOfTheForestDS.exe -userdatapath /data
  ;;
*) exit 1 ;;
esac
