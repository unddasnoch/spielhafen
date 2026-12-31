#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 1963720 validate +quit
  test -s /data/_launch.sh || exit 41
  test -s /data/CoreKeeperServer || exit 41
  chmod +x /data/CoreKeeperServer
  chmod +x /data/_launch.sh
  mkdir -p /data/data
  if ! test -s /data/data/ServerConfig.json; then
    printf '{"worldName":"Core Keeper","maxNumberPlayers":8,"worldMode":0,"seasonOverride":-1}\n' > /data/data/ServerConfig.json
  fi
  ;;
start)
  cd /data
  mkdir -p /data/data
  # The vendor launcher waits for GameInfo.txt and can swallow Docker's TERM.
  test -x ./CoreKeeperServer || exit 41
  test -s data/ServerConfig.json || exit 42
  umask 077
  export DISPLAY=:99 LD_LIBRARY_PATH="/data/linux64${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  Xvfb :99 -screen 0 1x1x24 -nolisten tcp &
  display=$!
  trap 'kill "$display" 2>/dev/null || true; wait "$display" || true' EXIT
  for attempt in {1..100}; do
    test -S /tmp/.X11-unix/X99 && break
    kill -0 "$display" || exit 43
    sleep .05
  done
  test -S /tmp/.X11-unix/X99 || exit 43
  # Unity writes direct-join credentials without a prefix. Never persist its raw log.
  rm -f GameInfo.txt
  ./CoreKeeperServer -batchmode -logfile /dev/null -datapath /data/data -world 0 -port 7777 -ip 0.0.0.0 >/dev/null 2>&1 &
  server=$!
  stop_server() {
    trap '' TERM INT
    kill -TERM "$server" 2>/dev/null || true
    wait "$server"
    exit $?
  }
  trap stop_server TERM INT
  wait "$server"
  ;;
*) exit 1 ;;
esac
