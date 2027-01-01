#!/bin/sh
# Run inside an isolated Debian container. Simulate Docker CLI results without
# granting access to a host Docker daemon.
set -eu
test ! -e /var/run/docker.sock
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export PATH="$tmp:$PATH"
cat > "$tmp/docker" <<'EOF'
#!/bin/sh
case "$1" in
  context) echo "${ENDPOINT:-unix:///var/run/docker.sock}" ;;
  info) test "${DENIED:-0}" = 0 ;;
  volume) test "${EXISTING:-0}" = 1 ;;
  compose) case "$*" in *"up "*) echo unexpected >> "$TRACE"; exit 1 ;; esac ;;
  *) echo unexpected >> "$TRACE"; exit 1 ;;
esac
EOF
cat > "$tmp/ss" <<'EOF'
#!/bin/sh
if [ "${BUSY:-0}" = 1 ]; then echo "LISTEN"; fi
EOF
chmod +x "$tmp/docker" "$tmp/ss"
export TRACE="$tmp/trace"
check(){
  wanted=$1
  shift
  if text=$(env "$@" sh /src/deploy/install-v2.sh --check 2>&1); then
    test "$wanted" = OK
  else
    test "$wanted" != OK
  fi
  echo "$text" | grep -F "$wanted" >/dev/null || { echo "$text"; exit 1; }
}
check 'Local Docker socket missing'
node -e 'const net=require("node:net");const s=net.createServer();s.listen("/var/run/docker.sock",()=>process.exit(0))'
check OK PANEL_HTTPS_PORT=3444
check 'Port: 1024' PANEL_HTTPS_PORT=443
check 'Port busy' BUSY=1
check 'Check Docker permissions' DENIED=1
check 'Existing preview' EXISTING=1
check 'Select local Docker context' ENDPOINT=tcp://example.invalid
check 'Local engine only' DOCKER_HOST=tcp://example.invalid
test ! -e "$TRACE"
echo "OK: installer --check, eight cases, simulated CLI, no build or deployment"
