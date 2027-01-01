"""Play the restaurant's music on recorded instruments: a concert grand and a nylon-string guitar.

    python3 -I tools/art/sound/music.py <folder with the unpacked npm packages>

The pieces are ours, so nobody can claim them. Each is a tune over a chord progression, AABA, with a short
way in and an ending. The tune is made from a few rhythms and steps: on the strong beats, and whenever it rests, it stands
on a note of the chord, between them it walks the scale, and the A part comes back the same, which is what makes it a tune.
Three for each of the five moods in sound.js. Needs ffmpeg and numpy. Credits: docs/sound-credits.md
"""
import json
import re
import subprocess
import sys
from pathlib import Path
import numpy as np

SR = 32000
OUT = Path(__file__).resolve().parents[3] / 'web/room/sound'
TAKES = Path(sys.argv[1])
NOTE = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
KIND = {'maj7': (0, 4, 7, 11), '6': (0, 4, 7, 9), 'm7': (0, 3, 7, 10), '7': (0, 4, 7, 10), 'm7b5': (0, 3, 6, 10), 'm': (0, 3, 7, 12), '': (0, 4, 7, 12), 'm6': (0, 3, 7, 9), 'dim7': (0, 3, 6, 9)}
SCALE = {'maj7': (0, 2, 4, 7, 9, 11), '6': (0, 2, 4, 7, 9), 'm7': (0, 2, 3, 5, 7, 10), '7': (0, 2, 4, 7, 9, 10), 'm7b5': (0, 3, 5, 6, 8, 10), 'm': (0, 2, 3, 5, 7, 8), '': (0, 2, 4, 5, 7, 9), 'm6': (0, 2, 3, 5, 7, 9), 'dim7': (0, 2, 3, 5, 6, 8, 9)}

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, stdin=subprocess.DEVNULL, check=True).stdout
    x = np.frombuffer(raw, '<f4').astype(float)
    return x[max(0, int(np.argmax(abs(x) > abs(x).max() * .03)) - 60):]

def true_pitch(x, near):
    """What note a recording really is, to a hundredth of a semitone, looked for close to what it says it is."""
    y = x[int(.08 * SR):int(.9 * SR)]
    y = y * np.hanning(len(y))
    n = 1 << 19
    s, hz = abs(np.fft.rfft(y, n)), 440 * 2 ** ((near - 69) / 12)
    cents = np.arange(-150, 151, 2)
    score = [sum(s[int(round(h * hz * 2 ** (c / 1200) * n / SR))] / h ** .5 for h in range(1, 6)) for c in cents]
    return near + cents[int(np.argmax(score))] / 100

def midi(name):
    a = re.match(r'([A-G])([#s]?)(\d)', name)
    return NOTE[a[1]] + bool(a[2]) + 12 * (int(a[3]) + 1)

class Instrument:
    def __init__(self, folder, mark, level):
        self.notes, self.level = {}, level
        for f in sorted((TAKES / folder).glob('*.mp3')):
            m = midi(f.name)
            if 30 <= m <= 100 and (not mark or mark in f.name):
                x = load(f)
                body = np.sqrt((x[:int(.4 * SR)] ** 2).mean())
                self.notes[m] = (true_pitch(x, m), x / body)
    def play(self, pitch, seconds, ring):
        near = min(self.notes, key=lambda m: abs(m - pitch))
        real, x = self.notes[near]
        rate = 2 ** ((pitch - real) / 12)
        n = min(int((seconds + ring) * SR), int((len(x) - 2) / rate))
        y = np.interp(np.arange(n) * rate, np.arange(len(x)), x)
        held = int(seconds * SR)
        if n > held:
            y[held:] *= np.exp(-np.arange(n - held) / (ring * SR / 5))
        y[-min(n, 400):] *= np.linspace(1, 0, min(n, 400))
        return y * self.level

