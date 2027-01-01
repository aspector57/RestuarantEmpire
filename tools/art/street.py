"""The block around the restaurant, seen from above: neighbors, cars and trees. Street fronts face +Z; the origin is at ground level
in the middle. Nothing may be more than 3.2 from the origin, which is as far as the file format reaches, so a house hangs from a point LIFT up."""
import numpy as np
from models import Model, SOLID, plant

SOLID.update({"lit": (0xffb060, .5, 0, .1), "lit2": (0xffcb92, .5, 0, .07), "dim": (0xb06e38, .5, 0, .05), "night": (0x10161f, .12, 0, 0),
              "headlamp": (0xdfe6ea, .1, 0, 0), "taillamp": (0x7c0d0a, .2, 0, 0), "tire": (0x0e0e10, .85, 0, 0), "cloth": (0x8f2a22, .9, 0, 0), "cloth2": (0xe6dcc6, .9, 0, 0)})


class Plain(Model):
    """Boxes with six plain faces: from up here a softened edge cannot be seen."""
    def box(self, mat, x, y, z, w, h, d, r=0, turn=None, bend=None):
        half, long = np.array([w, h, d]) / 2, int(np.argmax([w, h, d]))
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3; side = long if long in (u, v) else u if half[u] > half[v] else v; other = v if side == u else u
            for s in (-1, 1):
                P = np.zeros((2, 2, 3)); P[..., ax] = s * half[ax]; P[..., u] = [[-half[u]] * 2, [half[u]] * 2]; P[..., v] = [[-half[v], half[v]]] * 2; N = np.zeros((2, 2, 3)); N[..., ax] = s
                self._place(mat, P, N, np.stack([P[..., side] + x + z, P[..., other] + y], -1), (x, y, z), turn)


W = 2.2                                                                       # half a house


def window(m, x, y, z, w, h, turn, light, trim="white:d8d2c4:.6"):
    """A window in a wall whose outside is turned by `turn` from +Z."""
    q = Plain()
    q.box(light, 0, 0, .004, w, h, .012, .001)
    for s in (-1, 1): q.box(trim, s * (w / 2 + .02), 0, .015, .045, h + .08, .05, .003); q.box(trim, 0, s * (h / 2 + .02), .015, w + .08, .045, .05, .003)
    q.box(trim, 0, 0, .012, .022, h, .03, .002); q.box(trim, 0, h * .12, .012, w, .022, .03, .002); q.box("stone", 0, -h / 2 - .06, .035, w + .16, .05, .11, .006)
    m.add(q, (x, y, z), turn)


def house(wall, h, roof, lights, trim):
    """Four walls, a parapet with a stone cap and a flat roof."""
    m = Plain(); d = W
    m.box(wall, 0, h / 2, 0, 2 * W, h, 2 * d, .001)
    m.box(roof, 0, h + .004, 0, 2 * W - .2, .01, 2 * d - .2, .001)
    for s in (-1, 1):
        m.box(wall, s * (W - .05), h + .13, 0, .1, .26, 2 * d, .001); m.box(wall, 0, h + .13, s * (d - .05), 2 * W - .2, .26, .1, .001)
        m.box("stone", s * (W - .05), h + .28, 0, .17, .05, 2 * d + .07, .01); m.box("stone", 0, h + .28, s * (d - .05), 2 * W - .17, .05, .17, .01)
    m.box(trim, 0, h - .1, d + .04, 2 * W + .04, .14, .1, .012)
    k = 0
    for turn, at in ((np.pi / 2, lambda u: (W, u)), (-np.pi / 2, lambda u: (-W, u)), (np.pi, lambda u: (u, -d))):
        for u in (-1.3, 0, 1.3):
            x, z = at(u); window(m, x, h * .58, z, .5, .8, turn, lights[k % len(lights)]); k += 1
    return m


