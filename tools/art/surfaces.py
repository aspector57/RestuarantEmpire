"""Tileable finishes for the 3D restaurant, all generated here: color, relief and roughness."""
import io
import numpy as np
from PIL import Image

rng = np.random.default_rng(41)


def noise(n, blur, m=None):
    """Tileable noise, 0 to 1. `blur` is (across, down) in pixels."""
    m = m or n
    f = np.fft.fft2(rng.standard_normal((m, n)))
    fy, fx = np.fft.fftfreq(m)[:, None], np.fft.fftfreq(n)[None]
    a = np.fft.ifft2(f * np.exp(-2 * np.pi ** 2 * ((fx * blur[0]) ** 2 + (fy * blur[1]) ** 2))).real
    a = (a - a.mean()) / a.std()
    return 1 / (1 + np.exp(-1.7 * a))


def clouds(n, big):
    return sum(noise(n, (big / 2 ** i,) * 2) / 2 ** i for i in range(5)) / 1.9375


def ramp(t, *stops):
    t = np.clip(t, 0, 1)
    c = np.array([[int(s[i:i + 2], 16) for i in (0, 2, 4)] for s in stops], float)
    x = np.linspace(0, 1, len(c))
    return np.stack([np.interp(t, x, c[:, k]) for k in range(3)], -1)


def relief(h, strength):
    dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, 1, 0) - np.roll(h, -1, 0)
    v = np.stack([-dx * strength, dy * -strength * -1 * -1, np.ones_like(h)], -1)
    return (v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5) * 255


def grain(n, m=None, fine=1.):
    """Wood with the grain running across: rings, streaks and pores."""
    m = m or n
    warp = noise(n, (n / 7, m / 14), m) * 2.4 + noise(n, (n / 18, m / 40), m) * .5
    y = np.arange(m)[:, None] / m
    rings = .5 + .5 * np.sin(2 * np.pi * (y * 9 * fine + warp * 2.2))
    streak = noise(n, (n / 16, 1.1), m)
    pores = np.clip(noise(n, (n / 60, .55), m) - .8, 0, 1) * 5
    return np.clip(.16 * rings ** 1.6 + .5 * streak + .34 * noise(n, (n / 5, m / 9), m), 0, 1), pores


def planks(n, rows, tones, seams=(1.5, 1.2)):
    g, pores = grain(n, fine=.6)
    y, x = np.mgrid[0:n, 0:n]
    h = n // rows
    row = y // h
    out, height, tone = np.zeros((n, n, 3)), np.zeros((n, n)), np.zeros((n, n))
    for r in range(rows):
        cut = (rng.random() + np.array([0, .47 + .1 * rng.random()])) % 1 * n
        cut.sort()
        s = slice(r * h, (r + 1) * h)
        which = ((x[s] >= cut[0]) & (x[s] < cut[1])).astype(int)
        for k in (0, 1):
            dy, dx = rng.integers(n, size=2)
            gg = np.roll(g, (dy, dx), (0, 1))[s]
            t = rng.normal(0, .13)
            tone[s] = np.where(which == k, gg * .62 + .2 + t, tone[s])
            pp = np.roll(pores, (dy, dx), (0, 1))[s]
            height[s] = np.where(which == k, -pp * .25 + gg * .1, height[s])
        edge = np.minimum(y[s] - r * h, (r + 1) * h - 1 - y[s])
        end = np.min([np.minimum(abs(x[s] - c), n - abs(x[s] - c)) for c in cut], axis=0)
        gap = np.clip(1 - np.minimum(edge / seams[0], end / seams[1]), 0, 1)
        height[s] -= gap * 1.6
        tone[s] *= 1 - .7 * gap
    return ramp(.2 + tone * .7, *tones), height, .36 + .24 * noise(n, (n / 9, n / 20)) + .2 * np.clip(-height, 0, 1)


def herringbone(n, tones):
    """Blocks four times as long as wide, laid at right angles."""
    g, pores = grain(n, fine=.8)
    w = n // 16
    y, x = np.mgrid[0:n, 0:n]
    i, j = x // w, y // w
    k = (i - j) % 8                                       # position along the stair
    flat = k < 4
    along = np.where(flat, k * w + x % w, (7 - k) * w + y % w)
    across = np.where(flat, y % w, x % w)
    block = np.where(flat, (i - k) * 131 + j * 17, (j - (7 - k)) * 97 + i * 29) % 4096
    a, b, c = rng.integers(n, size=4096), rng.integers(n, size=4096), rng.normal(0, .15, 4096)
    yy, xx = (across * 2 + a[block]) % n, (along + b[block]) % n
    edge = np.minimum(np.minimum(across, w - 1 - across), np.minimum(along, 4 * w - 1 - along))
    gap = np.clip(1 - edge / 1.5, 0, 1)
    tone = (g[yy, xx] * .6 + .22 + c[block]) * (1 - .6 * gap)
    height = -pores[yy, xx] * .22 - gap * 1.4
    return ramp(tone, *tones), height, .34 + .2 * noise(n, (n / 9, n / 9)) + .25 * gap


