"""A shirt that is cloth and not skin: its own surface, loose off the body, with folds, hems that turn under, and a collar.

The bodies come with the top painted on them. This lifts the torso and the short sleeves off as a second surface, hangs
it, and gives it its own picture. What was under it is thrown away, so nothing can poke through. Used by regulars.py."""
import io
import numpy as np
from PIL import Image, ImageFilter

PX = 930                                                   # pixels to a meter of cloth
SIZE = 1536
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def same(p):
    """One number for all corners in one place, though the picture is cut there."""
    return np.unique(np.round(p * 2e4).astype(int), axis=0, return_inverse=True)[1].ravel()


def dense(joint, weight, n):
    w = np.zeros((len(joint), n))
    for k in range(4): np.add.at(w, (np.arange(len(w)), joint[:, k].astype(int)), weight[:, k] / 255)
    return w


def packed(w):
    best = np.argsort(-w, axis=1)[:, :4]
    k = np.take_along_axis(w, best, 1)
    k = np.round(k / k.sum(1, keepdims=True) * 255).astype(int)
    k[:, 0] += 255 - k.sum(1)
    return best, k


def finer(a, tri):
    """Every triangle into four. `a` is a list of arrays that go halfway with the corners."""
    e = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1)
    u, i = np.unique(e, axis=0, return_inverse=True)
    i = i.ravel().reshape(3, -1) + len(a[0])
    a = [np.concatenate([x, (x[u[:, 0]] + x[u[:, 1]]) / 2]) for x in a]
    x, y, z = tri.T
    return a, np.concatenate([np.stack(k, 1) for k in ((x, i[0], i[2]), (i[0], y, i[1]), (i[2], i[1], z), (i[0], i[1], i[2]))])


def normals(p, tri, m):
    n = np.zeros((m.max() + 1, 3))
    f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    for k in range(3): np.add.at(n, m[tri[:, k]], f)
    return unit(n)[m]


def rims(tri, m):
    """The open edges of the cloth, by corner."""
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    _, i, c = np.unique(np.sort(m[e], 1), axis=0, return_inverse=True, return_counts=True)
    return e[c[i.ravel()] == 1]


def ease(p, tri, m, hold, rounds):
    e = m[np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])]
    q = np.zeros((m.max() + 1, 3)); q[m] = p
    fixed = np.zeros(len(q)); np.maximum.at(fixed, m, hold)
    many = np.zeros(len(q)); np.add.at(many, e.ravel(), 1)
    for _ in range(rounds):
        s = np.zeros_like(q); np.add.at(s, e[:, 0], q[e[:, 1]]); np.add.at(s, e[:, 1], q[e[:, 0]])
        q += (s / many[:, None] - q) * (.5 * (1 - fixed))[:, None]
    return q[m]


def folds(p, at, J, arm, top):
    """How far each place stands out, in millimeters: pulls from the armpits, a crumple at the waist, and pleats at the hem."""
    x, y, z = p.T
    way = np.arctan2(x, z)
    h = np.zeros(len(p))
    hip = at[J["Pelvis"]][1]
    wave = lambda t: np.maximum(0, np.sin(t)) ** 1.6 * 2 - .7     # cloth folds sharply and lies flat between
    waist = np.exp(-((y - hip - .11) / .085) ** 2)
    h += 2.6 * waist * wave(y * 105 + 1.9 * np.sin(way * 2 + .6) + 1.1 * np.sin(way * 5 + 2)) * (.55 + .45 * np.sin(way * 3 + 1))
    h += 3.2 * step(hip + .2, hip - .05, y) * wave(way * 8 + 1.5 * np.sin(y * 17 + way))
    for s, side in (("L", 1), ("R", -1)):
        pit = at[J[s + " UpperArm"]] + (-.035 * side, -.1, 0)
        d = p - pit
        far = np.linalg.norm(d, axis=1)
        turn = np.arctan2(d[:, 1], d[:, 0] * side)
        h += 3.4 * np.exp(-far / .1) * step(0, .035, far) * wave(turn * 7 + far * 20 + side)
    h *= step(top - .0, top - .1, y)
    a, b = at[J["L UpperArm"]], at[J["L Forearm"]]
    d = unit(b - a)
    t = (np.stack([abs(x), y, z], 1) - a) @ d
    h += arm * 2.4 * wave(t * 95 + 2.2 * np.sin(np.arctan2(z - a[2], y - a[1]) * 2)) * step(.03, .09, t)
    return h


