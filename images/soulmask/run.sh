#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +@sSteamCmdForcePlatformType linux +force_install_dir /data +login anonymous +app_update 3017300 validate +quit
  if ! test -s /data/StartServer.sh && ! test -s /data/WSServer.sh; then exit 41; fi
  test -s /data/StartServer.sh && chmod +x /data/StartServer.sh
  test -s /data/WSServer.sh && chmod +x /data/WSServer.sh
  mkdir -p /data/panel
  if ! test -s /data/panel/soulmask.cfg; then
    printf 'name=Soulmask Server\nmaxPlayers=10\npve=true\npassword=\nadminPassword=change-me-admin\nsaving=600\nbackup=900\nbackupInterval=30\ninitbackup=false\n' > /data/panel/soulmask.cfg
  fi
  ;;
start)
  NAME='Soulmask Server'; MAX=10; PVE=true; PASS=''; ADMIN=''; SAVING=600; BACKUP=900; BACKUP_INTERVAL=30; INIT=false
  while IFS='=' read -r k v; do
    k="$(printf '%s' "$k" | tr -d '\r')"; v="$(printf '%s' "$v" | tr -d '\r')"
    v="${v#\"}"; v="${v%\"}"
    case "$k" in name) NAME="$v";; maxPlayers) MAX="$v";; pve) PVE="$v";; password) PASS="$v";; adminPassword) ADMIN="$v";; saving) SAVING="$v";; backup) BACKUP="$v";; backupInterval) BACKUP_INTERVAL="$v";; initbackup) INIT="$v";; esac
  done < /data/panel/soulmask.cfg
  MODE=-pve; [ "$PVE" = false ] && MODE=-pvp
  EXTRA=""; [ -n "$PASS" ] && EXTRA="$EXTRA -PSW=$PASS"; [ -n "$ADMIN" ] && EXTRA="$EXTRA -adminpsw=$ADMIN"; [ "$INIT" = true ] && EXTRA="$EXTRA -initbackup"
  if [ ! -s /data/.panel-rcon ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
  RCON_PASS="$(cat /data/.panel-rcon)"
  cd /data
  LAUNCH=./WSServer.sh; test -s /data/StartServer.sh && LAUNCH=./StartServer.sh
  exec $LAUNCH Level01_Main -server -log -forcepassthrough -SteamServerName="$NAME" -MaxPlayers="$MAX" $MODE -Port=8777 -QueryPort=27015 -EchoPort=18888 -rconpsw="$RCON_PASS" -rconaddr=127.0.0.1 -rconport=19000 -saving="$SAVING" -backup="$BACKUP" -backupinterval="$BACKUP_INTERVAL" $EXTRA
  ;;
*) exit 1 ;;
esac