def shopfront(m, trim, awning, glow="lit"):
    z = W
    for x, w in ((-1.25, 1.5), (1.25, 1.5)):
        m.box(glow, x, 1.0, z + .005, w, 1.1, .014, .001); m.box(trim, x, .24, z + .03, w + .14, .46, .08, .01)
        for s in (-1, 1): m.box(trim, x + s * (w / 2 + .03), 1.0, z + .03, .07, 1.2, .08, .006)
        m.box(trim, x, 1.58, z + .03, w + .14, .08, .08, .006); m.box(trim, x, 1.0, z + .02, .03, 1.1, .04, .003)
    m.box(trim, 0, .82, z + .03, .74, 1.64, .06, .008); m.box(glow, 0, 1.05, z + .063, .46, .9, .012, .001); m.ball("brass", .27, .8, z + .09, .025, 8)
    wares(m, trim)
    n = 22                                                                    # a striped awning with a scalloped edge
    for i in range(n):
        a, b = -W + .08 + i * (2 * W - .16) / n, -W + .08 + (i + 1) * (2 * W - .16) / n; c = awning[i % 2]
        P = np.array([[a, 1.98, z + .02], [b, 1.98, z + .02], [a, 1.68, z + .72], [b, 1.68, z + .72], [a, 1.58, z + .73], [b, 1.58, z + .73]]); N = np.array([[0, .92, .39]] * 4 + [[0, 0, 1]] * 2)
        m.put(c, P, N, P[:, [0, 2]], [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4]])
        m.put(c, P, -N, P[:, [0, 2]], [[0, 2, 1], [1, 2, 3], [2, 4, 3], [3, 4, 5]])


def cooler(m, x, y, z, turn=0):
    q = Plain(); q.box("steel:b9bcbd:1.3", 0, .2, 0, .72, .36, .6, .015)
    for s in (-1, 1): q.box("iron", s * .28, .01, 0, .06, .04, .62, .004)
    q.lathe("black", [[0, .386], [.22, .386], [.22, .395], [0, .395]], n=24)
    for r in (.06, .12, .18, .225): q.lathe("steel2", [[r - .006, .395], [r, .402], [r + .006, .395]], n=24)
    for i in range(7): q.box("iron", -.3 + i * .1, .2, .301, .012, .28, .006, .001)
    m.add(q, (x, y, z), turn)


def skylight(m, x, y, z, w, d, light="lit2"):
    m.box("steel:5d6062:1.4", x, y + .06, z, w + .1, .12, d + .1, .01)
    for s in (-1, 1):
        P = np.array([[x - w / 2, y + .12, z + s * d / 2], [x + w / 2, y + .12, z + s * d / 2], [x - w / 2, y + .28, z], [x + w / 2, y + .28, z]]); m.put(light, P, np.tile([0, .9, .43 * s], (4, 1)), P[:, [0, 2]], [[0, 1, 2], [1, 3, 2]])
        for i in range(5): u = x - w / 2 + i * w / 4; m.rod("iron", [[u, y + .125, z + s * d / 2], [u, y + .285, z]], .011, n=4)
    m.rod("iron", [[x - w / 2, y + .285, z], [x + w / 2, y + .285, z]], .014, n=6)


def vent(m, x, y, z, h=.34):
    m.lathe("steel2:9a9da0:.5", [[.055, 0], [.055, h], [.1, h + .01], [.1, h + .05], [.03, h + .1], [0, h + .1]], x, y, z, 14)


def house1():
    """A brick shop with a striped awning, still open."""
    h = 2.35; m = house("brick", h, "concrete:5b5b5c:1", ["dim", "night", "lit2", "night"], "white:2b4038:.5"); shopfront(m, "white:2b4038:.5", ("cloth", "cloth2"))
    skylight(m, -.7, h, .2, 1.3, .9); cooler(m, 1.2, h, -1.1); cooler(m, 1.2, h, -.3); vent(m, .5, h, 1.2); vent(m, .8, h, 1.3, .22)
    for z in (-1.5,): m.box("brick", -1.5, h + .4, z, .5, .8, .38, .002); m.box("stone", -1.5, h + .82, z, .58, .05, .46, .008); [m.lathe("clay", [[.07, 0], [.06, .18], [.045, .18], [.05, 0]], -1.5 + s * .12, h + .84, z, 12) for s in (-1, 1)]
    m.rod("steel2:9a9da0:.5", [[1.2, h + .12, -.62], [1.2, h + .12, .5], [.2, h + .12, .9]], .05, n=8, smooth=4)
    return m


