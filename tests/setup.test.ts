import {test} from "node:test";
import assert from "node:assert/strict";
import {
  ACCESS_MODES, MAIN_SETUP_PATHS, MORE_SETUP_PATHS, SETUP_PATHS, allowedHosts, classifyIpv4, evaluateChecks, hostVariants, hostnameOfHostHeader,
  isAllowedHost, isLocalPanelPath, isMorePath, isVpsPath, needsLocalDocker, normalizeHost, panelUrls, recommendPath, setupFileContent,
  setupPathInfo, setupOutcome, splitHost, usesExternalServer,
} from "../packages/setup/index.ts";
import type {CheckInput} from "../packages/setup/index.ts";

const base: CheckInput = {
  path: "local", access: "local", platform: "linux", arch: "x64",
  docker: {reachable: true, version: "29.10.2"},
  totalMemoryMiB: 16384, freeDiskGiB: 120, dataWritable: true, dataDir: "/data", port: 3000,
  inContainer: true, listenHost: "0.0.0.0", publicBind: "0.0.0.0", lanIps: ["192.168.1.20"],
  publicIp: {ip: "203.0.113.10", kind: "public"}, tls: false,
};

test("Setup: drei Hauptwege, fünf weitere Optionen und Zugriffsarten", () => {
  assert.deepEqual(SETUP_PATHS.map(p => p.id), ["local", "vps-panel", "cgnat", "ipv4", "server", "vpn", "relay", "fleet"]);
  assert.deepEqual(MAIN_SETUP_PATHS.map(p => p.id), ["local", "vps-panel", "cgnat"]);
  assert.deepEqual(MORE_SETUP_PATHS.map(p => p.id), ["ipv4", "server", "vpn", "relay", "fleet"]);
  assert.ok(SETUP_PATHS.every(p => p.group === "main" || p.group === "more"));
  assert.equal(isMorePath("local"), false);
  assert.equal(isMorePath("relay"), true);
  assert.equal(setupPathInfo("vpn")?.title, "PRIVATES VPN");
  assert.match(setupPathInfo("relay")?.title ?? "", /RELAY-HOST \(PLAYIT\.GG\)/);
  assert.match(setupPathInfo("relay")?.highlight ?? "", /Drittanbieter/);
  assert.match(setupPathInfo("vpn")?.subtitle ?? "", /Tailscale \/ ZeroTier/);
  assert.match(setupPathInfo("fleet")?.highlight ?? "", /freigegebene/);
  assert.match(setupPathInfo("ipv4")?.title ?? "", /EIGENE IPv4/);
  assert.match(setupPathInfo("server")?.title ?? "", /ALLES AUF DEM SERVER/);
  assert.equal(usesExternalServer("server"), true);
  assert.equal(usesExternalServer("vps-panel"), true);
  assert.equal(usesExternalServer("local"), false);
  assert.equal(needsLocalDocker("server"), false);
  assert.equal(needsLocalDocker("fleet"), false);
  assert.equal(needsLocalDocker("relay"), true);
  assert.equal(isLocalPanelPath("vpn"), true);
  assert.equal(isLocalPanelPath("server"), false);
  assert.deepEqual(ACCESS_MODES.map(m => m.id), ["local", "lan", "domain"]);
  const [local, vpsPanel, cgnat] = SETUP_PATHS;
  assert.match(local.title, /LOKAL/);
  assert.match(vpsPanel.subtitle, /Panel im Internet/);
  assert.match(vpsPanel.subtitle, /Spiele zu Hause/);
  assert.match(cgnat.title, /CGNAT/);
  assert.match(cgnat.title, /LTE \/ 5G/);
  assert.match(cgnat.subtitle, /keine Ports freigeben/);
  assert.match(cgnat.subtitle, /VPS\/Cloud-Server/);
  assert.match(cgnat.forYou, /keine eigene IPv4/);
  assert.match(cgnat.highlight ?? "", /VPS als Türöffner/);
  for (const p of SETUP_PATHS) {
    assert.ok(p.title && p.subtitle && p.forYou && p.description, p.id);
    assert.ok(p.facts.length >= 3, p.id);
    assert.ok(["desktop", "server", "signal", "router", "stack", "lock", "broadcast", "network"].includes(p.icon), p.id);
  }
  assert.equal(isVpsPath("local"), false);
  assert.equal(isVpsPath("vps-panel"), true);
  assert.equal(isVpsPath("cgnat"), true);
});