def marble(n, tones, veins):
    a, b = clouds(n, n / 4), clouds(n, n / 7)
    v1 = np.exp(-np.abs(a - .5) * 46) * noise(n, (n / 9,) * 2)
    v2 = np.exp(-np.abs(b - .52) * 80) * .55 * noise(n, (n / 14,) * 2)
    t = np.clip(.9 * v1 + v2 + .22 * clouds(n, n / 6), 0, 1)
    return ramp(t, *tones) + 0 * veins, np.zeros((n, n)), .12 + .1 * clouds(n, 40)


def tiles(n, cols, rows, offset, tones, joint, gap, bump=1.5, rough=.12, wobble=.0):
    y, x = np.mgrid[0:n, 0:n].astype(float)
    if wobble:
        x += (noise(n, (18, 18)) - .5) * wobble; y += (noise(n, (18, 18)) - .5) * wobble
    h, w = n / rows, n / cols
    r = np.floor(y / h)
    xx = x + (r % 2) * offset * w
    c = np.floor(xx / w) % cols
    dx, dy = np.minimum(xx % w, w - xx % w), np.minimum(y % h, h - y % h)
    d = np.minimum(dx, dy)
    face = np.clip((d - gap) / 2.5, 0, 1)
    pick = (r % rows * 57 + c * 131).astype(int) % 997
    tone = rng.normal(.5, .17, 997)[pick]
    tilt = rng.normal(0, .5, (2, 997))
    height = face * bump + (tilt[0][pick] * (xx % w / w - .5) + tilt[1][pick] * (y % h / h - .5)) * face * bump * .35
    return tone, face, height, ramp(tone, *tones), np.array([int(joint[i:i + 2], 16) for i in (0, 2, 4)], float), rough


def flat_tiles(*a, **k):
    tone, face, height, col, joint, rough = tiles(*a, **k)
    f = face[..., None]
    return col * f + joint * (1 - f), height, rough * face + .8 * (1 - face)


def checker(n):
    """Black and white marble squares."""
    light, dark = marble(n, ("f0ece4", "dedad2", "a3a09b", "6d6965"), 0), marble(n, ("141517", "1f2224", "55585a", "b9b5ab"), 0)
    y, x = np.mgrid[0:n, 0:n]; k = n // 4; odd = ((x // k + y // k) % 2)[..., None]
    d = np.minimum(np.minimum(x % k, k - 1 - x % k), np.minimum(y % k, k - 1 - y % k)); face = np.clip((d - 1.2) / 2, 0, 1)
    return (light[0] * odd + dark[0] * (1 - odd)) * face[..., None] + 70 * (1 - face[..., None]), face * 1.2, light[2] * face + .7 * (1 - face)


def terracotta(n):
    tone, face, height, col, joint, _ = tiles(n, 4, 4, .5, ("8a4a30", "a86043", "bd7550", "c98a63"), "8f8371", 3, 2.2, .6, 5)
    c, g = clouds(n, n / 9), noise(n, (1, 1)); f = face[..., None]
    return col * (.8 + .35 * c + .08 * g)[..., None] * f + joint * (1 - f), height + c * 2 * face + g * .2, .5 + .2 * c + .3 * (1 - face)


def concrete(n):
    a, b, g = clouds(n, n / 4), clouds(n, n / 12), noise(n, (.9, .9))
    y, x = np.mgrid[0:n, 0:n]; joint = np.clip(np.minimum(np.minimum(x, n - 1 - x), np.minimum(y, n - 1 - y)) / 2.5, 0, 1)
    return ramp(.25 + .4 * a + .25 * b + .08 * g, "55534f", "7b7873", "9d9a93", "b7b3ab") * (.45 + .55 * joint[..., None]), joint * 1.5 + g * .15, .32 + .22 * a


