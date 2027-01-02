# SETUP-INTERNALS – Ersteinrichtung, Wege, Fehler & Integrationen (für Entwickler/KI-Agenten)

**CasaOS:** Seit 2.1.2 zeigt `latest` auf 2.x (HTTPS, `PANEL_ORIGIN`, `/api/v2/setup`). Für alte HTTP-Installationen `:1.25.0` verwenden. Der Installer verwendet in allen Modi `casaos-cli app-management install` nach einem Dry-Run. App-ID `spielhafen-v2`, Dienst `panel`, externe Volumes für Daten und Schlüssel. Nach der asynchronen Installation Registrierung, Container, Image, Bindung und HTTPS prüfen. Bei Fehlern keine zweite Installation starten. Die manuelle Importvorlage verwendet separate AppData-Verzeichnisse. `node scripts/check-casaos-lan.mjs` simuliert CLI und Netzwerk; `SH_CASA_COMPOSE=1` prüft zusätzlich die erzeugte Compose-Datei mit dem lokal vorhandenen Release-Image. `node scripts/check-nas-v2.mjs` prüft die manuelle Vorlage. Native CasaOS-Prüfung bleibt separat.

**Linux-CLI ab 2.1.3:** Der Schnellinstaller kopiert `/app/spielhafen` aus dem geprüften Image nach `/usr/local/bin/spielhafen`. Die geschützte `/var/lib/spielhafen-cli/installation.json` enthält Zuordnungen und bei CasaOS die erzeugte Vorlage. Bei Abweichungen nicht automatisch überschreiben. CasaOS verwendet beim Entfernen Compose Down mit Volumes und Images, daher externe Volumes ohne Projektlabel und `--no-remove-config`. `restore` behält Version und Zugriffsmodus bei. Option 3 verlangt gestoppte lokale Ziele mit übereinstimmenden Inventar-, Container- und Volume-Identitäten. Externe Speicher und Agenten bleiben außen vor.

Technische Referenz für alles rund um First-Time-Setup, Installationsskript, Setup-Wege, Host-Filter,
Fehlerbehandlung und die Relay-/VPN-Container. Für Nutzer gedacht ist `README.md`; hier stehen
Datenmodell, Invarianten, Endpunkte, Fallstricke und Testrezepte, damit man Fehler sofort einordnen kann.

## 1. Dateien und Zuständigkeiten

| Datei | Aufgabe |
|---|---|
| `packages/setup/index.ts` | **Reine Logik, ohne Node-Importe (läuft im Browser-Bundle!)** – Wege-Katalog (`SETUP_PATHS`, 8 Wege, Gruppen `main`/`more`), Zugriffsarten (`ACCESS_MODES`), Helpers (`isVpsPath`, `usesExternalServer`, `needsLocalDocker`, `isLocalPanelPath`, `isMorePath`, `setupPathInfo`), `classifyIpv4` (CGNAT `100.64.0.0/10`), `recommendPath`, Host-Helfer (`splitHost`, `normalizeHost`, `hostVariants`, `hostnameOfHostHeader`, `allowedHosts`, `isAllowedHost`), `panelUrls`, `setupFileContent`, `evaluateChecks` (sortiert Checks in `missing` / `recommended` / `ready` + `info`, `blocker`). |
| `apps/panel/api/server.ts` | Setup-Code, Konto/Sitzungen/Anmeldeschutz/2FA (`/api/account*`, `/api/login`, `/api/login/2fa`), `/api/setup*`, `/api/relay/*`, `/api/vpn/*`, `/api/system/fix`, Host-/Origin-Hook, Error-Handler, Vault- und Docker-Anbindung. Suchmarken: `// ---------- Admin-Konto, Sitzungen, Anmeldeschutz und Zwei-Faktor`, `// ---------- Kontosicherheit`, `// ---------- Ersteinrichtung`, `// ---------- Relay-Host (playit.gg)`. |
| `packages/auth/totp.ts` | RFC-6238-TOTP/HOTP, Base32, Wiederherstellungscodes (Erzeugung, Normalisierung, SHA-256-Hash), `otpauth://`-Link; nur Server/Tests (node:crypto). |
| `packages/auth/throttle.ts` | Reine Anmelde-Bremse: Fehlversuche im 15-Minuten-Fenster je Schlüssel, Sperrstufen 30 s…900 s, Aufräumen nach 24 h. |
| `apps/panel/web/account.tsx` | `LoginCard` (Passwort, danach optional Zwei-Faktor-Code) und `AccountSecurity` (Passwort ändern, 2FA einrichten/aktivieren/deaktivieren/Wiederherstellungscodes, Sitzungsliste) im Reiter „System“. |
| `apps/panel/web/setup-wizard.tsx` | `SetupWizard` (4 Schritte), `SystemPage` (Reiter „System“), `PathPicker` (3 Hauptboxen + „Weitere Optionen anzeigen“), `AccessPicker`, `CheckReportView`, `ConsentDialog`, `VpnBox`, `RelayBox`, `ServerCommandBox`, `PortForwardBox`, `FleetNote`, `useDockerFix`/`DockerFixDialog`, `SetupIcon`. |
| `apps/panel/web/main.tsx` | Auth-Zustand `{setup,authenticated,onboarded}`; zeigt `SetupWizard` solange `!onboarded` (auch nach Login, falls Setup abgebrochen wurde); Reiter „System“ und „Patch Notes“; Startseite = Hero + `HomeDashboard` + Schnellzugriffe; `api()` formatziert Fehler mit `hint`/`fix`. |
| `apps/panel/web/dashboard.tsx` | `HomeDashboard`: großer Live-Block auf der Startseite (CPU, RAM, Netzwerk-Durchsatz, Server-Anzahl, Node-Kachel nur wenn `nodes !== null`), pollt `GET /api/overview` alle 4 s (überlappungsfrei, letzter Wert bleibt bei Einzel-Abruffehler stehen). |
| `packages/system/port-check.ts` | Reine Portprüf-Logik (auch im Browser nutzbar): `buildCandidatePorts(base, templatePorts)` (inkl. `hostOffset`, Bereich 1024–65535), `checkPorts({base,candidates,reserved,owner,unchanged,panelPort,isFree})`, Meldungen `freeMessage`/`conflictMessage`/`rangeMessage`. Basisport-Nummer eines anderen Servers blockiert auch bei anderem Protokoll; Offset-Ports nur bei gleichem Protokoll. |
| `apps/panel/web/port-check.tsx` | `usePortCheck` prüft auch Standardwerte ab vier Ziffern nach 500 ms. `PortList` zeigt mehrere Verbindungen mit je einem Status pro Port und Protokoll. |
| `packages/system/network-usage.ts` | `ContainerNetworkTracker` + `parseDockerSize`, `parseDockerNetIO`, `parseDockerStatsOutput`: liest `docker stats --no-stream --format '{{.Name}}|{{.NetIO}}'` (nur laufende Container), rechnet Raten aus zwei Proben (1-s-Cache, negative Deltas → 0, neue Container → `null`), sortiert nach Gesamtrate. |
| `packages/system/metrics.ts` | `HostMetrics` + `cpuSample`, `cpuPercent`, `parseProcNetDev`: CPU über Kernzeit-Delta (150 ms), RAM über `os.totalmem/freemem`, Netzwerkraten über `/proc/net/dev` (Linux) bzw. PowerShell `Get-NetAdapterStatistics` (Windows, 3 s Timeout), sonst `available:false`. `PANEL_SKIP_NETWORK_METRICS=1` schaltet die Netzwerkmessung ab (Tests). |
| `apps/panel/web/style.css` | Abschnitt „Ersteinrichtung …“ + „Weitere Setup-Wege, Bestätigungsdialoge …“. |
| `packages/secrets/vault.ts` | Verschlüsselte globale Secrets `playit-agent-secret`, `tailscale-auth-key` (AES-256-GCM, Scope `global`, in `globalKinds`). |
| `install.sh` / `deploy/install.sh` | Installation (Compose oder direkter Docker-Start), gibt Setup-Link aus; `deploy/install.sh` ist nur ein Wrapper. |
| `docker-compose.yml`, `deploy/Dockerfile` | `PANEL_BIND` (Default `127.0.0.1`), `PANEL_PUBLIC_BIND`, `PANEL_IN_CONTAINER=1`, Healthcheck. |
| `tests/setup.test.ts`, `tests/setup-api.test.ts` | Unit-Tests der reinen Logik; Integrationstests mit echtem Serverstart (Temp-Datenordner). |

