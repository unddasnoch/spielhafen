#!/bin/bash
set -euo pipefail
umask 077
cd /data
steam=/home/game/steam/steamcmd.sh
cfg=/data/panel/server.properties
tmp=/run/spielhafen
if [[ $1 == token ]]; then
  IFS= read -r first
  case "$GAME" in
    garrys-mod|tf2) [[ $first =~ ^[A-Fa-f0-9]{32}$ ]]; printf 'sv_setsteamaccount "%s"\n' "$first" > "$tmp/new" ;;
    dont-starve-together) [[ $first == pds-* ]]; printf '%s\n' "$first" > "$tmp/new" ;;
    hytale) IFS= read -r second; printf '%s\n%s\n' "$first" "$second" > "$tmp/new" ;;
    *) exit 40 ;;
  esac
  mv "$tmp/new" "$tmp/ready"
  exit
fi
if [[ $1 == install ]]; then
  case "$GAME" in
    tf2) "$steam" +force_install_dir /data +login anonymous +app_update 232250 validate +quit; test -s srcds_run || exit 41; chmod +x srcds_run ;;
    garrys-mod) "$steam" +force_install_dir /data +login anonymous +app_update 4020 validate +quit; test -s srcds_run || exit 41; chmod +x srcds_run srcds_linux ;;
    dont-starve-together) "$steam" +force_install_dir /data +login anonymous +app_update 343050 validate +quit; test -s bin64/dontstarve_dedicated_server_nullrenderer_x64 || exit 42 ;;
    ark-survival-ascended) "$steam" +@sSteamCmdForcePlatformType windows +force_install_dir /data +login anonymous +app_update 2430930 validate +quit; test -s ShooterGame/Binaries/Win64/ArkAscendedServer.exe || exit 42 ;;
    space-engineers)
      "$steam" +@sSteamCmdForcePlatformType windows +force_install_dir /data +login anonymous +app_update 298740 validate +quit
      test -s DedicatedServer64/SpaceEngineersDedicated.exe || exit 42
      if [[ ! -d Instance ]]; then cp -R /input/Instance /input/wine /data/; fi
      mkdir -p wine/dosdevices
      ln -sfn ../drive_c wine/dosdevices/c:
      ln -sfn / wine/dosdevices/z: ;;
    hytale) cp -R /input/Server /input/Assets.zip /data/ ;;
    arma-3) cp -R /input/. /data/; chmod +x arma3server_x64 ;;
    dayz) cp -R /input/. /data/; chmod +x DayZServer ;;
    *) exit 40 ;;
  esac
  mkdir -p panel
  if [[ ! -s $cfg ]]; then
    env | sed -n 's/^OPTION_//p' > "$cfg"
  fi
  exit
fi
[[ $1 == start ]]
if [[ $GAME == tf2 || $GAME == garrys-mod || $GAME == dont-starve-together || $GAME == hytale ]]; then
  for ((n=0;n<300;n++)); do [[ ! -s "$tmp/ready" ]] || break; sleep 0.1; done
  test -s "$tmp/ready" || exit 43
fi
# No evaluation or sourcing of user-controlled configuration.
tfargs=()
JoinPassword=""
joinConfigured=false
while IFS='=' read -r key value || [[ -n $key ]]; do
  value=${value%$'\r'}
  case "$key" in
    JoinPassword) [[ $value =~ ^[a-zA-Z0-9_.@!-]{0,32}$ ]] || exit 44 ; joinConfigured=true ;;
    sv_pure|mp_timelimit|mp_maxrounds|mp_winlimit|mp_autoteambalance|mp_teams_unbalance_limit|mp_friendlyfire|mp_forcecamera|mp_allowspectators|mp_disable_respawn_times|mp_waitingforplayers_time|sv_alltalk|sv_voiceenable|sv_pausable|sv_lan|sv_region|sv_stats|sv_allowdownload|sv_allowupload|sv_minrate|sv_maxrate|sv_minupdaterate|sv_maxupdaterate|fps_max|sv_log_onefile|sv_logfile|sv_logbans|sv_logecho|tf_bot_quota|tf_bot_difficulty)
      [[ $value =~ ^[0-9]{1,7}$ ]] || exit 44
      tfargs+=("+$key" "$value")
      continue ;;
    Karte|Spielmodus|Mission) [[ $value =~ ^[a-zA-Z0-9_.-]+$ && $value != -* && $value != *..* ]] || exit 44 ;;
    Spieler|HeapGiB|HeapMiB|BackupMinuten) [[ $value =~ ^[1-9][0-9]{0,5}$ ]] || exit 44 ;;
    Workshop) [[ $value =~ ^[0-9]*$ ]] || exit 44 ;;
    Mods|ServerMods|Servername|Sitzung|Cluster|Welt|Plattform|Hoehlen) [[ $value =~ ^[a-zA-Z0-9_@.,\;\ -]*$ && $value != *..* ]] || exit 44 ;;
    *) continue ;;
  esac
  printf -v "$key" '%s' "$value"