test("Setup: IPv4-Klassifikation erkennt CGNAT (100.64.0.0/10) und private Bereiche", () => {
  for (const ip of ["100.64.0.1", "100.100.100.100", "100.127.255.254"]) assert.equal(classifyIpv4(ip), "cgnat", ip);
  for (const ip of ["100.63.255.255", "100.128.0.1", "8.8.8.8", "203.0.113.10", "172.32.0.1", "192.169.1.1"]) assert.equal(classifyIpv4(ip), "public", ip);
  for (const ip of ["10.0.0.1", "172.16.0.1", "172.31.255.254", "192.168.1.1", "127.0.0.1", "169.254.1.1", "0.0.0.0", "224.0.0.1"]) assert.equal(classifyIpv4(ip), "private", ip);
  for (const ip of ["256.1.1.1", "1.2.3", "abc", ""]) assert.equal(classifyIpv4(ip), "invalid", ip);
});

test("Setup: Wegsempfehlung aus der Anschlusserkennung", () => {
  assert.equal(recommendPath({ip: "100.70.1.2", kind: "cgnat"}), "cgnat");
  assert.equal(recommendPath({ip: "203.0.113.10", kind: "public"}), "local");
  assert.equal(recommendPath({ip: "192.168.1.5", kind: "private"}), "local");
  assert.equal(recommendPath({ip: null, kind: "unknown", error: "keine Antwort"}), null);
  assert.equal(recommendPath(null), null);
  assert.equal(recommendPath(undefined), null);
});

test("Setup: Hosts normalisieren und Varianten bilden", () => {
  assert.equal(normalizeHost("Panel.Example.DE."), "panel.example.de");
  assert.equal(normalizeHost("203.0.113.10"), "203.0.113.10");
  assert.equal(normalizeHost("203.0.113.10:8443"), "203.0.113.10:8443");
  assert.equal(normalizeHost("localhost:3000"), "localhost:3000");
  assert.equal(normalizeHost("vps-1.example.de:443"), "vps-1.example.de:443");
  for (const bad of ["https://panel.example.de", "panel.example.de/pfad", "user@host.de", "host mit leer", "host:0", "host:70000", "host:abc", "-bad.de", "a..b", ""]) {
    assert.equal(normalizeHost(bad), null, bad);
  }
  assert.deepEqual(splitHost("panel.example.de"), {hostname: "panel.example.de", port: undefined});
  assert.ok(hostVariants("panel.example.de").includes("panel.example.de"));
  assert.ok(hostVariants("panel.example.de").includes("panel.example.de:443"));
  assert.ok(hostVariants("panel.example.de").includes("panel.example.de:80"));
  assert.deepEqual(hostVariants("panel.example.de:8443").sort(), ["panel.example.de", "panel.example.de:8443"]);
  assert.deepEqual(hostVariants("kein host!"), []);
});