## 2. Datenmodell (SQLite `panel.db`, Tabelle `settings`)

Schlüssel `setup` (`SetupProfile`):
```ts
{
  path: "local"|"vps-panel"|"cgnat"|"ipv4"|"server"|"vpn"|"relay"|"fleet",
  access: "local"|"lan"|"domain",
  publicHost?: string,     // normalisiert (host oder host:port), nie mit Schema/Pfad
  vpsHost?: string,        // VPS-/Server-Adresse (IP oder Hostname)
  details?: { vpnProvider?: "tailscale"|"zerotier", vpnAddress?: string /* IPv4 */ },
  completed: true, completedAt: ISO, migrated?: true
}
```
- Bestehende Installationen (Admin vorhanden, kein `setup`): beim Start wird `{path:"local",access:"local",completed:true,migrated:true}` gesetzt → nie durch den Assistenten unterbrochen.
- Secrets liegen **nicht** im Profil, sondern im Vault: `playit-agent-secret`, `tailscale-auth-key` (beide Scope `global`). API/Status liefern nur Booleans (`secretStored`, `relaySecretStored`, `keyStored`).
- Sitzungen (seit 0.47.0): `settings.sessions` ist eine Map `sha256(sid) → {id,created,expires,lastSeen,ip,userAgent}` (UUID `id` nur für die Verwaltung, 12 h, max. 50; `lastSeen` wird höchstens einmal pro Minute geschrieben). Die frühere Einzelsitzung `settings.session = {hash,expires}` wird beim ersten Zugriff automatisch übernommen. Cookie `sid`: `httpOnly`, `sameSite=strict`, `secure` bei HTTPS/X-Forwarded-Proto. Logout entfernt nur den Eintrag des Cookies; Passwortwechsel leert `sessions` und stellt der aktuellen Sitzung ein neues Cookie aus.
- Zwei-Faktor: `settings.twoFactor = {enabled,confirmedAt?,lastStep?,recovery:[{hash,usedAt?}]}`; der Base32-Schlüssel liegt verschlüsselt im Vault als `panel-totp` (Scope `global`, nicht in `/api/secrets` gelistet). `lastStep` verhindert die Wiederverwendung eines TOTP-Zeitschritts. Einrichtungs-Schlüssel (`pendingTotp`) und Login-Challenges (`loginChallenges`, 5 min, IP-gebunden, max. 5 Versuche) liegen nur im Speicher.
- Anmelde-Bremse: `settings.authThrottle` (Format aus `packages/auth/throttle.ts`). Schlüssel `ip:<clientIp>` und `account:admin`; 5 Fehlversuche in 15 min starten die nächste Sperrstufe (30/60/120/300/600/900 s), Erfolg löscht beide Schlüssel. Antwort 429 mit `Retry-After` und `retryAfterSeconds`. `/api/setup/account` nutzt nur den IP-Schlüssel.

### Setup-Code
- 16 Hex-Zeichen; TTL `PANEL_SETUP_CODE_TTL_MS` (Default 900000 ms). Nur aus der geschützten Datei lesen. Keine Codes in Logs. `POST /api/setup/code/check` prüft mit derselben IP-Bremse wie die Kontoerstellung.
- Datei `data/SETUP-CODE.txt` (0600): Zeilen `Spielhafen – Ersteinrichtung`, `Einrichtungscode: <code>`, `Link: http://<host>:<port>/#setup=<code>`, `Gültig: …`.
- Anlegen des Admins (`createAdmin`) löscht Code + Datei. `POST /api/setup/code/refresh` (public) geht **nur** ohne Admin und **nur** wenn abgelaufen; Antwort enthält **nie** den Code. UI zeigt danach Hinweis auf die Datei.
- `setupPending` kennzeichnet neue Konten in der Einrichtung. `/api/setup/draft` ist nur für Administratoren verfügbar und akzeptiert ausschließlich Schritt, Modus, Panelzugriff, Hostnamen und VPN-Optionen. Abschluss löscht beide Schlüssel in derselben Transaktion wie das Speichern von Profil und `networkChoices`. Altinstallationen ohne Marker behalten die bisherige Migration.
- Frontend liest `#setup=CODE` beim Laden, füllt das Feld vor und entfernt das Fragment per `history.replaceState`.

## 3. Wege-Matrix (8 Wege)

| id | Gruppe | Lokales Docker nötig? | Externer Server geprüft? | Pflicht-/Empfehlungs-Checks | Zusatz-UI | Stand |
|---|---|---|---|---|---|---|
| `local` | main | ja | nein | Docker, x86_64, Datenordner, RAM, Speicher; LAN-Bindung bei `access=lan`; Domain/HTTPS bei `access=domain` | Zugriffswahl | voll nutzbar |
| `vps-panel` | main | ja (Panel und Spiele zu Hause) | ja (`vpsHost`) | lokale Engine + VPS-Adresse (DNS); Domain für das HTTPS-Paket | VPS-Felder und Tunnelpakete | FRP-Tunnel und Caddy, öffentliche Abnahme offen |
| `cgnat` | main | ja (Panel und Spiele zu Hause) | ja | wie vps-panel, HTTPS optional | VPS-Felder und Spielportauswahl | FRP-Tunnel für TCP/UDP, öffentliche Abnahme offen |
| `ipv4` | more | ja | nein | lokale Engine + `publicIpv4` (Pflicht: öffentliche IPv4; CGNAT/private = Blocker) + Zugriff/Domain | Zugriffswahl, `PortForwardBox` (Router-Anleitung mit LAN-IP/Public-IP) | voll nutzbar als Anleitung/Prüfung; Router-Portfreigabe macht der Nutzer |
| `server` | more | **nein** | ja (`vpsHost` als „Server-Adresse“) | Server-Adresse (DNS), Domain/HTTPS empfohlen; Texte mit „Server“ | VPS-Felder + `ServerCommandBox` (`git clone … && ./install.sh --public-host …`) | Anleitung + Prüfung; Installation führt Nutzer per SSH auf dem Server aus |
| `vpn` | more | ja | nein | lokale Engine + `vpnAddress` (gültige IPv4, Pflicht); `tailscaleIp` nur als Hinweis | `VpnBox` (Tailscale-Container automatisch / ZeroTier-Anleitung), Adressfeld | Tailscale-Container real implementiert (Linux), ZeroTier manuell |
| `relay` | more | ja | nein | lokale Engine + `relaySecret` (empfohlen) + `relayAgent` (empfohlen, läuft?) | `RelayBox` (Secret speichern, Agent starten/stoppen, Logs, playit.gg-Anleitung) | playit.gg-Agent real implementiert (Linux, `--network host`) |
| `fleet` | more | **nein** | nein | keine Pflichtpunkte; `info` mit Tone `warn` | `FleetNote` | Monitoring über System → Nodes bei allen Profilen |

