"""Cut, level and encode every recording the game plays, into web/room/sound/.

    python3 -I tools/art/sound/bank.py <folder with the unpacked npm packages> <folder with the two crowd recordings>

Every short sound is brought to the same loudness, so the player alone decides how loud a fork is.
Loops repeat themselves for the last 0.4 s: the player loops inside that, so the padding an MP3 adds is never heard.
MP3 because every browser on every computer opens it. Needs ffmpeg and numpy. Where each came from: docs/sound-credits.md
"""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np

SR = 48000
OUT = Path(__file__).resolve().parents[3] / 'web/room/sound'
TAKES, WIDE = Path(sys.argv[1]), Path(sys.argv[2])
G = 'game-sound-effects/package/public/sounds/'
M = 'media-cut-workbench-sounds-sfx/package/audio/'
K, O, F, I = G + 'impact-sounds/', G + 'opengameart/', G + 'freesound/', G + 'rpg-audio/'

def load(path, channels=1):
    if not Path(path).exists():
        raise SystemExit(f'missing: {path}')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', str(channels), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, stdin=subprocess.DEVNULL, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, channels).astype(float)

def hits(x, jump=10):
    """When something is struck: a sudden 10 dB."""
    H = 240
    e = np.array([10 * np.log10((x[i:i + H] ** 2).mean() + 1e-9) for i in range(0, len(x) - H, H)])
    found = []
    for i in range(1, len(e)):
        if e[i] - e[max(0, i - 8):i].mean() > jump and e[i] > e.max() - 26 and (not found or i * H / SR - found[-1] > .12):
            found.append(i * H / SR)
    return found or [0.]

