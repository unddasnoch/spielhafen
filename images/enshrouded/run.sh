#!/bin/bash
set -eu
case "$1" in
install)
  /home/game/steam/steamcmd.sh +@sSteamCmdForcePlatformType windows +force_install_dir /data +login anonymous +app_update 2278520 validate +quit
  test -s /data/enshrouded_server.exe
  if ! test -s /data/enshrouded_server.json; then
    cat > /data/enshrouded_server.json <<'JSON'
{
  "name": "Enshrouded Server",
  "slotCount": 16,
  "enableVoiceChat": true,
  "enableTextChat": true,
  "voiceChatMode": "Proximity",
  "gameSettingsPreset": "Default",
  "userGroups": [
    {"name": "Admin", "password": "", "canKickBan": true, "canAccessInventories": true, "canEditBase": true, "canExtendBase": true, "reservedSlots": 0},
    {"name": "Friend", "password": "", "canKickBan": false, "canAccessInventories": true, "canEditBase": true, "canExtendBase": true, "reservedSlots": 0},
    {"name": "Guest", "password": "", "canKickBan": false, "canAccessInventories": false, "canEditBase": false, "canExtendBase": false, "reservedSlots": 0}
  ]
}
JSON
  fi
  ;;
start)
  test -s /data/enshrouded_server.exe
  exec xvfb-run -a /usr/lib/wine/wine64 /data/enshrouded_server.exe
  ;;
*) exit 1 ;;
esac