def whitebrick(n):
    _, face, height, *_ = tiles(n, 4, 12, .5, ("ffffff", "ffffff"), "ffffff", 3.2, 2.6, .8, 7)
    c, g = clouds(n, 24), noise(n, (.8, .8)); bare = np.clip((clouds(n, 60) * .6 + g * .5 - .74) * 8, 0, 1)[..., None] * face[..., None]
    col = ramp(.3 + .4 * c + .2 * face, "b3aa9c", "d9d3c8", "f0ece3")
    return col * (1 - bare * .7) + np.array([150, 84, 62.]) * bare * .7, height + c * 1.6 + g * .4, .8 + .1 * g


def boards(n):
    """Painted boards laid flat, with a shadow line between."""
    y, x = np.mgrid[0:n, 0:n]; h = n // 6; d = y % h; line = np.clip(d / 4, 0, 1) * np.clip((h - 1 - d) / 2, 0, 1)
    g, _p = grain(n); tone = np.repeat(rng.uniform(.9, 1, 6), h); tone = np.pad(tone, (0, n - len(tone)), mode="edge")
    return ramp(.5 + .35 * g, "cfcabd", "e6e2d7", "f3f0e7") * (tone[:, None] * (.45 + .55 * line))[..., None], line * 2 + g * .25, .5 + .1 * g


def paper(n):
    """A fan-pattern wallpaper: pale figure, colored ground. Tinted with the room's paint."""
    y, x = np.mgrid[0:n, 0:n] / n * 4; best = np.zeros((n, n)); hit = np.zeros((n, n), bool)
    for row in range(9, -2, -1):                                                # overlapping scales, nearest on top
        for col in range(-1, 6):
            cx, cy = col + (row % 2) * .5, row * .5
            r = np.hypot(x - cx, y - cy); inside = (r < .5) & (y <= cy) & ~hit
            a = np.arctan2(y - cy, x - cx); lines = np.maximum(np.exp(-((r * 14 % 1) - .5) ** 2 * 60) * (r > .2), np.exp(-(np.sin(a * 9) * r * 14) ** 2) * (r < .42) * (r > .06) * .8)
            best[inside] = np.maximum(lines, r > .47)[inside]; hit |= inside
    g = noise(n, (.9, .9))
    return ramp(.12 + .8 * best + .06 * g, "6f6a60", "a8a294", "fff3d0"), best * .8 + g * .1, .8 - .42 * best


def glazed(n):
    """Hand-made tile. Tinted with the room's paint."""
    return flat_tiles(n, 6, 8, .5, ("a9a49a", "dcd8cf", "ffffff"), "8d887d", 1.8, bump=2.2, rough=.09, wobble=5)


def brick(n):
    tone, face, height, col, joint, _ = tiles(n, 4, 12, .5, ("3f1c16", "6d2f22", "8a4330", "a55b40"), "8d8074", 3.2, 2.6, .8, 7)
    rough = clouds(n, 24)
    grit = noise(n, (.8, .8))
    f = face[..., None]
    col = col * (.72 + .5 * rough[..., None]) * (.9 + .2 * grit[..., None])
    soot = (.72 + .5 * clouds(n, n / 5))[..., None]
    return (col * f + joint * (.7 + .4 * grit[..., None]) * (1 - f)) * np.clip(soot, .6, 1.05), \
        height + face * (rough - .5) * 2.4 + grit * .5, .82 + .1 * grit


def plaster(n):
    a, b = clouds(n, n / 5), noise(n, (1.2, 1.2))
    trowel = noise(n, (26, 5)) * .6 + noise(n, (6, 24)) * .6
    return ramp(.35 + .4 * a + .1 * trowel, "b9a78d", "d8c9b0", "e9ddc8"), trowel * 1.3 + b * .25, .86 + .08 * a


def weave(n, threads):
    y, x = np.mgrid[0:n, 0:n]
    u, v = x * threads / n, y * threads / n
    over = (np.floor(u) + np.floor(v)) % 2
    a, b = np.sin(np.pi * (u % 1)), np.sin(np.pi * (v % 1))
    slub = noise(n, (n / 20, .9)) * .5 + noise(n, (.9, n / 20)) * .5
    h = np.where(over, a * (.6 + .4 * b), b * (.6 + .4 * a))
    t = .55 + .3 * h + .5 * (slub - .5)
    return np.repeat((np.clip(t, 0, 1) * 235 + 20)[..., None], 3, -1), h * 1.1 + slub, .9 + 0 * h