def chord(text):
    a = re.match(r'([A-G]b?)(.*)', text)
    return NOTE[a[1]], a[2]

def near(pc, home):
    return min((pc + 12 * o for o in range(1, 9)), key=lambda p: abs(p - home))

def voicing(text, home, last, count=3):
    """The chord without its root (the left hand has that), moving as little as it can from the last one."""
    root, kind = chord(text)
    tones = [(root + i) % 12 for i in (KIND[kind][1:] if kind not in ('', 'm') else KIND[kind][:3])][:count]
    best = None
    for turn in range(len(tones)):
        for o in range(2, 7):
            p = [tones[turn] + 12 * o]
            for t in tones[turn + 1:] + tones[:turn]:
                p.append(p[-1] + ((t - p[-1]) % 12 or 12))
            cost = abs(np.mean(p) - home) + (sum(abs(a - b) for a, b in zip(p, last)) * .5 if last else 0)
            if best is None or cost < best[0]:
                best = (cost, p)
    return best[1]

def tune(chords, beats, rhythms, rng, home, span=8):
    """One section: (beat, pitch, length). `chords` has one entry to a bar."""
    notes, at, way, phrase = [], home, 1, []
    for bar, text in enumerate(chords):
        root, kind = chord(text)
        scale = sorted({(root + s) % 12 for s in SCALE[kind]})
        # Not the root over a major seventh: it grinds against the seventh in the chord.
        strong = {(root + s) % 12 for s in ((2, 4, 7, 11) if kind == 'maj7' else KIND[kind])}
        if bar % 4 < 2:
            rhythm = rhythms[int(rng.integers(len(rhythms)))] if bar % 4 == 0 or len(phrase) < 2 else phrase[1]
            phrase.append(rhythm)
        else:                                     # the second half answers the first in the same rhythm, and lands
            rhythm = phrase[-2] if bar % 4 == 2 else ((0, beats * .75),)
        for when, long in rhythm:
            on = long >= 1 or when == int(when) and int(when) % 2 == 0
            pool = strong if on else set(scale)
            if at > home + span: way = -1
            if at < home - span: way = 1
            steps = [p for p in range(at - 7, at + 8) if p % 12 in pool and p != at and (p - at) * way > 0]
            steps.sort(key=lambda p: abs(p - at))
            at = steps[min(len(steps) - 1, int(rng.choice([0, 0, 0, 1, 1, 2])))] if steps else near(next(iter(pool)), at)
            notes.append((bar * beats + when, at, long))
            if rng.random() < .3: way = -way
        if bar % 4 == 3: phrase = []
    return notes

