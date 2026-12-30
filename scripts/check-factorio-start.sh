#!/bin/bash
set -eu
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
sed "s|/data|$root|g;s/\r$//" images/factorio/run.sh > "$root/run.sh"
cd "$root"
mkdir -p config factorio/bin/x64
for file in server-settings map-settings map-gen-settings; do echo '{}' > "config/$file.json"; done
cat > factorio/bin/x64/factorio <<'EOF'
#!/bin/bash
set -eu
case "$1" in
  --create)
    test "$3" = --map-gen-settings && test "$4" = "$PWD/config/map-gen-settings.json" || exit 1
    test "$5" = --map-settings && test "$6" = "$PWD/config/map-settings.json" || exit 1
    echo world > "$2"
    test "${FAIL:-}" != yes ;;
  --start-server)
    test "$2" = "$PWD/saves/world.zip"
    test "$3" = --server-settings
    test "$4" = "$PWD/config/server-settings.json"
    echo start >> starts ;;
  *) exit 1 ;;
esac
EOF
chmod +x factorio/bin/x64/factorio
if FAIL=yes bash run.sh start; then exit 1; fi
test ! -e saves/world.zip
test ! -e starts
bash run.sh start
grep -qx world saves/world.zip
echo existing > saves/world.zip
FAIL=yes bash run.sh start
grep -qx existing saves/world.zip
test "$(wc -l < starts)" -eq 2
echo 'Factorio: failed generation isolated, arguments verified, existing save preserved'