def leather(n):
    a = sum(np.abs(noise(n, (s, s)) - .5) for s in (9, 5, 2.6))
    t = .8 + .3 * np.clip(a, 0, .8) - .1 * clouds(n, n / 4)
    return np.repeat((np.clip(t, 0, 1) * 250)[..., None], 3, -1), np.clip(a, 0, .5) * 3, .42 + .2 * clouds(n, 50)


def steel(n):
    a = noise(n, (n / 6, .8)) * .6 + noise(n, (n / 3, 3)) * .4
    return ramp(.45 + .1 * a, "b9bfc4", "ccd2d6", "dfe3e6"), a * .15, .26 + .05 * a


def pavement(n):
    col, height, rough = flat_tiles(n, 2, 2, 0, ("5d5a56", "77736d", "8c877f"), "2f2d2b", 2.4, bump=2, rough=.75)
    g = noise(n, (.9, .9)); c = clouds(n, n / 5)
    return col * (.75 + .25 * g + .3 * (c - .5))[..., None], height + g * .8, np.clip(rough - .3 * (c > .6), .2, 1)


def asphalt(n):
    g, c = noise(n, (1.3, 1.3)), clouds(n, n / 9)
    return ramp(.45 * g + .3 * c, "14161a", "24272c", "3c4046"), g * 2.2, .5 + .3 * g


def city(w, h):
    """A street at dusk seen through glass and out of focus."""
    y, x = np.mgrid[0:h, 0:w].astype(float)
    sky = ramp(y / h, "0c1430", "27335c", "6a5470", "c98153", "3a2a26")
    img = sky / 255
    level = lambda t: np.where(t < 1, t, 1)
    at = 0
    while at < w:
        bw = rng.integers(46, 120); top = int(h * rng.uniform(.12, .52))
        shade = np.array([.035, .04, .06]) * rng.uniform(.6, 1.6)
        for cx in range(at, min(w, at + bw)):
            img[top:, cx] = shade * (1 + .6 * (np.arange(h - top)[:, None] / h))
        for fy in range(top + 9, h - 90, 15):
            for fx in range(at + 7, at + bw - 8, 13):
                if rng.random() < .42 and fx + 7 < w:
                    img[fy:fy + 8, fx:fx + 6] = np.array([1.0, .74, .42]) * rng.uniform(.25, 1.1) if rng.random() < .85 else np.array([.6, .75, 1.]) * .6
        at += bw + rng.integers(0, 10)
    img[h - 74:, :] = np.array([.03, .03, .035])
    for i in range(46):                                   # shop fronts, lamps and cars
        cx, cy = rng.integers(w), h - rng.integers(30, 92)
        c = [(1, .62, .28), (1, .85, .6), (1, .2, .12), (.35, .8, 1), (1, .95, .85)][rng.integers(5)]
        r = rng.uniform(3, 9)
        d = np.hypot(np.minimum(abs(x - cx), w - abs(x - cx)), y - cy)
        img += np.array(c) * np.clip(r - d, 0, 1)[..., None] * rng.uniform(.8, 2)
    disc = np.zeros((h, w)); rad = 6.5                       # a lens turns points into discs
    yy, xx = np.minimum(np.mgrid[0:h, 0:w], np.array([h, w])[:, None, None] - np.mgrid[0:h, 0:w])
    disc[np.hypot(yy, xx) < rad] = 1; disc /= disc.sum()
    F = np.fft.fft2(disc)
    out = np.stack([np.fft.ifft2(np.fft.fft2(np.clip(img[..., k], 0, 4)) * F).real for k in range(3)], -1)
    return np.clip(out, 0, 1) ** .9 * 255


def painting(n, kind):
    """Loose oils of the same hills at sunset, in the morning and at dusk."""
    y, x = np.mgrid[0:n, 0:n] / n
    a, b = clouds(n, n / 5), noise(n, (n / 30, n / 90))
    stroke = noise(n, (9, 2.2)) * .6 + noise(n, (3, 11)) * .5
    sky = [("27406b", "b9697a", "f0a45c", "f7d58c"), ("6f8fa6", "a9bcc0", "dcd8c6", "f1e4c4"), ("10182c", "2c3a5c", "6d5c78", "c98c6c")][kind]
    land = [[("3d4a3a", "67724a"), ("2f4a2c", "7d8a3f"), ("46351e", "a07b34")], [("6d8088", "9aa79c"), ("5b6f56", "96a273"), ("8a7a4c", "cdb878")],
            [("1c2436", "38425a"), ("1b2a2c", "3c4f46"), ("2a2424", "65523e")]][kind]
    img = ramp(y * 1.7 + .5 * (a - .5) + .06 * stroke, *sky)
    if kind == 1:
        img = np.where((np.hypot(x - .68, y - .24) < .07)[..., None], [250, 238, 208], img)
    for k in range(7):
        line = .48 + k * .075 + .05 * np.sin(x * (4 + k * .8) + k * 2 + kind * 1.7) + .012 * (stroke - .5)
        img = np.where((y > line)[..., None], ramp(b * .5 + .5 * a, *land[k % 3]) * (.66 + .07 * k), img)
    img = img * (.86 + .26 * stroke)[..., None]
    return img, stroke * 2.4, .5 + 0 * x