test("Setup: Host-Allowlist schützt je Zugriffsart und erlaubt LAN während der Einrichtung", () => {
  const common = {port: 3000, listenHost: "0.0.0.0", configuredHost: "", lanIps: ["192.168.1.20"]};
  const setup = allowedHosts({...common, access: "local", setupMode: true});
  assert.ok(isAllowedHost("127.0.0.1:3000", setup));
  assert.ok(isAllowedHost("localhost:3000", setup));
  assert.ok(isAllowedHost("192.168.1.20:3000", setup));
  assert.ok(!isAllowedHost("evil.example", setup));
  assert.ok(isAllowedHost("[::1]:3000", setup));

  const local = allowedHosts({...common, access: "local", setupMode: false, publicHost: "panel.example.de"});
  assert.ok(isAllowedHost("127.0.0.1:3000", local));
  assert.ok(!isAllowedHost("192.168.1.20:3000", local));
  assert.ok(isAllowedHost("panel.example.de", local));
  assert.ok(isAllowedHost("panel.example.de:443", local));

  const lan = allowedHosts({...common, access: "lan", setupMode: false});
  assert.ok(isAllowedHost("192.168.1.20:3000", lan));
  assert.ok(!isAllowedHost("evil.example", lan));

  const domain = allowedHosts({...common, access: "domain", setupMode: false, publicHost: "panel.example.de:8443"});
  assert.ok(isAllowedHost("panel.example.de:8443", domain));
  assert.ok(isAllowedHost("panel.example.de", domain));
  assert.ok(isAllowedHost("192.168.1.20:3000", domain));

  const configured = allowedHosts({...common, access: "local", setupMode: false, configuredHost: "panel.other.de"});
  assert.ok(isAllowedHost("panel.other.de", configured));
  assert.ok(!configured.has("0.0.0.0:3000"));

  // VPN-Adresse (Tailscale/ZeroTier) ist über das private Netz immer erlaubt, auch bei Zugriff „Nur dieser PC“.
  const vpn = allowedHosts({...common, access: "local", setupMode: false, vpnAddress: "100.64.0.5"});
  assert.ok(isAllowedHost("100.64.0.5:3000", vpn));
  assert.ok(isAllowedHost("100.64.0.5", vpn));
  assert.ok(!isAllowedHost("100.64.0.6:3000", vpn));
  assert.ok(!isAllowedHost("100.64.0.5:3000", local));

  // Der Port im Host-/Origin-Header spielt keine Rolle (Docker veröffentlicht oft einen anderen Port, Browser lassen :80/:443 weg).
  assert.equal(hostnameOfHostHeader("127.0.0.1:31895"), "127.0.0.1");
  assert.equal(hostnameOfHostHeader("[::1]:31895"), "[::1]");
  assert.equal(hostnameOfHostHeader("Panel.Example.de:8443"), "panel.example.de");
  assert.ok(isAllowedHost("127.0.0.1:31895", local));
  assert.ok(isAllowedHost("localhost:8080", local));
  assert.ok(isAllowedHost("192.168.1.20:3100", lan));
  assert.ok(isAllowedHost("panel.example.de:8443", domain));
  assert.ok(isAllowedHost("[::1]:31895", local));
  assert.ok(!isAllowedHost("192.168.1.20:3100", local));
  assert.ok(!isAllowedHost("evil.example:3000", lan));
  assert.ok(!isAllowedHost("", local));
});

test("Setup: Systemcheck lokal – alles bereit", () => {
  const report = evaluateChecks(base);
  assert.equal(report.blocker, false);
  assert.deepEqual(report.missing, []);
  assert.deepEqual(report.recommended, []);
  const ready = report.ready.map(c => c.id).sort();
  assert.deepEqual(ready, ["arch", "data", "disk", "docker", "memory"]);
  assert.equal(report.info.find(i => i.id === "connection")?.tone, "ok");
  assert.match(report.info.find(i => i.id === "lan")?.detail ?? "", /192\.168\.1\.20:3000/);
  assert.equal(report.info.length, 3);
});

