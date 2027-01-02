"""Plays a dinner with our own rules inside Godot, and compares 30 days with Node to the last number.
   python3 tools/godot-bridge/run.py path/to/Godot      needs Godot 4.8 (.NET), .NET 10 and node. Works in a temporary folder."""
import json, os, platform, re, shutil, subprocess, sys, tempfile
from pathlib import Path

here = Path(__file__).resolve().parent; root = here.parents[1]
godot = Path(sys.argv[1]).resolve()
kit = next(p for b in (godot.parent, godot.parent.parent) for p in b.rglob("Godot.NET.Sdk*.nupkg")).parent
arm = platform.machine() in ("arm64", "aarch64")
host = {"Darwin": "osx-", "Windows": "win-", "Linux": "linux-"}[platform.system()] + ("arm64" if arm else "x64")
names = json.loads("[" + re.search(r"files:Object.freeze\(\[(.*?)\]", (root/"web/core/sim.js").read_text("utf8")).group(1) + "]")
core = re.sub(r'^"use strict";', "", "\n".join((root/f"web/core/{n}.js").read_text("utf8") for n in names), flags=re.M)
DAYS = "SIM.start({seed:11});for(let d=0;d<30;d++){G.interrupt=null;advance(1,false);}JSON.stringify(SIM.save())"
with tempfile.TemporaryDirectory() as folder:
    tmp = Path(folder)
    for f in ("Main.cs", "main.tscn", "project.godot", "Bridge.csproj"): shutil.copy(here/f, tmp)
    (tmp/"nuget.config").write_text(f'<configuration><packageSources><clear/><add key="godot" value="{kit}"/><add key="nuget" value="https://api.nuget.org/v3/index.json"/></packageSources></configuration>')
    (tmp/"core.js").write_text(core, "utf8"); (tmp/"node.js").write_text(core + "\nconsole.log((()=>{" + DAYS.replace("JSON", "return JSON") + "})())", "utf8")
    subprocess.run(["dotnet", "build", "-v", "q", "--nologo", f"-p:JsHost={host}"], cwd=tmp, check=True)
    want = json.loads(subprocess.check_output(["node", "node.js"], cwd=tmp))
    for js in ("v8", "jint"):
        env = dict(os.environ, JSHOST=js, CORE=str(tmp/"core.js"), OUT=str(tmp/"out.json"), FIXTURE=str(root/"docs/playtest/5-expansion.json"))
        subprocess.run([str(godot), "--headless", "--path", "."], cwd=tmp, env=env, check=True, timeout=180)
        print(js, "writes the same 30-day save as node:", json.loads((tmp/"out.json").read_text("utf8")) == want)
