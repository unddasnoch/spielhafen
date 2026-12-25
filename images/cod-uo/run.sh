#!/bin/bash
set -eu
cfg=/data/uo/server.cfg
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
  mkdir -p /data/uo
  cat > "$cfg" <<'EOF'
// Spielhafen – Call of Duty: United Offensive Serverkonfiguration
set sv_startmap "mp_cassino"
set sv_hostname "Mein Call-of-Duty-UO-Server"
set scr_motd "Willkommen!"
set sv_maxclients "20"
set g_gametype "tdm"
set g_password ""
set rconpassword "change-me-rcon"
set sv_privatepassword ""
set sv_privateclients "0"
set sv_pure "1"
set sv_allowdownload "1"
set sv_maxrate "25000"
set sv_fps "20"
set sv_timeout "60"
set sv_reconnectlimit "5"
set sv_minping "0"
set sv_maxping "0"
set g_allowvote "1"
set g_allowvotemap "1"
set g_allowvotemaprotate "1"
set g_allowvotemaprestart "1"
set g_allowvotekick "1"
set g_antilag "1"
set g_deadchat "1"
set scr_teambalance "1"
set scr_killcam "1"
set scr_shellshock "1"
set scr_drophealth "1"
set scr_battlerank "1"
set logfile "0"
set g_log "games_mp.log"
set g_logsync "0"
set sv_maprotation "gametype tdm map mp_cassino map mp_arnhem map mp_foy map mp_rhinevalley map mp_carentan"
set scr_allow_pistols "1"
set scr_allow_grenades "1"
set scr_allow_bazooka "1"
set scr_allow_flamethrower "1"
set scr_allow_artillery "1"
EOF
}
case "${1:-}" in
install)
  validate_and_extract "https://linuxgsm.download/CallOfDutyUnitedOffensive/coduo-1.51b-linux-i386-linuxgsm-20261102.tar.xz" "deb2f9a66c9f3c7a23099c31c98242d0" '(^|/)coduo_lnxded$' 2600000000
  chmod +x /data/coduo_lnxded || exit 42
  write_default_config
  ;;
start)
  test -x /data/coduo_lnxded || { echo 'Call-of-Duty-UO-Serverdatei fehlt.' >&2; exit 41; }
  write_default_config
  test -s "$cfg" || { echo 'Call-of-Duty-UO-Konfiguration fehlt.' >&2; exit 42; }
  export LD_LIBRARY_PATH="/opt/cod/lib:/data:${LD_LIBRARY_PATH:-}" HOME=/data
  MAP="$(config_value sv_startmap)"; [ -n "$MAP" ] || MAP=mp_cassino
  MAX="$(config_value sv_maxclients)"; [ -n "$MAX" ] || MAX=20
  GT="$(config_value g_gametype)"; [ -n "$GT" ] || GT=tdm
  FIFO=/tmp/cod-console; rm -f "$FIFO"; mkfifo -m 600 "$FIFO"; exec 3<>"$FIFO"
  cd /data
  ./coduo_lnxded +set sv_punkbuster 0 +set fs_basepath /data +set fs_homepath /data +set dedicated 2 +set net_ip 0.0.0.0 +set net_port 28960 +set sv_maxclients "$MAX" +set g_gametype "$GT" +map "$MAP" +exec server.cfg <&3 &
  CHILD=$!
  stop_server() { printf 'quit\n' >&3 2>/dev/null || true; sleep 1; kill "$CHILD" 2>/dev/null || true; wait "$CHILD" 2>/dev/null || true; exit 0; }
  trap stop_server TERM INT
  wait "$CHILD"
  ;;
*) exit 1 ;;
esac
