#!/usr/bin/env bash
# Isolated fixture for the IPv4 filter. Never calls the real iptables.
set -euo pipefail

cd "$(dirname "$0")/.."
state="$(mktemp -d)"
trap 'rm -f -- "$state"/*; rmdir -- "$state"' EXIT
export FIREWALL_FIXTURE="$state"

cat > "$state/iptables" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == -w && "$2" == 10 ]]
shift 2
operation="$1"; shift
file="$FIREWALL_FIXTURE/$1"; shift
case "$operation" in
  -C) grep -Fxq -- "$*" "$file" ;;
  -S) test -f "$file" ;;
  -N) test ! -f "$file"; touch "$file" ;;
  -A)
    if [[ "${FAIL_APPEND:-}" == 1 ]]; then exit 1; fi
    printf '%s\n' "$*" >> "$file" ;;
  -I)
    [[ "$1" == 1 ]]; shift
    { printf '%s\n' "$*"; cat "$file"; } > "$file.next"
    mv "$file.next" "$file" ;;
  -D)
    grep -Fxv -- "$*" "$file" > "$file.next" || test "$?" -eq 1
    mv "$file.next" "$file" ;;
  *) exit 99 ;;
esac
EOF
chmod +x "$state/iptables"
export PATH="$state:$PATH"
jump='-m conntrack --ctstate DNAT -j SPIELHAFEN-LAN'
printf '%s\n' '-j DOCKER-USER' > "$state/FORWARD"
printf '%s\n' '-s 203.0.113.1 -j DROP' '-j RETURN' > "$state/DOCKER-USER"
cp "$state/DOCKER-USER" "$state/original"

if FAIL_APPEND=1 sh deploy/lan-firewall.sh; then
  printf '%s\n' 'A failed rule must fail the helper' >&2
  exit 1
fi
cmp "$state/DOCKER-USER" "$state/original"

sh deploy/lan-firewall.sh
sh deploy/lan-firewall.sh
{ printf '%s\n' "$jump"; cat "$state/original"; } > "$state/expected"
cmp "$state/DOCKER-USER" "$state/expected"
cat > "$state/expected-rules" <<'EOF'
-m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
-s 10.0.0.0/8 -j RETURN
-s 172.16.0.0/12 -j RETURN
-s 192.168.0.0/16 -j RETURN
-s 127.0.0.0/8 -j RETURN
-s 169.254.0.0/16 -j RETURN
-j DROP
EOF
cmp "$state/SPIELHAFEN-LAN" "$state/expected-rules"

sh deploy/lan-firewall.sh remove
sh deploy/lan-firewall.sh remove
cmp "$state/DOCKER-USER" "$state/original"

rm -- "$state/SPIELHAFEN-LAN"
sh deploy/lan-firewall.sh
cmp "$state/DOCKER-USER" "$state/expected"
cmp "$state/SPIELHAFEN-LAN" "$state/expected-rules"

: > "$state/FORWARD"
if sh deploy/lan-firewall.sh 2>"$state/error"; then
  printf '%s\n' 'A missing FORWARD hook must fail the helper' >&2
  exit 1
fi
grep -Fq 'Aktive DOCKER-USER-Kette fehlt.' "$state/error"

printf '%s\n' 'Firewall-Fixture bestanden: Reihenfolge, Wiederanlauf, Idempotenz, Rücknahme und Fehlerpfade.'
