#!/bin/bash
set -eu
STEAM=/home/game/steam/steamcmd.sh
case "$1" in
install)
  $STEAM +@sSteamCmdForcePlatformType linux +force_install_dir /data +login anonymous +app_update 443030 validate +quit
  if ! test -s /data/ConanSandboxServer.sh && ! test -s /data/ConanSandbox/Binaries/Linux/ConanSandboxServer; then exit 41; fi
  test -s /data/ConanSandboxServer.sh && chmod +x /data/ConanSandboxServer.sh
  test -s /data/ConanSandbox/Binaries/Linux/ConanSandboxServer && chmod +x /data/ConanSandbox/Binaries/Linux/ConanSandboxServer
  mkdir -p /data/panel /data/ConanSandbox/Saved/Config/LinuxServer
  if ! test -s /data/panel/conan.cfg; then
    printf 'name=Conan Exiles\nmaxPlayers=10\n' > /data/panel/conan.cfg
  fi
  if ! test -s /data/ConanSandbox/Saved/Config/LinuxServer/ServerSettings.ini; then
    printf '[ServerSettings]\nPVPEnabled=False\nHarvestAmountMultiplier=1.0\nPlayerXPRateMultiplier=1.0\nNPCRespawnMultiplier=1.0\nResourceRespawnSpeedMultiplier=1.0\nThrallConversionMultiplier=1.0\nCraftingCostMultiplier=1.0\nFuelConsumptionMultiplier=1.0\nPlayerDamageMultiplier=1.0\nNPCHealthMultiplier=1.0\nStaminaRegenerationMultiplier=1.0\nDayCycleSpeedScale=1.0\nNightTimeSpeedScale=1.0\nPurgeEnabled=True\n' > /data/ConanSandbox/Saved/Config/LinuxServer/ServerSettings.ini
  fi
  ;;
start)
  NAME='Conan Exiles'; MAX=10
  while IFS='=' read -r k v; do
    k="$(printf '%s' "$k" | tr -d '\r')"; v="$(printf '%s' "$v" | tr -d '\r')"
    v="${v#\"}"; v="${v%\"}"
    case "$k" in name) NAME="$v";; maxPlayers) MAX="$v";; esac
  done < /data/panel/conan.cfg
  cd /data
  if [ ! -s /data/.panel-rcon ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
  RCON_PASS="$(cat /data/.panel-rcon)"
  if test -s /data/ConanSandboxServer.sh; then
    exec ./ConanSandboxServer.sh -log -Port=7777 -QueryPort=27015 -MaxPlayers="$MAX" -ServerName="$NAME" -RconEnabled=1 -RconPort=25575 -RconPassword="$RCON_PASS"
  fi
  exec ./ConanSandbox/Binaries/Linux/ConanSandboxServer -log -Port=7777 -QueryPort=27015 -MaxPlayers="$MAX" -ServerName="$NAME" -RconEnabled=1 -RconPort=25575 -RconPassword="$RCON_PASS"
  ;;
*) exit 1 ;;
esac
