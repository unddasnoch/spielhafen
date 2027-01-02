"""Use real private storage and simulated Docker/CasaOS discovery."""
import importlib.util
import json
import os
from pathlib import Path
import tempfile
from unittest.mock import patch
from io import StringIO

assert Path("/.dockerenv").exists() and not Path("/var/run/docker.sock").exists()
spec = importlib.util.spec_from_file_location("cli", "/src/deploy/spielhafen.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
os.umask(0o077)
with tempfile.TemporaryDirectory() as tmp:
    m.ROOT = Path(tmp)
    m.STATE = m.ROOT / "installation.json"
    m.DEFAULT_CASA_ROOT = m.CASA_ROOT = m.ROOT / "private"
    new = "a"*32
    old = dict(token="b"*32, id="c"*64, bind=True, compose="old",
               mode="lan", ip="192.168.10.109", image=m.REPO+"@sha256:"+"d"*64,
               volumes=list(map(str, m.casa_paths())))
    m.create_paths(old["token"])
    m.save(old)
    data, keys = m.casa_paths()
    for path in (data/"active.json", keys/"panel.crt", keys/"panel.key.pem"):
        path.write_text("original")
    with patch.object(m, "docker", return_value="existing"):
        try:
            m.reinstall("_fresh", new)
            raise AssertionError("existing panel must block reinstall")
        except SystemExit:
            assert list(m.ROOT.glob("saved-*")) == []
    with patch.object(m, "docker", return_value=""), patch.object(m, "launch") as launch:
        for cid in (old["id"], ""):
            m.save(dict(old, id=cid))
            m.reinstall("_resume", new)
            launch.assert_called_with(dict(old, id=cid))
        m.reinstall("_fresh", new)
        assert launch.call_count == 2
    saved = m.ROOT / ("saved-"+new+".json")
    assert saved.samefile(m.STATE)
    assert all(not list(p.iterdir()) for p in m.casa_paths())
    compose = "\n".join(f" - {path}:/{path.name}" for path in m.casa_paths())
    with patch.object(m.sys, "stdin", StringIO(compose)), patch.object(m, "panel", return_value={"Id":"e"*64}):
        m.register([new, old["image"], old["ip"], "lan", "yes", "e"*64])
    current = json.loads(m.STATE.read_text())
    assert current["token"] == new and current["separate"] and len(m.stores(current)) == 2
    assert json.loads(saved.read_text()) == dict(old,id="")
    assert (data/"active.json").read_text() == (keys/"panel.key.pem").read_text() == "original"
print("OK retained CLI state, CasaOS removal, fresh storage, registration, old keys, live-container refusal")
