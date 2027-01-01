"""Lay fine locks of hair over the flat strips a person comes with.

The strips are wide, few, cut off square, and each is its own shade. This reads which way the hair is combed from the
picture of the hair itself, then lays a few hundred narrow locks along it, thinning to single hairs at the tip. The old
strips stay underneath, so the hair is never see-through. Used by people.py --pack, which names whose hair it is (LOCKS)."""
import io
import numpy as np
from PIL import Image

TUCK = {"Regular_Female_2": (.02, .02, .97, .262)}       # where on the picture the strip is
WIDE, TALL, LANES = 768, 1024, 6          # the new strip of picture beside the old one, and how many kinds of lock are on it


def soft(a, r):
    """Blurred, with the edges carried outward."""
    a = np.asarray(a, float)
    for axis in (0, 1):
        k = np.exp(-np.arange(-int(3 * r) - 1, int(3 * r) + 2) ** 2 / (2 * r * r)); k /= k.sum()
        h, n = len(k) // 2, a.shape[axis]
        b = np.pad(a, [(h, h) if x == axis else (0, 0) for x in (0, 1)], "edge")
        size = 1 << int(np.ceil(np.log2(b.shape[axis] + len(k))))
        f = np.fft.irfft(np.fft.rfft(b, size, axis) * np.fft.rfft(k, size).reshape([-1 if x == axis else 1 for x in (0, 1)]), size, axis)
        a = np.take(f, np.arange(2 * h, 2 * h + n), axis)
    return a


def grow(a, on, r):
    """What the marked parts of a picture look like nearby, also where nothing is marked."""
    w = soft(on, r) + 1e-4
    return np.stack([soft(a[..., k] * on, r) / w for k in range(3)], -1)


def even(a, on, tone, keep):
    """One shade for all strips, keeping the light and dark of single hairs."""
    base = grow(a, on, 14)
    light = lambda x: x @ (.3, .6, .1)
    fine = (a + 4) / (base + 4)
    aim = tone * (light(base) / (light(tone) + 1e-3)).clip(.6, 1.5)[..., None] ** keep
    return np.where(on[..., None] > .02, np.clip(aim * fine.clip(.5, 1.8), 0, 255), a)


def combed(pic, on):
    """For every pixel, which way the hairs run, as a doubled angle."""
    g = soft(pic @ (.3, .6, .1), 1)
    gy, gx = np.gradient(g)
    inner = soft(on, 3) > .97
    return [soft(k * inner, 5) for k in (gx * gx - gy * gy, 2 * gx * gy, gx * gx + gy * gy)]


def scatter(v, tri, n, dice):
    p = v[:, :3][tri] / 1e4
    size = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
    t = dice.choice(len(tri), n, p=size / size.sum())
    a, b = dice.random((2, n))
    f = a + b > 1
    a[f], b[f] = 1 - a[f], 1 - b[f]
    k = np.stack([1 - a - b, a, b], 1)[..., None]
    uv = v[:, 6:8][tri] / 16384
    return t, (p[t] * k).sum(1), (uv[t] * k).sum(1), p[t], uv[t]


def hidden(at, out, p, there, far=.05):
    """Is there something more than a few millimeters outside this point?"""
    a, e, f = p[:, 0], p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    ans = np.zeros(len(at), bool)
    for i in range(0, len(at), 400):
        d, o = out[i:i + 400, None], at[i:i + 400, None]
        h = np.cross(d, f[None]); det = (e[None] * h).sum(-1)
        det = np.where(abs(det) < 1e-12, 1e-12, det)
        s = o - a[None]; u = (s * h).sum(-1) / det
        q = np.cross(s, e[None]); w = (d * q).sum(-1) / det
        t = (f[None] * q).sum(-1) / det
        i2, j2 = np.nonzero((u > 0) & (w > 0) & (u + w < 1) & (t > .004) & (t < far))
        real = there(j2, u[i2, j2], w[i2, j2])            # the empty parts of a strip hide nothing
        ans[i + i2[real]] = True
    return ans


