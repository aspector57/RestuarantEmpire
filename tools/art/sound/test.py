#!/usr/bin/env python3
"""Run the real public SIM and a strict Web Audio contract double, on Node or macOS JSC.
No installed audio packages, no browser and no forked simulation rules.
Run: python3 tools/art/sound/test.py [repository-root]
"""
import pathlib, shutil, subprocess, sys, tempfile
root = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else pathlib.Path(__file__).resolve().parents[3]
import json
pack = json.loads((root/"web/room/sound/manifest.json").read_text())["groups"]
listed = [f for files in pack.values() for f in files]
on_disk = {f.name for f in (root/"web/room/sound").glob("*.mp3")}
assert len(listed) == len(set(listed)) and set(listed) == on_disk, set(listed) ^ on_disk
game = (root/"web/Restaurant3D.html").read_text()
for name in listed:
    assert f'"{name}": "' in game, name + " is not in the game file"
print(f"PASS: {len(listed)} recordings listed, on disk and in the game file")
core = "rules difficulty books rival guests shifts events scenes openings people career franchise projects firsts streets years advisor floor sim".split()
jsc = pathlib.Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc")
node = shutil.which("node")
runner = str(jsc) if jsc.exists() else node
if not runner: raise SystemExit("Node or the macOS JavaScriptCore CLI is required")
test = pathlib.Path(__file__).with_name("test.js").read_text()
stub, assertions = test.split("// TESTS BELOW",1)
prefix = "const print=(...x)=>console.log(...x);\n" if runner == node else ""
bundle = prefix + stub + "\n" + "\n".join((root/"web/core"/(n+".js")).read_text() for n in core) + "\n" + (root/"web/room/sound.js").read_text() + "\n" + assertions
with tempfile.TemporaryDirectory() as tmp:
    file = pathlib.Path(tmp)/"sound-test.js"
    file.write_text(bundle)
    result = subprocess.run([runner,str(file)],capture_output=True,text=True)
    print(result.stdout,end="")
    if "ALL SOUND CONTRACT CHECKS PASS" not in result.stdout:
        raise SystemExit(result.stderr or "Test did not finish")