def draw(uv, tri, values, size):
    out, hit = np.zeros((size, size, values.shape[1])), np.zeros((size, size), bool)
    at = uv * size
    for t in tri:
        a, b, c = at[t]
        lo = np.floor(np.min([a, b, c], 0)).astype(int).clip(0, size); hi = (np.ceil(np.max([a, b, c], 0)).astype(int) + 1).clip(0, size)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        k = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d
        m = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d
        on = (k > -.05) & (m > -.05) & (k + m < 1.05)
        v = values[t]
        out[lo[1]:hi[1], lo[0]:hi[0]][on] = (v[0] + k[..., None] * (v[1] - v[0]) + m[..., None] * (v[2] - v[0]))[on]
        hit[lo[1]:hi[1], lo[0]:hi[0]] |= on
    for _ in range(8):
        for s, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            near = np.roll(hit, s, ax) & ~hit
            out[near] = np.roll(out, s, ax)[near]; hit |= near
    return out, hit


def webp(a, quality):
    b = io.BytesIO(); Image.fromarray(a.clip(0, 255).astype("u1")).save(b, "WEBP", quality=quality, method=6)
    return np.frombuffer(b.getvalue(), np.uint8)


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).filter(ImageFilter.GaussianBlur(r)), float) / 255


def collar(loop, body, skin, mid, n):
    """A band round the neck and the leaf folded over it, down to two points. `loop` is the neckline."""
    way = np.arctan2(loop[:, 0] - mid[0], loop[:, 2] - mid[2])
    order = np.argsort(way); way = way[order]; loop = loop[order]
    line = lambda a, v: np.interp(a, way, v[order] if len(v) == len(order) and v is not loop[:, 1] else v, period=2 * np.pi)
    out = np.hypot(loop[:, 0] - mid[0], loop[:, 2] - mid[2])
    wide, tall = (lambda a: np.interp(a, way, out, period=2 * np.pi)), (lambda a: np.interp(a, way, loop[:, 1], period=2 * np.pi))
    u = np.linspace(-1, 1, 65)                            # from one front edge round the back to the other
    half = np.pi - .045
    base = np.pi + u * half
    front = step(1.5, .1, np.pi - np.abs(u) * half)
    place = lambda a, r, y: np.stack([mid[0] + r * np.sin(a), y, mid[2] + r * np.cos(a)], 1)
    high = .034 - .014 * front
    rows = [place(base, wide(base) + .001 - .004 * t, tall(base) + high * t) for t in (-.15, .35, .7, 1)]
    spread = .36 * np.sign(u) * np.abs(u) ** 7            # the points lie away from the middle
    long = .046 + .03 * np.abs(u) ** 5
    length = [0, 0, 0, 0]
    for t in (.06, .2, .4, .6, .8, 1):
        a = base - spread * t
        r = wide(base) - .003 + .0045 * min(1, t * 8) + long * t * (.62 - .25 * front)
        y = tall(base) + high + .0025 * (t < .1) - long * t * (.8 + .1 * front)
        rows.append(place(a, r, y)); length.append(t)
    p = np.array(rows)
    lift = np.stack([.6 * np.sin(base), np.full(len(u), .8), .6 * np.cos(base)], 1)
    for i in range(5, len(p)):                            # it lies on the shoulders
        for _ in range(5):
            near = ((p[i][:, None] - body[None]) ** 2).sum(2).argsort(1)[:, :6]
            way_out = unit(skin[near].mean(1))
            short = np.clip(.0055 + .002 * (i > 6) - ((p[i] - body[near].mean(1)) * way_out).sum(1), 0, .02)
            short = np.convolve(np.pad(short, 3, "edge"), np.array([1, 2, 3, 4, 3, 2, 1]) / 16, "valid")
            p[i] += lift * short[:, None]
    for _ in range(2): p[5:, 1:-1] = (p[5:, :-2] + 2 * p[5:, 1:-1] + p[5:, 2:]) / 4
    count, w = len(p), len(u)
    i, k = (x.ravel() for x in np.meshgrid(np.arange(count - 1), np.arange(w - 1), indexing="ij"))
    tri = np.concatenate([np.stack([i * w + k, i * w + k + 1, i * w + k + w], 1), np.stack([i * w + k + 1, i * w + k + w + 1, i * w + k + w], 1)])
    down = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, w // 2], axis=0), axis=1))])
    uv = np.stack([np.broadcast_to(1010 + u * 210, (count, w)), np.broadcast_to((860 + down * PX)[:, None], (count, w))], 2).reshape(-1, 2) / SIZE
    leaf = np.broadcast_to(np.array(length)[:, None], (count, w)).ravel()
    return p.reshape(-1, 3), uv, tri, leaf, np.broadcast_to(u, (count, w)).ravel()


