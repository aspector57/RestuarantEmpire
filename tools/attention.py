#!/usr/bin/env python3
"""What the game asks of a player, and what it gives without asking. A report to read, not a check.

    python3 -B tools/attention.py [games] [days] [restaurants] [try]      # 12 games of 365 days with one: two minutes

With more than one restaurant the others open on day 181. The player watches one each night, in turn.
`try` is JSON, for playing it another way: see the top of attention.js.
"""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from statistics import median
import json
import pathlib
import subprocess
import sys
import tempfile
import importlib.util

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("check_all", HERE / "check-all.py")
check_all = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_all)
NAMES = [("problem", "operational problems"), ("decision", "decisions that need you"), ("chance", "optional chances"), ("celebration", "celebrations"), ("passive", "things to see or read")]
STAGES = ["days 1-14", "days 15-30", "days 31-60", "days 61-180", "days 181-365", "year 2", "year 3"]


def play(n, days, sites, other):
    with tempfile.NamedTemporaryFile("w", suffix=".js") as f:
        f.write(check_all.GAME + f"const FROM={n},SEEDS=1,DAYS={days},SITES_WANTED={sites},TRY={other};\n" + (HERE / "attention.js").read_text())
        f.flush()
        out = subprocess.run(["node", f.name], capture_output=True, text=True)
    if out.returncode:
        sys.exit(out.stderr[-900:])
    return [json.loads(line) for line in out.stdout.splitlines() if line.startswith("{")]


def main():
    games, days, sites = (int(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((1, 12), (2, 365), (3, 1)))
    other = sys.argv[4] if len(sys.argv) > 4 else "{}"
    with ThreadPoolExecutor(4) as pool:
        runs = [r for part in pool.map(lambda n: play(n, days, sites, other), range(1, games + 1)) for r in part]
    print(f"{games} games, {days} days, {sites} restaurant(s). Closed for good: {sum(1 for r in runs if r['shut'])}. Unsorted: {sorted({u for r in runs for u in r['unsorted']}) or 'none'}")
    print(f"Worth at the end, median ${median(r['worth'] for r in runs):,.0f}; standing {median(r['standing'] for r in runs):.0f}")
    if "--books" in sys.argv:
        lines = sorted({k for r in runs for k in r["by"]})
        print(f"Cash made, a game: {sum(sum(r['by'].values()) for r in runs) / games:,.0f}")
        print("  ".join(f"{k} {sum(r['by'].get(k, 0) for r in runs) / games:,.0f}" for k in lines))
    for s, name in enumerate(STAGES):
        rows = [row for r in runs for row in r["rows"] if row["stage"] == s]
        if not rows:
            continue
        n, met = len(rows), [m for row in rows for m in row["met"]]
        asks = [sum(m[2] for m in row["met"]) for row in rows]
        print(f"\n{name}: {sum(1 for a in asks if not a) / n:.0%} of days ask nothing; {sum(asks) / n:.2f} questions a day; "
              f"clock stopped on {sum(1 for row in rows if any(m[3] for m in row['met'])) / n:.0%} of days; "
              f"{sum(1 for row in rows if any(m[1] in ('celebration', 'passive') and not m[2] for m in row['met'])) / n:.0%} have a good moment that asks nothing")
        for k, label in NAMES:
            asked, free = (sum(1 for m in met if m[1] == k and m[2] == a) / n * 7 for a in (1, 0))
            print(f"    {label:26} {asked:5.2f} a week that ask   {free:5.2f} that do not")
        runs_of = []
        for r in runs:                                   # how long the busy stretches are
            run = 0
            for row in [x for x in r["rows"] if x["stage"] == s] + [{"met": []}]:
                if any(m[2] for m in row["met"]):
                    run += 1
                elif run:
                    runs_of.append(run)
                    run = 0
        print(f"    longest busy stretch {max(runs_of, default=0)} days, usually {sorted(runs_of)[len(runs_of) // 2] if runs_of else 0}; "
              f"two or more questions on {sum(1 for a in asks if a > 1) / n:.0%} of days; famous guests {sum(1 for m in met if m[0] == 'celebrity') / len(runs):.2f} a game")
        print("    most often:", ", ".join(f"{i} {c / n * 7:.2f}" for i, c in Counter(m[0] for m in met if m[2]).most_common(8)))


if __name__ == "__main__":
    main()
