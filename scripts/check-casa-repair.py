"""Use real private directories and copies in an isolated container, with simulated CasaOS."""
from pathlib import Path
import os
import tempfile
import importlib.util

assert Path("/.dockerenv").exists() and not Path("/var/run/docker.sock").exists()
spec = importlib.util.spec_from_file_location("cli", "/src/deploy/spielhafen.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
token = "a"*32
with tempfile.TemporaryDirectory() as tmp:
    m.ROOT = Path(tmp)
    m.CASA_ROOT = m.ROOT / "private"
    m.STATE = m.ROOT / "installation.json"
    m.__file__ = "/usr/local/bin/spielhafen"
    s = dict(id="c"*64,token=token,volumes=["spielhafen-v2_data","spielhafen-v2_keys"],
             compose="""services:
  panel:
    volumes:
      - data:/data
      - keys:/keys
      - /var/run/docker.sock:/var/run/docker.sock
volumes:
  data:
    external: true
    name: spielhafen-v2_data
  keys:
    external: true
    name: spielhafen-v2_keys
x-casaos:
  main: panel
""")
    m.save(s)
    old = {}
    for name in s["volumes"]:
        path = m.ROOT / name
        path.mkdir(mode=0o700)
        os.chown(path,1000,1000)
        (path/"sample").write_bytes(os.urandom(16384))
        old[name] = dict(Name=name,Driver="local",Labels={m.LABEL:token},Mountpoint=str(path))
    (m.ROOT/s["volumes"][0]/"active.json").write_text("{}")
    for file in ("panel.crt","panel.key.pem"):
        (m.ROOT/s["volumes"][1]/file).write_text("fixture")
    running = [True]
    m.inspect = lambda kind,name: old[name]
    m.panel = lambda s: {"State":{"Running":running[0]},"Config":{"Labels":{"org.opencontainers.image.version":"2.1.3"}}}
    def docker(cmd,*args):
        if cmd=="ps":
            return s["id"]
        assert cmd in ("start","stop")
        running[0] = cmd=="start"
    m.docker = docker
    def launch(new,applying):
        assert applying and not running[0] and new["bind"]
        assert "\nvolumes:" not in new["compose"] and "x-casaos:" in new["compose"]
        for src, dest in zip(old.values(),m.stores(new)):
            path = Path(dest["Mountpoint"])
            assert f" - {path}:/{path.name}" in new["compose"]
            original = Path(src["Mountpoint"])/"sample"
            assert original.read_bytes()==(path/"sample").read_bytes()
            assert not original.samefile(path/"sample")
        running[0] = True
    m.launch = launch
    def abort(_):
        raise SystemExit
    m.confirm = abort
    try:
        m.repair_casa(s)
        raise AssertionError
    except SystemExit:
        assert running[0] and not m.CASA_ROOT.exists()
    m.confirm = lambda phrase: phrase=="REPAIR CASAOS" or abort(phrase)
    m.repair_casa(s)
    assert running[0] and m.STATE.read_bytes()==(m.ROOT/"before-casa-repair.json").read_bytes()
    print("OK copy, permissions, retained originals, cancellation; Docker and CasaOS simulated")
