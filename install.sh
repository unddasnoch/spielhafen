#!/usr/bin/env bash
# Spielhafen – Installation & Ersteinrichtung
# Unterstützt Ubuntu/Debian (inkl. CasaOS) und Unraid; mit vorhandenem Docker auch andere Linux-Hoster.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

PORT="${PANEL_PORT:-}"
BIND="${PANEL_BIND:-}"
PUBLIC_HOST="${PANEL_PUBLIC_HOST:-}"
ASSUME_YES=0
CHECK_ONLY=0
LAN_FIREWALL=0
LAN_FIREWALL_PERSISTENT=0

if [ -t 1 ]; then C_OK=$'\033[32m'; C_WARN=$'\033[33m'; C_FAIL=$'\033[31m'; C_B=$'\033[1m'; C_0=$'\033[0m'; else C_OK=""; C_WARN=""; C_FAIL=""; C_B=""; C_0=""; fi
say(){ printf '%s\n' "$*"; }
ok(){ printf '  %s✓%s %s\n' "$C_OK" "$C_0" "$*"; }
warn(){ printf '  %s!%s %s\n' "$C_WARN" "$C_0" "$*"; }
fail(){ printf '  %s✗%s %s\n' "$C_FAIL" "$C_0" "$*" >&2; }
die(){ fail "$*"; exit 1; }
have(){ command -v "$1" >/dev/null 2>&1; }
step(){ printf '\n%s→ %s%s\n' "$C_B" "$*" "$C_0"; }

usage(){
  cat <<'EOF'
Spielhafen – Installation und Ersteinrichtung

  ./install.sh                 Prüft alles, installiert bei Bedarf Docker (Ubuntu/Debian),
                               startet das Panel und zeigt den Link zur Ersteinrichtung.
  ./install.sh --yes           Ohne Rückfragen (Docker automatisch installieren).
  ./install.sh --check         Nur prüfen, nichts installieren oder starten.
  ./install.sh --port 3000     Panel-Port (Standard 3000).
  ./install.sh --bind 0.0.0.0  Adresse, auf der der Port veröffentlicht wird
                               (Standard 0.0.0.0 = auch im Heimnetz erreichbar;
                               127.0.0.1 = nur dieser Rechner).
  ./install.sh --public-host panel.example.de
                               Öffentlicher Hostname (Reverse Proxy/HTTPS).
  ./install.sh --lan-firewall  Optional: Veröffentlichte IPv4-Ports aller lokalen
                               Docker-Container auf private Quellnetze beschränken.
                               Nicht für Unraid/TrueNAS oder öffentliche VPS gedacht.
  ./install.sh --lan-firewall-persistent
                               Dieselbe Regel beim Host- und Docker-Neustart laden
                               (lokale Docker Engine mit systemd und iptables).
  ./install.sh --help          Diese Hilfe.

Ablauf: Link öffnen → Konto anlegen → Weg wählen (LOKAL, VPS-PANEL oder LTE/5G · CGNAT)
→ Systemcheck ansehen → fertig. Erneut ausführen aktualisiert das Panel und zeigt wieder
den Setup-Link bzw. die Anmeldeadresse.

Unterstützte Systeme: Ubuntu, Debian, CasaOS (Docker wird bei Bedarf automatisch installiert),
Unraid (Docker vorhanden, Appdata unter /mnt/user/appdata/spielhafen) sowie andere Linux-Hoster
mit vorhandenem Docker. Spielserver-Images benötigen x86_64.
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    -y|--yes) ASSUME_YES=1 ;;
    --check|--dry-run) CHECK_ONLY=1 ;;
    --port) [ $# -ge 2 ] || die "--port braucht eine Zahl."; PORT="$2"; shift ;;
    --port=*) PORT="${1#*=}" ;;
    --bind) [ $# -ge 2 ] || die "--bind braucht eine Adresse."; BIND="$2"; shift ;;
    --bind=*) BIND="${1#*=}" ;;
    --public-host) [ $# -ge 2 ] || die "--public-host braucht einen Host."; PUBLIC_HOST="$2"; shift ;;
    --public-host=*) PUBLIC_HOST="${1#*=}" ;;
    --lan-firewall) LAN_FIREWALL=1 ;;
    --lan-firewall-persistent) LAN_FIREWALL=1; LAN_FIREWALL_PERSISTENT=1 ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unbekannte Option: $1 (--help zeigt die Hilfe)" ;;
  esac
  shift
