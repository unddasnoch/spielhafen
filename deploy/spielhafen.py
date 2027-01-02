#!/usr/bin/python3 -I
"""Host CLI for a single installer-managed Spielhafen 2.x instance."""
import fcntl
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
import time

ROOT = Path("/var/lib/spielhafen-cli")
STATE = ROOT / "installation.json"
NAME = "spielhafen-preview"
APP = "spielhafen-v2"
CASA_ROOT = Path("/var/lib/spielhafen-casa")
DEFAULT_CASA_ROOT = CASA_ROOT
LABEL = "local.spielhafen.installation"
OWNER = "local.spielhafen.owner"
REPO = "ghcr.io/unddasnoch/spielhafen"
RELEASE = "https://github.com/unddasnoch/spielhafen/releases/latest/download/spielhafen-release.txt"
SOCKET = "/var/run/docker.sock"
HELP = "spielhafen status | start | stop | restart | update | web-updates | repair-casa | uninstall | restore"


def require(ok, message="Zuordnung unsicher / Ownership check failed"):
    if not ok:
        raise SystemExit(message)


def run(*args, timeout=180):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE,
                          text=True, timeout=timeout).stdout.strip()


def docker(*args):
    return run("docker", "--host", "unix://" + SOCKET, *args)


def inspect(kind, value):
    return json.loads(docker(kind, "inspect", value))[0]


def casa(*args):
    return run("casaos-cli", "app-management", *args)


def save(s):
    temp = ROOT / "pending.json"
    temp.write_text(json.dumps(s))
    temp.replace(STATE)


def volume(name, label, owner):
    v = inspect("volume", name)
    require(v["Name"] == name and v["Driver"] == "local" and not v.get("Options")
            and (v["Labels"] or {}).get(label) == owner)
    return v


def casa_paths():
    return [CASA_ROOT / name for name in ("data", "keys")]


def create_paths(token):
    require(re.fullmatch("[a-f0-9]{32}", token) and CASA_ROOT.parent.resolve() == CASA_ROOT.parent)
    CASA_ROOT.mkdir(mode=0o700)
    (CASA_ROOT / "installation").write_text(token)
    for path in casa_paths():
        path.mkdir(mode=0o700)
        os.chown(path, 1000, 1000)


def stores(s):
    if s.get("bind"):
        require(s["compose"] and CASA_ROOT.resolve() == CASA_ROOT and CASA_ROOT.stat().st_uid == 0
                and CASA_ROOT.stat().st_mode & 0o777 == 0o700
                and (CASA_ROOT / "installation").read_text() == s["token"])
        result = []
        for path in casa_paths():
            st = path.lstat()
            require(stat.S_ISDIR(st.st_mode) and not path.is_mount() and st.st_uid == st.st_gid == 1000
                    and st.st_mode & 0o777 == 0o700)
            result.append(dict(Name=str(path), Mountpoint=str(path), inode=st.st_ino, bind=True))
        return result
    return [volume(name, LABEL, s["token"]) for name in s["volumes"]]


def select_root(s):
    global CASA_ROOT
    require(re.fullmatch("[a-f0-9]{32}", s["token"]))
    CASA_ROOT = Path(str(DEFAULT_CASA_ROOT)+"-"+s["token"]) if s.get("separate") else DEFAULT_CASA_ROOT


def detached(s):
    require(not docker("ps", "-aq", "--filter", "name=^/"+NAME+"$")
            and not docker("ps", "-aq", "--filter", "label=com.docker.compose.project="+APP),
            "Panel noch vorhanden / Panel still present: spielhafen status")
    if s:
        require(not docker("ps", "-aq", "--filter", "label="+LABEL+"="+s["token"]))
        if s["id"]:
            require(re.fullmatch("[a-f0-9]{64}", s["id"]) and not docker("ps", "-aq", "--filter", "id="+s["id"]))
    if shutil.which("casaos-cli"):
        require(not any(row.split()[:1] == [APP] for row in casa("list", "apps").splitlines()),
                "CasaOS: Spielhafen noch registriert / App still registered")