def house2():
    """Pale brick with a garden on the roof and lamps strung across it."""
    h = 2.5; m = house("whitebrick:c9c2b8:1", h, "boards:9a7a5c:1", ["lit2", "dim", "night"], "white:6e5136:.6"); shopfront(m, "white:6e5136:.6", ("cloth2:2f4a5e:.9", "cloth2"), "lit2")
    for z in (-1.7, 1.7):
        m.box("white:3a3f3c:.7", 0, h + .15, z, 3.4, .3, .34, .01); m.box("soil", 0, h + .29, z, 3.3, .03, .28, .003); r = np.random.default_rng(int(z * 10) + 40)
        for i in range(150): m.leaf("leaf", (r.uniform(-1.62, 1.62), h + .3 + .14 * r.random(), z + r.uniform(-.12, .12)), r.uniform(0, 6.28), r.uniform(.1, 1.3), r.uniform(.12, .2), .07, .7, 2)
    posts = [(-1.9, -1.25), (1.9, -1.25), (1.9, 1.25), (-1.9, 1.25)]
    for x, z in posts: m.rod("iron", [[x, h, z], [x, h + .95, z]], .018, n=6)
    for a, b in ((0, 2), (1, 3), (0, 1), (2, 3)):
        A, B = np.array(posts[a]), np.array(posts[b]); t = np.linspace(0, 1, 9); line = np.column_stack([A[0] + (B - A)[0] * t, h + .95 - .5 * t * (1 - t), A[1] + (B - A)[1] * t])
        m.rod("black", line, .005, n=4, smooth=1)
        for p in line[1:-1]: m.ball("bulb", p[0], p[1] - .035, p[2], .03, 8)
    for x, z, c in ((-.9, 0, "cloth"), (.95, .1, "cloth2")):
        m.lathe("wood", [[0, .44], [.32, .44], [.32, .47], [0, .47]], x, h, z, 20); m.rod("iron", [[x, h, z], [x, h + 1.0, z]], .016, n=6)
        m.lathe(c, [[.62, .78], [.6, .8], [.3, .93], [0, 1.03]], x, h, z, 8, sharp=.99)
        for a in range(4): m.lathe("wood", [[0, .24], [.12, .24], [.12, .27], [0, .27]], x + .45 * np.cos(a * 1.57 + .5), h, z + .45 * np.sin(a * 1.57 + .5), 10)
    return m


def house3():
    """Plastered, closed for the night, with a water tank and a stair head."""
    h = 2.2; m = house("plaster:a98f74:1", h, "concrete:474a4e:1", ["night", "dim", "night", "lit2"], "white:5a2c28:.5"); shopfront(m, "white:5a2c28:.5", ("cloth2:4c4f45:.9", "cloth2:4c4f45:.9"), "dim")
    x, z = -1.05, -.95
    for a in (-1, 1):
        for b in (-1, 1): m.rod("iron", [[x + a * .4, h, z + b * .4], [x + a * .34, h + .6, z + b * .34]], .025, n=6)
    m.lathe("wood", [[0, .6], [.56, .6], [.58, .62], [.55, 1.35], [0, 1.35]], x, h, z, 28)
    for y in (.72, .92, 1.12, 1.28): m.lathe("iron", [[.575, y - .012], [.585, y], [.57, y + .012]], x, h, z, 28)
    m.lathe("steel:6d6f70:1.5", [[.62, 1.34], [.3, 1.55], [0, 1.68]], x, h, z, 28)
    m.box("plaster:a98f74:1", 1.25, h + .42, -1.05, 1.0, .84, 1.5, .002); m.box("concrete:474a4e:1", 1.25, h + .86, -1.05, 1.12, .06, 1.62, .008); m.box("white:5a2c28:.5", 1.25, h + .36, -.29, .46, .7, .03, .005); m.box("lit", 1.25, h + .78, -.28, .1, .05, .05, .004)
    cooler(m, -.5, h, 1.1, .3); vent(m, .5, h, .9); vent(m, 1.4, h, 1.2, .25); vent(m, .2, h, -1.5, .5)
    return m


