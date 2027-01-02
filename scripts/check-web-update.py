"""Disposable request-file and release checks. No systemd, network or Docker changes."""
import importlib.util
import os
from pathlib import Path
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("cli", "/src/deploy/spielhafen.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert os.geteuid() == 0 and Path("/.dockerenv").exists()
release = "2.2.1 sha256:" + "a"*64
state = {"id": "b"*64, "compose": "image: old", "image": "old"}
label = "org.opencontainers.image.version"
calls = []


def rejected(fn):
    try:
        fn()
    except (OSError, SystemExit, ValueError):
        return
    raise AssertionError("request accepted")


with tempfile.TemporaryDirectory() as root:
    m.stores = lambda s: [{"Mountpoint": root}]
    m.panel = lambda s: {"State": {"Running": True}, "Config": {"Labels": {label: "2.2.0"}}}
    m.run = lambda *args: release
    m.inspect = lambda *args: {"Config": {"Labels": {label: "2.2.1"}}}
    m.docker = lambda *args: calls.append(args)
    m.launch = lambda s, applying: calls.append((s["compose"], applying))
    m.enable_web_updates = lambda s: None
    path = Path(root) / "update.request"
    path.symlink_to("/etc/hosts")
    rejected(lambda: m.web_update(state))
    path.unlink()
    for cid, line in [("bad", release), (state["id"], release+"x"), (state["id"], release)]:
        path.write_text(cid+"\n"+line)
        os.chown(path, 1000, 1000)
        if cid == "bad" or line != release:
            rejected(lambda: m.web_update(state))
            assert not calls
        else:
            m.web_update(state)
            m.web_update(state)
    image = m.REPO+"@"+release.split()[1]
    assert calls == [("pull", image), ("image: "+image, True)]
    with patch.object(m, "run", return_value=release.replace("2.2.1", "2.1.3")):
        rejected(lambda: m.update(dict(state, image="other"), m.run()))
print("OK simulated host: symlink, ownership, digest, one use, CasaOS apply selection, downgrade")