def shirt(body, at, J, kind):
    """Take the top off `body`. Gives the body without it, the shirt as loose arrays, and its two pictures."""
    p, nrm, uv, joint, weight, tri = body
    mid = uv[tri].mean(1)
    torso = (mid[:, 0] > .35) & (mid[:, 0] < .65) & (mid[:, 1] > .14)
    sleeve = ((mid[:, 0] < .28) | (mid[:, 0] > .72)) & (mid[:, 1] > .436) & (mid[:, 1] < .56)
    a, b, c = (p[tri[:, k]] for k in range(3))            # the old hem has a lip turned up inside it, which is not the edge
    out = np.cross(b - a, c - a); middle = (a + b + c) / 3 - (0, 0, .01)
    lip = torso & (middle[:, 1] < at[J["Pelvis"]][1] + .06) & ((out * middle * (1, 0, 1)).sum(1) <= .25 * np.linalg.norm(out, axis=1) * np.linalg.norm(middle * (1, 0, 1), axis=1))
    used, t = np.unique(tri[(torso & ~lip) | sleeve], return_inverse=True); t = t.reshape(-1, 3)
    q, w = p[used].copy(), dense(joint[used], weight[used], len(at))
    old = uv[used]
    arm = ((old[:, 0] < .3) | (old[:, 0] > .7)).astype(float)
    left = old[:, 0] > .7
    flat = np.where(arm[:, None] > 0, (old - np.stack([np.where(left, .857, .143), np.full(len(old), .5)], 1)) / .66, (old - (.5, .54)) / .54) * (1, -1) * PX     # a flat pattern, in pixels
    flat += np.where(arm[:, None] > 0, np.stack([np.full(len(old), 1010), np.where(left, 200, 500)], 1), (300, 768))
    neckline = at[J["Neck"]][1] - .05
    # hems: three rows down from every open edge but the neck, then a narrow one turned in
    m = same(q)
    rim = rims(t, m)
    nape = np.hypot(q[rim[:, 0]][:, 0], q[rim[:, 0]][:, 2]) < .1
    nape &= q[rim[:, 0]][:, 1] > neckline - .03
    loop = q[np.unique(rim[nape])]
    edge, rim = np.zeros(len(q)), rim[~nape]
    under = [q, w, flat, arm[:, None], edge[:, None], np.zeros((len(q), 3))]
    solid = ~np.isin(joint[np.arange(len(p)), weight.argmax(1)], [v for k, v in J.items() if any(x in k for x in ("Arm", "arm", "Hand", "Finger"))])
    ends = same(q)[rims(t, m)[nape]]
    spot = np.zeros((m.max() + 1, 3)); spot[m] = q
    neckedge = np.concatenate([spot[ends[:, 0]] * (1 - f) + spot[ends[:, 1]] * f for f in np.linspace(0, 1, 9)])
    ids, back = np.unique(rim, return_inverse=True); back = back.reshape(-1, 2)
    start, side = q[ids], arm[ids] > 0
    elbow = np.where((start[:, 0] > 0)[:, None], at[J["L Forearm"]] - at[J["L UpperArm"]], at[J["R Forearm"]] - at[J["R UpperArm"]])
    down = np.where(side[:, None], unit(elbow), (0, -1, 0))
    line = np.where((start[:, 0] > 0)[:, None], at[J["L UpperArm"]], at[J["R UpperArm"]])
    axis = np.where(side[:, None], line + ((start - line) * unit(elbow)).sum(1)[:, None] * unit(elbow), start * (0, 1, 0) + (0, 0, .01))
    out = unit(start - axis)
    lean = np.stack([np.zeros(len(ids)), np.where(side, 1, np.where(flat[ids][:, 1] > 768, 1, -1))], 1)
    last, n = ids, len(q)
    far = np.where(side, .016, .02)
    bare, bw = p[solid], dense(joint[solid], weight[solid], len(at))
    # The hips are wider than the waist. The shirt widens towards them over a hand's breadth, and its bottom edge is level.
    turn = lambda a: np.arctan2(a[:, 0], a[:, 2] - .01)
    waves = lambda a: np.stack([np.ones(len(a))] + [f(k * a) for k in (1, 2) for f in (np.sin, np.cos)], 1)
    low = np.flatnonzero(~side)
    bottom = np.linalg.lstsq(waves(turn(start[low])), start[low][:, 1], rcond=None)[0]
    ring = np.linspace(-np.pi, np.pi, 72, endpoint=False)
    ray = np.stack([np.sin(ring), np.cos(ring)], 1)
    edge_y = waves(ring) @ bottom
    def reach(points, y0, y1):                            # how far out the body goes each way, between two heights
        o = points[:, [0, 2]] - (0, .01)
        return np.array([max([0.] + list((o @ d)[(points[:, 1] > y - y1) & (points[:, 1] < y - y0) & (np.abs(o[:, 0] * d[1] - o[:, 1] * d[0]) < .03) & (o @ d > 0)])) for y, d in zip(edge_y, ray)])
    have = np.array([np.median(np.sort(np.linalg.norm(start[low][:, [0, 2]] - (0, .01), axis=1)[np.argsort(np.abs((turn(start[low]) - a + np.pi) % (2 * np.pi) - np.pi))[:4]])) for a in ring])
    push = np.clip(reach(bare, -.01, .075) - have, 0, .05)
    push = np.max([np.roll(push, k) for k in (-2, -1, 0, 1, 2)], 0)
    push = sum(np.roll(push, k) * g for k, g in zip(range(-4, 5), (1, 4, 8, 11, 12, 11, 8, 4, 1))) / 60
    wider = lambda a: np.interp(turn(a), np.r_[ring, np.pi], np.r_[push, push[0]])
    above = (arm < .5) & (q[:, 1] < bottom[0] + .24)
    grow = np.zeros(len(q)); grow[above] = wider(q[above]) * step(.2, .05, q[above][:, 1] - waves(turn(q[above])) @ bottom)
    q += unit(q * (1, 0, 1) - (0, 0, .01) + 1e-9) * grow[:, None]
    under[0] = q; start = q[ids]
    level = waves(turn(start)) @ bottom
    level -= max(0, (level[low] - .02 + .012 - start[low][:, 1]).max())       # below the lowest point of the old edge, or the cloth would fold back up
    for f, turned in ((.34, 0), (.67, 0), (1, 0), (1.0, 1), (.72, 2)):
        now = start + down * (far * f)[:, None]
        now[low, 1] = start[low, 1] * (1 - f) + (level[low] - .02) * f
        if turned: now -= out * np.where(side, (.002, .006)[turned - 1], (.005, .016)[turned - 1])[:, None]
        ww = w[ids].copy()
        for i in np.flatnonzero(~side):
            near = np.argsort(((bare - now[i]) ** 2).sum(1))[:4]
            ww[i] = bw[near].mean(0) * .7 + w[ids][i] * .3
        uvs = flat[ids] + lean * (far * f * PX + (0, 3, 14)[turned])[:, None]
        new = np.arange(len(ids)) + n
        under = [np.concatenate([a, b]) for a, b in zip(under, (now, ww, uvs, arm[ids][:, None], np.full((len(ids), 1), f if f < 1 and not turned else 1. + turned), out))]
        a, b = last[back[:, 0]], last[back[:, 1]]
        c, d = new[back[:, 0]], new[back[:, 1]]
        t = np.concatenate([t, np.stack([b, a, c], 1), np.stack([b, c, d], 1)])
        last, n = new, n + len(ids)
    for _ in range(2):
        under, t = finer(under, t)
        hold = (np.hypot(under[0][:, 0], under[0][:, 2]) < .1) & (under[0][:, 1] > neckline - .03) & np.isin(np.arange(len(under[0])), rims(t, same(under[0])))
        m = same(under[0])
        under[0] = ease(under[0], t, m, np.maximum(hold, under[4][:, 0] > .6), 3)
    q, w, flat, arm, edge, away = under
    m = same(q)
    face = normals(q, t, m)
    sewn = step(.05, .6, edge)                            # along a hem all of it goes straight out, the turned-in part as well
    face = unit(face * (1 - sewn) + unit(away) * sewn)
    gap = np.sqrt(((q[:, None, :] - loop[None, ::1]) ** 2).sum(2).min(1))
    hip = at[J["Pelvis"]][1]
    loose = .0065 + .009 * step(1.3, hip, q[:, 1]) * (1 - arm[:, 0]) + .007 * arm[:, 0] * step(.2, .31, np.abs(q[:, 0]))
    h = folds(q, at, J, arm[:, 0], 1.47)
    h *= 1 - .75 * step(.1, .9, edge[:, 0]) * np.where(arm[:, 0] > .5, 1.2, .8)        # a hem is sewn double and hangs straighter
    h *= 1 - arm[:, 0] * step(0, .25, edge[:, 0])
    turned = edge[:, 0] > 1.01
    move = (loose + h * .001 * ~turned) * step(0, .05, gap)
    q = q + face * np.where(turned, loose + np.minimum(h, 0) * .001, move)[:, None]      # the turned-in part stays behind the folds of the outside
    # The bottom edge hangs straight down from the cloth above it and never stands out like a brim.
    body_part = arm[:, 0] < .5
    o = q - (0, 0, .01); far_out, goes = np.hypot(o[:, 0], o[:, 2]), turn(q)
    above_hem = q[:, 1] - np.interp(goes, ring, waves(ring) @ bottom)
    belt = np.flatnonzero(body_part & (edge[:, 0] == 0) & (above_hem > .012) & (above_hem < .05))
    near = np.abs((ring[:, None] - goes[belt][None] + np.pi) % (2 * np.pi) - np.pi)
    wide = (np.exp(-(near / .09) ** 2) * far_out[belt]).sum(1) / np.exp(-(near / .09) ** 2).sum(1)
    limit = np.interp(goes, np.r_[ring, np.pi], np.r_[wide, wide[0]]) + .001 - .003 * np.clip(edge[:, 0] - 1, 0, 2)
    down_here = body_part & (above_hem < .012)
    q[:, [0, 2]] = np.where(down_here[:, None], o[:, [0, 2]] * (np.minimum(far_out, limit) / np.maximum(far_out, 1e-6))[:, None] + (0, .01), q[:, [0, 2]])
    face = normals(q, t, m)
    parts = [[q, face, flat / SIZE, w, t, h, np.zeros(len(q)), np.zeros(len(q))]]
    if kind["collar"]:
        c, cuv, ct, leaf, u = collar(loop, q, face, at[J["Neck"]], len(at))
        cn = normals(c, ct, np.arange(len(c)))
        o = c - at[J["Neck"]]; o[:, 1] = .03
        if (cn * o).sum() < 0: ct = ct[:, ::-1]; cn = -cn
        near = ((c[:, None] - q[None]) ** 2).sum(2).argmin(1)
        parts.append([c, cn, cuv, w[near], ct, np.zeros(len(c)), leaf, u])
    n, tris = 0, []
    for a in parts: tris.append(a[4] + n); n += len(a[0])
    q, face, place, w, h, leaf, u = (np.concatenate([a[i] for a in parts]) for i in (0, 1, 2, 3, 5, 6, 7))
    t = np.concatenate(tris)
    is_collar = np.r_[np.zeros(len(parts[0][0])), np.ones(n - len(parts[0][0]))]
    # the picture
    v, hit = draw(place, t, np.stack([*q.T, h, is_collar, leaf, u, np.r_[edge[:, 0], np.zeros(int(is_collar.sum()))]], 1), SIZE)
    X, Y, Z, H, C, L, U, E = v.transpose(2, 0, 1)
    dice = np.random.default_rng(11)
    gy, gx = np.mgrid[:SIZE, :SIZE]
    front = (Z > .0) & (C < .5) & (gy > 768 - 1e9)
    front &= np.abs(X) < .2
    front &= gx < 700
    pocket = front & (X > .055) & (X < .155) & (Y > 1.235) & (Y < 1.35 ) if kind.get("pocket") else np.zeros_like(front)
    cell = kind["check"]
    thread = dice.random((SIZE, SIZE)) - .5
    if cell:
        # On the body the check is woven level and upright. The flat pattern is stretched, and a check drawn on it swims.
        body_part = (gx < 700) & (C < .5)
        ridge = step(1.28, 1.5, Y)                        # over the shoulder the rows go on counting along the cloth, not up
        rows = Y + ridge * np.where(Z > -.02, .1 - Z, Z + .14) * .4
        sx = np.where(body_part, 4096 + np.arctan2(X, Z - .01) * .165 * PX, gx) + 3 * pocket
        sy = np.where(body_part, 4096 - rows * PX, gy) + 4 * pocket
        over = ((sx // cell) % 2 + (sy // cell) % 2) / 2
        twill = ((gx + gy) % 3 == 0) * .5 - .16
        cloth = np.array((222, 223, 224.)) * (1 - over[..., None]) + np.array(kind["color"]) * over[..., None]
        cloth *= 1 + (thread * .1 + twill * .1)[..., None]
    else:
        cloth = np.array(kind["color"]) * (1 + thread * .09)[..., None]
    rise = thread * .25 + np.zeros((SIZE, SIZE))
    dark = np.zeros((SIZE, SIZE))
    seam = lambda d, wide=.0011: np.exp(-(d / wide) ** 2)
    hem = step(.0, .9, E)
    stitch = seam(Y - 9, 1)
    if kind["collar"]:
        strip = front * (Y < at[J["Neck"]][1])
        ax = np.abs(X)
        dark += strip * (.38 * seam(X - .0165, .0016) + .13 * seam(ax - .0115, .0009))
        rise += strip * 1.6 * step(.0175, .0155, ax)
        y0 = loop[:, 1].min() - .012
        for k in range(8):
            r = np.hypot(X, Y - (y0 - .078 * k))
            disc = strip * step(.0062, .0052, r)
            cloth = cloth * (1 - disc[..., None]) + np.array((214, 212, 204)) * (.82 + .18 * step(.0034, .0042, r))[..., None] * disc[..., None]
            holes = sum(np.exp(-((X - a * .0013) ** 2 + (Y - (y0 - .078 * k) - b * .0013) ** 2) / .0008 ** 2) for a in (-1, 1) for b in (-1, 1))
            dark += strip * (.45 * step(.0085, .006, r) * step(.005, .0062, r) + .5 * np.clip(holes, 0, 1))
            rise += disc * 2.2
        dark += (C > .5) * (L > .03) * (.2 * seam(L - .9, .016) + .2 * seam(np.abs(U) - .965, .005))
        dark += (C > .5) * (L <= .03) * .28                # the band is in the shade of the leaf
    if kind.get("pocket"):
        px, py = np.maximum(.055 - X, X - .155), np.maximum(1.235 - Y, Y - 1.35)
        d = np.maximum(px, py)
        dark += front * (.3 * seam(d, .0013) + .12 * seam(d + .004, .0008) + .12 * seam(Y - 1.328, .0009) * (d < 0))
        rise += front * 1.4 * step(.001, -.001, d)
    if kind.get("print"):
        ink = kind["print"](v[..., :3]) * front * hit
        cloth = cloth * (1 - .9 * ink[..., None]) + np.array((112, 104, 52)) * .9 * ink[..., None]
    if not kind["collar"]:                                # a knitted band round the neck
        reach = np.sqrt(np.min([(X - a) ** 2 + (Y - b) ** 2 + (Z - c) ** 2 for a, b, c in neckedge], 0))
        band = step(.019, .017, reach) * (C < .5)
        cloth *= (1 - .07 * band * (gx % 4 < 2))[..., None]
        dark += .3 * seam(reach - .0185, .0014)
        rise += band * 1.6
    fold = blur((H + 6) / 14, 2) * 14 - 6
    shade = 1 + .032 * np.clip(fold, -4, 5)                # the bottoms of folds see less of the room
    throat = np.sqrt(np.min([(X - a) ** 2 + (Y - b) ** 2 + (Z - c) ** 2 for a, b, c in neckedge], 0)) if kind["collar"] else np.ones_like(X)
    shade = shade * (1 - .42 * step(.085, .03, throat) * (C < .5) * (Y > 1.38))       # and so does what is under the collar
    color = cloth * np.clip(shade * (1 - np.clip(dark, 0, .8)) * (1 - .5 * step(1.2, 2.6, E)), .1, 1.25)[..., None]
    rise = rise + fold * .9
    gy, gx = np.gradient(rise)
    normal = np.stack([-gx * .45, gy * .45, np.ones_like(gx)], 2)
    color = np.where(hit[..., None], color, np.median(color[hit], 0))
    normal = np.where(hit[..., None], unit(normal), (0, 0, 1))
    best, share = packed(w)
    keep = ~(torso | sleeve)
    used, rest = np.unique(tri[keep], return_inverse=True)
    left_over = [a[used] for a in body[:5]] + [rest.reshape(-1, 3)]
    place = np.stack([place[:, 0], 1 - place[:, 1]], 1)
    return left_over, [q, face, place, best, share, t], webp(color, 84), webp((normal + 1) * 127.5, 80)
