#!/bin/sh
set -eu
chain=SPIELHAFEN-LAN

firewall(){ iptables -w 10 "$@"; }
jump_exists(){ firewall -C DOCKER-USER -m conntrack --ctstate DNAT -j "$chain" 2>/dev/null; }
append_rule(){ firewall -C "$chain" "$@" 2>/dev/null || firewall -A "$chain" "$@"; }

if [ "${1:-}" = remove ]; then
  if jump_exists; then
    firewall -D DOCKER-USER -m conntrack --ctstate DNAT -j "$chain"
  fi
  exit 0
fi

if ! firewall -C FORWARD -j DOCKER-USER 2>/dev/null; then
  printf '%s\n' 'Aktive DOCKER-USER-Kette fehlt. Lokale Docker Engine mit iptables-Backend prüfen.' >&2
  exit 1
fi

# Die Kette bleibt bis zur vollständigen Einrichtung vom Datenpfad getrennt.
firewall -S "$chain" >/dev/null 2>&1 || firewall -N "$chain"
append_rule -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
for net in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 127.0.0.0/8 169.254.0.0/16; do
  append_rule -s "$net" -j RETURN
done
append_rule -j DROP
jump_exists || firewall -I DOCKER-USER 1 -m conntrack --ctstate DNAT -j "$chain"
