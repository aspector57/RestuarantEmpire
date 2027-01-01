"""Clothes that are worn and not painted on. Where cloth meets bare skin (a sleeve, a neckline, a cuff, a skirt), the bodies
only change color. This cuts the surface along that line, lifts the cloth off the skin, and gives its edge a thickness and
a shadow. The pictures stay in place, so the game can still dye the clothes. Used by people.py when it packs everybody."""
import io
import numpy as np
from PIL import Image, ImageFilter
from shirts import same, dense, packed, normals, webp, draw, step, unit

SIZE = 1024
# Where each body is bare, besides the hands: some cloth is the color of skin, so color alone cannot say.
BARE = {"Female_Adult_03": "arms chest", "Female_Adult_08": "arms", "Female_Adult_17": "arms chest", "Female_Party_02": "arms", "Medical_Female_01": "arms",
        "Male_Adult_08": "arms", "Business_Female_04": "chest", "Female_Adult_11": "chest"}
LIKE_SKIN = ("Business_Female_03", "Female_Adult_05", "Female_Adult_06", "Female_Adult_09", "Male_Adult_02", "Male_Adult_07",
             "Regular_Male_2", "Regular_Female_1", "Regular_Female_3")     # their cuffs have an edge of their own
NECKED = ("Female_Adult_08", "Female_Party_02")           # a low neckline, where the neck is part of the head
# A shirt painted between the two halves of a jacket: where it is on the picture (left, right, top, bottom). It is the bluer of the two.
UNDER = {"Medical_Female_01": (.455, .54, .46, .84)}
FOLDS = 1.45                                              # every crease in the cloth, this much deeper
LIFT = {"front": .007, "arms": .0075, "hands": .004, "chest": .004, "neck": .004}        # how far cloth stands off, in meters


def soft(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).filter(ImageFilter.GaussianBlur(r)), float) / 255


def picture(z, key):
    return np.asarray(Image.open(io.BytesIO(z[key].tobytes())).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS), float)


def sample(pic, uv):
    x, y = ((uv % 1.0001) * (1, -1) + (0, 1)).T
    return pic[((y % 1.0001) * SIZE).astype(int).clip(0, SIZE - 1), (x * SIZE).astype(int).clip(0, SIZE - 1)]


def bare(z, hands, p, uv, tri):
    """How much of the picture is skin, by its likeness to the back of this person's own hands."""
    pic = picture(z, "t_body")
    tone = sample(pic, uv[hands])
    tone = tone[tone.sum(1) > 120]
    tint = lambda c: np.stack([np.log((c[..., 0] + 8) / (c[..., 1] + 8)), np.log((c[..., 1] + 8) / (c[..., 2] + 8))], -1)
    mid, light = np.median(tint(tone), 0), np.median(tone.sum(1))
    off = np.abs(tint(np.asarray(Image.fromarray(pic.astype("u1")).filter(ImageFilter.GaussianBlur(2)), float)) - mid)
    bright = pic.sum(2)
    return ((off[..., 0] < .17) & (off[..., 1] < .2) & (bright > light * .5) & (bright < light * 1.5)).astype(float)


def split(rows, m, tri, want):
    """Cut every wanted edge (a pair of places) in half, in all the triangles that share it."""
    n = m.max() + 1
    key = lambda e: np.sort(m[e], 1) @ np.array([n, 1])
    want = np.unique(np.sort(want, 1) @ np.array([n, 1]))
    new, rows, out, at = {}, list(rows), [], len(rows)
    hit = np.stack([np.isin(key(tri[:, [k, (k + 1) % 3]]), want) for k in range(3)], 1)
    def half(a, b):
        k = (min(a, b), max(a, b))
        if k not in new: new[k] = len(rows); rows.append((rows[a] + rows[b]) / 2)
        return new[k]
    for t, h in zip(tri, hit):
        c = h.sum()
        if c == 0: out.append(t); continue
        if c == 3:
            a, b, d = t; x, y, z = half(a, b), half(b, d), half(d, a)
            out += [(a, x, z), (x, b, y), (z, y, d), (x, y, z)]; continue
        while not h[0] or (c == 2 and not h[1]): t, h = np.roll(t, -1), np.roll(h, -1)
        a, b, d = t; x = half(a, b)
        if c == 1: out += [(a, x, d), (x, b, d)]
        else: y = half(b, d); out += [(x, b, y), (a, x, y), (a, y, d)]
    return np.array(rows), np.array(out)