def locks(tone, dark, pale, dice):
    """Six locks: thin at the root, full in the middle, single hairs at the tip."""
    out = np.zeros((TALL, WIDE, 4))
    w = WIDE // LANES
    y = np.linspace(0, 1, TALL)
    x = np.arange(w)[None]
    for lane in range(LANES):
        cover, color = np.zeros((TALL, w)), np.zeros((TALL, w, 3))
        clump = dice.uniform(0, 6, 3)
        for h in range(210):
            root = dice.uniform(.05, .95)
            tip = .5 + (root - .5) * dice.uniform(.15, .9) + dice.normal(0, .05)
            wave = dice.uniform(-.02, .02) * np.sin(y * dice.uniform(2, 5) + dice.uniform(0, 6))
            path = ((root + (tip - root) * y ** 1.5 + wave) * w)[:, None]
            inner = 1 - abs(2 * root - 1)
            start, end = .36 * dice.random(), dice.uniform(.5, .8) + .2 * inner * dice.random()
            thick = dice.uniform(.8, 1.5)
            k = (1.15 - abs(x - path) / thick).clip(0, 1) * ((y > start) & (y < end))[:, None]
            band = sum(a * np.sin(root * f + clump[i % 3] * f) for i, (f, a) in enumerate(((7, 1), (19, 1), (41, 1.1), (67, .8))))      # hairs gather in lighter and darker strands
            r = (.075 * band + dice.normal(0, .05)) * (y / .55).clip(.05, 1)[:, None, None]       # quiet at the root, where it disappears into the rest
            c = tone * (1 + r) * (.95 - (.16 - .22 * inner ** .5) * (y / .5).clip(0, 1) * ((1 - y) / .35).clip(.25, 1))[:, None, None]                       # the edges of a lock turn away from the light
            if dice.random() < .1: c = c * .8 + pale * .2
            color = color * (1 - k[..., None]) + c * k[..., None]
            cover = np.maximum(cover, k)
        color = color / np.maximum(cover, .02)[..., None] * (cover > .02)[..., None]
        on = (cover > .05).astype(float)
        color = np.where(on[..., None] > 0, color, grow(color, on, 6))
        out[:, lane * w:(lane + 1) * w] = np.concatenate([color.clip(0, 255), cover[..., None] * 255], -1)
    return out