Regeln in `evaluateChecks`:
- `localEngine = needsLocalDocker(path)` → `docker`, `arch`, `data`, `memory`, `disk` nur dann.
- `localPanel = isLocalPanelPath(path)` (`local`,`ipv4`,`vpn`,`relay`) → `lanBind` (nur bei `access=lan`) und `publicHost`/`https` (nur bei `access=domain`) nur dann. `vps-panel`/`cgnat`/`server` prüfen Domain/HTTPS im externen Block; `fleet` gar nicht.
- `usesExternalServer` (`vps-panel`,`cgnat`,`server`) → Check `vps` (Titel „VPS …“ bzw. „Server …“), `domain`, `https`.
- `ipv4`: `publicIpv4` needed required; CGNAT → missing mit Hinweis auf CGNAT-Weg/Relay-Host.
- `vpn`: `vpnAddress` needed required; leer → Hinweis nutzt `tailscaleIp` falls erkannt; `classifyIpv4(address)==="invalid"` → „VPN-Adresse ungültig“.
- `relay`: kein Secret → `relaySecret` recommended warn; Secret da → `relaySecret` ready; Agent läuft → `relayAgent` ready, sonst recommended warn.
- `report.missing` = status `missing` (nur required), `recommended` = need recommended & status `warn`, `ready` = status `ok`, `blocker` = required missing.

Frontend-Zugriff (`effectiveAccess`): `local`/`ipv4` nutzen die gewählte Zugriffsart; alle anderen Wege: Domain falls `publicHost` gesetzt, sonst erkannter Zugriff (`detectedAccess`; `domain` wird zu `lan`, damit keine Pflicht-Domain entsteht).

## 4. Host-/Origin-Filter (Invarianten)

`allowedHostSet()` in `server.ts` ruft `allowedHosts({port, listenHost, configuredHost: PANEL_PUBLIC_HOST, lanIps, access, setupMode: !admin, publicHost, vpnAddress: details.vpnAddress})`.
- Erlaubt sind **Hostnamen** (nicht Ports): `isAllowedHost` entfernt den Port via `hostnameOfHostHeader` (IPv6 `[::1]` bleibt). Grund: Docker veröffentlicht oft anderen Port; Browser lassen `:80/:443` weg. **Nicht wieder auf Host:Port-Vergleich zurückbauen** (0.31.0-Bug).
- Loopback (`127.0.0.1`, `localhost`, `[::1]`) immer; `listenHost` falls konkret; `PANEL_PUBLIC_HOST`; gespeicherte Domain; gespeicherte `vpnAddress` immer; LAN-IPs nur bei `setupMode` (vor Admin) oder `access !== "local"`.
- POST/PUT/PATCH/DELETE brauchen `Origin` mit http/https und erlaubtem Host (sonst 403). 403/401-Antworten enthalten `hint` + `path`.
- Wichtig: `vpnAddress` wird erst nach `POST /api/setup/profile` erlaubt (Details). In der Wizard-Vorschau ergibt der Check schon die VPN-URL, der echte Zugriff klappt nach „Weiter“/Speichern.

## 5. Fehler-Modell (Punkt 2 der Nutzeranforderung)

Ziel: **jede** Fehlermeldung nennt Ursache, was zu tun ist (`hint`) und wenn möglich den konkreten Befehl/Befund (`fix`); Reparatur-Aktionen passieren nur nach ausdrücklicher Bestätigung mit kurzer Erklärung.

- Server: `userError(message, { hint?, fix? })` setzt `isUserError=true`. Error-Handler:
  - `isUserError` → `error = message` unverändert (auch klein geschrieben).
  - sonst bekannte Muster: Zod → „Eingaben unvollständig oder ungültig.“ (+ `detail` aus Issues), `Command failed` → „Docker-Befehl fehlgeschlagen.“, fetch/Timeout → „Anbieter nicht erreichbar.“, sonst Großbuchstaben-Kurzmeldung oder „Vorgang fehlgeschlagen.“
  - generische `hint`s falls keiner gesetzt: Zod → „Eingaben prüfen …“, Docker → „Systemcheck unter System …“, Anbieter → „Internetverbindung prüfen …“, sonst „Logs prüfen / Systemcheck“.
  - Antwort: `{error, hint?, fix?, detail?, method, path}`. Bestehende Skripte lesen nur `.error` → kompatibel.
- Direkte Antworten im Hook: 403 `{error:"Ungültige Herkunft – …", hint, path}`; 401 `{error:"Bitte erneut anmelden.", hint}`; 429 im Login „Zu viele Versuche – …“ + `hint`.
- Frontend `api()` baut die Anzeige: `error`, `\nSo geht’s: hint`, `\nLösung: fix`, `\nDetails: detail` (nur wenn detail ≠ error), `\nAnfrage: METHOD /api/… · HTTP n`.
- **Neue Meldung richtig anlegen:** im Server `throw userError("Kurz was falsch ist.", {hint:"Was der Mensch tun kann (konkret, mit Feld/Datei/Befehl).", fix:"optional exakter Befehl"})`; niemals Secrets in Text/Detail; `safeErrorDetail` maskiert `password|secret|token|…` und kürzt auf 4 Zeilen/500 Zeichen.
- **Reparatur-Aktionen mit Einwilligung** (immer `ConsentDialog` mit Titel, 1 Satz Intro, Stichpunkte „Was passiert“, Abbrechen/Bestätigen):
  - `POST /api/system/fix {action:"start-docker"}`: nur nativ (nicht im Container) – Windows: startet `Docker Desktop.exe` (Program Files / LocalAppData), Linux: `systemctl start docker`; wartet bis 30 s auf `docker version`. Im Container → 400 mit Hinweis auf Host-Start. UI-Button nur wenn `check.actions.startDocker` gesetzt (Server liefert Erklärung mit).
  - `POST /api/setup/code/refresh`: siehe §2 (Konto-Schritt, Dialog erklärt, dass neuer Code nicht im Browser erscheint).
  - Tailscale verbinden/trennen (`VpnBox`) und Relay-Agent starten/stoppen (`RelayBox`) mit eigenen Dialogen; Auth-Key/Secret werden **nie** in Prozessargumente gelegt: `docker run … -e SECRET_KEY` bzw. `-e TS_AUTHKEY` ohne Wert, Wert kommt über `execFile(..., {env})`.
  - Anleitungen statt Aktion: Router-Portfreigabe (`PortForwardBox`), Domain/DNS/HTTPS, Server-Installation (`ServerCommandBox`), ZeroTier (`VpnBox`), Node-Flotte (`FleetNote`).

