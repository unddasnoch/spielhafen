#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
CFG=/data/ShooterGame/Saved/Config/LinuxServer
ARK_STEAM=/data/Engine/Binaries/ThirdParty/SteamCMD/Linux

# ARK sucht für -automanagedmods ein eigenes SteamCMD unter Engine/Binaries/ThirdParty/SteamCMD/Linux.
# Dorthin wird das SteamCMD aus dem Image kopiert; Workshop-Downloads landen über den steamapps-Link
# im Volume (/data/Steam/steamapps), damit sie Container-Neuerstellungen überleben.
prepare_mod_steamcmd() {
  if [[ ! -f "$ARK_STEAM/steamcmd.sh" ]]; then
    mkdir -p "$ARK_STEAM"
    cp -a /home/game/steam/. "$ARK_STEAM"/
    rm -rf "$ARK_STEAM/steamapps"
  fi
  mkdir -p /data/Steam/steamapps
  rm -rf "$ARK_STEAM/steamapps"
  ln -sfn /data/Steam/steamapps "$ARK_STEAM/steamapps"
  for sdk in linux32 linux64; do
    if [[ -f /home/game/steam/$sdk/steamclient.so ]]; then
      mkdir -p "/data/.steam/sdk${sdk#linux}"
      cp -f "/home/game/steam/$sdk/steamclient.so" "/data/.steam/sdk${sdk#linux}/steamclient.so"
    fi
  done
}

# Liest ActiveMods aus [ServerSettings] in GameUserSettings.ini; Leerzeichen und überzählige Kommas werden entfernt.
read_active_mods() {
  local gus="$CFG/GameUserSettings.ini"
  [[ -f "$gus" ]] || return 0
  awk '
    { line=$0; sub(/\r$/, "", line) }
    line ~ /^[[:space:]]*\[/ {
      h=line; gsub(/^[[:space:]]+/, "", h); sub(/[[:space:]]+$/, "", h)
      in_section=(h=="[ServerSettings]")
      next
    }
    in_section {
      t=line; gsub(/^[[:space:]]+/, "", t)
      if (t ~ /^ActiveMods[[:space:]]*=/) {
        sub(/^ActiveMods[[:space:]]*=[[:space:]]*/, "", t)
        sub(/[[:space:]]+$/, "", t)
        print t
        exit
      }
    }
  ' "$gus" | tr -d ' \t\r' | tr -s ','
}

# Schreibt den Bereich [ModInstaller] in Game.ini immer passend zu ActiveMods (eine ModIDS-Zeile pro ID).
sync_mod_installer() {
  local ids="$1" gameini="$CFG/Game.ini" tmp="$CFG/Game.ini.tmp.$$" src=/dev/null
  mkdir -p "$CFG"
  [[ -f "$gameini" ]] && src="$gameini"
  awk -v ids="$ids" '
    function emit(   n, a, i) {
      print "[ModInstaller]"
      if (ids != "") {
        n=split(ids, a, ",")
        for (i=1; i<=n; i++) print "ModIDS=" a[i]
      }
    }
    BEGIN { in_mod=0; wrote=0 }
    {
      raw=$0
      h=raw; gsub(/^[[:space:]]+/, "", h); sub(/[[:space:]]+$/, "", h)
      if (h ~ /^\[.*\]$/) {
        in_mod=0
        if (h=="[ModInstaller]") {
          if (ids != "" && !wrote) { emit(); wrote=1 }
          in_mod=1
          next
        }
        print raw
        next
      }
      if (in_mod) next
      print raw
    }
    END { if (!wrote && ids != "") emit() }
  ' "$src" > "$tmp"
  mv "$tmp" "$gameini"
}

case "$1" in
install)
  $STEAM +force_install_dir /data +login anonymous +app_update 376030 validate +quit
  test -s /data/ShooterGame/Binaries/Linux/ShooterGameServer || exit 41
  chmod +x /data/ShooterGame/Binaries/Linux/ShooterGameServer
  mkdir -p "$CFG"
  if ! test -s "$CFG/GameUserSettings.ini"; then
    printf '[SessionSettings]\nSessionName=ARK Server\n[/Script/Engine.GameSession]\nMaxPlayers=10\n[ServerSettings]\nServerPassword=\nServerAdminPassword=\nDifficultyOffset=1.0\nTamingSpeedMultiplier=1.0\nXPMultiplier=1.0\nHarvestAmountMultiplier=1.0\nServerPVE=False\nServerHardcore=False\nAllowThirdPersonPlayer=True\nDisableStructureDecayPvE=False\nAutoSavePeriodMinutes=15\nActiveMods=\n' > "$CFG/GameUserSettings.ini"
  fi
  prepare_mod_steamcmd
  ;;
start)
  cd /data/ShooterGame/Binaries/Linux
  export LD_LIBRARY_PATH=./linux64:./:${LD_LIBRARY_PATH:-}
  mods="$(read_active_mods)"
  if [[ -n "$mods" && ! "$mods" =~ ^[0-9]+(,[0-9]+)*$ ]]; then
    echo "Ungültige ActiveMods-Liste in GameUserSettings.ini: nur Steam-Workshop-IDs als Zahlen, durch Kommas getrennt." >&2
    exit 44
  fi
  if [[ -f "$CFG/Game.ini" || -n "$mods" ]]; then sync_mod_installer "$mods"; fi
  extra=()
  if [[ -n "$mods" ]]; then
    prepare_mod_steamcmd
    export HOME=/data
    extra+=(-automanagedmods)
  fi
  exec ./ShooterGameServer "TheIsland?listen?Port=7777?QueryPort=27015" -server -log "${extra[@]}"
  ;;
*) exit 1 ;;
esac