def rounder(rows, tri, bend=.003):
    """Long flat triangles over a curve get a corner in the middle, out where the curve runs: round shoulders, not folded paper."""
    m = same(rows[:, :3])
    n = np.zeros((m.max() + 1, 3)); np.add.at(n, m, rows[:, 3:6]); n = unit(n)[m]
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    a, b = e.T
    d = rows[b, :3] - rows[a, :3]
    up = (d * n[b]).sum(1)[:, None] * n[b] - (d * n[a]).sum(1)[:, None] * n[a]
    rise = np.linalg.norm(up, axis=1) * .25
    fair = (n[a] * n[b]).sum(1) > .55                      # not over a real crease
    on = (rise > bend) & fair & (np.linalg.norm(d, axis=1) > .03)
    if not on.any(): return rows, tri
    big = m.max() + 1
    key = lambda e: np.sort(m[e], 1) @ np.array([big, 1])
    k, i = np.unique(key(e[on]), return_index=True)
    # split() puts the corner in the middle; then each goes out to the curve.
    old = len(rows)
    lift = {}
    for j in np.nonzero(on)[0][i]: lift[key(e[j:j + 1])[0]] = up[j] * .19
    new, tri2 = split(rows, m, tri, m[e[on]])
    mid = {}
    for (x, y) in e[on]:
        c = np.round((rows[x, :3] + rows[y, :3]) / 2 * 2e4).astype(int)
        mid[tuple(c)] = lift[key(np.array([[x, y]]))[0]]
    for q in range(old, len(new)):
        c = np.round(new[q, :3] * 2e4).astype(int)
        if tuple(c) in mid: new[q, :3] += mid[tuple(c)]
        new[q, 3:6] = unit(new[q, 3:6])
    return new, tri2