test("Setup: Systemcheck lokal – fehlende Pflichten, Empfehlungen und Hinweise", () => {
  const report = evaluateChecks({
    ...base, docker: {reachable: false, error: "Docker antwortet nicht."}, arch: "arm64", dataWritable: false,
    totalMemoryMiB: 4096, freeDiskGiB: 12,
  });
  assert.equal(report.blocker, true);
  assert.deepEqual(report.missing.map(c => c.id).sort(), ["arch", "data", "docker"]);
  assert.deepEqual(report.recommended.map(c => c.id).sort(), ["disk", "memory"]);
  assert.ok(report.missing.every(c => !!c.hint && c.hint.length > 20));
  assert.ok(report.recommended.every(c => !!c.hint));
  assert.match(report.missing.find(c => c.id === "docker")?.hint ?? "", /Docker-Socket/);
  const host = evaluateChecks({...base, inContainer: false, docker: {reachable: false}});
  assert.match(host.missing.find(c => c.id === "docker")?.hint ?? "", /Installationsskript/);
  assert.equal(evaluateChecks({...base, freeDiskGiB: null}).ready.some(c => c.id === "disk"), false);
});

test("Setup: LAN-Zugriff prüft die Bindung (nativ und Container)", () => {
  const native = evaluateChecks({...base, access: "lan", inContainer: false, listenHost: "127.0.0.1"});
  assert.equal(native.missing.some(c => c.id === "lanBind"), true);
  assert.equal(native.blocker, true);
  assert.equal(evaluateChecks({...base, access: "lan", inContainer: false, listenHost: "0.0.0.0"}).missing.some(c => c.id === "lanBind"), false);

  const published = evaluateChecks({...base, access: "lan", inContainer: true, publicBind: "127.0.0.1"});
  assert.equal(published.missing.some(c => c.id === "lanBind"), true);
  assert.match(published.missing.find(c => c.id === "lanBind")?.hint ?? "", /PANEL_BIND=0\.0\.0\.0/);
  const open = evaluateChecks({...base, access: "lan", inContainer: true, publicBind: "0.0.0.0"});
  assert.equal(open.missing.some(c => c.id === "lanBind"), false);
  assert.equal(open.ready.some(c => c.id === "lanBind"), true);
  // Ohne bekannte Veröffentlichung (z. B. manuelles docker run) wird LAN nicht fälschlich blockiert.
  assert.equal(evaluateChecks({...base, access: "lan", inContainer: true, publicBind: undefined}).missing.some(c => c.id === "lanBind"), false);
});

test("Setup: Domain-Zugriff verlangt Domain und empfiehlt HTTPS", () => {
  const missing = evaluateChecks({...base, access: "domain"});
  assert.equal(missing.missing.some(c => c.id === "publicHost"), true);
  assert.equal(missing.blocker, true);

  const noHttps = evaluateChecks({...base, access: "domain", publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: true, address: "203.0.113.10", https: false}});
  assert.equal(noHttps.missing.length, 0);
  assert.equal(noHttps.recommended.some(c => c.id === "https"), true);
  assert.match(noHttps.recommended.find(c => c.id === "https")?.hint ?? "", /Caddy/);

  const ok = evaluateChecks({...base, access: "domain", publicHost: "panel.example.de", tls: true});
  assert.equal(ok.recommended.some(c => c.id === "https"), false);
  assert.equal(ok.ready.some(c => c.id === "https"), true);

  const unresolved = evaluateChecks({...base, access: "domain", publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: false, https: false}});
  assert.match(unresolved.recommended.find(c => c.id === "https")?.title ?? "", /auflösbar/);
});