done

env_value(){
  if [ -f .env ]; then grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | tr -d '\r' || true; fi
}
[ -n "$PORT" ] || PORT="$(env_value PANEL_PORT)"
[ -n "$PORT" ] || PORT=3000
[ -n "$BIND" ] || BIND="$(env_value PANEL_BIND)"
[ -n "$BIND" ] || BIND="0.0.0.0"
[ -n "$PUBLIC_HOST" ] || PUBLIC_HOST="$(env_value PANEL_PUBLIC_HOST)"

[[ "$PORT" =~ ^[0-9]+$ ]] && [ "$PORT" -ge 1 ] && [ "$PORT" -le 65535 ] || die "Ungültiger Port: $PORT"
[[ "$BIND" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || die "Ungültige Bind-Adresse: $BIND (Beispiel: 0.0.0.0 oder 127.0.0.1)"
if [ -n "$PUBLIC_HOST" ] && ! [[ "$PUBLIC_HOST" =~ ^[A-Za-z0-9.-]+(:[0-9]{1,5})?$ ]]; then die "Ungültiger Hostname: $PUBLIC_HOST (Beispiel: panel.deinedomain.de)"; fi

[ "$(uname -s)" = "Linux" ] || die "Dieses Skript ist für Linux gedacht (Ubuntu, Debian, CasaOS, Unraid). Auf Windows/macOS das Panel bitte über Docker Desktop oder 'npm start' betreiben."

ARCH="$(uname -m)"
OS_NAME="Linux"
if [ -f /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  OS_NAME="${PRETTY_NAME:-${NAME:-Linux}}"
fi
IS_UNRAID=0; [ -f /etc/unraid-version ] && IS_UNRAID=1
IS_CASAOS=0; { have casaos || [ -f /etc/casaos-release ] || [ -d /casaos ]; } && IS_CASAOS=1
IS_TRUENAS=0; { [ -f /etc/truenas-release ] || { [ -f /etc/version ] && grep -qi truenas /etc/version 2>/dev/null; }; } && IS_TRUENAS=1
HAS_APT=0; have apt-get && HAS_APT=1

SUDO=""
if [ "$(id -u)" -ne 0 ] && have sudo; then SUDO="sudo"; fi
run_priv(){ if [ -n "$SUDO" ]; then $SUDO "$@"; else "$@"; fi; }

say ""
say "${C_B}Spielhafen – Installation & Ersteinrichtung${C_0}"
say "System: ${OS_NAME} (${ARCH})$( [ "$IS_UNRAID" = 1 ] && printf ' · Unraid' )$( [ "$IS_CASAOS" = 1 ] && printf ' · CasaOS' )"
say ""

# ---------- Systemcheck ----------
say "${C_B}Systemcheck${C_0}"
if [ "$ARCH" = "x86_64" ] || [ "$ARCH" = "amd64" ] || [ "$ARCH" = "x64" ]; then ok "Architektur x86_64/amd64"; else fail "Architektur ${ARCH}: Spielserver-Images brauchen x86_64."; exit 1; fi

if [ -r /proc/meminfo ]; then
  MEM_KB="$(awk '/^MemTotal:/{print $2}' /proc/meminfo || true)"
  MEM_GB="$(( ${MEM_KB:-0} / 1024 / 1024 ))"
  if [ "$MEM_GB" -ge 8 ]; then ok "Arbeitsspeicher: ${MEM_GB} GB"; else warn "Arbeitsspeicher: ${MEM_GB} GB (empfohlen: 8 GB oder mehr)"; fi
fi
DISK_GB="$(df -Pk "$SCRIPT_DIR" 2>/dev/null | awk 'NR==2{print int($4/1024/1024)}' || true)"
if [ -n "$DISK_GB" ]; then
  if [ "$DISK_GB" -ge 50 ]; then ok "Freier Speicher: ${DISK_GB} GB"; else warn "Freier Speicher: ${DISK_GB} GB (empfohlen: 50 GB oder mehr für Spiele & Backups)"; fi
fi

# Docker installieren (nur Ubuntu/Debian mit apt; Unraid/CasaOS haben Docker bereits)
install_docker(){
  if [ "$IS_UNRAID" = 1 ]; then die "Docker ist auf Unraid nicht aktiv. Bitte in Unraid unter Einstellungen → Docker aktivieren und erneut starten."; fi
  if [ "$HAS_APT" != 1 ]; then die "Docker ist nicht installiert. Bitte Docker Engine + Compose-Plugin installieren: https://docs.docker.com/engine/install/"; fi
  if [ "$ASSUME_YES" != 1 ]; then
    if [ -t 0 ]; then
      printf 'Docker ist nicht installiert. Jetzt automatisch installieren? [J/n] '
      read -r answer || answer="j"
      case "$answer" in n|N|nein|Nein) die "Abgebrochen. Bitte zuerst Docker installieren: https://docs.docker.com/engine/install/" ;; esac
    else
      die "Docker fehlt. Mit --yes automatisch installieren oder Docker vorher installieren."
    fi
  fi
  step "Installiere Docker (offizielles Installationsskript get.docker.com)"
  run_priv apt-get update -y >/dev/null
  run_priv apt-get install -y ca-certificates curl gnupg >/dev/null
  have curl || die "curl fehlt – Docker bitte manuell installieren: https://docs.docker.com/engine/install/"
  curl -fsSL https://get.docker.com | run_priv sh >/dev/null || die "Docker-Installation fehlgeschlagen. Bitte manuell installieren: https://docs.docker.com/engine/install/"
  if have systemctl; then run_priv systemctl enable --now docker >/dev/null 2>&1 || true; fi
  if [ "$(id -u)" -ne 0 ] && getent group docker >/dev/null 2>&1; then run_priv usermod -aG docker "$(id -un)" >/dev/null 2>&1 || true; fi
  ok "Docker installiert"
}

DOCKER=""
COMPOSE=""
detect_daemon(){
  if have docker && docker info >/dev/null 2>&1; then DOCKER="docker"; return 0; fi
  if have docker && [ -n "$SUDO" ] && $SUDO docker info >/dev/null 2>&1; then DOCKER="$SUDO docker"; return 0; fi
  return 1
}
detect_compose(){
  [ -n "$DOCKER" ] || return 1
  if $DOCKER compose version >/dev/null 2>&1; then COMPOSE="$DOCKER compose"; return 0; fi
  return 1
}
install_compose_plugin(){
  [ "$HAS_APT" = 1 ] || return 1
  run_priv apt-get install -y docker-compose-plugin >/dev/null 2>&1 || run_priv apt-get install -y docker-compose-v2 >/dev/null 2>&1 || return 1
  detect_compose
}

if ! have docker; then
  if [ "$CHECK_ONLY" = 1 ]; then
    fail "Docker ist nicht installiert."
    say "     → ./install.sh installiert Docker auf Ubuntu/Debian automatisch (oder: https://docs.docker.com/engine/install/)."
    exit 1
  fi
  install_docker
  hash -r
fi

if ! detect_daemon; then
  if have systemctl; then run_priv systemctl enable --now docker >/dev/null 2>&1 || true; fi
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    detect_daemon && break
    sleep 1
  done
fi
detect_daemon || die "Docker-Daemon ist nicht erreichbar. Bitte Docker starten (z. B. 'sudo systemctl start docker') und erneut versuchen."
ok "Docker läuft ($($DOCKER version --format '{{.Server.Version}}' 2>/dev/null || printf 'erreichbar'))"

if ! detect_compose; then
  if [ "$IS_UNRAID" != 1 ] && [ "$HAS_APT" = 1 ]; then
    if [ "$ASSUME_YES" = 1 ]; then install_compose_plugin || true
    elif [ -t 0 ]; then
      printf 'Docker Compose Plugin fehlt. Jetzt installieren? [J/n] '
      read -r answer || answer="j"
      case "$answer" in n|N|nein|Nein) : ;; *) install_compose_plugin || true ;; esac
    fi
  fi
