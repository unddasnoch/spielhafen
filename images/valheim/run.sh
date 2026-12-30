#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 896660 validate +quit
  test -s /data/valheim_server.x86_64 || exit 41
  chmod +x /data/valheim_server.x86_64
  mkdir -p /data/panel /data/save-data
  if ! test -s /data/panel/valheim.cfg; then
    printf 'name=Valheim Server\nworld=Dedicated\npassword=\npublic=false\ncrossplay=false\npreset=Normal\nsaveinterval=1800\nbackups=4\n' > /data/panel/valheim.cfg
  fi
  ;;
start)
  NAME='Valheim Server'; WORLD='Dedicated'; PASS=''; PUBLIC=false; CROSS=false; PRESET=Normal; SAVE=1800; BACKUPS=4
  while IFS='=' read -r k v; do
    k="$(printf '%s' "$k" | tr -d '\r')"; v="$(printf '%s' "$v" | tr -d '\r')"
    v="${v#\"}"; v="${v%\"}"
    case "$k" in name) NAME="$v";; world) WORLD="$v";; password) PASS="$v";; public) PUBLIC="$v";; crossplay) CROSS="$v";; preset) PRESET="$v";; saveinterval) SAVE="$v";; backups) BACKUPS="$v";; esac
  done < /data/panel/valheim.cfg
  [[ ${#PASS} -ge 5 && "${PASS,,}" != change-me ]] || { echo 'Valheim: eigenes Passwort mit mindestens 5 Zeichen erforderlich.' >&2; exit 44; }
  PUB=0; [ "$PUBLIC" = true ] && PUB=1
  EXTRA=""; [ "$CROSS" = true ] && EXTRA="-crossplay"
  cd /data
  export LD_LIBRARY_PATH=./linux64:${LD_LIBRARY_PATH:-}
  export SteamAppId=892970
  exec ./valheim_server.x86_64 -nographics -batchmode -name "$NAME" -port 2456 -world "$WORLD" -password "$PASS" -savedir /data/save-data -public "$PUB" -saveinterval "$SAVE" -backups "$BACKUPS" -preset "$PRESET" $EXTRA
  ;;
*) exit 1 ;;
esac