## 6. Relay-Host (playit.gg) – Implementierung & Fallstricke

- Container `spielhafen-playit`, Image `ghcr.io/playit-cloud/playit-agent:latest`, Flags: `-d --name … --restart unless-stopped --network host -e SECRET_KEY <image>`.
- Endpunkte: `GET /api/relay/status` → `{dockerReachable, secretStored, container, running, logs, containerName, image}`; `POST /api/relay/start {secret?}` (speichert neues Secret im Vault, entfernt bestehenden Container falls neues Secret oder Status `restarting`, sonst `docker start`, sonst `docker run`); `POST /api/relay/stop`; `POST /api/setup/relay-secret {secret}`.
- Logs: `docker logs --tail 25`, `redactSecrets` entfernt Secret, `SECRET_KEY=…`, `tskey-…`, letzte 4000 Zeichen.
- **Live verifiziert mit Fake-Secret** (0.32.0): Image-Pull + Start ~8 s; Agent loggt `Secret error: Invalid secret passed via --secret…`, Container wechselt auf `restarting`; API antwortet 400 mit Hint + Logs im Status. Danach Testcontainer/-image entfernt.
- **Wichtig:** `restarting` wird beim erneuten Start als „neu erzeugen“ behandelt; UI zeigt „Relay-Agent startet neu – Secret und Logs prüfen“.
- Grenzen: Linux-Host nötig (`--network host`); Tunnel-Regeln (Port → Adresse) werden im playit.gg-Dashboard angelegt, nicht per API; Drittanbieter mit Free-Tarif/Limits. Gültiges Secret wurde nicht live getestet (kein Konto).

## 7. Privates VPN (Tailscale/ZeroTier)

- Tailscale-Container `spielhafen-tailscale`, Image `tailscale/tailscale:latest`, Volume `spielhafen-tailscale-state`, Flags: `--network host --cap-add NET_ADMIN --cap-add NET_RAW --device /dev/net/tun:/dev/net/tun -e TS_AUTHKEY -e TS_STATE_DIR=/var/lib/tailscale -e TS_HOSTNAME=spielhafen -v volume:/var/lib/tailscale`.
- Endpunkte: `GET /api/vpn/status` → `{dockerReachable, tailscale:{container,running,ip,keyStored,logs,containerName,image}, zerotier:{automatic:false}}`; `POST /api/vpn/tailscale/connect {authKey?}` (validierter Key `tskey-…` min. 8, Vault `tailscale-auth-key`; entfernt alten Container, startet neu, wartet bis 8×1,5 s auf `docker exec … tailscale ip -4`, sonst 400 mit Logs-Hinweis); `POST /api/vpn/tailscale/disconnect` (entfernt Container, Key bleibt).
- IP-Erkennung: zuerst `docker exec spielhafen-tailscale tailscale ip -4`, dann native Host-CLI `tailscale ip -4` (native Installationen); `firstIpv4`.
- **Nicht live getestet:** Containerstart mit echtem Key; auf Docker Desktop (Windows/macOS) fehlt `/dev/net/tun` → Docker-Fehler wird als verständlicher 400-Hint ausgegeben („Tailscale direkt auf dem Host installieren, Adresse manuell eintragen“). Auf Linux-Host mit `/dev/net/tun` vorgesehen.
- ZeroTier: kein Container-Automatismus; Anleitung (`zerotier-cli join <Netzwerk-ID>`, Mitglied freischalten) + manuelles Adressfeld (IPv4 validiert).

## 8. Installationsskript (`install.sh`)

- Ablauf: Argumente → `.env`-Defaults lesen → Linux/x86_64 prüfen → RAM/Speicher-Info → Docker ggf. installieren (nur Ubuntu/Debian apt, Rückfrage oder `--yes`, `get.docker.com`) → Daemon/Compose erkennen (Plugin ggf. nachinstallieren) → Socket-GID (`stat -c %g`, Fallback 999) → `--check` endet hier → Modus: `USE_PLAIN=1` bei Unraid oder fehlendem Compose, sonst Compose.
- Compose: `.env` erhält `DOCKER_GID`, `PANEL_PORT` (Default 3000), `PANEL_BIND` (Default 0.0.0.0; `--bind 127.0.0.1`), optional `PANEL_PUBLIC_HOST`; `up -d --build`.
- Plain (Unraid): `APP_DIR=$SPIELHAFEN_APP_DIR` bzw. `/mnt/user/appdata/spielhafen`; `docker build -t spielhafen-panel:local`; `docker run … --group-add $SOCKET_GID -p $BIND:$PORT:3000 -e PANEL_* -v data/keys/socket`; Unraid-Vorlage nach `$APP_DIR/spielhafen-unraid.xml` (+ Kopie in `templates-user`, falls vorhanden).
- Warten/Health: `panel_exec node -e "fetch('http://127.0.0.1:3000/api/auth')…"` (90 s). Setup-Erkennung: `panel_json /api/setup` (`"required":true`). Abgelaufen (`"expired":true`): `panel_restart`, erneut warten. Code: `node -e "require('fs').readFileSync('/data/SETUP-CODE.txt','utf8')"` → `sed -n 's/^Einrichtungscode: //p'`, Fallback `logs | sed`.
- Ausgabe: Links `http://<ip>:<port>/#setup=<code>` für 127.0.0.1 + `collect_ips` (filtert docker/br-/veth/virbr/tailscale-Schnittstellen), Code, Hinweis „./install.sh erneut ausführen“ bei Ablauf.
- Fallstricke: Docker Desktop auf Windows nutzt Socket `root:root` (GID 0) – Compose-Tests mit `DOCKER_GID=0` fahren, nicht 999. `PANEL_PUBLIC_BIND` muss in compose auf `${PANEL_BIND}` zeigen, sonst meldet der Check fälschlich „Panel lauscht nur lokal“. `bash -n` + `--check` mit simuliertem Linux/Docker sind möglich (Git Bash + Fake-bin), echter Host-Test steht aus.
- `--lan-firewall` nutzt `deploy/lan-firewall.sh`: Der Sprung in `SPIELHAFEN-LAN` steht vor dem abschließenden `RETURN` in der aktiven `DOCKER-USER`-Kette und beschränkt weitergeleitete IPv4-DNAT-Verbindungen. `--lan-firewall-persistent` installiert zusätzlich den Helfer und den systemd-Dienst `spielhafen-lan-firewall.service`. `PartOf=docker.service` und `After=docker.service` koppeln Neustart und Ausführungsreihenfolge. Der Test `bash tests/lan-firewall.test.sh` simuliert iptables; ein echter Start oder Neustart unter systemd steht aus.

### VPS-Tunnelpakete

