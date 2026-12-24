#!/bin/bash
set -euo pipefail
VU=/vu/client
DATA=/data
RUN=/run/spielhafen
export WINEPREFIX="${WINEPREFIX:-/data/.wine}"
export WINEARCH=win32
export WINEDEBUG="${WINEDEBUG:--all}"
export TERM=xterm

create_defaults() {
  mkdir -p "$DATA/Admin/Mods" "$DATA/logs" "$DATA/panel"
  if [ ! -f "$DATA/Admin/Startup.txt" ]; then
    ADMIN_PW="$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')"
    cat > "$DATA/Admin/Startup.txt" <<EOF
# Vom Panel verwaltete Venice-Unleashed-Startkonfiguration.
# Jede Zeile wird beim Serverstart als Konsolenbefehl ausgeführt.
admin.password "$ADMIN_PW"
vars.serverName "Battlefield 3 VU Server"
vars.serverDescription "Willkommen auf unserem Battlefield-3-Server."
vars.serverMessage "Willkommen!"
vars.gamePassword ""
vars.maxPlayers 32
vars.ranked false
vars.autoBalance true
vars.friendlyFire false
vars.killCam true
vars.miniMap true
vars.hud true
vars.crossHair true
vars.3dSpotting true
vars.miniMapSpotting true
vars.nameTag true
vars.3pCam true
vars.regenerateHealth true
vars.onlySquadLeaderSpawn false
vars.vehicleSpawnAllowed true
vars.vehicleSpawnDelay 100
vars.soldierHealth 100
vars.playerRespawnTime 100
vars.playerManDownTime 100
vars.bulletDamage 100
vars.gameModeCounter 100
vars.premiumStatus false
vars.unlockMode default
vars.roundStartPlayerCount 1
vars.roundRestartPlayerCount 1
vars.roundLockdownCountdown 60
vars.teamKillCountForKick 5
vars.teamKillValueForKick 50
vars.teamKillValueIncrease 10
vars.teamKillValueDecreasePerSecond 10
vars.teamKillKickForBan 3
vars.idleTimeout 300
vars.idleBanRounds 0
vu.ColorCorrectionEnabled true
vu.DesertingAllowed false
vu.DestructionEnabled true
vu.HighPerformanceReplication false
vu.SquadSize 4
vu.SunFlareEnabled true
vu.SuppressionMultiplier 100
vu.FriendlyFireSuppression false
vu.TimeScale 1.0
vu.VehicleDisablingEnabled true
vu.DisablePreRound false
vu.TeamActivatedMines false
vu.CorpseDamageEnabled false
vu.HttpAssetUrl ""
vu.ServerBanner ""
EOF
  fi
  if [ ! -f "$DATA/Admin/MapList.txt" ]; then
    cat > "$DATA/Admin/MapList.txt" <<'EOF'
# Format: MapID GamemodeID Rounds
# Vollständige Karten- und Modus-IDs: https://docs.veniceunleashed.net/hosting/maps/
MP_Subway ConquestLarge0 1
EOF
  fi
  if [ ! -f "$DATA/Admin/ModList.txt" ]; then
    printf '# Mods unter Admin/Mods eintragen; eine Mod pro Zeile.\n' > "$DATA/Admin/ModList.txt"
  fi
  if [ ! -f "$DATA/Admin/BanList.txt" ]; then : > "$DATA/Admin/BanList.txt"; fi
  if [ ! -f "$DATA/panel/vu.conf" ]; then
    cat > "$DATA/panel/vu.conf" <<'EOF'
frequency=30
unlisted=false
highResTerrain=false
disableTerrainInterp=false
skipChecksum=false
maxPlayersTotal=64
EOF
  fi
}

setup_prefix() {
  mkdir -p "$WINEPREFIX"
  if [ ! -f "$WINEPREFIX/system.reg" ]; then
    echo 'Wine-Umgebung für Venice Unleashed einrichten ...'
    xvfb-run -a wineboot -u >/dev/null 2>&1 || true
    if [ -s /vu/vendor/vcredist_x86.exe ]; then
      timeout 120 xvfb-run -a wine /vu/vendor/vcredist_x86.exe /q /norestart >/dev/null 2>&1 || true
    fi
  fi
}

redact_activation_log() {
  local line
  while IFS= read -r line; do
    printf '%s\n' "${line//"$1"/[ausgeblendet]}"
  done < "$2" | tail -n 15 >&2
}

case "${1:-}" in
init)
  create_defaults
  ;;
secret-key)
  umask 077
  mkdir -p "$RUN"
  cat > "$RUN/server.key"
  test -s "$RUN/server.key"
  chmod 600 "$RUN/server.key"
  ;;