test("Setup: VPS-Wege verlangen VPS-Adresse und prüfen Domain/HTTPS", () => {
  for (const path of ["cgnat", "vps-panel"] as const) {
    const noVps = evaluateChecks({...base, path});
    assert.equal(noVps.missing.some(c => c.id === "vps"), true, path);
    assert.equal(noVps.recommended.some(c => c.id === "domain"), path==="vps-panel", path);
    assert.match(noVps.missing.find(c => c.id === "vps")?.hint ?? "", /Tunnelpakete/);

    const unreachable = evaluateChecks({...base, path, vpsHost: "vps.example.de", vpsCheck: {host: "vps.example.de", resolved: false}});
    assert.equal(unreachable.missing.some(c => c.id === "vps"), true, path);

    const ok = evaluateChecks({...base, path, vpsHost: "vps.example.de", vpsCheck: {host: "vps.example.de", resolved: true, address: "198.51.100.7"},
      publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: true, address: "198.51.100.7", https: true}});
    assert.equal(ok.missing.length, 0, path);
    assert.equal(ok.recommended.length, 0, path);
    assert.equal(ok.ready.some(c => c.id === "vps"), true, path);
    assert.equal(ok.ready.some(c => c.id === "https"), true, path);

    const pending = evaluateChecks({...base, path, vpsHost: "198.51.100.7", vpsCheck: {host: "198.51.100.7", resolved: true, address: "198.51.100.7"},
      publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: false, https: false}});
    assert.equal(pending.recommended.some(c => c.id === "https"), true, path);
    assert.match(pending.recommended.find(c => c.id === "https")?.title ?? "", /noch nicht auflösbar/);

    // Auch mit Zugriffsart „domain“ (Frontend bei VPS-Wegen mit Domain) darf HTTPS nur einmal geprüft werden.
    const domainAccess = evaluateChecks({...base, path, access: "domain", vpsHost: "198.51.100.7", vpsCheck: {host: "198.51.100.7", resolved: true, address: "198.51.100.7"},
      publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: false, https: false}});
    assert.equal(domainAccess.recommended.filter(c => c.id === "https").length, 1, path);
    assert.equal(domainAccess.recommended.length, 1, path);
    const domainAccessOk = evaluateChecks({...base, path, access: "domain", vpsHost: "198.51.100.7", vpsCheck: {host: "198.51.100.7", resolved: true, address: "198.51.100.7"},
      publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: true, address: "198.51.100.7", https: true}});
    assert.equal(domainAccessOk.recommended.length, 0, path);
    assert.equal(domainAccessOk.missing.length, 0, path);
  }
});

test("Setup: CGNAT-Erkennung erscheint als klarer Hinweis", () => {
  const report = evaluateChecks({...base, path: "cgnat", publicIp: {ip: "100.70.1.2", kind: "cgnat"}});
  const connection = report.info.find(i => i.id === "connection")!;
  assert.equal(connection.tone, "warn");
  assert.match(connection.title, /CGNAT/);
  assert.match(connection.detail, /keine eigene öffentliche IPv4/);
  assert.match(connection.detail, /VPS/);
  const unknown = evaluateChecks({...base, publicIp: {ip: null, kind: "unknown", error: "keine Antwort"}});
  assert.equal(unknown.info.find(i => i.id === "connection")?.tone, "neutral");
  assert.equal(evaluateChecks({...base, publicIp: null}).info.find(i => i.id === "connection")?.tone, "neutral");
});

