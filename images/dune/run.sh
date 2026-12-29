#!/bin/bash
set -euo pipefail
umask 077
cd /world
case "$1" in
  network) exec sleep infinity ;;
  install|ensure)
    if [[ $1 == ensure && -f .installed ]]; then exit 0; fi
    rm -f .installed
    cd /home/game/steam
    curl -fsSL --retry 3 https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz -o steam.tar.gz
    tar -xzf steam.tar.gz
    ./steamcmd.sh +force_install_dir /world/depot +login anonymous +app_update 4754530 validate +quit
    cd /world
    /opt/dune/install.sh /world
    touch .installed
    exit ;;
  prepare)
    IFS= read -r DUNE_JWT
    export DUNE_JWT
    exec /opt/dune/prestart.sh /world ;;
  migrate) exec /opt/dune/migrate-db.sh /world ;;
  backup)
    source /opt/dune/lib.sh /world
    export LD_LIBRARY_PATH="$(ldlib postgres)" ICU_DATA="$(icu_dir postgres)"
    dest="/backups/$2-$(date -u +%Y%m%dT%H%M%SZ).dump"
    trap 'rm -f "$dest.partial"' EXIT
    "$EXTRACTED/postgres/usr/local/bin/pg_dump" -h 127.0.0.1 -p "$DUNE_PG_PORT" -U postgres -Fc -f "$dest.partial" dune
    "$EXTRACTED/postgres/usr/local/bin/pg_restore" -l "$dest.partial" >/dev/null
    mv "$dest.partial" "$dest"
    if [[ $2 == auto ]]; then
      ls -1t /backups/auto-*.dump | tail -n "+$(($3+1))" | xargs -r rm --
    fi
    exit ;;
  pg|mq-admin|mq-game|text-router|mock-k8s|director|gateway) service=$1 ;;
  *) exit 64 ;;
esac
name=$service
if [[ $service == pg ]]; then name=postgres; fi
rm -f "/world/runtime/pids/$name.pid" /tmp/ready
"/opt/dune/start-$service.sh" /world >/dev/null 2>&1
pid=$(cat "/world/runtime/pids/$name.pid")
[[ $pid =~ ^[1-9][0-9]+$ ]] && ((pid>1)) || exit 65
kill -0 "$pid"
stop(){
  trap '' TERM INT
  kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  while kill -0 "$pid" 2>/dev/null; do sleep 1; done
  exit 0
}
trap stop TERM INT
touch /tmp/ready
while kill -0 "$pid" 2>/dev/null; do sleep 1; done
exit 1