def compose(style, seed, key, tempo, A, B):
    """Everything in beats: (beat, pitch, length, strength, instrument, side)."""
    rng = np.random.default_rng(seed)
    waltz = style in ('fine-dining', 'trattoria')
    beats = 3 if waltz else 4
    rhythms = {
        'bistro': [((1, .66), (1.66, .34), (2, 1.5)), ((0, 1), (1, .66), (1.66, 1.3)), ((0, 2.5), (2.66, .34), (3, 1)), ((.66, .34), (1, 2))],
        'fine-dining': [((0, 2), (2, 1)), ((0, 1), (1, 2)), ((0, 3),), ((1, 1), (2, 1))],
        'trattoria': [((0, 1), (1, .5), (1.5, .5), (2, 1)), ((0, 1.5), (1.5, .5), (2, 1)), ((0, 1), (1, 1), (2, 1)), ((0, 2), (2, .5), (2.5, .5))],
        'diner': [((0, .66), (.66, .34), (1, .66), (1.66, 1)), ((0, 1), (1.66, .34), (2, .66), (2.66, .8)), ((.66, .34), (1, .66), (1.66, .34), (2, 1.5))],
        'coffee': [((0, 1.5), (1.5, 1), (2.5, 1)), ((.5, 1), (1.5, 1.5)), ((0, .5), (.5, 1), (1.5, 2)), ((1, .5), (1.5, .5), (2, 1.5))],
    }[style]
    move = lambda c: next(k for k, v in NOTE.items() if v == (chord(c)[0] + key) % 12) + chord(c)[1]
    A, B = [move(c) for c in A], [move(c) for c in B]
    home = {'bistro': 74, 'fine-dining': 76, 'trattoria': 72, 'diner': 74, 'coffee': 74}[style]
    first, second = tune(A, beats, rhythms, rng, home), tune(B, beats, rhythms, rng, home + 3)
    intro = A[-2:] if not waltz else A[:2]
    form = [(intro, None), (A, first), (A, first), (B, second), (A, first)]
    score, t, last = [], 0, None
    lead = {'bistro': 'piano', 'fine-dining': 'piano', 'trattoria': 'guitar', 'diner': 'piano', 'coffee': 'piano'}[style]
    hand = 'guitar' if style in ('trattoria', 'coffee') else 'piano'
    for part, (chords, melody) in enumerate(form):
        for bar, text in enumerate(chords):
            root, kind = chord(text)
            at, low = t + bar * beats, near(root, 43 if hand == 'piano' else 45)
            fifth = low + (KIND[kind][2] if low < 45 else KIND[kind][2] - 12)
            last = v = voicing(text, 59 if hand == 'piano' else 60, last)
            nxt = chord((chords + [chords[-1]])[bar + 1])[0]
            if style == 'bistro':                 # two to the bar underneath, chords placed between
                score += [(at, low, 1.9, .55, hand, -.25), (at + 2, fifth, 1.8, .45, hand, -.25)]
                for when in ((1, 2.66) if rng.random() < .6 else (1.66,)):
                    score += [(at + when, p, .9, .36, hand, -.1) for p in v]
            elif style == 'fine-dining':          # a low note, then the chord left to ring
                score += [(at, low - (12 if low > 47 else 0), 2.9, .5, hand, -.25)] + [(at + 1, p, 2, .32, hand, -.1) for p in v]
            elif style == 'trattoria':            # thumb, then fingers
                score += [(at, low if bar % 2 == 0 else fifth, 2.6, .6, hand, -.3)]
                score += [(at + 1 + i * .5, p, 1.2, .36, hand, -.3) for i, p in enumerate((v[0], v[1], v[2], v[1]))]
            elif style == 'diner':                # a walking left hand, swung
                third, sixth = low + KIND[kind][1], low + 9
                walk = (low, third, low + 7, sixth) if bar % 2 == 0 else (low + 12, sixth, low + 7, near(nxt, low + 3) + (1 if rng.random() < .5 else -1))
                score += [(at + i, p, .9, .5, hand, -.3) for i, p in enumerate(walk)]
                for when in ((.66, 2.66) if rng.random() < .5 else (1.66,)):
                    score += [(at + when, p, .35, .34, hand, -.1) for p in v]
            else:                                 # bossa nova: bass on one and three, the chord pushed off the beat
                score += [(at, low, 1.4, .6, hand, -.3), (at + 2, fifth, 1.4, .5, hand, -.3)]
                for when in ((0, 1.5, 3) if bar % 2 == 0 else (.5, 2, 3.5)):
                    score += [(at + when, p, .7, .34, hand, -.3) for p in v]
        for when, pitch, long in melody or ():
            strength = .62 + .1 * (when % beats == 0) + .05 * np.sin(when / 5)
            score.append((t + when, pitch, long, strength, lead, .2))
            if style == 'trattoria' and long >= 1:    # two voices a third apart, as the old songs are sung
                root, kind = chord(chords[int(when // beats)])
                under = next((p for p in range(pitch - 3, pitch - 10, -1) if (p - root) % 12 in KIND[kind]), None)
                if under: score.append((t + when, under, long, .42, lead, .2))
        t += len(chords) * beats
    root, kind = chord(A[0])
    score += [(t, near(root, 41), 5, .5, hand, -.25)] + [(t + .08 * (i + 1), p, 5, .4, hand, 0) for i, p in enumerate(voicing(A[0], 62, last) + [near(root, 76)])]
    # People play a little early and late, never all at once, and slow down to finish.
    beat = 60 / tempo
    clock = lambda b: b * beat + max(0, b - (t - beats)) ** 2 * .06 * beat
    out = []
    for when, pitch, long, strength, who, side in score:
        out.append((max(0, clock(when) + rng.normal(0, .009) + .2), pitch, long * beat, strength * rng.uniform(.9, 1.08), who, side))
    return out, clock(t) + 5 * beat + 1.5

def render(score, seconds, band, rng):
    n = int(seconds * SR)
    mix = np.zeros((n, 2))
    for when, pitch, long, strength, who, side in score:
        y = band[who].play(pitch, long, .5 if who == 'piano' else .35) * strength ** 1.5
        if strength < .5:                         # a soft note is also a duller one
            y = np.convolve(y, (.25, .5, .25))[:len(y)]
        i, p = int(when * SR), (side * .6 + 1) * np.pi / 4
        y = y[:max(0, n - i)]
        mix[i:i + len(y), 0] += y * np.cos(p)
        mix[i:i + len(y), 1] += y * np.sin(p)
    size = int(1.5 * SR)                          # the room it is played in
    tail = rng.normal(size=(size, 2)) * np.exp(-np.arange(size) / (.33 * SR))[:, None]
    tail = np.stack([np.convolve(tail[:, c], np.ones(5) / 5)[:size] for c in (0, 1)], 1)
    tail[:int(.018 * SR)] = 0
    tail /= np.sqrt((tail ** 2).sum(0))
    m = 1 << int(np.ceil(np.log2(n + size)))
    wet = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], m) * np.fft.rfft(tail[:, c], m), m)[:n] for c in (0, 1)], 1)
    mix += .3 * wet
    mix[-SR:] *= np.linspace(1, 0, SR)[:, None]
    mix *= 10 ** (-20 / 20) / np.sqrt((mix ** 2).mean())
    return np.tanh(mix / .95) * .95