test("Setup: Dateiinhalt und URLs", () => {
  const file = setupFileContent("ABCD1234", "http://127.0.0.1:3000/#setup=ABCD1234");
  assert.match(file, /^Spielhafen/m);
  assert.match(file, /^Einrichtungscode: ABCD1234$/m);
  assert.match(file, /^Link: http:\/\/127\.0\.0\.1:3000\/#setup=ABCD1234$/m);
  assert.match(file, /15 Minuten/);
  const dockerFile=setupFileContent("ABCD1234");
  assert.match(dockerFile,/PANEL_PUBLIC_HOST/);
  assert.match(dockerFile,/Einrichtungscode: ABCD1234/);
  assert.doesNotMatch(dockerFile,/https?:\/\//);

  assert.deepEqual(panelUrls({access: "local", port: 3000, lanIps: ["192.168.1.20"]}).map(u => u.url), ["http://127.0.0.1:3000"]);
  assert.deepEqual(panelUrls({access: "lan", port: 3000, lanIps: ["192.168.1.20"]}).map(u => u.url), ["http://127.0.0.1:3000", "http://192.168.1.20:3000"]);
  assert.deepEqual(panelUrls({access: "domain", port: 3000, lanIps: ["192.168.1.20"], publicHost: "panel.example.de"}).map(u => u.url),
    ["http://127.0.0.1:3000", "http://192.168.1.20:3000", "https://panel.example.de"]);
  const vpnUrls = panelUrls({access: "local", port: 3000, lanIps: [], vpnAddress: "100.64.0.5", vpnProvider: "tailscale"});
  assert.deepEqual(vpnUrls.map(u => u.url), ["http://127.0.0.1:3000", "http://100.64.0.5:3000"]);
  assert.equal(vpnUrls[1].label, "Über VPN (Tailscale)");
  assert.equal(panelUrls({access: "local", port: 3000, lanIps: [], vpnAddress: "10.147.20.5", vpnProvider: "zerotier"})[1].label, "Über VPN (ZeroTier)");
});

test("Setup: weitere Wege – eigene IPv4, Server, VPN, Relay-Host und Node-Flotte", () => {
  // Eigene IPv4: öffentliche IPv4 ist Pflicht, CGNAT blockiert den Weg.
  const ipv4Ok = evaluateChecks({...base, path: "ipv4"});
  assert.equal(ipv4Ok.ready.some(c => c.id === "publicIpv4"), true);
  assert.equal(ipv4Ok.blocker, false);
  const ipv4Cgnat = evaluateChecks({...base, path: "ipv4", publicIp: {ip: "100.70.1.2", kind: "cgnat"}});
  assert.equal(ipv4Cgnat.missing.some(c => c.id === "publicIpv4"), true);
  assert.equal(ipv4Cgnat.blocker, true);
  assert.match(ipv4Cgnat.missing.find(c => c.id === "publicIpv4")?.hint ?? "", /Relay-Host \(playit\.gg\)/);
  const ipv4Private = evaluateChecks({...base, path: "ipv4", publicIp: {ip: "192.168.1.5", kind: "private"}});
  assert.equal(ipv4Private.missing.some(c => c.id === "publicIpv4"), true);
  const ipv4Unknown = evaluateChecks({...base, path: "ipv4", publicIp: null});
  assert.equal(ipv4Unknown.recommended.some(c => c.id === "publicIpv4"), true);
  assert.equal(ipv4Unknown.blocker, false);

  // Alles auf dem Server: kein lokaler Docker nötig, Server-Adresse + Domain werden geprüft.
  const server = evaluateChecks({...base, path: "server", docker: {reachable: false}, vpsHost: "198.51.100.7", vpsCheck: {host: "198.51.100.7", resolved: true, address: "198.51.100.7"},
    publicHost: "panel.example.de", domainCheck: {host: "panel.example.de", resolved: true, address: "198.51.100.7", https: true}});
  assert.equal(server.missing.length, 0);
  assert.equal(server.recommended.length, 0);
  assert.equal(server.ready.some(c => c.id === "docker"), false);
  assert.equal(server.ready.some(c => c.id === "vps" && c.title === "Server-Adresse aufgelöst"), true);
  assert.equal(server.ready.some(c => c.id === "https" && /Server/.test(c.title)), true);
  const noServer = evaluateChecks({...base, path: "server"});
  assert.equal(noServer.missing.some(c => c.id === "vps" && c.title === "Server-Adresse fehlt"), true);
  assert.match(noServer.missing.find(c => c.id === "vps")?.hint ?? "", /\.\/install\.sh/);
  assert.equal(noServer.ready.some(c => c.id === "docker"), false);

  // Privates VPN: VPN-Adresse ist Pflicht.
  const vpnMissing = evaluateChecks({...base, path: "vpn"});
  assert.equal(vpnMissing.missing.some(c => c.id === "vpnAddress"), true);
  const vpnBad = evaluateChecks({...base, path: "vpn", vpnAddress: "keine-ip"});
  assert.equal(vpnBad.missing.some(c => c.id === "vpnAddress" && /ungültig/.test(c.title)), true);
  const vpnOk = evaluateChecks({...base, path: "vpn", vpnProvider: "tailscale", vpnAddress: "100.64.0.5"});
  assert.equal(vpnOk.missing.length, 0);
  assert.equal(vpnOk.ready.some(c => c.id === "vpnAddress" && /Tailscale/.test(c.detail)), true);
  const vpnHint = evaluateChecks({...base, path: "vpn", tailscaleIp: "100.64.0.9"});
  assert.match(vpnHint.missing.find(c => c.id === "vpnAddress")?.hint ?? "", /100\.64\.0\.9/);

  // Relay-Host (playit.gg): Secret und laufender Agent.
  const relayNone = evaluateChecks({...base, path: "relay"});
  assert.equal(relayNone.recommended.some(c => c.id === "relaySecret"), true);
  assert.match(relayNone.recommended.find(c => c.id === "relaySecret")?.hint ?? "", /playit\.gg/);
  const relayStored = evaluateChecks({...base, path: "relay", relaySecretStored: true, relayAgentRunning: false});
  assert.equal(relayStored.ready.some(c => c.id === "relaySecret"), true);
  assert.equal(relayStored.recommended.some(c => c.id === "relayAgent"), true);
  const relayRunning = evaluateChecks({...base, path: "relay", relaySecretStored: true, relayAgentRunning: true});
  assert.equal(relayRunning.recommended.length, 0);
  assert.equal(relayRunning.ready.some(c => c.id === "relayAgent"), true);

  // Node-Flotte: nur Info, keine Pflichtpunkte, ausdrücklich in Vorbereitung.
  const fleet = evaluateChecks({...base, path: "fleet", docker: {reachable: false}});
  assert.equal(fleet.missing.length, 0);
  assert.equal(fleet.recommended.length, 0);
  assert.deepEqual(fleet.ready.map(c=>c.id),["data"]);
  const fleetInfo = fleet.info.find(i => i.id === "fleet");
  assert.equal(fleetInfo?.tone, "warn");
  assert.match(fleetInfo?.detail ?? "", /Einmalcode/);
});
test("Abschluss trennt lokale Voraussetzungen, externe Wege und Fleet",()=>{
  assert.equal(setupOutcome("local",evaluateChecks(base)),"ready");
  assert.equal(setupOutcome("local",evaluateChecks({...base,engineOS:"windows"})),"blocked");
  assert.equal(setupOutcome("local",{...evaluateChecks(base),unverified:true}),"blocked");
  for(const path of ["vpn","relay","cgnat"] as const){
    assert.equal(setupOutcome(path,evaluateChecks({...base,path})),path==="relay"?"blocked":"local");
    assert.equal(setupOutcome(path,evaluateChecks({...base,path,docker:{reachable:false}})),"blocked");
  }
  const relay=evaluateChecks({...base,path:"relay",relaySecretStored:true,relayAgentRunning:true});
  assert.equal(setupOutcome("relay",evaluateChecks({...base,path:"relay",relaySecretStored:true,relayAgentRunning:false})),"blocked");
  assert.equal(setupOutcome("relay",relay),"relay");
  assert.ok(relay.ready.some(c=>c.id==="relayAgent"));
  assert.equal(setupOutcome("relay",{...relay,unverified:true}),"blocked");
  const fleet={...base,path:"fleet" as const,docker:{reachable:false},arch:"arm64"};
  assert.equal(setupOutcome("fleet",evaluateChecks(fleet)),"pair");
  assert.equal(setupOutcome("fleet",evaluateChecks({...fleet,fleetOnline:1})),"fleet");
  assert.equal(setupOutcome("fleet",evaluateChecks({...fleet,dataWritable:false})),"blocked");
});