def raised(rows, tri, line, lift, still):
    """Lift cloth along a line, and close the gap with an edge that rolls over and under. Gives the corners and triangles to add."""
    m = same(rows[:, :3])
    n = m.max() + 1
    place = np.zeros((n, 3)); place[m] = rows[:, :3]
    f = np.cross(rows[tri[:, 1], :3] - rows[tri[:, 0], :3], rows[tri[:, 2], :3] - rows[tri[:, 0], :3])
    out = np.zeros((n, 3)); out_ = np.zeros((n, 3)); np.add.at(out_, m, rows[:, 3:6]); out = unit(out_)
    a, b = m[line[:, 0]], m[line[:, 1]]
    ok = a != b
    line, lift = line[ok], lift[ok]; a, b = a[ok], b[ok]
    # Away from the cloth, along the surface.
    off = np.zeros((n, 3))
    side = unit(np.cross(place[b] - place[a], out[a] + out[b]))
    np.add.at(off, a, side); np.add.at(off, b, side)
    for _ in range(2):                                    # a hem is an even line
        s, c = off.copy() * 0, np.zeros(n); np.add.at(s, a, off[b]); np.add.at(s, b, off[a])
        off += unit(s)
        q, c = np.zeros((n, 3)), np.zeros(n)
        np.add.at(q, a, place[b]); np.add.at(q, b, place[a]); np.add.at(c, a, 1); np.add.at(c, b, 1)
        two = c == 2
        place[two] = place[two] * .5 + q[two] / 2 * .5
    off = unit(off - (off * out).sum(1)[:, None] * out)
    tall = np.zeros(n); np.maximum.at(tall, a, lift); np.maximum.at(tall, b, lift)
    edge = np.unique(np.r_[a, b])
    new = rows.copy(); new[:, :3] = place[m]
    mine = np.unique(tri)
    d = np.full(len(mine), 9.); near = np.zeros(len(mine), int)
    for i in range(0, len(mine), 400):
        k = np.linalg.norm(rows[mine[i:i + 400], None, :3] - place[edge][None], axis=2)
        near[i:i + 400] = k.argmin(1); d[i:i + 400] = k.min(1)
    h = tall[edge[near]]
    grow = h * (.3 * step(.1, .03, d) + .7 * step(.045, 0, d))
    cloth = new.copy(); cloth[mine, :3] += out[m[mine]] * grow[:, None]
    # Colors for the edge come from a little way inside the cloth, past the blur of the line.
    inner = np.zeros((n, 2)); many = np.zeros(n)
    got = {}
    on = np.isin(m, edge)
    for t in tri:
        k = [x for x in t if on[m[x]]]; r = [x for x in t if not on[m[x]]]
        for x in k:
            for y in r:
                l = np.linalg.norm(rows[y, :3] - rows[x, :3])
                got.setdefault(x, []).append((l, (rows[y, 6:8] - rows[x, 6:8]) * min(.8, .005 / max(l, 1e-6))))
    pull = {x: np.mean([g[1] for g in v], 0) for x, v in got.items() if m[x] not in still}
    ring, tris = [], []
    ids = {}
    def corner(x):
        if x in ids: return ids[x]
        k = m[x]; p, o, w, t = place[k], out[k], off[k], tall[k]
        uv = rows[x, 6:8] + pull.get(x, 0)
        ids[x] = len(ring)
        for at, way, more in ((p + o * t, o, 1), (p + o * t * .85 + w * .0016, unit(o + w), 1.1), (p + o * t * .35 + w * .0014, unit(w * 1.2 - o * .3), 1.3), (p - o * .0025 - w * .003, unit(w - o), 1.5)):
            r = rows[x].copy(); r[:3], r[3:6], r[6:8] = at, way, rows[x, 6:8] + (uv - rows[x, 6:8]) * more / 1.5
            ring.append(r)
        return ids[x]
    base = len(rows)
    for x, y in line:
        i, j = corner(x) + base, corner(y) + base
        for k in range(3): tris += [(i + k, i + k + 1, j + k), (j + k, i + k + 1, j + k + 1)]
    tris = np.array(tris)
    for x in pull: cloth[x, 6:8] += pull[x] * .5           # no rim of skin on the cloth itself
    add = np.array(ring)
    every = np.concatenate([cloth, add])
    f = np.cross(every[tris[:, 1], :3] - every[tris[:, 0], :3], every[tris[:, 2], :3] - every[tris[:, 0], :3])
    wrong = (f * every[tris[:, 0], 3:6]).sum(1) < 0
    tris[wrong] = tris[wrong][:, ::-1]
    return new, every, tris


