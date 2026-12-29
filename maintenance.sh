#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
case "${1:-}" in
  reset|uninstall) action=$1 ;;
  *) echo "bash maintenance.sh reset | uninstall [Containername]"; exit 2 ;;
esac
target=${2:-spielhafen-panel}
if [[ $# == 1 ]] && ! docker container inspect "$target" >/dev/null 2>&1; then
  target=$(docker compose ps -aq panel)
fi
[[ $target =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]*$ ]] || { echo "Genau einen Panel-Container auswählen."; exit 1; }
id=$(docker container inspect --format '{{.Id}}' "$target")
inspect(){ docker container inspect --format "$1" "$id"; }
[[ $(inspect '{{.Config.Image}}') == spielhafen-panel:local &&
   $(inspect '{{json .Config.Cmd}}') == '["node","apps/panel/api/server.ts"]' ]] ||
  { echo "Kein Spielhafen-Panel aus der Standardinstallation."; exit 1; }
image=$(inspect '{{.Image}}')
mount=$(inspect '{{range .Mounts}}{{if eq .Destination "/data"}}{{if eq .Type "volume"}}volume,src={{.Name}}{{else if eq .Type "bind"}}bind,src={{.Source}}{{end}}{{end}}{{end}}')
[[ $mount =~ ^(volume|bind),src=[^,]+$ ]] || { echo "Kein eindeutiges Datenverzeichnis."; exit 1; }
echo "Panel: $(inspect '{{.Name}}') · $mount"
echo "Spielserver, Anwendungen, Daten, Sicherungen, Schlüssel, Docker und Netzwerkregeln bleiben erhalten."
if [[ $action == reset ]]; then
  echo "Sichert die Datenbank und setzt Konten, Sitzungen, TOTP, Kontakt und Zugriffsprofil zurück."
else
  echo "Entfernt nur den Panel-Container und sein ungenutztes Image. Automatisierungen des Panels enden."
fi
read -r -p "Zum Bestätigen ${action^^} eingeben: " answer
[[ $answer == "${action^^}" ]] || { echo "Abgebrochen."; exit 1; }
docker stop -t 90 "$id" >/dev/null
if [[ $action == reset ]]; then
  docker run --rm -i --network none --cap-drop ALL --security-opt no-new-privileges \
    --mount "type=$mount,dst=/data" -e PANEL_DATA=/data --entrypoint node "$image" \
    --input-type=module - --stopped-container < scripts/reset-panel.mjs
  docker start "$id" >/dev/null
  echo "Der neue Einrichtungscode liegt im Panel-Container unter /data/SETUP-CODE.txt."
else
  docker rm "$id" >/dev/null
  if [[ -z $(docker ps -aq --filter "ancestor=$image") ]] &&
     [[ $(docker image inspect --format '{{.Id}}' spielhafen-panel:local 2>/dev/null || true) == "$image" ]]; then
    docker image rm spielhafen-panel:local
  fi
  echo "Panel entfernt. Eine Neuinstallation mit denselben Daten und Schlüsseln ist möglich."
fi