def reinstall(action, token):
    require(re.fullmatch("[a-f0-9]{32}", token))
    require(not STATE.is_symlink())
    s = None
    if STATE.exists():
        require(STATE.is_file() and STATE.stat().st_uid == 0 and not STATE.stat().st_mode & 0o077)
        s = json.loads(STATE.read_text())
        select_root(s)
    detached(s)
    if action == "_resume":
        require(s is not None, "Keine gespeicherte Zuordnung / No saved registration")
        require(re.fullmatch(re.escape(REPO)+r"@sha256:[a-f0-9]{64}", s["image"]))
        volumes = stores(s)
        for v in volumes:
            exclusive(v, "")
        data, keys = (Path(v["Mountpoint"]) for v in volumes)
        for path in (data/"active.json", keys/"panel.crt", keys/"panel.key.pem"):
            require(path.is_file() and path.resolve() == path, "Daten oder Schlüssel fehlen / Incomplete stores")
        print("Wiederherstellen / Restore: https://"+s["ip"]+":3443", flush=True)
        if not docker("image", "ls", "-q", s["image"]):
            docker("pull", s["image"])
        launch(s)
        print("Panel bereit. Mit bisherigem Konto anmelden / Ready. Use your existing login.")
        return
    require(action == "_fresh")
    if s:
        backup = ROOT / ("saved-"+token+".json")
        require(not backup.exists())
        os.link(STATE, backup)
        print("Bisherige Zuordnung / Previous registration:", backup)
        print("Unverändert / Preserved:", *s["volumes"])
    select_root({"token":token, "separate":True})
    create_paths(token)


def app_hash():
    raw = casa("show", "local", APP, "--yaml")
    require(raw)
    return hashlib.sha256(raw.encode()).hexdigest()


def panel(s, register=False):
    c = inspect("container", NAME)
    cfg, host = c["Config"], c["HostConfig"]
    mounts = {m["Destination"]: (m["Type"], m.get("Name") or m["Source"]) for m in c["Mounts"]}
    sources = [("bind", str(path)) for path in casa_paths()] if s.get("bind") else [("volume", v) for v in s["volumes"]]
    require(c["Name"] == "/" + NAME and cfg["Labels"].get(LABEL) == s["token"]
            and cfg["Image"] == s["image"] and cfg["User"] == "1000:1000"
            and not host["Privileged"] and host["ReadonlyRootfs"] and not host["CapAdd"]
            and "ALL" in (host["CapDrop"] or []) and not host["Devices"]
            and any(opt in ("no-new-privileges", "no-new-privileges:true")
                    for opt in host["SecurityOpt"] or [])
            and host["PortBindings"] == {"3000/tcp": [{"HostIp": s["ip"], "HostPort": "3443"}]}
            and len(c["Mounts"]) == 3 and mounts == {"/data": sources[0], "/keys": sources[1],
                           SOCKET: ("bind", SOCKET)})
    if not register:
        require(c["Id"] == s["id"])
    if s["compose"]:
        require(cfg["Labels"].get("com.docker.compose.project") == APP
                and docker("ps", "-aq", "--no-trunc", "--filter",
                           "label=com.docker.compose.project=" + APP) == c["Id"])
        current = app_hash()
        if register:
            s["app_hash"] = current
        else:
            require(current == s["app_hash"], "CasaOS-Konfiguration geändert / Configuration changed")
    return c


def register(args):
    require(len(args) == 6)
    token, image, ip, mode, kind, cid = args
    address = ipaddress.IPv4Address(ip)
    require(re.fullmatch("[a-f0-9]{32}", token) and kind in ("yes", "no")
            and re.fullmatch(REPO + "@sha256:[a-f0-9]{64}", image)
            and ((mode in ("local", "vps") and ip == "127.0.0.1") or
                 (mode == "lan" and address.is_private and not address.is_loopback)))
    base = APP if kind == "yes" else NAME
    s = dict(token=token, image=image, ip=ip, mode=mode, id=cid,
             volumes=[base + "_data", base + "_keys"],
             compose=sys.stdin.read() if kind == "yes" else "")
    require(bool(s["compose"]) == (kind == "yes"))
    if kind == "yes" and f"{DEFAULT_CASA_ROOT}-{token}/data:/data" in s["compose"]:
        s["separate"] = True
        select_root(s)
    if kind == "yes" and all(f"{path}:/{path.name}" in s["compose"] for path in casa_paths()):
        s["bind"] = True
        s["volumes"] = [str(path) for path in casa_paths()]
    if STATE.exists():
        backup = ROOT / ("saved-"+token+".json")
        require(s.get("separate") and s.get("bind") and backup.is_file() and backup.samefile(STATE))
    stores(s)
    require(panel(s, True)["Id"] == cid)
    save(s)


