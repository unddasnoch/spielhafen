#!/bin/bash
set -eu
case "${1:-}" in
install)
  CHANNEL="${2:-stable}"
  case "$CHANNEL" in stable|experimental) ;; *) echo 'Ungültiger Factorio-Kanal.' >&2; exit 41 ;; esac
  mkdir -p /data/config /data/saves
  PACKAGE="$(mktemp /tmp/factorio-XXXXXX.tar.xz)"
  trap 'rm -f "$PACKAGE"' EXIT
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 314572800 \
    "https://factorio.com/get-download/${CHANNEL}/headless/linux64" -o "$PACKAGE" || exit 43
  tar -tJf "$PACKAGE" | grep -Eq '^factorio/bin/x64/factorio$' || exit 42
  stage="$(mktemp -d /data/.factorio-update-XXXXXX)"
  trap 'rm -f "$PACKAGE"; rm -rf "$stage"' EXIT
  tar -xJf "$PACKAGE" -C "$stage" || exit 42
  chmod +x "$stage/factorio/bin/x64/factorio" || exit 42
  test ! -L /data/factorio && test ! -L /data/factorio.old && test ! -e /data/factorio.old || exit 42
  if [ -d /data/factorio ]; then
    for sub in mods saves config script-output; do
      test ! -L "/data/factorio/$sub" || exit 42
      if [ -d "/data/factorio/$sub" ]; then
        mkdir -p "$stage/factorio/$sub"
        cp -a "/data/factorio/$sub/." "$stage/factorio/$sub/"
      fi
    done
    mv -T /data/factorio /data/factorio.old
  elif [ ! -e /data/config/server-settings.json ] && [ ! -e /data/mods ] && [ ! -e /data/mod-list.json ]; then
    mkdir /data/mods
    touch /data/.panel-mod-directory
  fi
  if ! mv -T "$stage/factorio" /data/factorio; then
    if [ -d /data/factorio.old ]; then mv -T /data/factorio.old /data/factorio; fi
    exit 42
  fi
  rm -rf /data/factorio.old
  for file in server-settings.json map-gen-settings.json map-settings.json; do
    if [ ! -s "/data/config/$file" ]; then
      EXAMPLE="/data/factorio/data/${file%.json}.example.json"
      if [ -s "$EXAMPLE" ]; then
        cp "$EXAMPLE" "/data/config/$file"
        if [ "$file" = server-settings.json ]; then
          sed -i -E 's/"public":[[:space:]]*true/"public": false/' "/data/config/$file"
        fi
      fi
    fi
  done
  ;;
start)
  test -x /data/factorio/bin/x64/factorio || { echo 'Factorio-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/config/server-settings.json || { echo 'Factorio-Konfiguration fehlt.' >&2; exit 42; }
  mkdir -p /data/saves
  if [ ! -s /data/.panel-rcon ]; then (umask 077; od -An -N16 -tx1 /dev/urandom | tr -d ' \n' > /data/.panel-rcon); fi
  RCON_PASS="$(cat /data/.panel-rcon)"
  export HOME=/data
  cd /data
  mods=()
  if [ -f /data/.panel-mod-directory ]; then mods=(--mod-directory /data/mods); fi
  if [ ! -e /data/saves/world.zip ]; then
    test -s /data/config/map-gen-settings.json && test -s /data/config/map-settings.json || exit 42
    staging="$(mktemp -d /data/saves/.create-XXXXXX)"
    trap 'rm -rf "$staging"' EXIT
    /data/factorio/bin/x64/factorio --create "$staging/world.zip" \
      --map-gen-settings /data/config/map-gen-settings.json \
      --map-settings /data/config/map-settings.json "${mods[@]}" > /data/saves/create.log 2>&1 || {
      echo 'Kartenerstellung fehlgeschlagen. Karteneinstellungen prüfen.' >&2
      exit 43
    }
    test -s "$staging/world.zip" || exit 43
    mv -n "$staging/world.zip" /data/saves/world.zip
    test ! -e "$staging/world.zip" || exit 43
    rm -rf "$staging"
    trap - EXIT
  fi
  test -s /data/saves/world.zip || { echo 'Leere Weltdatei. Sicherung prüfen.' >&2; exit 43; }
  exec /data/factorio/bin/x64/factorio --start-server /data/saves/world.zip \
    --server-settings /data/config/server-settings.json --port 34197 \
    "${mods[@]}" --rcon-bind 127.0.0.1:27015 --rcon-password "$RCON_PASS"
  ;;
*) exit 1 ;;
esac