def webp(a, size=None, quality=82):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if size:
        im = im.resize(size if isinstance(size, tuple) else (size, size), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, "WEBP", quality=quality, method=6)
    return b.getvalue()


WALNUT, OAK = ("1c0f09", "4a2a18", "7a4a2b", "a8713f"), ("6e4c2c", "a67c4e", "cba372", "e3c497")


def everything():
    g, pores = grain(512, fine=.7)
    leaf_y, leaf_x = np.mgrid[0:256, 0:256] / 255
    rib = np.exp(-abs(leaf_x - .5) * 60) + .5 * np.exp(-abs(((leaf_y * 9 + abs(leaf_x - .5) * 7) % 1) - .5) * 16)
    kinds = {
        "walnut": planks(1024, 14, WALNUT), "oak": herringbone(1024, OAK), "wood": (ramp(g * .62 + .2, *WALNUT), -pores * .3 + g * .15, .3 + .2 * g),
        "marble": marble(1024, ("efece6", "d9d5ce", "8f8c89", "55524f"), 0), "slate": marble(512, ("17191b", "24282a", "6d7070", "cfcac0"), 0),
        "brick": brick(1024), "plaster": plaster(512), "linen": weave(256, 44), "leather": leather(512), "steel": steel(512),
        "subway": flat_tiles(512, 3, 6, .5, ("cfd3d0", "e6e8e4", "f2f2ee"), "8f918d", 1.6), "quarry": flat_tiles(512, 4, 4, 0, ("6b6a66", "85837d", "9b9890"), "3b3a38", 1.8, rough=.34),
        "pavement": pavement(1024), "asphalt": asphalt(512), "leaf": (ramp(.45 + .3 * clouds(256, 50) + .35 * rib, "16301a", "2f5a2c", "6b9148"), rib * 2, .42 + 0 * rib),
        "checker": checker(1024), "terracotta": terracotta(1024), "concrete": concrete(1024), "whitebrick": whitebrick(1024), "boards": boards(512), "paper": paper(512), "glazed": glazed(512),
        "art0": painting(512, 0), "art1": painting(512, 1), "art2": painting(512, 2),
    }
    bumps = {"walnut": 1.1, "oak": 1.1, "brick": .9, "subway": .8, "quarry": .7, "pavement": .8, "linen": 1.2, "leather": 1.1, "steel": .35, "checker": .6, "paper": .5, "concrete": .5}
    out = {}
    for k, (color, height, rough) in kinds.items():
        n = len(color)
        out[k] = webp(color, None, 84 if n > 512 else 86)
        if np.ptp(height) > 0:
            out[k + "-n"] = webp(relief(height, bumps.get(k, .8)), min(n, 512) if k in ("oak", "pavement") else None, 84)
        out[k + "-r"] = webp(np.repeat((np.clip(rough, .02, 1) * 255)[..., None], 3, -1), min(n, 256), 70)
    out["city"] = webp(city(1536, 384), None, 84)
    return out


if __name__ == "__main__":
    import sys
    parts = everything()
    print({k: len(v) >> 10 for k, v in parts.items()}, sum(map(len, parts.values())) >> 10, "KB")
    sheet = Image.new("RGB", (1536, 1280))
    for i, k in enumerate([k for k in parts if "-" not in k]):
        im = Image.open(io.BytesIO(parts[k])).convert("RGB"); im.thumbnail((250, 250)); sheet.paste(im, (i % 6 * 256, i // 6 * 256))
        if k + "-n" in parts and i < 6:
            im = Image.open(io.BytesIO(parts[k + "-n"])).convert("RGB"); im.thumbnail((250, 250)); sheet.paste(im, (i % 6 * 256, 1024))
    sheet.save(sys.argv[1])