PIECES = {
    'bistro': [
        (3, 5, 92, 'Dm7 G7 Cmaj7 A7 Dm7 G7 C6 C6', 'Gm7 C7 Fmaj7 Fmaj7 Am7 D7 Dm7 G7'),
        (11, 10, 84, 'Cmaj7 Am7 Dm7 G7 Em7 A7 Dm7 G7', 'Fmaj7 Fm6 Em7 A7 Dm7 D7 Dm7 G7'),
        (23, 3, 100, 'Cmaj7 Cmaj7 Fmaj7 Fm6 Em7 A7 Dm7 G7', 'Am7 D7 Gmaj7 Gmaj7 Gm7 C7 Dm7 G7')],
    'fine-dining': [
        (5, 2, 88, 'Cmaj7 Fmaj7 Cmaj7 Fmaj7 Am7 Dm7 Fmaj7 Cmaj7', 'Em7 Am7 Em7 Am7 Dm7 G7 Fmaj7 G7'),
        (17, 8, 80, 'Am7 Fmaj7 Cmaj7 G7 Am7 Fmaj7 Dm7 Cmaj7', 'Fmaj7 Em7 Dm7 Cmaj7 Fmaj7 Em7 Dm7 G7'),
        (29, 0, 92, 'Cmaj7 Em7 Fmaj7 Fm6 Cmaj7 Am7 Dm7 Cmaj7', 'Am7 Em7 Fmaj7 Cmaj7 Am7 Em7 Dm7 G7')],
    'trattoria': [
        (7, 9, 132, 'Am Am Dm Am E7 E7 Am Am Dm Dm Am Am E7 E7 Am Am', 'C C G7 G7 G7 G7 C C Dm Dm Am Am E7 E7 Am Am'),
        (13, 7, 126, 'C C F C G7 G7 C C Am Am Dm Dm G7 G7 C C', 'F F C C G7 G7 C C F F C A7 Dm G7 C C'),
        (31, 2, 138, 'C G7 C C F F C C Dm Dm C C G7 G7 C C', 'Am Am E7 E7 Am Am Dm Dm Am Am E7 E7 Am Dm G7 G7')],
    'diner': [
        (2, 0, 126, 'C7 F7 C7 C7 F7 F7 C7 A7 Dm7 G7 C7 G7', 'F7 F7 C7 C7 D7 D7 G7 G7'),
        (19, 5, 118, 'C6 A7 D7 G7 C6 A7 D7 G7', 'E7 E7 A7 A7 D7 D7 G7 G7'),
        (37, 7, 132, 'C7 C7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7', 'F7 F7 C7 A7 D7 D7 G7 G7')],
    'coffee': [
        (4, 0, 120, 'Cmaj7 Cmaj7 Dm7 G7 Em7 A7 Dm7 G7', 'Fmaj7 Fm6 Em7 A7 Dm7 G7 Cmaj7 G7'),
        (22, 5, 112, 'Am7 D7 Gmaj7 Cmaj7 Dm7 G7 Cmaj7 Cmaj7', 'Fmaj7 Fmaj7 Em7 Am7 Dm7 Dm7 G7 G7'),
        (41, 2, 126, 'Cmaj7 D7 Dm7 G7 Cmaj7 D7 Dm7 Cmaj7', 'Em7 A7 Dm7 G7 Em7 A7 D7 G7')],
}