- `GET /api/setup/vps-bundles` liefert Administratoren die gespeicherten VPS-Angaben, den lokalen Panel-Port und auswählbare Spielports. `POST` mit `{password,includePanel,ports}` validiert die aktuelle Zuordnung und erzeugt zwei TAR.GZ-Pakete als Base64. Token und TLS-Schlüssel werden bei jedem Export neu erzeugt und nicht in den Panel-Einstellungen gespeichert.
- `packages/setup/vps-tunnel.ts` bindet ausgewählte Spielports am VPS und trennt sie vom FRP-Kontroll-Port (7000/TCP). Der Panel-Zielport 7400 wird nur im Compose-Netz von Caddy angesprochen und nicht auf dem VPS veröffentlicht. Der Heim-Agent spricht die lokalen Host-Ports über `network_mode: host` an. Bei VPS-PANEL ist HTTPS Pflicht, bei CGNAT optional.
- Der Heim-Agent prüft das Tunnel-Zertifikat gegen die mitgelieferte Vertrauensdatei. Token und private Schlüsseldatei haben im TAR Modus 0600. Caddy verwaltet sein öffentliches HTTPS-Zertifikat getrennt davon. OpenSSL liegt im Panel-Image. Für den nativen Export kann ein alternativer OpenSSL-Pfad via `PANEL_OPENSSL` gesetzt werden.
- `node scripts/vps-tunnel-live.ts` verwendet ein isoliertes Docker-Netz und Caddys interne CA. Öffentliche ACME-Ausstellung, VPS-Firewall und Betrieb hinter einem echten CGNAT-Anschluss stehen separat zur Abnahme.

## 9. API-Überblick (neu seit 0.31/0.32; Auth = Cookie `sid`, außer public)

| Methode & Pfad | Auth | Body/Query | Antwort/Besonderheit |
|---|---|---|---|
| `GET /api/auth` | public | – | `{setup, authenticated, onboarded}`; bei einer delegierten Sitzung zusätzlich `member:{login,role}` |
| `GET /api/setup` | public | – | `{required, expired}` |
| `POST /api/setup/code/refresh` | public | `{}` | nur ohne Admin & abgelaufen; kein Code in Antwort |
| `POST /api/setup/account` | public | `{code,password≥12}` | setzt Cookie, `{ok,setup:false,authenticated:true,onboarded:false}`; 429 mit Hint |
| `POST /api/login` | public | `{username?,password≥12,code?}` | Ohne Benutzername oder mit `admin` gilt das Hauptkonto. Ohne 2FA folgt ein Sitzungs-Cookie; mit aktivem 2FA folgt `{ok:false,twoFactorRequired:true,challenge,expiresInSeconds}`. |
| `POST /api/login/2fa` | public | `{challenge,code}` | prüft TOTP-Code (6 Ziffern, Wiederholungsschutz) oder Wiederherstellungscode; `{ok:true,recoveryCodeUsed}` + Cookie; 400 bei ungültig/abgelaufen, 429 bei Sperre |
| `GET /api/account` | auth | – | `{passwordChangedAt,twoFactorEnabled,recoveryCodesRemaining,currentSessionId,sessions:[{id,created,expires,lastSeen,ip,userAgent,current}]}`; nur Daten des eigenen Kontos |
| `POST /api/account/password` | auth | `{currentPassword,newPassword≥12}` | prüft das aktuelle Passwort, widerruft die Sitzungen dieses Kontos und stellt für die aufrufende Sitzung ein neues Cookie aus |
| `POST /api/account/sessions/revoke` | auth | `{id}` | entfernt eine Sitzung; bei der eigenen wird das Cookie gelöscht (`currentRevoked:true`) |
| `POST /api/account/sessions/revoke-others` | auth | `{}` | entfernt alle Sitzungen außer der aktuellen; `{ok:true,removed}` |
| `POST /api/account/2fa/setup` | auth | `{password}` | verlangt das eigene Kontopasswort, liefert `{secret,formatted,otpauth,expiresInSeconds}` (noch nicht aktiv); Bestätigung an die ausstellende Sitzung gebunden |
| `POST /api/account/2fa/enable` | auth | `{code}` | bestätigt den ausstehenden Schlüssel, aktiviert 2FA, liefert einmalig `{ok:true,recoveryCodes:[10]}` |
| `POST /api/account/2fa/disable` | auth | `{password,code}` | verlangt das eigene Kontopasswort plus TOTP- oder Wiederherstellungscode. Entfernt die gespeicherten Faktoren des Kontos |
| `POST /api/account/2fa/recovery` | auth | `{password}` | verlangt das eigene Kontopasswort. Ersetzt die Wiederherstellungscodes des Kontos |
| `GET/POST /api/members` | Admin | POST `{action,adminPassword,…}` | Konten und zuweisbare Server lesen. `create`, `access`, `password` und `delete` verwalten die delegierten Konten |
| `GET /api/member/servers` | Lesen/Betrieb | – | Namensliste und aktueller Status der ausdrücklich zugewiesenen Server |
| `POST /api/member/servers/control` | Betrieb | `{id,action}` | `start`, `stop`, `restart` für einen zugewiesenen Server |
| `GET /api/setup/profile` | auth | – | `{profile, relaySecretStored, tailscaleKeyStored}` |
| `POST /api/setup/profile` | auth | `{path,access,publicHost?,vpsHost?,vpnProvider?,vpnAddress?}` | normalisiert/validiert; `details` gemergt; Domain bei `access=domain` Pflicht |
| `GET /api/setup/check` | auth | Query `path,access,publicHost,vpsHost,vpnProvider,vpnAddress` | CheckReport + `path,access,detectedAccess,publicHost,vpsHost,vpnProvider,vpnAddress,tailscaleIp,recommendedPath,urls,lanIps,currentHost,actions.startDocker?` |
| `POST /api/setup/relay-secret` | auth | `{secret}` | Vault `playit-agent-secret`; `{ok,secretStored}` |
| `GET /api/relay/status` | auth | – | RelayStatus inkl. redigierter Logs |
| `POST /api/relay/start` | auth | `{secret?}` | startet/erzeugt `spielhafen-playit`; 400 mit Hint wenn nicht aktiv |
| `POST /api/relay/stop` | auth | `{}` | stoppt Container, liefert Status |
| `GET /api/vpn/status` | auth | – | VpnStatus inkl. `tailscale.ip` (Container oder Host-CLI) |
| `POST /api/vpn/tailscale/connect` | auth | `{authKey?}` | Vault `tailscale-auth-key`; startet Container; `{ok,ip,…status}` |
| `POST /api/vpn/tailscale/disconnect` | auth | `{}` | entfernt Container, Key bleibt |
| `POST /api/system/fix` | auth | `{action:"start-docker"}` | nur nativ; `{ok,alreadyRunning?/message}` oder 400 mit Hint |
| `GET /api/overview` | auth | – | `{host:{cpu:{percent,cores,load1},memory:{totalBytes,usedBytes,freeBytes,percent},network:{available,rxBytesPerSec,txBytesPerSec},uptimeSeconds,platform}, servers:{total,online,stopped,unknown}, nodes:{count,online}|null, updatedAt}`; Host-Snapshot wird bei Alter > 2,5 s neu gemessen, Serverzahlen 2 s gecacht (`allManagedTargets()` + `managedRunningState`), `nodes` nur bei `setup.path==="fleet"` oder vorhandenem `settings.nodes` (sonst `null` → Kachel aus). |
| `GET /api/ports` | auth | – | Port-Übersicht (Momentaufnahme): `{at,panel:{port,bind,exposure},summary:{servers,ports,published,conflicts,warnings},servers:[{owner,kind,game,name,basePort,exposure,state,ports:[{port,protocol,container?,label?,listeners[],free?,conflict?}],warning?}]}`; Listener aus `docker port`, Frei-Prüfung bei gestoppten Servern, Warnungen bei Wildcard-Bindung trotz `local`, fehlenden Listenern oder unbekanntem Status |
| `POST /api/port-check` | auth | `{kind, owner?, port}` | `{ok,port,code:"free"|"unchanged"|"server_conflict"|"host_conflict"|"range",protocols,ports,message,conflict?}`; `kind` aus `MANAGED_KINDS`; Kandidatenports über `portCandidateDefs` (minecraft TCP, fivem TCP+UDP, openmp/enshrouded/cs2 UDP, terraria/venice/Direct/Steam aus Template-Ports inkl. `hostOffset`); `reserved` aus `allReservedPorts()` (alle gespeicherten Server inkl. Offset-Ports); `owner` ignoriert eigene Reservierungen und liefert bei gleichem Port `code:"unchanged"`; `panelPort` (TCP) wird als Panel-Konflikt gemeldet; sonst `portFree()` je Kandidat (Prozess/Container). Immer HTTP 200 bei logischem Ergebnis, 400 nur bei ungültigem Body/unbekanntem Server. |
| `GET /api/overview/network` | auth | – | `{at, host:{available,rxBytesPerSec,txBytesPerSec}, dockerReachable, first, containers:[{name,label,kind:"server"|"panel"|"vpn"|"relay"|"other",rxBytesPerSec:number|null,txBytesPerSec:number|null,rxBytes,txBytes}], error?}`; sammelt Host-Snapshot + `ContainerNetworkTracker.sample()`; Container werden über `allManagedTargets().server.container` zugeordnet (`networkContainerInfo`), Panel-Erkennung `spielhafen-panel`/`-panel-1$` (Minecraft-Container heißen `panel-<uuid>` und werden zuerst über die Target-Map erkannt!). Ohne Docker: `dockerReachable:false` + `error`-Hinweis, HTTP 200. |

