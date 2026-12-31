#!/bin/bash
set -eu
SERVER=/data/server
case "${1:-}" in
install)
  TAG="${2:-}"
  SUM="${3:-}"
  ASSET="${4:-}"
  if [[ ! $TAG =~ ^v[0-9]+\.[0-9]+(\.[0-9]+)*$ || ! $SUM =~ ^[0-9a-f]{64}$ || ! $ASSET =~ ^TShock-[0-9A-Za-z.-]+-for-Terraria-[0-9A-Za-z.-]+-linux-x64-Release\.zip$ ]]; then
    echo 'Ungültige TShock-Version, Prüfsumme oder Paketname.' >&2
    exit 41
  fi
  mkdir -p /data /data/worlds
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL --proto '=https' --tlsv1.2 --max-time 900 --max-filesize 134217728 \
    "https://github.com/Pryaxis/TShock/releases/download/${TAG}/${ASSET}" -o "$TMP/tshock.zip" || exit 43
  if ! printf '%s  %s\n' "$SUM" "$TMP/tshock.zip" | sha256sum -c - >/dev/null 2>&1; then
    echo 'Prüfsumme des TShock-Pakets stimmt nicht.' >&2
    exit 42
  fi
  unzip -q "$TMP/tshock.zip" -d "$TMP/zip" || exit 42
  TAR="$(find "$TMP/zip" -maxdepth 1 -type f -name '*.tar' | head -n 1)"
  test -n "$TAR" && test -s "$TAR" || exit 42
  mkdir -p "$TMP/server"
  tar -xf "$TAR" -C "$TMP/server" || exit 42
  test -s "$TMP/server/TShock.Server" || exit 42
  test -s "$TMP/server/ServerPlugins/TShockAPI.dll" || exit 42
  # Never discard the only copy after an interrupted directory swap.
  for path in "$SERVER" "$SERVER.old" "$SERVER.new"; do
    test ! -L "$path" || exit 42
  done
  if [ ! -e "$SERVER" ] && [ -d "$SERVER.old" ]; then mv -T "$SERVER.old" "$SERVER"; fi
  if [ -e "$SERVER.old" ] || [ -e "$SERVER.new" ]; then
    echo 'Unvollständiges Update. Vorhandene Serverordner prüfen.' >&2
    exit 42
  fi
  stage="$(mktemp -d /data/.tshock-update-XXXXXX)"
  trap 'rm -rf "$TMP" "$stage"' EXIT
  mv "$TMP/server" "$stage/next"
  chmod -R u+rwX,go+rX "$stage/next"
  chmod +x "$stage/next/TShock.Server"
  if [ -d "$SERVER" ]; then
    for sub in tshock ServerPlugins; do
      src="$SERVER/$sub"
      test ! -L "$src" || exit 42
      if [ -e "$src" ]; then
        test -d "$src" || exit 42
        unsafe="$(find "$src" ! -type d ! -type f -print -quit)"
        test -z "$unsafe" || exit 42
      fi
    done
    if [ -d "$SERVER/tshock" ]; then
      rm -rf "$stage/next/tshock"
      cp -a "$SERVER/tshock" "$stage/next/tshock"
      diff -qr "$SERVER/tshock" "$stage/next/tshock" >/dev/null
    fi
    if [ -d "$SERVER/ServerPlugins" ]; then
      # The release supplies its own core. Retain all other plugins and their data.
      shopt -s dotglob nullglob
      for plugin in "$SERVER"/ServerPlugins/*; do
        name="${plugin##*/}"
        # These four files form one release unit, including .NET dependency metadata.
        case "$name" in
          TShockAPI.dll|TShockAPI.deps.json|TShockAPI.pdb|TShockAPI.xml)
            test -f "$plugin" || exit 42
            continue ;;
        esac
        dest="$stage/next/ServerPlugins/$name"
        if [ -e "$dest" ]; then
          diff -qr "$plugin" "$dest" >/dev/null || { echo 'Plugin-Konflikt. Update abgebrochen.' >&2; exit 42; }
        else
          cp -a "$plugin" "$dest"
          diff -qr "$plugin" "$dest" >/dev/null
        fi
      done
    fi
    mv -T "$SERVER" "$SERVER.old"
  fi
  if ! mv -T "$stage/next" "$SERVER"; then
    if [ -d "$SERVER.old" ]; then mv -T "$SERVER.old" "$SERVER"; fi
    exit 42
  fi
  rm -rf "$SERVER.old"
  if [ ! -e /data/serverconfig.txt ] && [ ! -L /data/serverconfig.txt ] && [ ! -e /data/.panel-tshock-settings ] && [ ! -e "$SERVER/tshock/config.json" ]; then
    (umask 077; set -C; echo v1 > /data/.panel-tshock-settings) || exit 42
    printf 'world=/data/worlds/World.wld\nautocreate=2\nmaxplayers=8\npassword=\n' > /data/serverconfig.txt
  fi
  ;;
start)
  test -s "$SERVER/TShock.Server" || { echo 'TShock-Serverdatei fehlt.' >&2; exit 41; }
  test -s /data/serverconfig.txt && test -r /data/serverconfig.txt || { echo 'TShock-Konfiguration fehlt oder ist nicht lesbar.' >&2; exit 42; }
  # Only new panel installations opt in. Preserve independent existing TShock settings.
  if [ -f /data/.panel-tshock-settings ]; then
    umask 077
    cfg="$SERVER/tshock/config.json"
    for path in "$SERVER" "$SERVER/tshock" "$cfg" /data/serverconfig.txt /data/.panel-tshock-settings; do
      test ! -L "$path" || exit 42
    done
    mkdir -p "$SERVER/tshock"
    input="$cfg"
    if [ ! -e "$cfg" ]; then input=/dev/null; else test -f "$cfg" && test -s "$cfg" && jq -e 'type=="object" and (.Settings|type=="object")' "$cfg" >/dev/null 2>&1 || exit 42; fi
    tmp="$(mktemp "$SERVER/tshock/.panel-XXXXXX")"
    trap 'rm -f "$tmp"' EXIT
    jq -es --rawfile source /data/serverconfig.txt '
      def field($name):
        [$source | split("\n")[] | sub("\r$";"") | select(startswith($name+"=")) | .[($name|length)+1:]]
        | if length==1 then .[0] else error("field") end;
      (field("maxplayers") | tonumber) as $limit |
      field("password") as $password |
      if length>1 or $limit<1 or $limit>255 or ($limit|floor)!=$limit then error("invalid") else . end |
      (.[0] // {}) |
      .Settings.MaxSlots=$limit | .Settings.ServerPassword=$password
    ' "$input" > "$tmp" 2>/dev/null || { echo 'TShock: Spielerlimit, Passwortfeld und JSON prüfen.' >&2; exit 42; }
    mv -T "$tmp" "$cfg"
    trap - EXIT
  fi
  mkdir -p /data/worlds
  export TERM=xterm
  FIFO="/tmp/tshock-console"
  rm -f "$FIFO"
  mkfifo "$FIFO"
  exec 3<>"$FIFO"
  cd "$SERVER"
  ./TShock.Server -config /data/serverconfig.txt -port 7777 <&3 > >(sed -u -E '/setup[[:space:]]+[0-9]{6,7}/Id') 2>&1 &
  CHILD=$!
  stop_server() {
    printf 'exit\n' >&3 2>/dev/null || true
    wait "$CHILD" 2>/dev/null || true
    exit 0
  }
  trap stop_server TERM INT
  set +e
  wait "$CHILD"
  CODE=$?
  set -e
  exit "$CODE"
  ;;
*) exit 1 ;;
esac