fi
if detect_compose; then ok "Docker Compose verfügbar"; else warn "Docker Compose Plugin fehlt – Installation nutzt direkten Docker-Start (funktioniert genauso)."; fi

SOCKET_PATH="/var/run/docker.sock"
if [ -n "${DOCKER_HOST:-}" ] && [[ "$DOCKER_HOST" == unix://* ]]; then SOCKET_PATH="${DOCKER_HOST#unix://}"; fi
SOCKET_GID=999
if [ -S "$SOCKET_PATH" ]; then
  SOCKET_GID="$(stat -c '%g' "$SOCKET_PATH" 2>/dev/null || printf '999')"
  ok "Docker-Socket gefunden (GID ${SOCKET_GID})"
elif [ -n "${DOCKER_HOST:-}" ]; then
  warn "Docker läuft über DOCKER_HOST=${DOCKER_HOST} – Container erhält keinen lokalen Socket-Pfad."
else
  warn "Docker-Socket ${SOCKET_PATH} nicht gefunden – das Panel kann so keine Spielserver verwalten."
fi

if [ "$CHECK_ONLY" = 1 ]; then
  say ""
  say "${C_OK}Alles bereit für die Installation.${C_0} Nächster Schritt: ./install.sh"
  exit 0
fi

# ---------- Modus: Compose (Ubuntu/Debian/CasaOS) oder direkter Docker-Start (Unraid/Fallback) ----------
USE_PLAIN=0
if [ -z "$COMPOSE" ] || [ "$IS_UNRAID" = 1 ]; then USE_PLAIN=1; fi

set_env(){
  local key="$1" value="$2"
  if [ -f .env ] && grep -q "^${key}=" .env; then
    sed -i "s|^${key}=.*|${key}=${value}|" .env
  else
    printf '%s=%s\n' "$key" "$value" >> .env
  fi
}

panel_exec(){
  if [ "$USE_PLAIN" = 1 ]; then $DOCKER exec -T spielhafen-panel "$@"; else $COMPOSE exec -T panel "$@"; fi
}
panel_restart(){
  if [ "$USE_PLAIN" = 1 ]; then $DOCKER restart spielhafen-panel >/dev/null; else $COMPOSE restart panel >/dev/null; fi
}
panel_logs_cmd(){
  if [ "$USE_PLAIN" = 1 ]; then printf 'docker logs --tail 60 spielhafen-panel'; else printf 'docker compose logs --tail 60 panel'; fi
}
panel_json(){ panel_exec node -e "fetch('http://127.0.0.1:3000$1').then(r=>r.text()).then(t=>process.stdout.write(t)).catch(()=>process.exit(1))" 2>/dev/null; }
wait_panel(){
  local i
  for i in $(seq 1 90); do
    if panel_exec node -e "fetch('http://127.0.0.1:3000/api/auth').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}
read_setup_code(){
  panel_exec node -e "try{process.stdout.write(require('fs').readFileSync('/data/SETUP-CODE.txt','utf8'))}catch{}" 2>/dev/null | sed -n 's/^Einrichtungscode: //p' | head -n 1 | tr -d '\r\n' || true
}
collect_ips(){
  local raw=""
  if have ip; then
    raw="$(ip -4 -o addr show scope global 2>/dev/null | grep -v -E ' (docker[0-9]*|br-[0-9a-f]+|veth|virbr[0-9]*|cni[0-9]*|flannel[0-9.]*|tailscale[0-9]*) ' | awk '{print $4}' | cut -d/ -f1 || true)"
  fi
  if [ -z "$raw" ] && have hostname; then raw="$(hostname -I 2>/dev/null | tr ' ' '\n' || true)"; fi
  printf '%s\n' "$raw" | grep -E '^([0-9]{1,3}\.){3}[0-9]{1,3}$' | grep -v '^127\.' | awk '!seen[$0]++' | head -n 4 || true
}

firewall_kind(){
  if [ "$IS_UNRAID" = 1 ]; then printf 'unraid'
  elif [ "$IS_TRUENAS" = 1 ]; then printf 'truenas'
  elif have ufw; then printf 'ufw'
  elif have firewall-cmd; then printf 'firewalld'
  elif have iptables; then printf 'iptables'
  else printf 'unknown'; fi
}
firewall_hints(){
  step "Firewall und Docker"
  say "  Docker verwaltet veröffentlichte Ports mit eigenen Firewall-Regeln."
  say "  Standard: Spielports lauschen auf allen IPv4-Schnittstellen. Prüfe Firewall und Routerfreigaben."
  case "$(firewall_kind)" in
    ufw)
      if run_priv ufw status 2>/dev/null | grep -qi 'Status: active'; then
        warn "UFW ist aktiv – veröffentlichte Docker-Ports werden davon aber nicht blockiert."
      else
        ok "UFW ist nicht aktiv."
      fi
      say "     Optional (nur private Quellen): ./install.sh --lan-firewall"
      say "     Oder nur die gewünschten Ports freigeben und Panel nicht direkt ins Internet stellen." ;;
    firewalld)
      warn "firewalld schützt veröffentlichte Docker-Ports nicht automatisch."
      say "     Optional (nur private Quellen): ./install.sh --lan-firewall" ;;
    unraid)
      say "  Unraid: Docker-Ports werden über die Unraid-Firewall (Settings → Network Settings) verwaltet."
      say "     Nur benötigte Ports veröffentlichen; keine automatische DOCKER-USER-Regel in diesem Skript." ;;
    truenas)
      say "  TrueNAS SCALE: Portfreigaben und Firewall-Regeln über Apps/System → Network verwalten."
      say "     Keine automatische DOCKER-USER-Regel in diesem Skript." ;;
    *)
      if have iptables; then
        say "     Optional (nur private Quellen): ./install.sh --lan-firewall"
      else
        say "     Host-Firewall des Systems prüfen; Docker umgeht UFW/firewalld."
      fi ;;
  esac
  say "  Panel-Port ${PORT}: für Fernzugriff Reverse Proxy mit HTTPS nutzen, nicht direkt öffentlich freigeben."
}
apply_lan_firewall(){
  if [ "$IS_UNRAID" = 1 ] || [ "$IS_TRUENAS" = 1 ]; then
    die "Die LAN-Firewall-Option unterstützt Unraid/TrueNAS nicht. Bitte die Host-Firewall-Oberfläche nutzen."
  fi
  have iptables || die "iptables fehlt. Installiere iptables oder verwalte die Regeln über die Host-Firewall."
  local endpoint="${DOCKER_HOST:-}" unit="spielhafen-lan-firewall.service"
  if [ -n "${DOCKER_CONTEXT:-}" ]; then
    endpoint="$($DOCKER context inspect "$DOCKER_CONTEXT" --format '{{.Endpoints.docker.Host}}')" || die "Docker-Kontext konnte nicht gelesen werden."
  elif [ -z "$endpoint" ]; then
    endpoint="$($DOCKER context inspect --format '{{.Endpoints.docker.Host}}')" || die "Docker-Kontext konnte nicht gelesen werden."
  fi
  case "$endpoint" in
    unix:///var/run/docker.sock|unix:///run/docker.sock) ;;
    *) die "Die LAN-Firewall-Option benötigt die lokale Docker Engine am Standard-Socket." ;;
  esac
  run_priv iptables -w 10 -C FORWARD -j DOCKER-USER 2>/dev/null ||
    die "Aktive DOCKER-USER-Kette fehlt. Docker mit iptables-Backend prüfen."
  if [ "$LAN_FIREWALL_PERSISTENT" = 1 ]; then
    have systemctl && [ "$(systemctl show -p LoadState --value docker.service 2>/dev/null)" = loaded ] ||
      die "Persistenz benötigt docker.service unter systemd. Für eine temporäre Regel --lan-firewall verwenden."
  fi

  step "DOCKER-USER-Regel für private IPv4-Netze"
  if [ "$LAN_FIREWALL_PERSISTENT" = 1 ]; then
    run_priv install -D -o root -g root -m 0755 "$SCRIPT_DIR/deploy/lan-firewall.sh" /usr/local/sbin/spielhafen-lan-firewall
    run_priv install -D -o root -g root -m 0644 "$SCRIPT_DIR/deploy/$unit" "/etc/systemd/system/$unit"
    run_priv systemctl daemon-reload
    # Auch bei bereits aktivem oneshot prüfen und die Regeln nach einem Firewall-Reload ergänzen.
    run_priv /usr/local/sbin/spielhafen-lan-firewall
    run_priv systemctl enable --now "$unit"
    ok "Die IPv4-Regel wird mit docker.service geladen."
  else
    run_priv /bin/sh "$SCRIPT_DIR/deploy/lan-firewall.sh"
    ok "Die IPv4-Regel ist aktiv. Für automatische Wiederherstellung --lan-firewall-persistent verwenden."
  fi
}
GAME_LAN_IP="${GAME_LAN_IP:-$(env_value GAME_LAN_IP)}"
if [ -z "$GAME_LAN_IP" ] && have ip; then
  # Local routing lookup, no packets sent.
  candidate="$(ip -4 route get 192.0.2.1 2>/dev/null | awk '{for(i=1;i<NF;i++)if($i=="src"){print $(i+1);exit}}' || true)"
  case "$candidate" in
    10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*) GAME_LAN_IP="$candidate" ;;
  esac