## 9b. Startseite, Live-Übersicht und Patch Notes

**Backups ab 0.72:** Auf dem Spielhost unter System → Nodes einen gestoppten Server und die Aktion auswählen. `POST /api/nodes/link` mit `action:"backup"`, `password`, `server` und optional `backupId` für die Wiederherstellung. `server:null` widerruft. Eine Erlaubnis je Host, zehn Minuten, einmaliger Abruf über `POST /api/nodes/backup`. Die Backup-ID bleibt lokal. Beim Wechsel der SQL-Zuordnung erlischt die Erlaubnis. Minecraft mit SQL lokal wiederherstellen.

**Welttransfer:** Beide Hosts an derselben Zentrale koppeln. `POST /api/nodes/world` verlangt das lokale Hauptkonto, Passwort und Server-ID. Die Quelle überträgt die gestoppte Vanilla-/TShock-Welt an `POST /api/agent/world` (Agentenschlüssel im Authorization-Header). Nur eine Welt bis 64 MiB pro Zentrale im RAM, zehn Minuten. Den privaten Einmalcode inklusive SHA-256 am Ziel als `transfer` eingeben. Abruf verbraucht den Code. Das Ziel prüft Dateikopf und Prüfsumme, sichert den Server und ersetzt ausschließlich `worlds/World.wld`. Nur vertrauenswürdige Welten gleicher Spielversion verwenden. Reverse-Proxy muss den Upload erlauben. Test mit `NODE_WORLD_LIVE=1` und `NODE_TSHOCK_LIVE=1`, zusätzlicher Port 39191.

**Node-Tunnel:** `GET/POST /api/nodes/tunnel` am gekoppelten Host erzeugt zwei Compose-Pakete ausschließlich für ausgewählte Spielports der freigegebenen Server. Platz 1–16 verwendet TCP 7101–7116 und eigene Compose-Projektnamen. Jeder Host braucht einen eigenen Platz und freie Spielports auf dem VPS. Die Pakete laufen unabhängig vom Panel. Bei Portänderung, Entkopplung oder Löschung in beiden Paketverzeichnissen `docker compose down` ausführen und gegebenenfalls neu bereitstellen. Test: `NODE_TUNNEL_LIVE=1 node scripts/vps-tunnel-live.ts`.

**Dateifreigabe ab 0.71:** Das lokale Hauptkonto ruft per `POST /api/nodes/documents` geeignete Inhalte eines zugewiesenen, gestoppten Servers ab. `POST /api/nodes/link` mit `action:"document"` gibt eine Momentaufnahme für zehn Minuten frei, `close-document` beendet die Freigabe. Pfade und Feldnamen sind in `packages/system/node-file.ts` begrenzt. Die Zentrale sendet über `POST /api/nodes/edit` nur Host-ID, Server-ID, Freigabe-ID und Text. Die Freigabe gilt für höchstens einen Schreibversuch. Die Übertragung erfolgt im nächsten Statuszyklus. Dateitexte, Bearbeitungen und ursprünglicher Dateihash werden nicht in den Node-Metadaten gespeichert.

**Fernkonsole ab 0.70:** Lokal `POST /api/nodes/link` mit `action:"console"`, `password`, `server` (UUID oder `null` zum Widerruf) und `commands` (Boolean). Eine flüchtige Freigabe je Host für 15 Minuten, nur für bereits zugewiesene Server. `frame` wird vor dem Speichern der Node-Metadaten entfernt. Die Zentrale hält die letzte Ansicht bis zur nächsten Meldung, höchstens 45 Sekunden. Browser aktualisieren alle fünf Sekunden. `POST /api/nodes/console` akzeptiert ausschließlich die drei Aktionen aus `packages/system/node-console.ts`. Der lokale Host prüft Freigabe-ID, Server und erlaubte Aktion unmittelbar vor dem Senden erneut. Kein freier Konsolentext.

**Ferninstallation ab 0.69:** Kopplung mit leerer Serverliste ist zulässig. Lokal `POST /api/nodes/link` mit `action:"offer"`, Admin-Passwort und TCP-Port, zum Widerruf `port:null`. Die einmalige Erlaubnis liegt zehn Minuten im Arbeitsspeicher. Die Zentrale sendet `POST /api/nodes/provision` mit Host-ID und `plan:{grant,edition,name}`. Der lokale Host prüft die Freigabe erneut, verbraucht sie vor dem Installationsversuch und nutzt `terrariaAction` mit `exposure:"local"`. Die weitere Fernsteuerung wird nur bei erfolgreichem Start und weiterhin bestehender Kopplung aktiviert. Bei Verbindungsverlust oder abgelaufenem Auftrag (30 Minuten) zuerst lokal nachsehen. Live-Test: `NODE_TSHOCK_LIVE=1 node scripts/tshock-live.ts` mit freien Ports 39189, 39190 und 34377.

