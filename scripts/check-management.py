"""Disposable Linux CLI exercise. Run in an isolated test container with Docker."""
import importlib.util
import os
from pathlib import Path
import secrets
import sqlite3
import uuid
import sys
from unittest.mock import patch

assert os.getenv("SH_CLI_LAB") == "1" and Path("/.dockerenv").exists()
spec = importlib.util.spec_from_file_location("cli", "/src/deploy/spielhafen.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
token = secrets.token_hex(16)
upgrade = os.getenv("SH_UPGRADE_IMAGE")
m.NAME = "sh-cli-" + token
m.ROOT = Path("/tmp") / m.NAME
m.STATE = m.ROOT / "installation.json"
m.ROOT.mkdir(mode=0o700)
m.__file__ = str(m.ROOT.parent / (m.NAME+".py"))
Path(m.__file__).touch()
names = [m.NAME+"_data", m.NAME+"_keys"]
image = m.inspect("image", m.REPO+":2.1.2")["RepoDigests"][0]
s = dict(token=token, image=image, ip="127.0.0.1", mode="local", id="", volumes=names, compose="")
real_run = m.run


def run(*args, **kw):
    if args[0] == "curl" and args[-1].endswith("/api/v2/status"):
        address = m.docker("inspect", "-f", "{{.NetworkSettings.Networks.bridge.IPAddress}}", m.NAME)
        return real_run(*args[:-1], "--connect-to", f"127.0.0.1:3443:{address}:3000", args[-1], **kw)
    if args[0] == "du":
        return "123 fixture"
    return real_run(*args, **kw)


def command(action, *answers):
    with patch.object(sys, "argv", ["spielhafen", action]), patch.object(sys.stdin, "isatty", return_value=True), \
            patch("builtins.input", side_effect=answers), patch.object(m.fcntl,"flock"):
        m.main()


owner = str(uuid.uuid4())
game = "spielhafen-"+owner
try:
    m.run = run
    for name in names:
        m.docker("volume", "create", "--label", m.LABEL+"="+token, name)
    m.launch(s)
    m.STATE.unlink()
    m.register([token, image, s["ip"], "local", "no", s["id"]])
    command("status")
    command("uninstall", "0")
    for invalid in [dict(s, token="wrong"), dict(s, id="wrong")]:
        try:
            m.panel(invalid)
            raise AssertionError("foreign instance")
        except SystemExit:
            pass
    command("stop")
    command("start")
    command("restart")
    def fingerprint():
        return m.docker("inspect", "-f", "{{.Image}}", m.NAME), m.run(
            "sh", "-ec", 'docker cp "$1:/keys/panel.crt" - | tar xOf - | sha256sum', "sh", m.NAME)
    before = fingerprint()
    command("uninstall", "1", "REMOVE PANEL")
    command("restore")
    assert fingerprint() == before
    print("CLI: ownership, start, stop, restart, cancel, remove, restore and certificate OK")
    if upgrade:
        command("update", "UPDATE "+upgrade)
        after = fingerprint()
        assert after[0] != before[0] and after[1] == before[1]
        print("CLI: stable update preserved certificate")
    command("stop")
    m.docker("volume", "create", "--label", m.OWNER+"="+owner, "--label", m.LABEL+"="+token, game)
    game_id = m.docker("create", "--network", "none", "--read-only", "--user", "1000:1000",
                       "--name", game, "--label", m.OWNER+"="+owner, "--label", m.LABEL+"="+token,
                       "-v", game+":/game", image)
    root = Path("/tmp/inventory")
    (root/"generation-0").mkdir(parents=True)
    (root/"active.json").write_text('{"Directory":"generation-0"}')
    with sqlite3.connect(root/"generation-0"/"panel.db") as db:
        db.executescript("""CREATE TABLE servers(id,host_id); CREATE TABLE containers(server_id,host_id,engine_id);
                            CREATE TABLE storage(server_id,host_id,volume);""")
        db.execute("INSERT INTO servers VALUES(?,'local')",(owner,))
        db.execute("INSERT INTO containers VALUES(?,'local',?)",(owner,game_id))
        db.execute("INSERT INTO storage VALUES(?,'local',?)",(owner,game))
    find_games = m.games
    with patch.object(m, "games", side_effect=lambda _:find_games({"Mountpoint":str(root)})):
        try:
            command("uninstall","3","DELETE ALL","NO")
            raise AssertionError("missing second confirmation")
        except SystemExit:
            pass
        command("uninstall","3","DELETE ALL","SPIELHAFEN")
    assert not m.docker("volume","ls","-q","--filter","label="+m.LABEL+"="+token)
    print("CLI: synthetic inventory, second confirmation and scoped Docker removal OK")
finally:
    ids = m.docker("ps", "-aq", "--filter", "label="+m.LABEL+"="+token)
    for cid in ids.splitlines():
        m.docker("rm", "-f", cid)
    for name in names+[game]:
        if m.docker("volume", "ls", "-q", "--filter", "label="+m.LABEL+"="+token).splitlines().count(name):
            m.docker("volume", "rm", name)