done < "$cfg"
extra=()
case "$GAME" in
  tf2)
    mkdir -p tf/cfg
    ln -sfn "$tmp/ready" tf/cfg/spielhafen-login.cfg
    printf '\nsv_password "%s"\n' "$JoinPassword" >> "$tmp/ready"
    printf 'hostname "%s"\n' "$(printf '%s' "$TF_NAME" | tr -d '";\\\r\n')" >> "$tmp/ready"
    exec ./srcds_run -game tf -console -norestart -strictportbind -port 27015 +exec spielhafen-login.cfg "${tfargs[@]}" +maxplayers "$Spieler" +map "$Karte" ;;
  garrys-mod)
    mkdir -p garrysmod/cfg
    ln -sfn "$tmp/ready" garrysmod/cfg/spielhafen-login.cfg
    printf '\nsv_password "%s"\n' "$JoinPassword" >> "$tmp/ready"
    if [[ ! -s /data/.panel-rcon ]]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
    RCON_PASS="$(cat /data/.panel-rcon)"
    [[ -z ${Workshop:-} ]] || extra+=(+host_workshop_collection "$Workshop")
    exec ./srcds_run -game garrysmod -console -port 27015 +rcon_password "$RCON_PASS" +map "$Karte" +gamemode "$Spielmodus" +maxplayers "$Spieler" +exec spielhafen-login.cfg "${extra[@]}" ;;
  dont-starve-together)
    root=/data/worlds/Spielhafen
    mkdir -p "$root"/{Master,Caves}
    ln -sfn "$tmp/ready" "$root/cluster_token.txt"
    enabled=false
    [[ $Hoehlen != ja ]] || enabled=true
    printf '[GAMEPLAY]\nmax_players = %s\n[NETWORK]\ncluster_name = %s\ncluster_password = %s\n[SHARD]\nshard_enabled = %s\nbind_ip = 127.0.0.1\nmaster_ip = 127.0.0.1\nmaster_port = 10888\ncluster_key = local\n' "$Spieler" "$Cluster" "$JoinPassword" "$enabled" > "$root/cluster.ini"
    printf '[NETWORK]\nserver_port = 10999\n[SHARD]\nis_master = true\n[STEAM]\nmaster_server_port = 27016\nauthentication_port = 8766\n' > "$root/Master/server.ini"
    cd bin64
    cmd=(./dontstarve_dedicated_server_nullrenderer_x64 -persistent_storage_root /data -conf_dir worlds -cluster Spielhafen)
    if [[ $enabled == true ]]; then
      printf '[NETWORK]\nserver_port = 10998\n[SHARD]\nis_master = false\nname = Caves\nid = 2\n[STEAM]\nmaster_server_port = 27017\nauthentication_port = 8767\n' > "$root/Caves/server.ini"
      [[ -f $root/Caves/worldgenoverride.lua ]] || echo 'return { override_enabled = true, preset = "DST_CAVE" }' > "$root/Caves/worldgenoverride.lua"
      "${cmd[@]}" -shard Caves &
      caves=$!
      "${cmd[@]}" -shard Master &
      master=$!
      trap 'kill -TERM "$master" "$caves" 2>/dev/null || true; wait' TERM INT EXIT
      wait -n
    else exec "${cmd[@]}" -shard Master; fi ;;
  hytale)
    { IFS= read -r HYTALE_SERVER_SESSION_TOKEN; IFS= read -r HYTALE_SERVER_IDENTITY_TOKEN; } < "$tmp/ready"
    rm "$tmp/ready"
    export HYTALE_SERVER_SESSION_TOKEN HYTALE_SERVER_IDENTITY_TOKEN
    heap="${SPIELHAFEN_JAVA_HEAP_MIB:-${HeapMiB:-}}"
    if [[ -z $heap && -n ${HeapGiB:-} ]]; then heap=$((HeapGiB*1024)); fi
    heap=${heap:-6144}
    if ! [[ $heap =~ ^[1-9][0-9]*$ ]] || (( heap < 512 || heap > 1048576 )); then exit 44; fi
    cd Server
    exec /opt/java/openjdk/bin/java "-Xmx${heap}M" -jar HytaleServer.jar --assets ../Assets.zip --bind 0.0.0.0:5520 --backup --backup-dir backups --backup-frequency "$BackupMinuten" ;;
  arma-3)
    printf 'hostname = "%s";\nmaxPlayers = %s;\nverifySignatures = 2;\nBattlEye = 1;\n' "$Servername" "$Spieler" > panel/arma.cfg
    printf 'password = "%s";\n' "$JoinPassword" >> panel/arma.cfg
    [[ -z ${Mods:-} ]] || extra+=("-mod=$Mods")
    [[ -z ${ServerMods:-} ]] || extra+=("-serverMod=$ServerMods")
    [[ ! -f basic.cfg ]] || extra+=(-cfg=basic.cfg)
    exec ./arma3server_x64 -port=2302 -config=panel/arma.cfg -profiles=profiles -name=Spielhafen "${extra[@]}" ;;
  dayz)
    sed -E "s/^[[:space:]]*maxPlayers[[:space:]]*=.*/maxPlayers = $Spieler;/;s/^[[:space:]]*template[[:space:]]*=.*/template = \"$Mission\";/;/^[[:space:]]*steamQueryPort[[:space:]]*=/d" serverDZ.cfg > panel/dayz.cfg
    if $joinConfigured; then
      sed -i -E '/^[[:space:]]*password[[:space:]]*=/Id' panel/dayz.cfg
      printf '\npassword = "%s";\n' "$JoinPassword" >> panel/dayz.cfg
    fi
    printf '\nsteamQueryPort = 27016;\n' >> panel/dayz.cfg
    [[ -z ${Mods:-} ]] || extra+=("-mod=$Mods")
    exec ./DayZServer -config=panel/dayz.cfg -port=2302 -profiles=profiles -adminlog -dologs "${extra[@]}" ;;
  ark-survival-ascended)
    export WINEPREFIX=/data/wine
    if [[ ! -s /data/.panel-rcon ]]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
    RCON_PASS="$(cat /data/.panel-rcon)"
    if [[ -n ${Mods:-} && ! $Mods =~ ^[0-9]+(,[0-9]+)*$ ]]; then
      echo "Ungültige Mod-IDs in panel/server.properties: nur CurseForge-Projekt-IDs als Zahlen, durch Kommas getrennt." >&2
      exit 44
    fi
    [[ -z ${Mods:-} ]] || extra+=("-mods=$Mods")
    if $joinConfigured; then
      mkdir -p ShooterGame/Saved/Config/WindowsServer
      ini=ShooterGame/Saved/Config/WindowsServer/GameUserSettings.ini
      original=ShooterGame/Saved/Config/WindowsServer/.panel-original.ini
      if [[ -s $ini && ! -e $original ]]; then
        (umask 077; set -C; cat "$ini" > "$original")
      fi
      touch "$ini"
      sed -i -E '/^[[:space:]]*ServerPassword[[:space:]]*=/Id' "$ini"
      grep -qiE '^\[ServerSettings\][[:space:]]*$' "$ini" || printf '\n[ServerSettings]\n' >> "$ini"
      sed -i "/^\[ServerSettings\][[:space:]]*$/Ia ServerPassword=$JoinPassword" "$ini"
    fi
    cd ShooterGame/Binaries/Win64
    exec xvfb-run -a wine ArkAscendedServer.exe "${Karte}?listen?SessionName=$Sitzung" -Port=7777 -QueryPort=27015 "-WinLiveMaxPlayers=$Spieler" -RconEnabled=True -RconPort=27020 "-ServerAdminPassword=$RCON_PASS" -server -log "${extra[@]}" ;;
  space-engineers)
    export WINEPREFIX=/data/wine
    python3 - "$Welt" "$Spieler" "$Plattform" <<'PY'
import sys, xml.etree.ElementTree as ET
file="Instance/SpaceEngineers-Dedicated.cfg"
doc=ET.parse(file)
for key,val in zip(["WorldName","SessionSettings/MaxPlayers","NetworkType","ServerPort"],sys.argv[1:]+["27016"]):
    node=doc.find(key)
    if node is not None: node.text=val
doc.write(file,encoding="utf-8",xml_declaration=True)
PY
    exec xvfb-run -a wine DedicatedServer64/SpaceEngineersDedicated.exe -console -path 'Z:\data\Instance' ;;
esac
