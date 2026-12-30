#!/bin/bash
set -eu
APP=/home/ue_user/app
SAVED="$APP/R5/Saved"
CONFIG="$SAVED/ServerDescription.json"
create_default() {
  mkdir -p "$SAVED"
  if [ ! -s "$CONFIG" ]; then
    ID="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n' | tr 'a-f' 'A-F')"
    CODE="$(od -An -N4 -tx1 /dev/urandom | tr -d ' \n')"
    cat > "$CONFIG" <<EOF
{
  "Version": 1,
  "ServerDescription_Persistent": {
    "PersistentServerId": "$ID",
    "InviteCode": "$CODE",
    "IsPasswordProtected": false,
    "Password": "",
    "ServerName": "Windrose Server",
    "WorldIslandId": "",
    "MaxPlayerCount": 4,
    "UserSelectedRegion": "EU",
    "P2pProxyAddress": "0.0.0.0",
    "UseDirectConnection": true,
    "DirectConnectionServerAddress": "",
    "DirectConnectionServerPort": 7777,
    "DirectConnectionProxyAddress": "0.0.0.0",
    "AutoLoadLatestBackupIfHasBroken": true,
    "CanLaunchMultipleServerInstances": false
  }
}
EOF
  fi
}
case "${1:-}" in
init)
  create_default
  ;;
start)
  create_default
  rm -f "$APP/R5/ServerDescription.json"
  ln -s "$CONFIG" "$APP/R5/ServerDescription.json"
  cd "$APP"
  exec ./WindroseServer.sh > >(sed -u -E '/invite[ _-]?code|password|token/Id') 2>&1
  ;;
*) exit 1 ;;
esac