def confirm(text):
    repair = text == "REPAIR CASAOS"
    prompt = "Reparieren / Repair? [j/y/N]: " if repair else f"Bestätigen / Confirm [{text}]: "
    answer = input(prompt) if sys.stdin.isatty() else ""
    require(answer == text or (repair and answer.strip().lower() in ("j", "ja", "y", "yes")),
            "Abgebrochen / Cancelled")


def wait(check):
    for _ in range(90):
        if check():
            return
        time.sleep(1)
    raise SystemExit("Zeitüberschreitung / Timeout. Check Docker and CasaOS.")


def ready(s):
    def probe():
        try:
            url = "https://" + s["ip"] + ":3443"
            run("curl", "-qkfs", "--noproxy", "*", "--max-time", "2",
                url + "/api/v2/status", timeout=4)
            return True
        except subprocess.CalledProcessError:
            return False
    wait(probe)
    require(panel(s)["State"]["Running"])


def launch(s, applying=False):
    stores(s)
    ip, image = s["ip"], s["image"]
    if s["compose"]:
        args = ("apply", APP) if applying else ("install",)
        with tempfile.NamedTemporaryFile(mode="w", dir=ROOT, suffix=".yml") as f:
            f.write(s["compose"])
            f.flush()
            casa(*args, "-d", "-f", f.name)
            casa(*args, "-f", f.name)
        def started():
            ids = docker("ps", "-q", "--no-trunc", "--filter", "label="+LABEL+"="+s["token"])
            return (len(ids) == 64 and (not applying or ids != s["id"])
                    and inspect("container", ids)["Config"]["Image"] == image)
        wait(started)
    else:
        docker("run", "-d", "--name", NAME, "--restart", "unless-stopped",
               "--label", LABEL+"="+s["token"], "--user", "1000:1000",
               "--group-add", str(os.stat(SOCKET).st_gid), "--read-only", "--cap-drop", "ALL",
               "--security-opt", "no-new-privileges:true", "-p", ip+":3443:3000",
               "-e", "PANEL_PREVIEW=1", "-e", "PANEL_ORIGIN=https://"+ip+":3443",
               "-e", "PANEL_PUBLIC_HOST="+ip+":3443", "-e", "GAME_LAN_IP="+(ip if s["mode"] == "lan" else ""),
               "-v", s["volumes"][0]+":/data", "-v", s["volumes"][1]+":/keys",
               "--mount", "type=bind,src="+SOCKET+",dst="+SOCKET, image)
    s["id"] = panel(s, True)["Id"]
    save(s)
    ready(s)


