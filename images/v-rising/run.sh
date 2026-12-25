#!/bin/bash
set -eu
case "${1:-}" in
install)
  /home/game/steam/steamcmd.sh +@sSteamCmdForcePlatformType windows +force_install_dir /data +login anonymous +app_update 1829350 validate +quit
  test -s /data/VRisingServer.exe || exit 41
  mkdir -p /data/save-data/Settings
  if [ ! -s /data/save-data/Settings/ServerHostSettings.json ]; then
    cat > /data/save-data/Settings/ServerHostSettings.json <<'EOF'
{
  "Name": "V Rising Server",
  "Description": "",
  "Port": 9876,
  "QueryPort": 9877,
  "Address": "0.0.0.0",
  "HideIPAddress": false,
  "MaxConnectedUsers": 40,
  "MaxConnectedAdmins": 4,
  "ServerFps": 30,
  "LowerFPSWhenEmpty": true,
  "LowerFPSWhenEmptyValue": 10,
  "Password": "",
  "Secure": true,
  "ListOnEOS": true,
  "ListOnSteam": true,
  "SaveName": "world1",
  "AutoSaveCount": 20,
  "AutoSaveInterval": 120,
  "LanMode": false,
  "ResetDaysInterval": 0,
  "DayOfReset": "Any",
  "SafeReconnectTime": 300,
  "SafeReconnectSlots": 10,
  "RCON": {
    "Enabled": false,
    "Port": 25575,
    "Password": "",
    "BindAddress": ""
  }
}
EOF
  fi
  if [ ! -s /data/save-data/Settings/ServerGameSettings.json ]; then
    printf '{}\n' > /data/save-data/Settings/ServerGameSettings.json
  fi
  ;;
start)
  test -s /data/VRisingServer.exe || { echo 'V-Rising-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/save-data/Settings/ServerHostSettings.json || { echo 'V-Rising-Konfiguration fehlt.' >&2; exit 42; }
  export WINEPREFIX=/data/.wine
  export WINEARCH=win64
  export WINEDEBUG=-all
  export WINEDLLOVERRIDES=mscoree,mshtml=d
  cd /data
  exec xvfb-run -a /usr/lib/wine/wine64 /data/VRisingServer.exe -persistentDataPath /data/save-data -logFile /data/server.log
  ;;
*) exit 1 ;;
esac
