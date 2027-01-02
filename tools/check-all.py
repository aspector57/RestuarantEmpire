#!/usr/bin/env python3
"""
Run every tools/*.js against the current browser build and report only what failed.

    python3 -B tools/check-all.py          # needs node; takes about ten minutes

A probe fails when it prints FAIL, "CHECKS FAILED", CONTRADICTIONS or THROW in capitals, raises an
error, or runs past 25 minutes. probe-price.js is a long sweep and is skipped; run it alone.
"""
import importlib.util
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parent.parent
SLOW = {"probe-price.js", "exploits.js", "make-examples.js", "careers.js", "enjoyment.js", "pacing.js", "attention.js", "playtest-saves.js"}       # reports to read, not checks
ROOM = ["room-test.js", "room-scene-test.js", "room-offline-test.js", "linked-test.js"]      # the 3D restaurant: each runs by itself, and the last builds web/Restaurant3D.html
BROWSER = ["market-test.js", "menu-test.js", "career-test.js", "month-test.js", "tour-test.js", "creators-test.js"]      # need a real browser and the built game: node tools/NAME, one at a time
PARTS = {"probe-conceptbar.js": 7, "probe-journey.js": 5, "probe-rival.js": 4, "probe-projects.js": 4, "probe-choices.js": 3, "probe-counsel.js": 4, "probe-careeryear.js": 3, "probe-edges.js": 3}      # split into jobs that run side by side; the probe reads PART
FAILED = re.compile(r"\bFAIL\b|CHECK(S|\(S\))? FAILED|CONTRADICTIONS across|THROW")

spec = importlib.util.spec_from_file_location("headless", ROOT / "tools/headless.py")
headless = importlib.util.module_from_spec(spec)
spec.loader.exec_module(headless)
GAME = ("var print=(...a)=>process.stdout.write(a.join(' ')+'\\n');\n" + headless.DOM_STUB +
        headless.script_of(ROOT / "web/pass.html") + "\n")


def run_room(name):
    began = time.time()
    result = subprocess.run(["node", str(ROOT / "tools" / name)], capture_output=True, text=True, cwd=ROOT, timeout=600)
    return name, ([(result.stderr or result.stdout).strip()[-300:]] if result.returncode else []), time.time() - began


def run(path, folder, part=None):
    name = path.name if part is None else f"{path.stem}-{part}.js"
    bundle = pathlib.Path(folder) / name
    bundle.write_text(GAME + (f"var PART = {part};\n" if part is not None else "") + path.read_text())
    began = time.time()
    try:
        result = subprocess.run(["node", str(bundle)], capture_output=True, text=True, timeout=1500)
    except subprocess.TimeoutExpired:
        return name, ["TIMEOUT"], time.time() - began
    bad = [line.strip()[:110] for line in result.stdout.splitlines() if FAILED.search(line)]
    bad += [line[:110] for line in result.stderr.splitlines() if re.match(r"\w*Error", line)]
    if result.returncode and not bad:
        bad = [f"exit code {result.returncode}"]
    return name, bad, time.time() - began


def main():
    paths = [p for p in sorted((ROOT / "tools").glob("[!.]*.js")) if p.name not in SLOW and p.name not in ROOM + BROWSER]
    failed, took = 0, []
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(max(2, os.cpu_count() or 4)) as pool:
        # The long ones first, so nothing is left running alone at the end.
        jobs = [pool.submit(run, p, folder, i) for p in paths for i in range(PARTS.get(p.name, 0))]
        jobs += [pool.submit(run, p, folder) for p in paths if p.name not in PARTS]
        jobs += [pool.submit(run_room, name) for name in ROOM]
        for job in as_completed(jobs):
            name, bad, seconds = job.result()
            took.append((round(seconds), name))
            if bad:
                failed += 1
                print(name, bad[:4], flush=True)
    print("slowest:", ", ".join(f"{n} {s}s" for s, n in sorted(took, reverse=True)[:8]))
    print(f"{len(paths) + len(ROOM)} probes, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
