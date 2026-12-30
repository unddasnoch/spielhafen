#!/bin/bash
set -eu
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
sed "s|/data|$root|g;s|/factorio$root/|/factorio/data/|g;s/\r$//" images/factorio/run.sh > "$root/run.sh"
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

# Exercise the installer offline with a minimal local release.
mkdir -p fixture/factorio/bin/x64 fixture/factorio/data bin factorio/mods
echo binary > fixture/factorio/bin/x64/factorio
echo '{"visibility":{"public":true}}' > fixture/factorio/data/server-settings.example.json
tar -cJf release.tar.xz -C fixture factorio
cat > bin/curl <<'EOF'
#!/bin/bash
while [ "$1" != -o ]; do shift; done
cp release.tar.xz "$2"
EOF
chmod +x bin/curl
export PATH="$PWD/bin:$PATH"
echo custom > factorio/mods/local.zip
echo '{"visibility":{"public": true}}' > config/server-settings.json
bash run.sh install stable
grep -qx custom factorio/mods/local.zip
grep -q '"public": true' config/server-settings.json
test ! -e .panel-mod-directory
mv factorio preserved
rm config/server-settings.json
bash run.sh install experimental
grep -q '"public": false' config/server-settings.json
test -f .panel-mod-directory
echo 'Factorio: existing mods and visibility preserved, new installation private'