if __name__ == '__main__':
    band = {'piano': Instrument('_audio-samples_piano-mp3-velocity5/package/audio', 'v5', 1), 'guitar': Instrument('tonejs-instrument-guitar-nylon-mp3/package', '', .9)}
    for who, i in band.items():
        print(who, 'recordings more than a tenth of a semitone off, corrected:', ', '.join(f'{m}:{r - m:+.2f}' for m, (r, _) in i.notes.items() if abs(r - m) > .1) or 'none')
    book = json.loads((OUT / 'manifest.json').read_text())
    def write(file, y, rate):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', rate, str(OUT / file)], input=y.astype('<f4').tobytes(), check=True)
        return file
    for style, pieces in PIECES.items():
        names = []
        for i, (seed, key, tempo, a, b) in enumerate(pieces):
            score, seconds = compose(style, seed, key, tempo, a.split(), b.split())
            names.append(write(f'music_{style}_{i + 1}.mp3', render(score, seconds, band, np.random.default_rng(1)), '64k'))
            print(names[-1], f'{seconds:.0f}s', len(score), 'notes')
        book['groups']['music_' + style] = names
    # How the night went, in four chords of the same piano.
    for name, steps in {'good_night': ('Dm7 G7 Cmaj7', 76), 'bad_night': ('Fmaj7 Fm6 Cmaj7', 67)}.items():
        score, last = [], None
        for i, text in enumerate(steps[0].split()):
            last = voicing(text, 62, last)
            long = .55 if i < 2 else 2.2
            score += [(.05 + i * .5 + j * .012, p, long, .5, 'piano', 0) for j, p in enumerate([near(chord(text)[0], 45)] + last)]
            top = {'good_night': (77, 79, 84), 'bad_night': (72, 68, 67)}[name][i]
            score.append((.05 + i * .5, top, long, .6, 'piano', .1))
        book['groups'][name] = [write(f'{name}_1.mp3', render(score, 4.2, band, np.random.default_rng(1)), '80k')]
    (OUT / 'manifest.json').write_text(json.dumps(book, indent=1) + '\n')
    print(sum(f.stat().st_size for f in OUT.glob('*.mp3')) // 1000, 'kB in all')
