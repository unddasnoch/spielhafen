#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 258550 validate +quit
  test -s /data/RustDedicated || exit 41
  chmod +x /data/RustDedicated
  mkdir -p /data/panel
  if ! test -s /data/panel/rust.cfg; then
    printf 'hostname=Rust Server\ndescription=\nmaxplayers=10\nworldsize=3000\nseed=12345\nsaveinterval=300\ntickrate=30\npve=false\n' > /data/panel/rust.cfg
  fi
  ;;
start)
  HOSTNAME='Rust Server'; DESC=''; MAX=10; WORLD=3000; SEED=12345; SAVE=300; TICK=30; PVE=false
  while IFS='=' read -r k v; do
    k="$(printf '%s' "$k" | tr -d '\r')"; v="$(printf '%s' "$v" | tr -d '\r')"
    v="${v#\"}"; v="${v%\"}"
    case "$k" in hostname) HOSTNAME="$v";; description) DESC="$v";; maxplayers) MAX="$v";; worldsize) WORLD="$v";; seed) SEED="$v";; saveinterval) SAVE="$v";; tickrate) TICK="$v";; pve) PVE="$v";; esac
  done < /data/panel/rust.cfg
  EXTRA=""; [ "$PVE" = true ] && EXTRA="+server.pve true"
  cd /data
  export LD_LIBRARY_PATH=/data:/data/RustDedicated_Data/Plugins/x86_64:${LD_LIBRARY_PATH:-}
  exec ./RustDedicated -batchmode -nographics +server.identity panel +server.hostname "$HOSTNAME" +server.description "$DESC" +server.maxplayers "$MAX" +server.level "Procedural Map" +server.worldsize "$WORLD" +server.seed "$SEED" +server.saveinterval "$SAVE" +server.tickrate "$TICK" $EXTRA +server.port 28015 +server.queryport 28017 -logfile /dev/stdout
  ;;
*) exit 1 ;;
esac
