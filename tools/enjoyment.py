#!/usr/bin/env python3
"""What the game is like to live through, over a range of lengths. A report to read, not a check.

    python3 -B tools/enjoyment.py [games] [years]        # 30 games of 2 years: about ten minutes

Prints the median of each measure, and the lowest and highest game, at every horizon reached.
"""
import importlib.util
import json
import pathlib
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from statistics import median

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("check_all", HERE / "check-all.py")
check_all = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_all)
SHOW = [("asked", "questions so far"), ("stops", "times skipping was stopped"), ("kinds", "kinds of event met"), ("gap", "days before one repeats"),
        ("idle", "days with nothing going on"), ("fresh", "new things since the last line"), ("longest", "longest wait for something new"), ("stories", "long stories answered"), ("steps", "career steps"),
        ("sites", "restaurants"), ("team", "staff"), ("left", "staff who left"), ("regulars", "regulars"), ("setbacks", "losing spells"), ("recovered", "recovered from"), ("worth", "worth, $")]


def play(first, count, years):
    with tempfile.NamedTemporaryFile("w", suffix=".js") as f:
        f.write(check_all.GAME + f"const FROM={first},SEEDS={count},YEARS={years};\n" + (HERE / "enjoyment.js").read_text())
        f.flush()
        out = subprocess.run(["node", f.name], capture_output=True, text=True)
    if out.returncode:
        sys.exit(out.stderr[-800:])
    return [json.loads(line) for line in out.stdout.splitlines() if line.startswith("{")]


def spread(values):
    return f"{median(values):,.0f} ({min(values):,.0f} to {max(values):,.0f})" if values else "-"


def main():
    games, years = int(sys.argv[1]) if len(sys.argv) > 1 else 30, int(sys.argv[2]) if len(sys.argv) > 2 else 2
    with ThreadPoolExecutor(3) as pool:
        runs = [r for part in pool.map(lambda i: play(i, 1, years), range(1, games + 1)) for r in part]
    shut = [r["shut"] for r in runs if r["shut"]]
    print(f"{games} games, {years} years. Closed for good: {len(shut)}" + (f", on days {sorted(shut)}" if shut else ""))
    for key, name in (("decision", "first question"), ("upgrade", "first upgrade"), ("profit", "first month in profit"), ("second", "second restaurant")):
        days = [r["first"][key] for r in runs if key in r["first"]]
        print(f"  {name}: day {spread(days)}, in {len(days)} of {games}")
    for d in sorted({row["d"] for r in runs for row in r["rows"]}):
        rows = [row for r in runs for row in r["rows"] if row["d"] == d]
        print(f"day {d}, {len(rows)} games")
        for key, name in SHOW:
            print(f"    {name}: {spread([row[key] for row in rows])}")


if __name__ == "__main__":
    main()
