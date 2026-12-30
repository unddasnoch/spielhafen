#!/bin/bash
set -eu
repo="$PWD"
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
cd "$root"
mkdir panel
for game in valheim soulmask rust; do
  sed "s|/data|$root|g;s/\r$//" "$repo/images/$game/run.sh" > "$game.sh"
done
cat > capture <<'EOF'
#!/bin/bash
printf '%s\n' "$@" > arguments
EOF
chmod +x capture
for binary in valheim_server.x86_64 WSServer.sh RustDedicated; do ln -s capture "$binary"; done
printf 'world=Harbor\npassword=change-me\n' > panel/valheim.cfg
if bash valheim.sh start 2>/dev/null; then exit 1; fi
test ! -e arguments
printf 'world=Harbor\npassword=sample value\ncrossplay=true\n' > panel/valheim.cfg
bash valheim.sh start
grep -qx 'sample value' arguments
grep -qx -- '-crossplay' arguments
grep -A1 -x -- '-public' arguments | grep -qx 0
printf 'password=sample value *\nadminPassword=another value\ninitbackup=true\n' > panel/soulmask.cfg
bash soulmask.sh start
grep -Fxq -- '-PSW=sample value *' arguments
grep -Fxq -- '-adminpsw=another value' arguments
grep -Fxq -- '-initbackup' arguments
printf 'password=\nadminPassword=\n' > panel/soulmask.cfg
bash soulmask.sh start
if grep -Eiq '^-(admin)?psw=' arguments; then exit 1; fi
printf 'worldsize=3456\nseed=824633\npve=true\n' > panel/rust.cfg
bash rust.sh start
grep -A1 -Fx '+server.seed' arguments | grep -qx 824633
grep -A1 -Fx '+server.worldsize' arguments | grep -qx 3456
grep -A1 -Fx '+server.pve' arguments | grep -qx true
echo 'Valheim, Soulmask, Rust: launch arguments verified using local stubs'