**Fernsteuerung ab 0.68:** In der Zentrale einen Code erzeugen, im lokalen Panel unter System → Nodes die HTTPS-Adresse der Zentrale und maximal 32 vorhandene Server auswählen. `GET/POST /api/nodes/link` nur für das Hauptkonto. Lokale Zuordnung in `settings.node-link`, Schlüssel im Tresor pro Verbindungs-ID. Alle sechs Sekunden ausgehender Bericht. `POST /api/nodes/control` akzeptiert in der Zentrale nur Start, Stopp oder Neustart für gemeldete Server. Ein Auftrag pro Host im Arbeitsspeicher, einmalige Zustellung mit Anfrage-ID, 30 Sekunden Wartefrist, 180 Sekunden bis zum unklaren Ergebnis. Bei Verbindungsverlust den Status prüfen. Lokal Freigabe beenden und zentral den Host entfernen. Ein zweiter Monitoring-Agent ist dafür unnötig.

- `GET /api/overview` liefert für `fleet` oder bei gekoppelten Hosts `nodes:{count,online}`. Nach 45 s ohne Meldung gilt ein Host als offline.
- `GET/POST /api/nodes` und `GET /api/nodes/agent` für das Hauptkonto. Eine Einladung gilt 10 Minuten im Speicher. `POST /api/agent/report` ohne Cookies mit erlaubtem Host und Origin prüft beim ersten Kontakt den Code, danach den Agentenschlüssel gegen den Hash in `settings.nodes`. Kein Docker-Zugriff. HTTPS-Profil für entfernte Hosts beibehalten.
- Host-Messung: `HostMetrics.sample()` läuft nicht dauerhaft im Hintergrund, sondern nur bei Bedarf (Aufruf von `/api/overview`, wenn Snapshot älter als 2,5 s). CPU braucht ~150 ms; Windows-Netzwerkzähler starten einmal PowerShell (`Get-NetAdapterStatistics`, Summe aller Adapter) – deshalb kann der erste Abruf auf Windows ~0,5–1 s dauern. Linux liest `/proc/net/dev` (Container: nur Panel-eth0; nativ: Host-Schnittstellen inkl. Bridges). macOS → `available:false` („n. v.“). Tests setzen `PANEL_SKIP_NETWORK_METRICS=1`.
- RAM/CPU sind `os`-Sicht (Host im Container), keine cgroup-Werte. Fortschrittsbalken sind native `<progress>`-Elemente (keine Inline-Styles wegen CSP).
- Patch Notes + Versionsbox (`start-info.tsx`) liegen im Reiter „Patch Notes“ (`page==="Patch Notes"` in `main.tsx`), nicht mehr auf der Startseite. `GET /api/changelog` bleibt unverändert.
- Netzwerk-Kachel → `NetworkDialog` in `dashboard.tsx`: pollt `/api/overview/network` alle 2 s solange offen (überlappungsfrei), zeigt „Host gesamt“ + Container-Liste (Farbpunkt je `kind`, Label + Container-Name, ↓/↑-Rate; `null` → „–“), Hinweise bei erster Messung/ohne Container/ohne Docker; Schließen per Button, ESC oder Backdrop-Klick. `docker stats --no-stream` listet nur laufende Container; `Host gesamt` kann Container-Traffic mitzählen. Kein Dauer-Timer.

## 9c. Automatische Portprüfung (Katalog & Meine Server)

- 0.38.1: `POST /api/port-check` akzeptiert optional `auto:true` für neue Server ohne `owner`. Bei Konflikt prüft die API in Einerschritten maximal 128 höhere Grundports mit allen Protokollen und Offsets. Bei Erfolg ist `port` der gewählte Wert. Bei Erschöpfung bleibt der ursprüngliche Konflikt erhalten. `usePortCheck` übernimmt den Vorschlag einmalig über `autoSelect`; manuelle Eingaben, bestehende Entwürfe und Einstellungen nutzen die normale Prüfung.

- Seit 0.38.0 gibt `inspectPorts` zusätzlich `definitions` aus der Vorlage und bei Belegung `conflicts[]` zurück. `conflict` bleibt der erste Treffer. Alle gültigen Kombinationen werden geprüft, auch nach einem Konflikt. Bei Bereichsfehlern wird die Gruppe vor den Bindungsversuchen abgelehnt. `unchanged` bezeichnet die gespeicherte Zuordnung, keinen neuen Bindungstest.
- `requirePorts` verwendet dieselbe Prüfung vor Erstellung und Portwechsel. Minecraft wählt automatisch über `portFor(allReservedPorts())`. Bei neuen Vorlagen `id`, `container`, `protocol`, `hostOffset` angeben, Zweck in `PortList` ergänzen und sicherstellen, dass der Adapter exakt dieselben Hostports veröffentlicht. Beispiel Satisfactory: 7777 TCP und UDP, 7778 TCP → intern 8888. Keine unabhängigen Portüberschreibungen.

- Eingebunden in: `direct-game.tsx` (Bedrock, Factorio, Windrose, CoD-Profile), `steam-game.tsx` (Keyless-Steam), `enshrouded.tsx` (CS2/Enshrouded), `fivem.tsx`, `openmp.tsx`, `terraria.tsx`, `venice.tsx`, `server.tsx` (Minecraft-Einstellungen, `kind:"minecraft"`, `owner:i.owner`) und `my-servers.tsx` (`ServerSettings`, `kind:item.kind`, `owner:item.owner`).
- Kein `portTouched` mehr: `enabled` ist nur an den Formularzustand gebunden (z. B. `!locked && !!status`, Minecraft/Meine-Server: erst wenn Reiter „Einstellungen“ offen ist). Vorbelegte Standardports werden dadurch nach 500 ms automatisch geprüft (Toast bei `free`/Konflikt); `code:"unchanged"` (aktueller Port in Einstellungen) setzt grünen Rahmen, aber **keinen** Toast.
- Portfeld: `className={`port-input${portCheck.className ? " "+portCheck.className : ""}`}`, `inputMode="numeric"`, `value={port||""}`, `aria-invalid`, `title`. `port-input` entfernt die nativen Number-Spinner per CSS (`appearance:textfield`, `::-webkit-inner/outer-spin-button{display:none}`); durch `value={port||""}` bleibt das Feld nach dem Leeren leer (State wird 0).
- Primäre Aktionen (Installieren/Fortfahren/Bedingungen prüfen/Lizenz prüfen) sind zusätzlich mit `disabled={… || portCheck.state!=="ok" || …}` gesperrt – auch während Debounce/Prüfung und bei leerem Feld. Minecraft-Einstellungen sperren „Speichern“/„Speichern und starten“ ebenso; „Meine Server“ sperrt „Port übernehmen“ über `portOk && port!==item.port`.
- Ablauf der Prüfung: `< 4 Ziffern` (Port < 1000, auch leeres Feld) → kein Aufruf, Zustand idle; 4–5 Ziffern außerhalb 1024–65535 → nach 500 ms lokale `range`-Meldung; sonst `POST /api/port-check` nach 500 ms Debounce. Veraltete Antworten werden über eine Sequenznummer verworfen; identische Toast-Texte werden nicht doppelt gezeigt. Der Server prüft beim eigentlichen Installieren/Übernehmen erneut (Momentaufnahme).
- Meldungen: „`<p>` ist frei (TCP).“ / „(TCP/UDP)“ / „`<basis>` ist frei – UDP 25200, UDP 25201 und TCP 25202 sind verfügbar.“ / „`<p>` ist der aktuelle Port dieses Servers (TCP).“ / „`<p>` ist nicht frei: Der Server „Name“ belegt Port `<p>` bereits.“ / „… Das Spielhafen-Panel selbst nutzt TCP `<p>`. “ / „… Ein anderes Programm oder ein Container belegt TCP `<p>` auf diesem Rechner.“
- Beim Ändern eines bestehenden Ports (Meine Server) ist der Button „Port übernehmen“ nur aktiv, wenn `portCheck.result.ok` und `port !== item.port`; die alte manuelle Aktion `my-servers {action:"port-check"}` bleibt im Backend bestehen, wird vom UI aber nicht mehr verwendet.