secret-token)
  umask 077
  mkdir -p "$RUN"
  IFS= read -r token
  [[ -n "$token" ]] || exit 1
  printf '%s' "$token" > "$RUN/ea.token"
  test -s "$RUN/ea.token"
  chmod 600 "$RUN/ea.token"
  ;;
start)
  test -s "$VU/vu.com" || { echo 'Venice-Unleashed-Client fehlt im Image.' >&2; exit 41; }
  create_defaults
  mkdir -p "$RUN"
  for ((n=0;n<600;n++)); do
    if [ -s "$RUN/server.key" ] && [ -s "$RUN/ea.token" ]; then break; fi
    sleep 0.1
  done
  if [ ! -s "$RUN/server.key" ]; then echo 'VU-Server-Key wurde nicht übergeben.' >&2; exit 42; fi
  if [ ! -s "$RUN/ea.token" ]; then echo 'EA-Token wurde nicht übergeben.' >&2; exit 42; fi
  rm -f "$DATA/server.key"
  ln -s "$RUN/server.key" "$DATA/server.key"
  setup_prefix
  LIC_DIR="$WINEPREFIX/drive_c/ProgramData/Electronic Arts/EA Services/License"
  mkdir -p "$LIC_DIR"
  TOKEN_HASH="$(sha256sum "$RUN/ea.token" | cut -d' ' -f1)"
  if [ ! -f "$DATA/.vu-token.sha256" ] || [ "$(cat "$DATA/.vu-token.sha256" 2>/dev/null || true)" != "$TOKEN_HASH" ] || ! compgen -G "$LIC_DIR/*.dlf" >/dev/null; then
    EA_TOKEN="$(cat "$RUN/ea.token")"
    ACT_LOG="$RUN/activation.log"
    echo 'Battlefield 3 mit dem EA-Token für Venice Unleashed aktivieren ...'
    if ! timeout 150 xvfb-run -a wine "$VU/vu.com" -gamepath "$(winepath -w /bf3)" -activate -ea_token "$EA_TOKEN" >"$ACT_LOG" 2>&1; then
      redact_activation_log "$EA_TOKEN" "$ACT_LOG"
      echo 'EA-Aktivierung fehlgeschlagen. EA-Token prüfen und gegebenenfalls erneuern.' >&2
      exit 43
    fi
    if ! compgen -G "$LIC_DIR/*.dlf" >/dev/null; then
      redact_activation_log "$EA_TOKEN" "$ACT_LOG"
      echo 'EA-Aktivierung hat keine Lizenzdatei erzeugt. EA-Token prüfen.' >&2
      exit 43
    fi
    printf '%s' "$TOKEN_HASH" > "$DATA/.vu-token.sha256"
  fi
  FREQ=30
  UNLISTED=false
  HIGHRES=false
  NOTINTERP=false
  SKIPSUM=false
  MAXTOTAL=64
  if [ -s "$DATA/panel/vu.conf" ]; then
    while IFS='=' read -r k v; do
      k="$(printf '%s' "$k" | tr -d '\r')"
      v="$(printf '%s' "$v" | tr -d '\r;')"
      v="${v#\"}"; v="${v%\"}"
      case "$k" in
        frequency) FREQ="$v" ;;
        unlisted) UNLISTED="$v" ;;
        highResTerrain) HIGHRES="$v" ;;
        disableTerrainInterp) NOTINTERP="$v" ;;
        skipChecksum) SKIPSUM="$v" ;;
        maxPlayersTotal) MAXTOTAL="$v" ;;
      esac
    done < "$DATA/panel/vu.conf"
  fi
  case "$MAXTOTAL" in ''|*[!0-9]*) MAXTOTAL=64 ;; esac
  if [ "$MAXTOTAL" -lt 1 ] || [ "$MAXTOTAL" -gt 128 ]; then MAXTOTAL=64; fi
  ARGS=()
  case "$FREQ" in high60) ARGS+=(-high60) ;; high120) ARGS+=(-high120) ;; esac
  if [ "$UNLISTED" = true ]; then ARGS+=(-unlisted); fi
  if [ "$HIGHRES" = true ]; then ARGS+=(-highResTerrain); fi
  if [ "$NOTINTERP" = true ]; then ARGS+=(-disableTerrainInterp); fi
  if [ "$SKIPSUM" = true ]; then ARGS+=(-skipChecksum); fi
  echo 'Venice Unleashed starten ...'
  exec xvfb-run -a wine "$VU/vu.com" -gamepath "$(winepath -w /bf3)" -serverInstancePath "$(winepath -w "$DATA")" -server -dedicated -headless -noUpdate -listen 0.0.0.0:25200 -mHarmonyPort 7948 -RemoteAdminPort 0.0.0.0:47200 -maxPlayers "$MAXTOTAL" "${ARGS[@]}"
  ;;
*) exit 1 ;;
esac
