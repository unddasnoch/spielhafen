#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 380870 validate +quit
  test -s /data/start-server.sh || exit 41
  chmod +x /data/start-server.sh
  mkdir -p /data/Zomboid/Server
  ;;
start)
  cd /data
  export HOME=/data
  if [ -n "${SPIELHAFEN_JAVA_HEAP_MIB:-}" ]; then
    [[ "$SPIELHAFEN_JAVA_HEAP_MIB" =~ ^[1-9][0-9]*$ ]] || exit 44
    python3 - "$SPIELHAFEN_JAVA_HEAP_MIB" <<'PY'
import json, os, sys
path = "ProjectZomboid64.json"
try:
    with open(path, encoding="utf-8") as f:
        doc = json.load(f)
except FileNotFoundError:
    sys.exit(0)
if isinstance(doc, dict) and isinstance(doc.get("vmArgs"), list):
    heap = sys.argv[1]
    args = [a for a in doc["vmArgs"] if not (isinstance(a, str) and (a.startswith("-Xmx") or a.startswith("-Xms")))]
    args[0:0] = [f"-Xms{heap}m", f"-Xmx{heap}m"]
    doc["vmArgs"] = args
    tmp = path + ".panel.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=2)
    os.replace(tmp, path)
PY
  fi
  if [ ! -s /data/.panel-admin ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-admin); fi
  exec ./start-server.sh -servername panel -adminpassword "$(cat /data/.panel-admin)"
  ;;
*) exit 1 ;;
esac