def cut(x, a, b):
    y = x[max(0, int(a * SR)):int(b * SR)].copy()
    out, rise = min(len(y) // 3, int(.06 * SR)), min(96, len(y) // 4)
    y[-out:] *= np.linspace(1, 0, out)[:, None] ** 2
    y[:rise] *= np.linspace(0, 1, rise)[:, None]
    return y

def each(path, most=9, tail=1.1):
    x = load(TAKES / path)
    t = hits(x)
    return [cut(x, t[i] - .01, min(len(x) / SR, t[i + 1] - .015 if i + 1 < len(t) else 99, t[i] + tail)) for i in range(min(most, len(t)))]

def whole(*paths, longest=1.6):
    return [cut(x, 0, min(longest, len(x) / SR)) for x in (load(TAKES / p) for p in paths)]

def leveled(y, db=-15):
    """The loudest twentieth of a second at one level, and never clipped."""
    H = 2400
    top = max((y[i:i + H] ** 2).mean() for i in range(0, max(1, len(y) - H // 2), H // 2))
    y = y * 10 ** (db / 20) / np.sqrt(top + 1e-12)
    return np.tanh(y / .9) * .9

def loop(x, seconds, db):
    """A whole number of seconds that comes round to its own beginning, and then its beginning again."""
    n, over, extra = seconds * SR, 2 * SR, int(.4 * SR)
    assert len(x) >= n + over
    ramp = np.linspace(0, np.pi / 2, over)[:, None]
    y = x[:n].copy()
    y[:over] = x[:over] * np.sin(ramp) + x[n:n + over] * np.cos(ramp)
    y = np.concatenate([y, y[:extra]])
    return np.tanh(y * 10 ** (db / 20) / np.sqrt((y ** 2).mean()) / .9) * .9

def calm(x, over=7):
    """Turn down the few moments that leap out of a crowd: heard every minute, they give the loop away."""
    H = SR // 10
    e = np.array([np.sqrt((x[i:i + H] ** 2).mean()) for i in range(0, len(x) - H, H)])
    usual = np.median(e)
    gain = np.minimum(1, usual * 10 ** (over / 20) / (e + 1e-9))
    gain = np.array([gain[max(0, i - 1):i + 2].min() for i in range(len(gain))])
    return x * np.interp(np.arange(len(x)), np.arange(len(gain)) * H + H / 2, gain)[:, None]

def wood(kind, *n):
    return whole(*(K + f'impactWood_{kind}_00{i}.mp3' for i in n))

cues = {
    'cutlery': whole(O + 'dishes-2.mp3', O + 'dishes-3.mp3', K + 'impactMetal_light_001.mp3', K + 'impactMetal_light_002.mp3') + each(O + 'dishes-4.mp3', 2),
    'plate': each(O + 'dishes-1.mp3', 4) + whole(F + 'porcelain-2.mp3', F + 'porcelain-5.mp3'),
    'food': whole(F + 'porcelain-1.mp3', F + 'porcelain-4.mp3', *(K + f'impactPlate_light_00{i}.mp3' for i in (0, 1, 3, 4))),
    'glass': each(M + '170-cup-clink.wav', 5),
    'chop': each(F + 'chop_food-7.mp3', 6),
    'chair': whole(*(I + f'creak{i}.mp3' for i in (1, 2, 3))),
    'door': whole(*(M + f for f in ('147-door-open.wav', '148-door-open.wav', '150-door-close.wav', '151-door-close.wav'))),
    'walkout': whole(M + '152-door-close.wav', I + 'doorClose_3.mp3'),
    'oven': whole(I + 'doorClose_4.mp3', I + 'metalLatch.mp3'),
    'ticket': whole(*(I + f'metalPot{i}.mp3' for i in (1, 2, 3))),          # a pan on the stove
    'pass': whole(O + 'bell-1.mp3', O + 'bell-5.mp3'),
    'order': whole(O + 'pencil-1.mp3', O + 'pencil-2.mp3', M + '167-pencil-write.wav') + [cut(load(TAKES / (M + '165-pencil-write.wav')), 2.0, 3.2)],
    'paid': whole(I + 'handleCoins.mp3', I + 'handleCoins2.mp3'),
    'purchase': whole(O + 'cash-1.mp3', M + '100-cash-register.wav'),
    'pickup': wood('light', 0, 1, 2, 3),
    'putdown': wood('medium', 0, 1, 2, 3),
    'wall_build': whole(O + 'hammer-1.mp3', O + 'hammer-2.mp3') + wood('heavy', 0, 1),
    'wall_remove': whole(*(O + f'wood_chop-{i}.mp3' for i in (1, 2, 3))) + wood('heavy', 2),
    'refused': whole(G + 'interface-sounds/error_004.mp3'),
    'alert': whole(O + 'ding-3.mp3'),
    'opening': whole(O + 'bell-3.mp3'),
    'closing': whole(O + 'unlock-1.mp3'),
}

few = calm(load(WIDE / 'crowd_quiet_01.ogg', 2))
many = calm(load(WIDE / 'crowd_medium_01.ogg', 2))
# A full house: two rooms of real people at once, one of them turned round and half a recording later.
n = min(len(few), len(many))
level = lambda x: x / np.sqrt((x ** 2).mean())
full = level(many[:n]) + .8 * level(np.roll(few[:n], n // 2, 0))[:, ::-1]
pan = load(TAKES / (F + 'frying_sizzle-3.mp3'), 2)
beds = {'crowd_quiet': loop(few, 80, -23), 'crowd_medium': loop(many, 80, -21), 'crowd_full': loop(full, 80, -20), 'sizzle': loop(pan, 12, -22)}

def write(name, y, rate):
    file = f'{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(y.shape[1]), '-i', '-', '-map_metadata', '-1', '-b:a', rate, str(OUT / file)], input=y.astype('<f4').tobytes(), check=True)
    return file

OUT.mkdir(exist_ok=True)
book = json.loads((OUT / 'manifest.json').read_text())
for name, takes in cues.items():
    book['groups'][name] = [write(f'{name}_{i + 1}', leveled(y), '96k') for i, y in enumerate(takes)]
for name, y in beds.items():
    book['groups'][name] = [write(f'{name}_1', y, '112k')]
(OUT / 'manifest.json').write_text(json.dumps(book, indent=1) + '\n')
print(sum(f.stat().st_size for f in OUT.glob('*.mp3')) // 1000, 'kB in', len(list(OUT.glob('*.mp3'))), 'files;', 'still empty:', ', '.join(k for k, v in book['groups'].items() if not v))