def car(paint):
    """A hatchback, nose toward +Z: a lofted body, dark glass and a roof of its own color."""
    m = Model(); n = 20; t = np.linspace(0, 2 * np.pi, n + 1)
    def loft(mat, rows, e):                                                   # z, half width, bottom, top
        R = np.array(rows, float); q = np.linspace(0, len(R) - 1, 4 * (len(R) - 1) + 1); R = np.stack([np.interp(q, range(len(R)), R[:, k]) for k in range(4)], 1)
        s = lambda v: np.sign(v) * abs(v) ** e; c = (R[:, 2] + R[:, 3]) / 2; k = (R[:, 3] - R[:, 2]) / 2
        P = np.stack([R[:, 1:2] * s(np.cos(t)), c[:, None] + k[:, None] * s(np.sin(t)), np.repeat(R[:, :1], n + 1, 1)], -1)
        N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
        out = P - np.stack([0 * c, c, R[:, 0]], -1)[:, None]; N *= np.where((N * out).sum(-1) < 0, -1, 1)[..., None]
        m.grid(mat, P, N, P[..., [2, 1]])
        for i, f in ((0, -1), (-1, 1)): m.put(mat, np.vstack([P[i], P[i].mean(0)]), np.tile([0, 0, f], (n + 2, 1)), np.zeros((n + 2, 2)), [[j, j + 1, n + 1] for j in range(n)])
    loft(paint, [(-1.42, .44, .2, .5), (-1.38, .55, .15, .58), (-1.2, .59, .13, .61), (-.4, .6, .12, .6), (.5, .6, .12, .58), (1.1, .58, .13, .52), (1.35, .53, .15, .46), (1.42, .42, .2, .38)], .42)
    loft("night", [(-1.28, .44, .5, .62), (-1.0, .48, .5, .86), (-.5, .49, .5, .93), (.05, .48, .5, .91), (.45, .47, .5, .74), (.78, .45, .48, .58)], .5)
    loft(paint, [(-1.02, .37, .84, .885), (-.9, .42, .86, .935), (-.45, .44, .88, .96), (.0, .42, .87, .935), (.12, .37, .85, .9)], .5)
    for x in (-1, 1):
        for z in (-.88, .88):
            m.lathe("tire", [[.1, -.07], [.2, -.07], [.215, -.04], [.215, .04], [.2, .07], [.1, .07]], x * .55, .215, z, 20, turn=(0, 0, np.pi / 2)); m.lathe("steel2:b0b3b5:.35", [[0, -.072], [.13, -.072], [.13, .072], [0, .072]], x * .55, .215, z, 16, turn=(0, 0, np.pi / 2))
        m.pillow("headlamp", x * .4, .4, 1.355, .2, .09, .08, n=10); m.pillow("taillamp", x * .43, .47, -1.37, .17, .09, .06, n=10); m.pillow(paint, x * .64, .62, .42, .12, .08, .07, n=8)
    m.box("black", 0, .24, 1.395, .6, .08, .03, .005); m.box("label", 0, .32, -1.43, .3, .07, .01, .002)
    return m


def tree():
    """A street tree in an iron grate."""
    m = Model(); r = np.random.default_rng(11)
    m.box("iron", 0, .008, 0, .8, .016, .8, .004); m.lathe("soil", [[0, .02], [.22, .02], [.22, .012]], n=16)
    m.rod("bark", [[0, 0, 0], [.02, .6, .01], [-.02, 1.15, 0], [.03, 1.7, .02]], [.065, .05, .042, .02], n=9, smooth=4)
    for i in range(9):
        a = i * 2.4; y = .95 + .07 * i; m.rod("bark", [[0, y, 0], [.22 * np.cos(a), y + .2, .22 * np.sin(a)], [.46 * np.cos(a), y + .32, .46 * np.sin(a)]], [.024, .016, .007], n=5, smooth=3)
    for i in range(620):
        u = r.normal(size=3); u /= np.linalg.norm(u); k = .55 + .45 * r.random() ** .5
        m.leaf("leaf", (.68 * k * u[0], 1.5 + .56 * k * u[1], .68 * k * u[2]), np.arctan2(u[0], u[2]) + r.normal(0, .5), np.arcsin(u[1]) * .7 + r.normal(0, .3), r.uniform(.15, .24), r.uniform(.1, .15), .8, 2)
    return m


LIFT = 1.2


def hung(make):
    def made():
        m = Model(); m.add(make(), (0, -LIFT, 0)); return m
    return made


def wares(m, trim):
    """What stands in the shop windows, dark against the light."""
    r = np.random.default_rng(3)
    for x0 in (-1.25, 1.25):
        m.box(trim, x0, .62, W + .02, 1.5, .03, .05)
        for i in range(7): h = r.uniform(.12, .34); m.box(["bark", "glaze", "clay", "black"][r.integers(4)], x0 - .62 + i * .205, .635 + h / 2, W + .02, r.uniform(.07, .14), h, .03)


STREET = {"house1": hung(house1), "house2": hung(house2), "house3": hung(house3), "tree": tree,
          "car1": lambda: car("white:7d1f1b:.22"), "car2": lambda: car("white:c9ccca:.22"), "car3": lambda: car("white:20344c:.22")}
