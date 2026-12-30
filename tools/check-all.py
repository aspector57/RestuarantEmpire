#!/usr/bin/env python3
"""
Run every tools/*.js against the current browser build and report only what failed.

    python3 -B tools/check-all.py          # needs node; takes about ten minutes

A probe fails when it prints FAIL, "CHECKS FAILED", CONTRADICTIONS or THROW in capitals, raises an
error, or runs past 25 minutes. probe-price.js is a long sweep and is skipped; run it alone.
"""
import importlib.util
import pathlib
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed

sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parent.parent
SLOW = {"probe-price.js"}
FAILED = re.compile(r"\bFAIL\b|CHECK(S|\(S\))? FAILED|CONTRADICTIONS across|THROW")

spec = importlib.util.spec_from_file_location("headless", ROOT / "tools/headless.py")
headless = importlib.util.module_from_spec(spec)
spec.loader.exec_module(headless)
GAME = ("var print=(...a)=>process.stdout.write(a.join(' ')+'\\n');\n" + headless.DOM_STUB +
        headless.script_of(ROOT / "web/pass.html") + "\n")


def run(path, folder):
    bundle = pathlib.Path(folder) / path.name
    bundle.write_text(GAME + path.read_text())
    try:
        result = subprocess.run(["node", str(bundle)], capture_output=True, text=True, timeout=1500)
    except subprocess.TimeoutExpired:
        return path.name, ["TIMEOUT"]
    bad = [line.strip()[:110] for line in result.stdout.splitlines() if FAILED.search(line)]
    bad += [line[:110] for line in result.stderr.splitlines() if re.match(r"\w*Error", line)]
    if result.returncode and not bad:
        bad = [f"exit code {result.returncode}"]
    return path.name, bad


def main():
    paths = [p for p in sorted((ROOT / "tools").glob("*.js")) if p.name not in SLOW]
    failed = 0
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(8) as pool:
        for job in as_completed([pool.submit(run, p, folder) for p in paths]):
            name, bad = job.result()
            if bad:
                failed += 1
                print(name, bad[:4], flush=True)
    print(f"{len(paths)} probes, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