def worn(z, name, joints):
    """Everybody's clothes, lifted off the skin. Only for the detailed body: from far away nobody can tell."""
    z = dict(z)
    J = {n: i for i, n in enumerate(joints)}
    v, tri = z["v0"], z["i0_body"].reshape(-1, 3).astype(int)
    used, tri = np.unique(tri, return_inverse=True); tri = tri.reshape(-1, 3)
    q, at = v[used], z["at"]
    wide = lambda a: np.concatenate([a[:, :3] / 1e4, unit(a[:, 3:6] / 127), a[:, 6:8] / 16384, dense(a[:, 8:12], a[:, 12:16], len(J))], 1)
    rows = wide(q)
    rows, tri = rounder(rows, tri)
    limb = lambda *w: [i for n, i in J.items() if any(k in n for k in w)]
    places = [("hands", lambda r: r[:, 8:][:, limb("Hand", "Finger", "Forearm")].sum(1) > .5)] * (name not in LIKE_SKIN)
    for k in BARE.get(name, "").split():
        places.append((k, {"arms": lambda r: r[:, 8:][:, limb("Hand", "Finger", "Forearm", "UpperArm")].sum(1) > .4,
                           "chest": lambda r: (r[:, 1] > at[J["Spine1"]][1]) & (r[:, 8:][:, limb("UpperArm", "Forearm", "Hand", "Finger")].sum(1) < .6)}[k]))
    if name in UNDER:
        places.append(("front", lambda r: (r[:, 2] > at[J["Spine1"]][2]) & (np.abs(r[:, 0]) < .16) & (r[:, 1] > at[J["Pelvis"]][1] - .12) & (r[:, 8:][:, limb("UpperArm", "Forearm", "Hand", "Finger")].sum(1) < .5)))
    hand = np.isin(rows[:, 8:].argmax(1), limb("Hand", "Finger"))
    skin = bare(z, hand, rows[:, :3], rows[:, 6:8], tri)
    if name in UNDER:
        left, right, top, end = UNDER[name]
        y, x = np.mgrid[:SIZE, :SIZE] / SIZE
        pic = picture(z, "t_body")
        cool = pic[..., 2] - pic[..., 0]
        here = (x > left) & (x < right) & (y > top) & (y < end)
        strip = soft(soft((here & (cool > 9)).astype(float), 3) > .5, 1)[..., None]
        z["t_body"] = webp(pic * (1 - strip) + pic * (.24, .35, .56) * strip, 92)        # navy: clearly another color, so the dye leaves it alone
        skin = np.where(here, np.maximum(skin, soft(soft((cool > 9).astype(float), 3) > .5, 1)), skin)
    field = soft(skin, 2.5)
    kind = lambda r: np.select([f(r) for _, f in places][::-1], range(len(places))[::-1], -1) if places else np.full(len(r), -1)

    def sides(rows, tri):
        """True where skin shows, place by place, without specks: rings, watches, freckles."""
        m = same(rows[:, :3])
        s = np.zeros(m.max() + 1); c = np.zeros(len(s))
        np.add.at(s, m, sample(field, rows[:, 6:8]) * (kind(rows) >= 0)); np.add.at(c, m, 1)
        s = s / c > .5
        e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); e = m[e]
        p = np.zeros((len(s), 3)); p[m] = rows[:, :3]
        for _ in range(2):
            par = np.arange(len(s)); link = e[s[e[:, 0]] == s[e[:, 1]]]
            while True:
                new = par.copy(); low = par[link].min(1)
                np.minimum.at(new, link[:, 0], low); np.minimum.at(new, link[:, 1], low); new = new[new]
                if (new == par).all(): break
                par = new
            for g in np.unique(par):
                i = np.nonzero(par == g)[0]
                if np.linalg.norm(np.ptp(p[i], axis=0)) < .075: s[i] = ~s[i[0]]
        return m, s

    for size in (.03, .014):                              # finer triangles along the line
        m, s = sides(rows, tri)
        on = s[m[tri]].any(1) & ~s[m[tri]].all(1)
        e = np.concatenate([tri[on][:, [0, 1]], tri[on][:, [1, 2]], tri[on][:, [2, 0]]])
        long = np.linalg.norm(rows[e[:, 0], :3] - rows[e[:, 1], :3], axis=1) > size
        if long.any(): rows, tri = split(rows, m, tri, m[e[long]])
    m, s = sides(rows, tri)
    mixed = s[m[tri]].any(1) & ~s[m[tri]].all(1)
    keep, todo = tri[~mixed], tri[mixed]
    skins, cloths = [t for t in keep if s[m[t[0]]]], [t for t in keep if not s[m[t[0]]]]
    where, new, extra = {}, {}, list(rows)                # where the line crosses each edge, as seen in the picture
    grid = np.linspace(.04, .96, 24)
    def cross(a, b):                                      # a is skin, b is cloth
        k = (m[a], m[b])
        if k not in where:
            along = sample(field, rows[a, 6:8] * (1 - grid[:, None]) + rows[b, 6:8] * grid[:, None]) > .5
            where[k] = float(np.clip(grid[0] if not along.any() else grid[np.nonzero(along)[0].max()], .12, .88))
        if (a, b) not in new:
            new[a, b] = len(extra); extra.append(rows[a] * (1 - where[k]) + rows[b] * where[k])
        return new[a, b]
    lines = []
    for t in todo:
        h = s[m[t]]
        alone = h.sum() == 1
        while h[0] != alone or h[1] == h[0] or h[2] == h[0]: t, h = np.roll(t, -1), np.roll(h, -1)
        a, b, c = t
        x, y = (cross(a, b), cross(a, c)) if alone else (cross(b, a), cross(c, a))
        one, two = [(a, x, y)], [(x, b, c), (x, c, y)]
        (skins if alone else cloths).extend(one); (cloths if alone else skins).extend(two)
        lines.append((x, y) if alone else (y, x))         # the cloth is on the left of the line
    rows = np.array(extra)
    cloths, skins = np.array(cloths, int).reshape(-1, 3), np.array(skins, int).reshape(-1, 3)
    m = same(rows[:, :3])
    # The open edge at the neck, where the head's own neck begins.
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    _, i, c = np.unique(np.sort(m[e], 1), axis=0, return_inverse=True, return_counts=True)
    rim = e[c[i.ravel()] == 1]
    neck = at[J["Neck"]]
    open_ = (np.linalg.norm(rows[rim, :3].mean(1) - neck, axis=1) < .17) & (sample(field, rows[rim, 6:8].mean(1)) < .5) & (name in NECKED)
    rims = rim.ravel()
    lines, rim = np.array(lines, int).reshape(-1, 2), rim[open_]
    names = [n for n, _ in places]
    k = kind(rows)
    lift = np.array([LIFT[names[max(k[a], k[b], 0)]] for a, b in lines] + [LIFT["neck"]] * len(rim))
    line = np.concatenate([lines, rim])
    deep = np.asarray(Image.open(io.BytesIO(z["t_body-n"].tobytes())).convert("RGB"), float) / 127.5 - 1
    mine = 1 + (FOLDS - 1) * (1 - np.asarray(Image.fromarray((field * 255).astype("u1")).resize(deep.shape[1::-1]), float) / 255)
    deep[..., :2] *= mine[..., None]
    z["t_body-n"] = webp((unit(deep) + 1) * 127.5, 82)
    if len(skins):                                        # the cloth throws a little shadow on the skin beside it
        pic = picture(z, "t_body")
        uv = (rows[:, 6:8] * (1, -1) + (0, 1)) % 1.0001
        _, mine = draw(uv, skins, np.zeros((len(rows), 1)), SIZE)
        near = soft(1 - skin, 7) * soft(skin, 1) * mine
        z["t_body"] = webp(pic * (1 - .5 * near[..., None] * (.9, 1, 1.05)), 86)
    body = np.concatenate([skins, cloths])
    if len(line):
        flat, high, tris = raised(rows, cloths, line, lift, set(m[rims].tolist()) - set(m[rim].ravel().tolist()))
        n = len(flat)
        body = np.concatenate([skins, cloths + n, tris + n])        # the skin keeps its corners; the cloth has its own
        rows = np.concatenate([flat, high])
    used, body = np.unique(body, return_inverse=True); rows = rows[used]
    joint, weight = packed(rows[:, 8:])
    made = np.concatenate([np.round(rows[:, :3] * 1e4), np.round(unit(rows[:, 3:6]) * 127), np.round(rows[:, 6:8] * 16384), joint, weight], 1).astype(v.dtype)
    z["i0_body"] = (body.ravel() + len(v)).astype(z["i0_body"].dtype)
    z["v0"] = np.concatenate([v, made])
    used = np.unique(np.concatenate([z[k] for k in z if k.startswith("i0_")]))     # drop the corners of the old body
    back = np.zeros(len(z["v0"]), int); back[used] = np.arange(len(used))
    for k in list(z):
        if k.startswith("i0_"): z[k] = back[z[k]].astype(z[k].dtype)
    z["v0"] = z["v0"][used]
    return z