## 10. Tests & manuelle Prüfungen

- `npm run check`, `npm run templates`, `npm test` (Stand 0.47.0: **187 Tests**; Auth: `tests/auth.test.ts` (4 Unit-Tests: RFC-6238-Vektoren, Zeitfenster/Wiederholungsschutz, Wiederherstellungscodes, Anmelde-Bremse) und `tests/auth-api.test.ts` (1 Integrationstest mit echtem Serverstart: Konto, Sitzungswiderruf, Passwortwechsel + Cookie-Rotation, 2FA-Einrichtung, TOTP-/Wiederherstellungscode-Anmeldung, Wiederholungsschutz, Code-Neuerzeugung, Deaktivierung, Sperre über Neustart); Setup: 13 Unit + 3 API-Integrationstests, Metriken: 3 Tests in `tests/metrics.test.ts`, Container-Netzwerk: 2 Tests in `tests/network-usage.test.ts`, Portprüfung: 2 Tests in `tests/port-check.test.ts`, inkl. `/api/overview`-, `/api/overview/network`- und `/api/port-check`-Prüfungen in `tests/setup-api.test.ts`). `tests/setup-api.test.ts` nutzt `PANEL_SKIP_NET_CHECKS=1` (überspringt api.ipify.org, DNS/HTTPS-Checks; IP-Literale werden direkt aufgelöst) und `PANEL_SETUP_CODE_TTL_MS=2500` für den Refresh-Test. **Nie** `/api/relay/start` oder `/api/vpn/tailscale/connect` mit gültigem Secret in automatischen Tests aufrufen (würde Images pullen/Container starten).
- Temp-Panel für Browser/API (PowerShell):
  ```powershell
  $env:PANEL_DATA="…\temp\data"; $env:PANEL_KEY_FILE="…\temp\keys\panel.key"; $env:PANEL_PORT="31891"; $env:PANEL_HOST="127.0.0.1"
  Start-Process node -ArgumentList 'apps/panel/api/server.ts' -WorkingDirectory (Get-Location).Path -RedirectStandardOutput "$env:PANEL_DATA\..\panel.log" -RedirectStandardError "$env:PANEL_DATA\..\panel.err" -WindowStyle Hidden
  ```
  Code aus Log/`SETUP-CODE.txt`; Link `http://127.0.0.1:31891/#setup=<code>`. Danach Prozess über Port killen und Temp-Ordner löschen.
- Container-Test (Compose, isoliertes Projekt): `$env:PANEL_PORT=31895; $env:PANEL_BIND='127.0.0.1'; $env:DOCKER_GID='0'; docker compose -p spielhafen-setup-test up -d --build` → Code via `docker compose -p spielhafen-setup-test exec -T panel cat /data/SETUP-CODE.txt`; danach `docker compose -p spielhafen-setup-test down -v --rmi local`.
- Relay-Live-Test (mit Fake-Secret): Secret speichern → `/api/relay/start` → 400 „Relay-Agent ist nicht aktiv“ + Logs mit `Invalid secret`; aufräumen: `docker rm -f spielhafen-playit`, `docker rmi ghcr.io/playit-cloud/playit-agent:latest`.
- Git/Commit: Commit-Nachricht **BOM-frei** schreiben (`[System.IO.File]::WriteAllText(..., UTF8Encoding($false))`), sonst beginnt die Betreffzeile mit einem unsichtbaren BOM-Zeichen und verletzt das Commit-Schema.

## 11. Bekannte Lücken / nächste Etappen

1. **VPS-PANEL / CGNAT:** Docker-Pakete für Heimserver und öffentlichen Einstieg vorhanden. Abnahme mit eigenem VPS, DNS und CGNAT-Anschluss offen.
2. **Node-Flotte (`fleet`):** `GET /api/nodes/install` liefert dem Hauptkonto einen Linux-Installer für reines Monitoring. Er schreibt `~/.spielhafen-node/agent.mjs` und `compose.yaml`, koppelt interaktiv per HTTPS und startet den Dienst mit `restart: unless-stopped`. Kopplung im Volume `spielhafen-node_identity`; `docker compose down` erhält diese. Für die Spielserververwaltung das lokale Panel koppeln. Vollständige Migrationen inklusive Plugins und Datenbanken sind offen.
3. **Server-Weg:** nur Anleitung + Prüfung; kein SSH-Automatismus.
4. **IPv4-Weg:** Router-Portfreigabe/DynDNS nicht automatisiert (Router-Modelle zu verschieden); Anleitung + CGNAT-Blocker.
5. **Tailscale-Container:** nicht mit echtem Key live getestet; braucht Linux `/dev/net/tun`; ZeroTier manuell.
6. **playit.gg:** gültiges Secret/Tunnel-Regeln nicht live getestet (Dashboardarbeit); `--network host` Linux.
7. **install.sh:** nicht auf echtem Ubuntu/Unraid/CasaOS/Host ausgeführt (nur `bash -n`, `--check` simuliert, Compose-Pfad manuell im Container getestet).
8. **Live-Übersicht:** Keine Prozent-Auslastung der Internetleitung (nur Durchsatzraten); im Container erfasst das Netzwerk nur den Panel-Container; kein Live-Test mit laufenden Spielservern (Serverzahlen > 0) durchgeführt.
9. **Portprüfung:** Momentaufnahme (500 ms Debounce). Browser-Livetests mit Terraria und Satisfactory (inklusive belegtem Zusatzport). „Meine Server“ wurde nicht mit bestehendem Server durchgeklickt. Konflikte mit Servernamen sind per Unit-Test abgedeckt.
10. **Container-Netzwerkliste:** Nur laufende Container (`docker stats`); gestoppte Server fehlen. Label-Zuordnung zu Spielservern über `allManagedTargets()` ist nicht mit laufenden Spielservern live getestet (nur mit temporärem Test-Container für den `other`-Fall). `docker stats --no-stream` kann je nach Docker-Host 0,5–1,5 s dauern (deshalb 1-s-Cache und 2-s-Poll im Dialog).
11. **Kontosicherheit (0.64.0):** Das Hauptkonto behält den bisherigen Schlüssel `admin`. Delegierte Konten und ihre Sitzungen liegen separat unter `panelMembers` und `memberSessions`. Dadurch wird eine delegierte Sitzung bei einem Downgrade nicht als Admin-Sitzung erkannt. Der Request-Hook erlaubt delegierten Konten ausschließlich die fest zugeordneten Endpunkte. Rechteänderung, Passwortzurücksetzung und Kontolöschung widerrufen betroffene Sitzungen und Anmelde-Challenges. Zwei-Faktor ist pro Konto optional. Ein zweites Volladmin-Konto und die Abnahme über die produktive HTTPS-Domain stehen aus.
