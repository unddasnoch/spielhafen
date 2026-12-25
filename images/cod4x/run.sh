#!/bin/bash
set -eu
cfg=/data/main/server.cfg
validate_and_extract() {
  local url="$1" sum="$2" marker="$3" max="$4" tmp
  tmp="$(mktemp -d)" || exit 1
  drop_tmp() { rm -rf "$tmp"; }
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 1800 --max-filesize "$max" -o "$tmp/pkg.tar.xz" "$url" || { drop_tmp; exit 43; }
  echo "$sum  $tmp/pkg.tar.xz" | md5sum -c - >/dev/null 2>&1 || { drop_tmp; echo 'Paketpruefsumme stimmt nicht.' >&2; exit 42; }
  tar -tJf "$tmp/pkg.tar.xz" | grep -Eq "$marker" || { drop_tmp; exit 42; }
  tar -xJf "$tmp/pkg.tar.xz" -C /data || { drop_tmp; exit 42; }
  drop_tmp
}
config_value() {
  sed -n -E "s/^[[:space:]]*set(a)?[[:space:]]+$1[[:space:]]+\"?([^\"[:space:]]+)\"?.*$/\2/Ip" "$cfg" | head -n 1
}
write_default_config() {
  [ -s "$cfg" ] && return 0
  mkdir -p /data/main
  cat > "$cfg" <<'EOF'
// Spielhafen – Call of Duty 4: Modern Warfare (CoD4x) Serverkonfiguration
set sv_startmap "mp_crossfire"
set sv_hostname "Mein CoD4x-Server"
set g_motd "Willkommen!"
set sv_maxclients "24"
set g_gametype "war"
set g_password ""
set rcon_password "change-me-rcon"
set sv_privatePassword ""
set sv_privateClients "0"
set sv_authtoken ""
set sv_authorizemode "-1"
set sv_pure "1"
set sv_allowdownload "1"
set sv_maxrate "25000"
set sv_fps "20"
set sv_timeout "40"
set sv_connectTimeout "90"
set sv_zombieTime "2"
set sv_reconnectlimit "5"
set sv_minping "0"
set sv_maxping "350"
set sv_allowAnonymous "0"
set g_allowvote "1"
set g_antilag "1"
set g_deadchat "1"
set voice_deadchat "0"
set g_gravity "800"
set scr_teambalance "1"
set scr_team_fftype "0"
set scr_game_allowkillcam "1"
set scr_hardcore "0"
set scr_game_spectatetype "2"
set sv_randommaprotation "0"
set logfile "1"
set g_log "games_mp.log"
set g_logsync "2"
set sv_maprotation "gametype war map mp_crash map mp_backlot map mp_strike map mp_crossfire map mp_vacant"
EOF
}
case "${1:-}" in
install)
  validate_and_extract "https://linuxgsm.download/CallOfDuty4/cod4x-21.2-linux-i386-linuxgsm-20261102.tar.xz" "7c8d55d12e44f321f31ad1320567659a" '(^|/)cod4x18_dedrun$' 3600000000
  chmod +x /data/cod4x18_dedrun || exit 42
  write_default_config
  ;;
start)
  test -x /data/cod4x18_dedrun || { echo 'CoD4x-Serverdatei fehlt.' >&2; exit 41; }
  write_default_config
  test -s "$cfg" || { echo 'CoD4x-Konfiguration fehlt.' >&2; exit 42; }
  export LD_LIBRARY_PATH="/data/runtime:/data:${LD_LIBRARY_PATH:-}" HOME=/data
  MAP="$(config_value sv_startmap)"; [ -n "$MAP" ] || MAP=mp_crossfire
  MAX="$(config_value sv_maxclients)"; [ -n "$MAX" ] || MAX=24
  GT="$(config_value g_gametype)"; [ -n "$GT" ] || GT=war
  FIFO=/tmp/cod-console; rm -f "$FIFO"; mkfifo -m 600 "$FIFO"; exec 3<>"$FIFO"
  cd /data
  ./cod4x18_dedrun +set sv_punkbuster 0 +set fs_basepath /data +set fs_homepath /data +set sv_authorizemode "-1" +set dedicated 2 +set net_ip 0.0.0.0 +set net_port 28960 +set sv_maxclients "$MAX" +set g_gametype "$GT" +map "$MAP" +exec server.cfg <&3 &
  CHILD=$!
  stop_server() { printf 'quit\n' >&3 2>/dev/null || true; sleep 1; kill "$CHILD" 2>/dev/null || true; wait "$CHILD" 2>/dev/null || true; exit 0; }
  trap stop_server TERM INT
  wait "$CHILD"
  ;;
*) exit 1 ;;
esac
