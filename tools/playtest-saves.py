"""Writes the saves Aaron can play from to docs/playtest/. Bring one in with Load game > Bring in a saved restaurant."""
import importlib, pathlib, subprocess, sys, tempfile
root = pathlib.Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
check = importlib.import_module('check-all')
with tempfile.NamedTemporaryFile('w', suffix='.js') as f:
    f.write(check.GAME + (root / 'tools/playtest-saves.js').read_text())
    f.flush()
    run = subprocess.run(['node', f.name], capture_output=True, text=True)
to = root / 'docs/playtest'
to.mkdir(exist_ok=True)
lines = [line[2:].split('\t', 2) for line in run.stdout.splitlines() if line.startswith('@@')]
if len(lines) != 4:
    sys.exit(run.stdout[:2000] + run.stderr[:2000])
for name, what, text in lines:
    (to / f'{name}.json').write_text('{"game":"The Pass","save":' + text + ',"evening":{}}')
    print(f'{name}.json  {len(text) / 1024:.0f} KB  {what}')
(to / 'README.md').write_text('# Saves to play from\n\nIn the game: **Load game > Bring in a saved restaurant**, and choose one of these. There are three save places, so bring in up to three at a time and delete one you have finished with.\n\n' + ''.join(f'- `{n}.json`: {w}\n' for n, w, _ in lines) + '\nMade by `python3 tools/playtest-saves.py`; nobody has played these days by hand.\n')