fi
if [ -n "$GAME_LAN_IP" ]; then
  [[ "$GAME_LAN_IP" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || die "GAME_LAN_IP: IPv4 ohne Port angeben."
  say "  Spieladresse im Heimnetz: $GAME_LAN_IP (bei mehreren Netzen GAME_LAN_IP prüfen)"
  export GAME_LAN_IP
fi
if [ "$LAN_FIREWALL" = 1 ] && [ "$CHECK_ONLY" != 1 ]; then apply_lan_firewall; fi

if [ "$USE_PLAIN" = 1 ]; then
  # ----- Direkter Docker-Start (Unraid & Hosts ohne Compose-Plugin) -----
  if [ -n "${SPIELHAFEN_APP_DIR:-}" ]; then APP_DIR="$SPIELHAFEN_APP_DIR"
  elif [ "$IS_UNRAID" = 1 ]; then APP_DIR="/mnt/user/appdata/spielhafen"
  else APP_DIR="$SCRIPT_DIR/appdata"; fi
  DATA_DIR="$APP_DIR/data"
  KEY_DIR="$APP_DIR/keys"
  step "Bereite Datenordner vor: $APP_DIR"
  run_priv mkdir -p "$DATA_DIR" "$KEY_DIR"
  run_priv chown -R 1000:1000 "$DATA_DIR" "$KEY_DIR" >/dev/null 2>&1 || true

  step "Baue Panel-Image (spielhafen-panel:local)"
  $DOCKER build -t spielhafen-panel:local -f "$SCRIPT_DIR/deploy/Dockerfile" "$SCRIPT_DIR" >/dev/null || die "Image-Build fehlgeschlagen. Ist das Repository vollständig? ($SCRIPT_DIR)"

  if $DOCKER ps -a --format '{{.Names}}' | grep -qx 'spielhafen-panel'; then $DOCKER rm -f spielhafen-panel >/dev/null; fi
  step "Starte Panel-Container"
  RUN_ARGS=(run -d --name spielhafen-panel --restart unless-stopped --group-add "$SOCKET_GID"
    -p "$BIND:$PORT:3000"
    -e PANEL_HOST=0.0.0.0 -e PANEL_PORT=3000 -e "PANEL_PUBLIC_PORT=$PORT" -e "PANEL_PUBLIC_BIND=$BIND"
    -e PANEL_DATA=/data -e PANEL_KEY_FILE=/keys/panel.key -e PANEL_IN_CONTAINER=1
    -v "$DATA_DIR:/data" -v "$KEY_DIR:/keys" -v "$SOCKET_PATH:/var/run/docker.sock")
  if [ -n "$GAME_LAN_IP" ]; then RUN_ARGS+=(-e "GAME_LAN_IP=$GAME_LAN_IP"); fi
  if [ -n "$PUBLIC_HOST" ]; then RUN_ARGS+=(-e "PANEL_PUBLIC_HOST=$PUBLIC_HOST"); fi
  $DOCKER "${RUN_ARGS[@]}" spielhafen-panel:local >/dev/null || die "Container konnte nicht gestartet werden."

  if [ "$IS_UNRAID" = 1 ]; then
    UNRAID_TPL="$APP_DIR/spielhafen-unraid.xml"
    cat > "$UNRAID_TPL" <<EOF
<?xml version="1.0"?>
<Container version="2">
  <Name>Spielhafen-Panel</Name>
  <Repository>spielhafen-panel:local</Repository>
  <Registry/>
  <Network>bridge</Network>
  <Config Name="Heimnetz-IP für Spieladressen" Target="GAME_LAN_IP" Description="IPv4 des Hosts ohne Port" Type="Variable" Display="always" Required="false" Mask="false">${GAME_LAN_IP}</Config>
  <MyIP/>
  <Shell>sh</Shell>
  <Privileged>false</Privileged>
  <Support>https://github.com/unddasnoch/spielhafen</Support>
  <Project>https://github.com/unddasnoch/spielhafen</Project>
  <Overview>Spielhafen Gameserver-Panel – lokale Weboberfläche für eigene Spielserver (Panel + Spiele als Container).</Overview>
  <Category>Tools:</Category>
  <WebUI>http://[IP]:[PORT:${PORT}]/</WebUI>
  <TemplateURL/>
  <Icon>https://raw.githubusercontent.com/unddasnoch/spielhafen/main/apps/panel/web/brands/cod.jpeg</Icon>
  <ExtraParams>--group-add ${SOCKET_GID}</ExtraParams>
  <PostArgs/>
  <CPUset/>
  <DateInstalled>$(date +%s)</DateInstalled>
  <DonateText/>
  <DonateLink/>
  <Requires/>
  <Config Name="Weboberfläche" Target="3000" Default="${PORT}" Mode="tcp" Description="Port für die Weboberfläche" Type="Port" Display="always" Required="true" Mask="false">${PORT}</Config>
  <Config Name="Panel-Daten" Target="/data" Default="${DATA_DIR}" Mode="rw" Description="Datenbank, Einstellungen und Backups" Type="Path" Display="always" Required="true" Mask="false">${DATA_DIR}</Config>
  <Config Name="Tresorschlüssel" Target="/keys" Default="${KEY_DIR}" Mode="rw" Description="Schlüssel für den Tresor (mit sichern!)" Type="Path" Display="always" Required="true" Mask="false">${KEY_DIR}</Config>
  <Config Name="Docker-Socket" Target="/var/run/docker.sock" Default="/var/run/docker.sock" Mode="rw" Description="Docker-Socket für Spielserver" Type="Path" Display="advanced" Required="true" Mask="false">/var/run/docker.sock</Config>
  <Config Name="PANEL_HOST" Target="PANEL_HOST" Default="0.0.0.0" Mode="" Description="" Type="Variable" Display="advanced" Required="false" Mask="false">0.0.0.0</Config>
  <Config Name="PANEL_PORT" Target="PANEL_PORT" Default="3000" Mode="" Description="" Type="Variable" Display="advanced" Required="false" Mask="false">3000</Config>
  <Config Name="PANEL_DATA" Target="PANEL_DATA" Default="/data" Mode="" Description="" Type="Variable" Display="advanced" Required="false" Mask="false">/data</Config>
  <Config Name="PANEL_KEY_FILE" Target="PANEL_KEY_FILE" Default="/keys/panel.key" Mode="" Description="" Type="Variable" Display="advanced" Required="false" Mask="false">/keys/panel.key</Config>
  <Config Name="PANEL_IN_CONTAINER" Target="PANEL_IN_CONTAINER" Default="1" Mode="" Description="" Type="Variable" Display="advanced" Required="false" Mask="false">1</Config>
</Container>
EOF
    UNRAID_TPL_DIR="/boot/config/plugins/dockerMan/templates-user"
    if [ -d "$UNRAID_TPL_DIR" ] && [ -w "$UNRAID_TPL_DIR" ]; then cp "$UNRAID_TPL" "$UNRAID_TPL_DIR/spielhafen-panel.xml" 2>/dev/null || true; fi
  fi
else
  # ----- Docker Compose (Ubuntu, Debian, CasaOS) -----
  step "Schreibe Konfiguration (.env)"
  set_env DOCKER_GID "$SOCKET_GID"
  set_env PANEL_PORT "$PORT"
  set_env PANEL_BIND "$BIND"
  if [ -n "$GAME_LAN_IP" ]; then set_env GAME_LAN_IP "$GAME_LAN_IP"; fi
  if [ -n "$PUBLIC_HOST" ]; then set_env PANEL_PUBLIC_HOST "$PUBLIC_HOST"; fi

  step "Baue Panel-Image und starte Container (docker compose up -d --build)"
  $COMPOSE up -d --build || die "Start fehlgeschlagen. Logs: docker compose logs --tail 60 panel"
fi

step "Warte auf das Panel"
if ! wait_panel; then
  fail "Das Panel antwortet nicht."
  say "     Logs ansehen: $(panel_logs_cmd)"
  exit 1
fi
ok "Panel läuft auf Port ${PORT}"

SETUP_JSON="$(panel_json /api/setup || true)"
if printf '%s' "$SETUP_JSON" | grep -q '"required":true' && printf '%s' "$SETUP_JSON" | grep -q '"expired":true'; then
  step "Einrichtungscode abgelaufen – Panel wird neu gestartet"
  panel_restart
  wait_panel || die "Panel antwortet nach dem Neustart nicht."
  SETUP_JSON="$(panel_json /api/setup || true)"
fi

IPS="$(collect_ips || true)"
CODE=""
NEEDS_SETUP=0
if printf '%s' "$SETUP_JSON" | grep -q '"required":true'; then
  NEEDS_SETUP=1
  CODE="$(read_setup_code || true)"
  [ -n "$CODE" ] || die "Einrichtungscode konnte nicht gelesen werden. /data/SETUP-CODE.txt im Panel prüfen."
fi

say ""
say "════════════════════════════════════════════════════════════"
if [ "$NEEDS_SETUP" = 1 ]; then
  say "  ${C_OK}✓ Spielhafen ist bereit – jetzt einrichten${C_0}"
  say "────────────────────────────────────────────────────────────"
  if [ -t 1 ]; then
  say "  Ersteinrichtung öffnen (der Link enthält den Code):"
  say "    Auf diesem Rechner:  http://127.0.0.1:${PORT}/#setup=${CODE}"
  SHOWN=0
  while IFS= read -r ip; do
    [ -n "$ip" ] || continue
    say "    Im Netzwerk:         http://${ip}:${PORT}/#setup=${CODE}"
    SHOWN=$((SHOWN + 1))
  done <<< "$IPS"
  if [ "$SHOWN" = 0 ]; then say "    Im Netzwerk:         http://<IP-dieses-Servers>:${PORT}/#setup=${CODE}"; fi
  say ""
  say "  Einrichtungscode: ${C_B}${CODE}${C_0}   (15 Minuten gültig)"
  else
    say "  Link und Einrichtungscode im Panel-Container: /data/SETUP-CODE.txt"
  fi
  say "  Der Assistent führt durch: Konto → Modus → Einrichtung → Systemprüfung → Abschluss."
  say "  Wichtig: Der Link ist nur so lange gültig. Abgelaufen? Einfach ./install.sh erneut ausführen."
else
  say "  ${C_OK}✓ Spielhafen läuft und ist bereits eingerichtet${C_0}"
  say "────────────────────────────────────────────────────────────"
  say "  Auf diesem Rechner:  http://127.0.0.1:${PORT}"
  while IFS= read -r ip; do
    [ -n "$ip" ] || continue
    say "  Im Netzwerk:         http://${ip}:${PORT}"
  done <<< "$IPS"
  say "  Anmeldung mit deinem Admin-Passwort. Weg & Zugriff ändern: im Panel unter „System“."
fi
say "════════════════════════════════════════════════════════════"
if [ "$USE_PLAIN" = 1 ] && [ "$IS_UNRAID" = 1 ]; then
  say "  Datenordner:  ${APP_DIR}"
  say "  Unraid-Vorlage: ${APP_DIR}/spielhafen-unraid.xml"
fi
say "  Logs:         $(panel_logs_cmd)"
say "  Update:       ./install.sh erneut ausführen"
say "  Firewall:     Port ${PORT} freigeben, wenn du von anderen Geräten zugreifen willst."
say "  HTTPS/Domain: ./install.sh --public-host panel.deinedomain.de (Reverse Proxy davor)."
say ""
firewall_hints
say ""