def style(z, name, head_at, number=(330, 120), seed=5):
    """The person again with locks: new corners and triangles for both levels of detail, and a wider picture."""
    dice = np.random.default_rng(seed)
    z = dict(z)
    pic = np.asarray(Image.open(io.BytesIO(z["t_opacity"].tobytes())).convert("RGBA"), float)
    n = len(pic)
    skull = np.asarray(Image.open(io.BytesIO(z["t_head"].tobytes())).convert("RGB").resize((n, n)), float)
    middle = head_at + (0, .09, .01)
    for level in (0, 1) if name in TUCK else ():          # a strip that lies outside the rest goes under it
        a, k = z[f"v{level}"].copy(), np.unique(z[f"i{level}_opacity"])
        u, lo = a[k][:, 6:8] / 16384, TUCK[name]
        k = k[(u[:, 0] > lo[0]) & (u[:, 1] > lo[1]) & (u[:, 0] < lo[2]) & (u[:, 1] < lo[3]) & ~((u[:, 0] > .1) & (u[:, 0] < .31) & (u[:, 1] < .145))]
        o = a[k][:, [0, 2]] / 1e4 - middle[[0, 2]]
        a[k[:, None], [0, 2]] = np.round((a[k][:, [0, 2]] / 1e4 - o / np.linalg.norm(o, axis=1, keepdims=True) * .011) * 1e4)
        z[f"v{level}"] = a
    v, tri, head = z["v0"], z["i0_opacity"].reshape(-1, 3).astype(int), z["i0_head"].reshape(-1, 3).astype(int)
    lash = v[:, :3][tri].mean(1) / 1e4                  # eyelashes are on the same picture
    front = z["v0"][:, 2].max() / 1e4
    strip = ~((lash[:, 2] > head_at[2] + .055) & (lash[:, 1] < middle[1] + .0) & (abs(lash[:, 0]) < .055))
    look = lambda a, uv: a[((1 - uv[:, 1]) % 1 * n).astype(int).clip(0, n - 1), (uv[:, 0] % 1 * n).astype(int).clip(0, n - 1)]
    t, at, uv, p3, u3 = scatter(v, tri[strip], 9000, dice)
    on = look(pic, uv)
    good = on[:, 3] > 150
    full = (pic[..., 3] > 150).astype(float)
    bright = on[good][:, :3] @ (.3, .6, .1)
    lit = on[good][:, :3][bright > np.quantile(bright, .2)]     # the dark roots are paint, not color
    tone = np.median(lit, 0)
    raw = tone
    tone = tone * .68 + tone @ (.3, .6, .1) * .2          # paint is always a little stronger than hair
    dark, pale = np.quantile(lit, .1, 0) * .8, np.quantile(lit, .95, 0)
    # which way it is combed, from the hairs in the picture, turned into a direction in the room
    def way(pic, on, uv, p3, u3):
        c, s, g = (look(k, uv) for k in combed(pic, on))
        turn = .5 * np.arctan2(s, c) + np.pi / 2
        d = np.stack([np.cos(turn), -np.sin(turn)], 1)   # the picture's y runs down, uv's up
        a, b = u3[:, 1] - u3[:, 0], u3[:, 2] - u3[:, 0]
        det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
        det = np.where(abs(det) < 1e-9, 1e-9, det)
        i, j = (d[:, 0] * b[:, 1] - d[:, 1] * b[:, 0]) / det, (a[:, 0] * d[:, 1] - a[:, 1] * d[:, 0]) / det
        x = i[:, None] * (p3[:, 1] - p3[:, 0]) + j[:, None] * (p3[:, 2] - p3[:, 0])
        sure = np.hypot(c, s) / (g + 1e-3)
        return x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-9), sure
    flow, sure = way(pic[..., :3], full, uv, p3, u3)
    # the painted scalp counts too, where it is hair and not skin
    _, at2, uv2, p4, u4 = scatter(v, head, 9000, dice)
    c2 = look(skull, uv2)
    face = (abs(at2[:, 0]) < .03) & (at2[:, 2] > head_at[2] + .07) & (at2[:, 1] < middle[1]) & (at2[:, 1] > middle[1] - .06)
    glow = c2[face] @ (.3, .6, .1)                       # not the inside of the mouth
    skin = np.median(c2[face][glow > np.quantile(glow, .6)], 0)
    top = at2[:, 1] > at2[:, 1].max() - .035
    crown = np.median(c2[top], 0)
    far = lambda c: np.abs(c2 / (c2.sum(1, keepdims=True) + 30) - c / (c.sum() + 30)).sum(1) * 300 + np.abs(c2 - c).sum(1) * .5
    features = (at2[:, 2] > head_at[2] + .05) & (at2[:, 1] < middle[1] + .045) & (abs(at2[:, 0]) < .062)        # brows, lashes and eyes are dark too
    features |= (at2[:, 1] < head_at[1]) & (at2[:, 2] > head_at[2] - .03) & (abs(at2[:, 0]) < .052)                                       # and so is the shade under the chin
    back = np.zeros(len(at2), bool)
    if raw @ (.3, .6, .1) > .6 * (skin @ (.3, .6, .1)):    # fair hair is too close to skin to tell by color: no hair in front of the ears or on the forehead
        features = (at2[:, 2] > head_at[2] - .005) & (at2[:, 1] < middle[1] + .06) | (at2[:, 2] > head_at[2] + .045) & (at2[:, 1] < middle[1] + .085)
        back = (at2[:, 2] < head_at[2] - .03) & (at2[:, 1] > at[good][:, 1].min() + .004)
    hairy = (np.minimum(far(crown), far(raw)) < .85 * far(skin)) & ~features | back
    flow2, sure2 = way(skull, np.ones((n, n)), uv2, p4, u4)
    at, flow, sure = (np.concatenate([a[good], b[hairy]]) for a, b in ((at, at2), (flow, flow2), (sure, sure2)))
    low = np.stack([np.zeros(len(at)), np.minimum(at[:, 1], middle[1]), np.full(len(at), middle[2])], 1)     # below the crown the hair hangs round an axis, not a ball
    out = (at - low) * (1, 1, 1); out /= np.linalg.norm(out, axis=1, keepdims=True)
    solid = np.concatenate([v[:, :3][head], v[:, :3][tri[strip]]]) / 1e4
    lay = v[:, 6:8][tri[strip]] / 16384
    def there(j, u, w):
        k = j - len(head)
        q = lay[k.clip(0)]
        a = look(pic, q[:, 0] * (1 - u - w)[:, None] + q[:, 1] * u[:, None] + q[:, 2] * w[:, None])[:, 3]
        return (k < 0) | (a > 110)
    shown = ~hidden(at, out, solid, there)
    at, flow, sure, out = at[shown], flow[shown], sure[shown], out[shown]
    tensor = (flow[:, :, None] * flow[:, None]) * sure[:, None, None]

    floor = at[:, 1].min()
    long = floor < head_at[1] - .14                      # down the back, not ending at the collar
    def near(p, r):
        k = np.exp(-((at - p) ** 2).sum(1) / (2 * r * r))
        return k, k.sum()

    def step(p, last):
        k, m = near(p, .009)
        if m < 1.2: return None
        o = (out * k[:, None]).sum(0); o /= np.linalg.norm(o)
        q = (at * k[:, None]).sum(0) / m
        if np.linalg.norm((q - p) - o * ((q - p) @ o)) > .0055: return None       # past the edge of the hair
        k2, _ = near(p, .016)
        w, e = np.linalg.eigh((tensor * k2[:, None, None]).sum(0))
        d = e[:, 2]
        firm = w[2] / (w.sum() + 1e-9)
        d = d * (1 if d @ last >= 0 else -1)
        d = d * firm + last * .9 + np.array([0, -.2 * (1 if last[1] < 0 else -1) if p[1] < middle[1] + .05 else 0, 0])
        d -= o * (d @ o); d /= np.linalg.norm(d)
        return q, o, d

    def trace(p, d, count):
        path = []
        for _ in range(count):
            s = step(p, d)
            if s is None: break
            q, o, d = s
            q = p + o * ((q - p) @ o)                    # held to the surface, free to lie anywhere along it
            path.append((q, o, d))
            p = path[-1][0] + d * .014
        return path

    picture_w = n + WIDE
    bones = v[np.unique(tri[strip])]
    fine = np.concatenate([bones[:, :3] / 1e4, v[np.unique(head)][:, :3] / 1e4]), np.concatenate([bones[:, 8:16], v[np.unique(head)][:, 8:16]])
    for level, count in enumerate(number):
        rows, tris, paths = [], [], []
        seeds = []
        order = dice.permutation(len(at))
        gap = .0095 if level == 0 else .017
        for i in order:                                  # evenly spread roots
            if len(seeds) >= count: break
            if all(((at[i] - at[j]) ** 2).sum() > gap * gap for j in seeds): seeds.append(i)
        for i in seeds:
            k, _ = near(at[i], .016)                     # from here both ways, so that its root is up at the parting, out of sight
            first = np.linalg.eigh((tensor * k[:, None, None]).sum(0))[1][:, 2]
            a, b = trace(at[i], first, 44), trace(at[i], -first, 44)      # long enough to reach the ends of the longest hair
            if not a or not b: continue
            fall = lambda w: w[0][0][1] - w[-1][0][1] + .25 * .014 * len(w)
            if fall(b) > fall(a): a, b = b, a
            up = [(q, o, -d) for q, o, d in b[:0:-1]]
            path = (up + a)[dice.integers(0, 3):]
            path = path[:max(8, int(len(path) * dice.uniform(.9, 1.04)))]
            if len(path) < 5: continue
            ease = lambda a: np.concatenate([a[:1], (a[:-2] + 2 * a[1:-1] + a[2:]) / 4, a[-1:]])
            line = [np.array(x) for x in zip(*path)]
            for _ in range(3): line = [ease(a) for a in line]
            path = [(q, o / np.linalg.norm(o), d / np.linalg.norm(d)) for q, o, d in zip(*line)]
            q, o, d = path[-1]
            if not long and d[1] < -.8 and q[1] < middle[1] - .03 and near(q + d * .014, .009)[1] < 1.2:       # a tip that hangs past the edge, never below the longest hair
                while len(path) < 40 and q[1] > floor + .012:
                    d = d * .8 + np.array([0, -.2, 0]); d /= np.linalg.norm(d)
                    q = q + d * .012
                    if near(q, .02)[1] < 2: break
                    path.append((q, o, d))
            if long and d[1] < -.6 and q[1] < middle[1] - .03:     # the old hair ends in layers, one a little further in than the other: fall over the edge onto the next, down to the last
                for _ in range(14):
                    q2, o2 = q + d * .012, o
                    k, m = near(q2, .016)
                    if m < 2.5 or q2[1] < floor + .01: break
                    rise = (q2 - (at * k[:, None]).sum(0) / m) @ o
                    q2 = q2 - o * np.clip(rise - .001, -.002, .003)
                    d = (q2 - q) * .5 / .012 + d * .5 + np.array([0, -.1, 0]); d /= np.linalg.norm(d)
                    q = q2
                    path.append((q, o, d))
            paths.append((path, None))
            ends = path[-1][0]                            # hair that hangs free ends in fine tips, no two the same length
            if ends[1] < middle[1] - .09 and path[-1][2][1] < -.6 and (near(ends + path[-1][2] * .03, .014)[1] < 3 if long else near(ends + path[-1][2] * .02, .009)[1] < 1.2):
                for _ in range(2 if level == 0 else 1):
                    tail = path[-min(len(path), int(dice.integers(7, 12))):]
                    q, o, d = tail[-1]
                    tail = list(tail)
                    for _ in range(int(dice.integers(1, 5))):
                        d = d + np.array([0, -.15, 0]) + o * dice.normal(-.02, .03); d = d / np.linalg.norm(d)
                        q = q + d * .009
                        tail.append((q, o, d))
                    paths.append((tail, dice.uniform(-.012, .012)))
        for path, aside in paths:
            fringe = aside is not None
            keep = np.linspace(0, len(path) - 1, min(len(path), (6 if fringe else 11) if level == 0 else (3 if fringe else 5))).round().astype(int)
            lane, wide = int(dice.integers(LANES)), dice.uniform(.008, .0125) * (1 if level == 0 else 1.7) * (.6 if fringe else 1)
            lift, flip, base = dice.uniform(0, .0085), dice.random() < .5, len(rows)
            sway = dice.normal(0, .12)
            for j, k in enumerate(keep):
                q, o, d = path[k]
                f = j / (len(keep) - 1)
                on_top = np.clip((o[1] - .3) / .45, 0, 1)          # on top of the head hair lies flat and even, or the locks look like shingles
                side = np.cross(d, o); side /= np.linalg.norm(side)
                c = q + o * (.001 + .003 * on_top * min(1, f * 6) + lift * min(1, .3 + f * 4) * (1 - .6 * on_top)) + side * (aside or 0)          # every lock has its own height, so they lie over each other and do not cross
                own = fine[1][((fine[0] - c) ** 2).sum(1).argmin()]
                for s in (-1, 1):
                    m = o + side * (s * .38 + sway) * min(1, f * 3) * (1 - .9 * on_top); m /= np.linalg.norm(m)
                    u = n + (lane + (.5 + .48 * s * (-1 if flip else 1))) * WIDE / LANES
                    rows.append([*np.round((c + side * s * wide * min(1, .45 + f * 3) - o * .0016) * 1e4), *np.round(m * 127),
                                 round(u / picture_w * 16384), round((1 - (.004 + .992 * f)) * 16384), *own])
                if j:
                    a = base + j * 2
                    tris += [a - 2, a - 1, a, a, a - 1, a + 1]
        old = z[f"v{level}"].copy()
        used = np.unique(z[f"i{level}_opacity"])
        old[used, 6] = np.round((old[used, 6] / 16384 % 1.0001) * n / picture_w * 16384)
        here = old[used, :3] / 1e4                       # the old strips were lit as a ball, which left every tip facing the floor
        o = here - np.stack([np.zeros(len(here)), np.minimum(here[:, 1], middle[1]), np.full(len(here), middle[2])], 1)
        o /= np.linalg.norm(o, axis=1, keepdims=True)
        o = o * .8 + old[used, 3:6] / 127 * (.2, 0, .2) * (1 - np.clip((o[:, 1:2] - .2) / .3, 0, 1))      # on top exactly as the locks over them are lit
        old[used, 3:6] = np.round(o / np.linalg.norm(o, axis=1, keepdims=True) * 127)
        bald = np.unique(z[f"i{level}_head"])              # the painted scalp sinks a little under the locks, or it shows through them in dark flakes
        bald = bald[old[bald, 1] / 1e4 > middle[1] - .02]
        spot = old[bald, :3] / 1e4
        under = np.array([hairy[((at2 - p) ** 2).sum(1).argsort()[:12]].mean() for p in spot])
        o = spot - middle; o /= np.linalg.norm(o, axis=1, keepdims=True)
        old[bald, :3] = np.round((spot - o * .007 * np.clip((under - .6) / .4, 0, 1)[:, None]) * 1e4)
        z[f"v{level}"] = np.concatenate([old, np.array(rows, old.dtype)])
        z[f"i{level}_opacity"] = np.concatenate([z[f"i{level}_opacity"], np.array(tris, np.uint32) + len(old)])
        print(name, "level", level, len(seeds), "locks", len(tris) // 3, "triangles")
    size = Image.open(io.BytesIO(z["t_head"].tobytes())).size
    paint = np.asarray(Image.open(io.BytesIO(z["t_head"].tobytes())).convert("RGB"), float)
    cell, mark = 1024, np.zeros((1024, 1024))
    ids = (((1 - uv2[:, 1]) % 1 * cell).astype(int).clip(0, cell - 1), (uv2[:, 0] % 1 * cell).astype(int).clip(0, cell - 1))
    yes, all_ = mark.copy(), mark.copy()
    np.add.at(yes, ids, hairy * 1.); np.add.at(all_, ids, 1.)
    share = soft(yes, 9) / (soft(all_, 9) + 1e-3)
    share = ((share - .55) / .35).clip(0, 1)
    share = np.asarray(Image.fromarray((share * 255).astype("u1")).resize(size, Image.BICUBIC), float)[..., None] / 255
    near_hair = ((np.abs(paint - skin).sum(-1, keepdims=True) - .25 * np.abs(crown - skin).sum()) / (.3 * np.abs(crown - skin).sum())).clip(0, 1)
    if back.any():
        sure = mark.copy(); np.add.at(sure, ids, back * 1.)
        sure = ((soft(sure, 14) / (soft(all_, 14) + 1e-3) - .12) / .25).clip(0, 1)
        sure = np.asarray(Image.fromarray((sure * 255).astype("u1")).resize(size, Image.BICUBIC), float)[..., None] / 255
        near_hair, share = np.maximum(near_hair, sure), np.maximum(share, sure)     # down to the last of it at the nape
    base = np.stack([soft(paint[..., k], 12) for k in range(3)], -1)
    new = tone * .93 * ((paint + 4) / (base + 4)).clip(.5, 1.6)
    paint = paint * (1 - share * near_hair) + new * share * near_hair
    b = io.BytesIO(); Image.fromarray(paint.clip(0, 255).astype("u1")).save(b, "WEBP", quality=84, method=6)
    z["t_head"] = np.frombuffer(b.getvalue(), np.uint8)
    flat = pic.copy()
    flat[..., :3] = even(pic[..., :3], (pic[..., 3] > 20).astype(float), tone * .9, .25)     # the old strips are the shade between the locks
    lanes = np.asarray(Image.fromarray(locks(tone, dark, pale, dice).round().astype("u1"), "RGBA").resize((WIDE, n), Image.LANCZOS))
    both = Image.fromarray(np.concatenate([flat.round().clip(0, 255).astype("u1"), lanes], 1), "RGBA")
    b = io.BytesIO(); both.save(b, "WEBP", quality=80, method=6, exact=True, alpha_quality=50)
    z["t_opacity"] = np.frombuffer(b.getvalue(), np.uint8)
    if "t_opacity-n" in z:
        bump = Image.open(io.BytesIO(z["t_opacity-n"].tobytes())).convert("RGB")
        w = Image.new("RGB", (bump.width * picture_w // n, bump.height), (128, 128, 255)); w.paste(bump, (0, 0))
        b = io.BytesIO(); w.save(b, "WEBP", quality=80)
        z["t_opacity-n"] = np.frombuffer(b.getvalue(), np.uint8)
    return z


def faded(v, tri, n, wide=.045):
    """Hair pieces end where their mesh ends, which shows as a cut edge. This thins them out toward it."""
    from PIL import ImageDraw
    _, same = np.unique(v[:, :3], axis=0, return_inverse=True)            # corners in the same spot are one corner
    same = same.ravel()
    edges = {}
    for t in {tuple(sorted(same[t])): t for t in tri}.values():           # a piece is modeled from both sides
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            edges.setdefault(tuple(sorted((same[a], same[b]))), []).append((a, b))
    im = Image.new("L", (n, n)); pen = ImageDraw.Draw(im)
    uv = v[:, 6:8] / 16384
    at = lambda k: (uv[k, 0] % 1 * n, (1 - uv[k, 1]) % 1 * n)
    for pair in edges.values():
        if len(pair) == 1: pen.line([at(pair[0][0]), at(pair[0][1])], fill=255, width=3)
    line = np.asarray(im) > 0
    y, x = np.nonzero(line)
    print("   loose edges", sum(len(e) == 1 for e in edges.values()), "of", len(edges))
    if not len(y): return np.ones((n, n))
    near = np.exp(-(soft(line.astype(float), n * wide / 4) * n * wide / 3) ** 2)
    return np.clip(near, 0, 1)


def match(z, name, head_at):
    """Short hair: the strips as they are, in the one shade of the hair painted on the head under them."""
    z = dict(z)
    pic = np.asarray(Image.open(io.BytesIO(z["t_opacity"].tobytes())).convert("RGBA"), float)
    skull = np.asarray(Image.open(io.BytesIO(z["t_head"].tobytes())).convert("RGB").resize((1024, 1024)), float)
    v, tri, head = z["v0"], z["i0_opacity"].reshape(-1, 3).astype(int), z["i0_head"].reshape(-1, 3).astype(int)
    dice = np.random.default_rng(5)
    look = lambda a, uv: a[((1 - uv[:, 1]) % 1 * len(a)).astype(int).clip(0, len(a) - 1), (uv[:, 0] % 1 * len(a)).astype(int).clip(0, len(a) - 1)]
    mid = v[:, :3][tri].mean(1) / 1e4
    strip = ~((mid[:, 2] > head_at[2] + .055) & (mid[:, 1] < head_at[1] + .09) & (abs(mid[:, 0]) < .055))     # not the lashes
    _, at, uv, _, _ = scatter(v, tri[strip], 3000, dice)
    here = look(pic, uv); good = here[:, 3] > 150
    _, at2, uv2, _, _ = scatter(v, head, 9000, dice)
    c2 = look(np.stack([soft(skull[..., k], 3) for k in range(3)], -1), uv2)
    under = np.array([((at[good] - p) ** 2).sum(1).min() < .012 ** 2 for p in at2])
    light = c2 @ (.3, .6, .1)
    strips, scalp = np.median(here[good][:, :3], 0), np.median(c2[under], 0)
    print(name, "strips", strips.round(), "scalp", scalp.round(), "points", under.sum())
    n, spots, count = len(pic), np.zeros((*pic.shape[:2], 3)), np.zeros(pic.shape[:2])      # each place takes the shade it lies on
    ids = ((1 - uv[:, 1]) % 1 * n).astype(int).clip(0, n - 1), (uv[:, 0] % 1 * n).astype(int).clip(0, n - 1)
    dark = light < np.quantile(light[under], .8)          # hair, not the skin beside it
    for a, b, p in zip(*ids, at):
        d = ((at2[dark] - p) ** 2).sum(1)
        spots[a, b] += c2[dark][np.argsort(d)[:8]].mean(0); count[a, b] += 1
    here = soft(count, n / 50) + 1e-4
    tone = np.stack([(soft(spots[..., k], n / 50) + scalp[k] * 1e-4) / here for k in range(3)], -1)
    flat = pic.copy()
    flat[..., :3] = np.clip(tone * ((pic[..., :3] + 4) / (grow(pic[..., :3], (pic[..., 3] > 20).astype(float), 14) + 4)).clip(.5, 1.8), 0, 255)
    used = np.zeros(pic.shape[:2])                       # leave the lashes' corner of the picture alone
    _, _, uv3, _, _ = scatter(v, tri[~strip], 4000, dice) if (~strip).any() else (0, 0, np.zeros((0, 2)), 0, 0)
    n = len(pic)
    np.add.at(used, (((1 - uv3[:, 1]) % 1 * n).astype(int).clip(0, n - 1), (uv3[:, 0] % 1 * n).astype(int).clip(0, n - 1)), 1)
    lash = soft(used, n / 100) > .01 * max(used.max(), 1)
    flat = np.where(lash[..., None], pic, flat)
    flat[..., 3] *= np.where(lash, 1, faded(v, tri[strip], n))
    b = io.BytesIO(); Image.fromarray(flat.round().clip(0, 255).astype("u1"), "RGBA").save(b, "WEBP", quality=86, exact=True)
    z["t_opacity"] = np.frombuffer(b.getvalue(), np.uint8)
    for i in (0, 1):                                      # and facing the way the head under them faces, so the light falls the same
        a = z[f"v{i}"].copy()
        on, base = np.unique(z[f"i{i}_opacity"].reshape(-1, 3)[strip if i == 0 else slice(None)]), np.unique(z["i0_head"])
        for k in on:
            d = ((v[base][:, :3] - a[k, :3].astype(float)) ** 2).sum(1)
            near = np.argsort(d)[:6]
            o = v[base[near], 3:6].sum(0); a[k, 3:6] = np.round(o / np.linalg.norm(o) * 127)
        z[f"v{i}"] = a
    return z
