"""Run from the repo with Python 3, .NET 10 and either Node or macOS jsc."""
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[1]
web = root / "web"
runtime = shutil.which("node") or "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
paths = re.findall(r'<script src="(core/[\w]+\.js)"></script>', (web/"pass.html").read_text(encoding="utf8"))
core = "\n".join((web/path).read_text(encoding="utf8") for path in paths)
fixture = (root/"docs/playtest/5-expansion.json").read_text(encoding="utf8")
probe = (here/"probe.js").read_text(encoding="utf8")
with tempfile.TemporaryDirectory() as folder:
    tmp = Path(folder)
    for name in ("Probe.csproj", "Program.cs"):
        shutil.copy(here/name, tmp)
    subprocess.run(["dotnet","build","--source",folder,"-p:UseSharedCompilation=false"], cwd=tmp, check=True)
    for plan in (False, True):
        script = core + "\nconst fixture=" + fixture + ", withFloor=" + json.dumps(plan) + ";\n" + probe
        (tmp/"service.js").write_text(script, encoding="utf8")
        data = subprocess.check_output([runtime,"service.js"], cwd=tmp)
        (tmp/"events.json").write_bytes(data)
        result = subprocess.check_output(["dotnet","bin/Debug/net10.0/Probe.dll","events.json"], cwd=tmp)
        stats = json.loads(result)
        print("Starter floor" if plan else "As opened", stats)
        if plan and stats["missing"]:
            raise RuntimeError("Seating events lost table IDs")