def repair_casa(s):
    require(s["compose"] and not s.get("bind") and s["volumes"] == [APP+"_data", APP+"_keys"])
    original = panel(s)
    require(original["State"]["Running"] and not CASA_ROOT.exists()
            and original["Config"]["Labels"].get("org.opencontainers.image.version") == "2.1.3")
    old = stores(s)
    needed = 0
    for v in old:
        exclusive(v, s["id"])
        needed += int(run("du", "-skx", "--", v["Mountpoint"]).split()[0])*1024
    require(shutil.disk_usage(CASA_ROOT.parent).free > needed + 64*1024*1024, "Speicherplatz / Disk space")
    data, keys = (Path(v["Mountpoint"]) for v in old)
    for path in (data/"active.json", keys/"panel.crt", keys/"panel.key.pem"):
        require(path.is_file() and path.resolve() == path, "Daten und Schlüssel prüfen / Check data and keys")
    before, sep, after = s["compose"].partition("\nvolumes:\n")
    require(sep and "\nx-casaos:" in after and before.count(" - data:/data") == before.count(" - keys:/keys") == 1)
    for path in casa_paths():
        before = before.replace(f" - {path.name}:/{path.name}", f" - {path}:/{path.name}")
    next_state = dict(s, bind=True, volumes=list(map(str, casa_paths())),
                      compose=before+"\nx-casaos:"+after.split("\nx-casaos:", 1)[1])
    backup = ROOT / "before-casa-repair.json"
    require(not backup.exists())
    print("CasaOS: CLI aktualisieren, Panel kurz stoppen, Daten und Schlüssel kopieren. Originalvolumes bleiben erhalten.")
    print("Kopie / Copy:", needed//1024, "KiB →", CASA_ROOT)
    print("Stop panel briefly and copy data and keys. Original volumes are retained.")
    confirm("REPAIR CASAOS")
    panel(s)
    require(stores(s) == old)
    create_paths(s["token"])
    shutil.copyfile(STATE, backup)
    if Path(__file__) != Path("/usr/local/bin/spielhafen"):
        run("install", "-m", "0755", "--", __file__, "/usr/local/bin/spielhafen")
    docker("stop", s["id"])
    try:
        require(not panel(s)["State"]["Running"])
        for v, dest in zip(old, casa_paths()):
            exclusive(v, s["id"])
            src = Path(v["Mountpoint"])
            require(src.resolve() == src and src.is_dir())
            run("cp", "-a", "--one-file-system", "--", str(src)+"/.", str(dest), timeout=900)
            run("diff", "-qr", "--no-dereference", "--", str(src), str(dest), timeout=900)
        stores(next_state)
        launch(next_state, applying=True)
    except BaseException:
        print("Originale erhalten / Originals preserved:", backup, *s["volumes"], file=sys.stderr)
        if docker("ps", "-aq", "--no-trunc", "--filter", "name=^/"+NAME+"$") == s["id"]:
            docker("start", s["id"])
        raise
    print("CasaOS: HTTPS OK. Originale erhalten / Originals retained:", *s["volumes"])


def update(s, requested=None):
    release = run("curl", "-qfsSL", "--proto", "=https", "--max-time", "30", RELEASE)
    require(re.fullmatch(r"2\.\d+\.\d+ sha256:[0-9a-f]{64}", release))
    version, digest = release.split()
    image = REPO + "@" + digest
    print("Stable:", version)
    if image == s["image"]:
        return
    print("Daten und Schlüssel vorher getrennt sichern / Back up data and keys separately first.")
    if requested is None:
        confirm("UPDATE " + version)
    else:
        require(requested == release)
        current = panel(s)["Config"]["Labels"]["org.opencontainers.image.version"]
        require(re.fullmatch(r"2\.\d+\.\d+", current)
                and tuple(map(int, version.split("."))) > tuple(map(int, current.split("."))))
    docker("pull", image)
    require(inspect("image", image)["Config"]["Labels"]["org.opencontainers.image.version"] == version)
    panel(s)
    if not s["compose"]:
        docker("stop", s["id"])
        docker("rm", s["id"])
        s["id"] = ""
        save(s)
    s["compose"] = s["compose"].replace(s["image"], image)
    s["image"] = image
    launch(s, applying=True)


def update_units(root):
    require(root.resolve() == root and re.fullmatch(r"/[a-zA-Z0-9_./-]+", str(root)))
    unit = Path("/etc/systemd/system/spielhafen-update")
    files = {
        ".service": "[Service]\nType=oneshot\nExecStart=/usr/local/bin/spielhafen _web_update\nTimeoutStartSec=15min\n",
        ".path": f"[Path]\nPathChanged={root}/update.request\n[Install]\nWantedBy=multi-user.target\n",
    }
    return {unit.with_suffix(suffix): text for suffix, text in files.items()}


def enable_web_updates(s):
    root = Path(stores(s)[0]["Mountpoint"])
    for path, text in update_units(root).items():
        if path.exists():
            require(not path.is_symlink() and path.read_text() == text)
        else:
            with path.open("x") as f:
                f.write(text)
    run("systemctl", "daemon-reload")
    run("systemctl", "enable", "--now", "spielhafen-update.path")
    marker = root / "update.enabled"
    marker.unlink(missing_ok=True)
    with marker.open("x") as f:
        f.write(s["id"])
        os.fchmod(f.fileno(), 0o644)


def disable_web_updates(root):
    marker = root / "update.enabled"
    if not marker.is_file():
        return
    files = update_units(root)
    for path, text in files.items():
        require(not path.is_symlink() and path.read_text() == text)
    run("systemctl", "disable", "--now", "spielhafen-update.path")
    for path in files:
        path.unlink()
    run("systemctl", "daemon-reload")
    marker.unlink()


def web_update(s):
    root = Path(stores(s)[0]["Mountpoint"])
    path = root / "update.request"
    if not path.exists():
        return
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as f:
        st = os.fstat(f.fileno())
        require(stat.S_ISREG(st.st_mode) and st.st_uid == 1000 and st.st_nlink == 1
                and 0 <= time.time()-st.st_mtime < 120)
        raw = f.read(256).decode("ascii")
    path.unlink()
    cid, release = raw.split("\n")
    require(cid == s["id"] and panel(s)["State"]["Running"])
    update(s, release)
    enable_web_updates(s)


def games(data):
    # Read the stopped panel's local inventory; never infer ownership from a name alone.
    root = Path(data["Mountpoint"])
    active = root / "active.json"
    require(not active.is_symlink() and active.stat().st_size < 65536)
    generation = json.loads(active.read_text())["Directory"]
    require(re.fullmatch("generation-[0-9]+", generation))
    db = root / generation / "panel.db"
    wal = Path(str(db)+"-wal")
    require(db.resolve() == db and db.is_file() and not wal.is_symlink()
            and (not wal.exists() or wal.stat().st_size == 0),
            "Datenbank prüfen / Check stopped database and WAL")
    with sqlite3.connect(db.as_uri()+"?mode=ro&immutable=1", uri=True) as conn:
        conn.execute("PRAGMA trusted_schema=OFF")
        rows = conn.execute("""SELECT s.id,c.engine_id,v.volume FROM servers s
            LEFT JOIN containers c ON c.server_id=s.id AND c.host_id='local'
            LEFT JOIN storage v ON v.server_id=s.id AND v.host_id='local'
            WHERE s.host_id='local'""").fetchall()
    result = []
    for owner, cid, name in rows:
        require(re.fullmatch("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}", owner)
                and name == "spielhafen-"+owner and re.fullmatch("[0-9a-f]{64}", cid or ""))
        c = inspect("container", cid)
        require(c["Id"] == cid and c["Name"] == "/"+name and c["Config"]["Labels"].get(OWNER) == owner
                and c["Config"]["User"] == "1000:1000" and not c["HostConfig"]["Privileged"]
                and c["HostConfig"]["NetworkMode"] == "none" and c["HostConfig"]["ReadonlyRootfs"]
                and len(c["Mounts"]) == 1 and c["Mounts"][0].get("Name") == name
                and c["Mounts"][0]["Destination"] == "/game" and not c["State"]["Running"],
                "Spielserver zuerst stoppen und Zuordnung prüfen / Stop and verify game servers first")
        result.append((cid, volume(name, OWNER, owner)))
    return result


def exclusive(v, cid):
    if v.get("bind"):
        ids = docker("ps", "-aq", "--no-trunc").split()
        users = []
        for ident in ids:
            for mount in inspect("container", ident)["Mounts"]:
                if not mount.get("Source"):
                    continue
                path = Path(mount["Source"])
                target = Path(v["Name"])
                if path == target or path in target.parents or target in path.parents:
                    users.append(ident)
        require(users == ([cid] if cid else []), "Shared bind mount")
        return
    require(docker("ps", "-aq", "--no-trunc", "--filter", "volume="+v["Name"]) == cid,
            "Volume wird geteilt / Shared volume")


def uninstall(s):
    print("1  Panel entfernen, Daten behalten / Keep data (spielhafen restore)")
    print("2  Panel + Daten + Schlüssel löschen / Delete panel data and keys")
    print("3  Zusätzlich lokale Spielserver, Welten und interne Backups löschen / Delete local games too")
    print("Externe Sicherungen, fremde Hosts und Docker bleiben / External backups, remote hosts and Docker stay.")
    choice = input("0 = Abbrechen / Cancel: ")
    if choice not in ("1", "2", "3"):
        return
    cid = s["id"]
    volumes = stores(s)
    inventory = Path(volumes[0]["Mountpoint"]) / "games" / "panel.db"
    if choice != "1" and inventory.exists():
        require(not panel(s)["State"]["Running"] and inventory.resolve() == inventory and inventory.is_file(),
                "Zuerst / First: spielhafen stop")
        with sqlite3.connect(inventory.as_uri()+"?mode=ro", uri=True) as db:
            db.execute("PRAGMA trusted_schema=OFF")
            for value, in db.execute("SELECT v FROM settings"):
                require('"container":' not in value,
                        "Spielserver vorhanden / Game inventory present: use option 1")
    if choice == "3":
        require(not panel(s)["State"]["Running"], "Zuerst / First: spielhafen stop")
    targets = games(volumes[0]) if choice == "3" else []
    print("Entfernen / Remove:", NAME, cid, "CasaOS: "+APP if s["compose"] else "")
    for v in volumes:
        exclusive(v, cid)
    for game, v in targets:
        exclusive(v, game)
        print("Spielserver / Game:", game)
    if choice != "1":
        total = 0
        for v in volumes + [v for _, v in targets]:
            size = int(run("du", "-skx", "--", v["Mountpoint"]).split()[0])
            total += size
            print(v["Name"], size, "KiB")
        print(f"Gesamt / Total: ~{total/1024:.2f} MiB")
    else:
        print("Behalten / Keep:", *s["volumes"])
    confirm({"1": "REMOVE PANEL", "2": "DELETE DATA", "3": "DELETE ALL"}[choice])
    panel(s)
    require(stores(s) == volumes)
    if choice == "3":
        confirm("SPIELHAFEN")
        require(not panel(s)["State"]["Running"] and games(volumes[0]) == targets)
    for v in volumes:
        exclusive(v, cid)
    disable_web_updates(Path(volumes[0]["Mountpoint"]))
    if s["compose"]:
        casa("uninstall", APP, "--no-remove-config")
        wait(lambda: not docker("ps", "-aq", "--filter", "id="+cid)
             and not any(line.split()[:1] == [APP] for line in casa("list", "apps").splitlines()))
    else:
        docker("stop", cid)
        docker("rm", cid)
    s["id"] = ""
    save(s)
    require(stores(s) == volumes)
    if choice == "1":
        print("Neu installieren / Reinstall: spielhafen restore")
        return
    for game, v in targets:
        exclusive(v, game)
        docker("rm", game)
        require(inspect("volume", v["Name"]) == v)
        docker("volume", "rm", v["Name"])
    if s.get("bind"):
        require(stores(s) == volumes and shutil.rmtree.avoids_symlink_attacks)
        require(not any(line.split()[4].startswith(str(CASA_ROOT)+"/")
                        for line in Path("/proc/self/mountinfo").read_text().splitlines()))
        for path in casa_paths():
            shutil.rmtree(path)
        (CASA_ROOT / "installation").unlink()
        CASA_ROOT.rmdir()
    else:
        for v in volumes:
            require(inspect("volume", v["Name"]) == v)
            docker("volume", "rm", v["Name"])
    STATE.unlink()
    if not any(ROOT.iterdir()):
        ROOT.rmdir()
    Path(__file__).unlink()


def main():
    os.umask(0o077)
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd not in ("status", "start", "stop", "restart", "update", "uninstall", "restore", "_register", "web-updates", "_web_update", "repair-casa", "_casa_paths", "_resume", "_fresh"):
        print(HELP)
        return
    if os.geteuid():
        os.execv("/usr/bin/sudo", ["sudo", "--", "/usr/local/bin/spielhafen", *sys.argv[1:]])
    os.environ.clear()
    os.environ.update(PATH="/usr/sbin:/usr/bin:/sbin:/bin:/usr/local/bin", HOME="/root", LANG="C.UTF-8")
    ROOT.mkdir(mode=0o700, exist_ok=True)
    require(not ROOT.is_symlink() and ROOT.stat().st_uid == 0 and not ROOT.stat().st_mode & 0o077)
    lock = os.open(ROOT, os.O_RDONLY)
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    if cmd in ("_fresh", "_resume"):
        require(len(sys.argv) == 3)
        reinstall(cmd, sys.argv[2])
        return
    if cmd == "_casa_paths":
        require(not STATE.exists() and len(sys.argv) == 3)
        create_paths(sys.argv[2])
        return
    if cmd == "_register":
        register(sys.argv[2:])
        return
    require(len(sys.argv) == 2 and STATE.is_file(), HELP)
    s = json.loads(STATE.read_text())
    select_root(s)
    stores(s)
    print("Spielhafen", s["mode"], "https://"+s["ip"]+":3443")
    if not s["id"]:
        require(cmd == "restore", "Panel entfernt / Removed: spielhafen restore")
        if not docker("image", "ls", "-q", s["image"]):
            docker("pull", s["image"])
        launch(s)
        return
    c = panel(s)
    print(c["Config"]["Labels"]["org.opencontainers.image.version"], c["State"]["Status"])
    if cmd in ("start", "stop", "restart"):
        docker(cmd, s["id"])
        if cmd != "stop":
            ready(s)
    elif cmd == "update":
        enabled = (Path(stores(s)[0]["Mountpoint"]) / "update.enabled").is_file()
        update(s)
        if enabled:
            enable_web_updates(s)
    elif cmd == "web-updates":
        enable_web_updates(s)
    elif cmd == "repair-casa":
        repair_casa(s)
    elif cmd == "_web_update":
        web_update(s)
    elif cmd == "uninstall":
        require(sys.stdin.isatty(), "Terminal required")
        uninstall(s)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, sqlite3.Error, subprocess.SubprocessError, EOFError):
        sys.exit("Abbruch: Installation und Docker prüfen / Stopped: check installation and Docker.")
