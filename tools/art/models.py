"""Furniture, tableware and fittings for the 3D restaurant, built here from rounded boxes, turned profiles and bent rods.

Room units (one tile, about 1.5 m), Y up, front toward +Z. Each corner carries a tint, how rough and metallic it is, whether it
glows, and how much open sky it sees, so everything without a picture shares one material.
"""
import numpy as np

SOLID = {  # tint, roughness, metalness, glow
    "steel2": (0xd4d6d6, .26, 1, 0), "iron": (0x16171a, .5, .55, 0), "black": (0x0d0d0f, .42, 0, 0), "brass": (0xc79a4e, .27, 1, 0), "copper": (0xc4744a, .25, 1, 0),
    "china": (0xf6f3ec, .16, 0, 0), "wax": (0xf3e6cc, .55, 0, .06), "flame": (0xffb347, .5, 0, 1), "bulb": (0xffdca6, .5, 0, 1), "wine": (0x3c0712, .08, 0, 0),
    "bottle": (0x0c1a10, .1, 0, 0), "foil": (0x4a1016, .35, .6, 0), "label": (0xe9dfc8, .75, 0, 0), "clay": (0x9b5a3c, .82, 0, 0), "glaze": (0x2c3f3c, .22, 0, 0),
    "soil": (0x20150f, .98, 0, 0), "bark": (0x54402c, .9, 0, 0), "ember": (0xff5a1f, .6, 0, .8), "tomato": (0xb5210f, .24, 0, 0), "herb": (0x3d6b24, .6, 0, 0),
    "lemon": (0xe3b72e, .4, 0, 0), "board": (0xb98652, .6, 0, 0), "white": (0xeceae4, .5, 0, 0), "rose": (0xa31d33, .55, 0, 0), "blush": (0xe8b9ad, .55, 0, 0), "cream": (0xf2e6cf, .55, 0, 0),
    "water": (0x9fc4c6, .04, 0, 0), "stone": (0xa59c8c, .74, 0, 0), "screen": (0x46e0b4, .4, 0, 1), "neon": (0xff7a2e, .4, 0, 1), "neon2": (0xffcf6a, .4, 0, 1), "felt": (0x101213, .95, 0, 0),
}


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Model:
    def __init__(self): self.parts = {}

    def put(self, mat, p, n, uv, tri):
        p, n, uv, tri = np.asarray(p, float), np.asarray(n, float), np.asarray(uv, float), np.asarray(tri, int)
        a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]                  # wind every face along its normals
        face = np.cross(b - a, c - a)
        keep = np.linalg.norm(face, axis=1) > 1e-9
        bad = (face * n[tri].sum(1)).sum(1) < 0
        tri[bad] = tri[bad][:, ::-1]
        self.parts.setdefault(mat, []).append([p, n, uv, tri[keep]])
        return self.parts[mat][-1]

    def grid(self, mat, P, N, UV, wrap=False):
        r, c = P.shape[:2]
        i = np.arange(r - 1)[:, None] * c + np.arange(c - 1)[None]
        i = i.ravel()
        tri = np.concatenate([np.stack([i, i + 1, i + c], 1), np.stack([i + 1, i + c + 1, i + c], 1)])
        return self.put(mat, P.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2), tri)

    def box(self, mat, x, y, z, w, h, d, r=.006, turn=None, bend=None):
        """A box with softened edges. The picture's grain follows its longest side."""
        half = np.array([w, h, d]) / 2
        r = min(r, half.min() * .98)
        long = int(np.argmax(half))
        steps = [np.linspace(-1, 1, 7) if bend is not None and k == long else None for k in range(3)]
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            mid = [] if r < .0031 else [r * .3]                    # a hairline edge needs no curve
            line = lambda k: np.unique(np.concatenate([[-half[k], *(-half[k] + np.array(mid)), -half[k] + r], [half[k] - r, *(half[k] - np.array(mid)), half[k]], [] if steps[k] is None else steps[k] * (half[k] - r)]))
            A, B = np.meshgrid(line(u), line(v), indexing="ij")
            for s in (-1, 1):
                P = np.zeros(A.shape + (3,)); P[..., ax] = s * half[ax]; P[..., u] = A; P[..., v] = B
                inner = np.clip(P, -(half - r), half - r)
                N = unit(P - inner)
                P = inner + N * r
                side = u if long == v or long == ax and half[u] > half[v] else v
                other = v if side == u else u
                if long in (u, v): side, other = long, (u if long == v else v)
                UV = np.stack([P[..., side] + x + z, P[..., other] + y + z * .37 + ax * .31], -1)
                if bend is not None:
                    P, N = bend(P, N)
                self._place(mat, P, N, UV, (x, y, z), turn)

    def _place(self, mat, P, N, UV, at, turn):
        if turn is not None:
            R = euler(*turn); P, N = P @ R.T, N @ R.T
        self.grid(mat, P + np.array(at), N, UV)

    def lathe(self, mat, rings, x=0, y=0, z=0, n=20, squash=(1, 1), sharp=.6, turn=None, phase=0):
        """Turned profile: [radius, height] from bottom to top. Corners sharper than `sharp` stay crisp."""
        R = np.array(rings, float)
        seg = np.diff(R, axis=0)
        nor = unit(np.stack([seg[:, 1], -seg[:, 0]], 1))
        pts, nrm = [], []
        for i in range(len(R)):
            a, b = nor[max(i - 1, 0)], nor[min(i, len(nor) - 1)]
            if (a * b).sum() < sharp and 0 < i < len(R) - 1:
                pts += [R[i], R[i]]; nrm += [a, b]
            else:
                pts.append(R[i]); nrm.append(unit(a + b))
        pts, nrm = np.array(pts), np.array(nrm)
        t = np.linspace(0, 2 * np.pi, n + 1) + phase
        c, s = np.cos(t) * squash[0], np.sin(t) * squash[1]
        P = np.stack([pts[:, :1] * c, np.repeat(pts[:, 1:], n + 1, 1), pts[:, :1] * s], -1)
        N = unit(np.stack([nrm[:, :1] * np.cos(t) / squash[0], np.repeat(nrm[:, 1:], n + 1, 1), nrm[:, :1] * np.sin(t) / squash[1]], -1))
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        flat = np.abs(nrm[:, 1:]) > .9
        UV = np.where(np.repeat(flat[..., None], n + 1, 1), np.stack([P[..., 0], P[..., 2]], -1), np.stack([np.repeat(run[:, None], n + 1, 1), np.repeat((t * pts[:, 0].max())[None], len(pts), 0)], -1))
        self._place(mat, P, N, UV, (x, y, z), turn)

    def rod(self, mat, path, w, t=None, n=8, smooth=10, square=2.0, up=(0, 0, 1)):
        """A bent bar. `w` across, `t` thick (numbers or one for each point); `square` 2 is round, 6 is nearly square."""
        path = np.array(path, float)
        k = len(path)
        q = np.linspace(0, k - 1, (k - 1) * smooth + 1) if k > 2 else np.linspace(0, k - 1, 2)
        w = np.interp(q, np.arange(k), np.broadcast_to(w, k)); t = w if t is None else np.interp(q, np.arange(k), np.broadcast_to(t, k))
        C = spline(path, q)
        T = unit(np.gradient(C, axis=0))
        side = unit(np.cross(np.broadcast_to(up, T.shape), T)); top = np.cross(T, side)
        a = np.linspace(0, 2 * np.pi, n + 1) + np.pi / n
        ca, sa = np.cos(a), np.sin(a)
        e = 2 / square
        px, py = np.sign(ca) * abs(ca) ** e, np.sign(sa) * abs(sa) ** e
        nx, ny = np.sign(ca) * abs(ca) ** (2 - e), np.sign(sa) * abs(sa) ** (2 - e)
        P = C[:, None] + side[:, None] * (px[None, :, None] * w[:, None, None]) + top[:, None] * (py[None, :, None] * t[:, None, None])
        N = unit(side[:, None] * (nx[None, :, None] * t[:, None, None]) + top[:, None] * (ny[None, :, None] * w[:, None, None]))
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
        UV = np.stack([np.repeat(run[:, None], n + 1, 1), np.repeat((a * w.mean())[None], len(C), 0)], -1)
        self.grid(mat, P, N, UV)
        for end, s in ((0, -1), (-1, 1)):
            ring = P[end]
            self.put(mat, np.vstack([ring, C[end]]), np.repeat((T[end] * s)[None], n + 2, 0), np.vstack([UV[end] * 0, [0, 0]]), [[i, i + 1, n + 1] for i in range(n)])

    def pillow(self, mat, x, y, z, w, h, d, e=(.35, .7), n=20, turn=None, crown=0):
        """A stuffed shape between a box and an ellipsoid. e: roundness seen from above, and from the side."""
        a, b = np.linspace(0, 2 * np.pi, n + 1), np.linspace(-np.pi / 2, np.pi / 2, n // 2 + 1)
        f = lambda v, p: np.sign(v) * abs(v) ** p
        A, B = np.meshgrid(a, b)
        P = np.stack([f(np.cos(B), e[1]) * f(np.cos(A), e[0]) * w / 2, f(np.sin(B), e[1]) * h / 2, f(np.cos(B), e[1]) * f(np.sin(A), e[0]) * d / 2], -1)
        N = unit(np.stack([f(np.cos(B), 2 - e[1]) * f(np.cos(A), 2 - e[0]) / w, f(np.sin(B), 2 - e[1]) / h, f(np.cos(B), 2 - e[1]) * f(np.sin(A), 2 - e[0]) / d], -1))
        if crown:
            P[..., 1] += np.where(P[..., 1] > 0, crown * (1 - (2 * P[..., 0] / w) ** 2) * (1 - (2 * P[..., 2] / d) ** 2), 0)
        self._place(mat, P, N, np.stack([P[..., 0] + x, P[..., 2] + P[..., 1] + z], -1), (x, y, z), turn)

    def ball(self, mat, x, y, z, r, n=14, squash=1):
        self.lathe(mat, [[r * np.cos(b), r * squash * np.sin(b)] for b in np.linspace(-np.pi / 2, np.pi / 2, n // 2 + 1)], x, y, z, n, sharp=-1)

    def leaf(self, mat, at, yaw, pitch, length, width, droop=.5, n=5, cup=.25):
        s = np.linspace(0, 1, n + 1); c = np.array([-1, 0, 1.])
        wide = np.sin(np.pi * s ** .75) * width / 2
        ang = pitch - droop * s
        zz, yy = np.concatenate([[0], np.cumsum(np.cos(ang[1:]))]) * length / n, np.concatenate([[0], np.cumsum(np.sin(ang[1:]))]) * length / n
        P = np.stack([wide[:, None] * c, yy[:, None] + abs(c) * wide[:, None] * cup, np.repeat(zz[:, None], 3, 1)], -1)
        N = unit(np.stack([-c[None] * cup * np.ones((n + 1, 1)), np.repeat(np.cos(ang)[:, None], 3, 1), -np.repeat(np.sin(ang)[:, None], 3, 1)], -1))
        UV = np.stack([np.repeat((c / 2 + .5)[None], n + 1, 0), np.repeat(s[:, None], 3, 1)], -1)
        self._place(mat, P, N, UV, at, (0, yaw, 0))

    def add(self, other, at=(0, 0, 0), turn=0, scale=1, swap=None):
        R = euler(0, turn, 0)
        for m, list_ in other.parts.items():
            for p, n, uv, tri in list_:
                self.parts.setdefault((swap or {}).get(m, m), []).append([p @ R.T * scale + np.array(at), n @ R.T, uv, tri])


def euler(x, y, z):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def spline(p, q):
    if len(p) == 2:
        return p[0] + (p[1] - p[0]) * q[:, None]
    e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    i = np.minimum(q.astype(int), len(p) - 2); t = (q - i)[:, None]
    a, b, c, d = e[i], e[i + 1], e[i + 2], e[i + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)


rng = np.random.default_rng(7)


# ---- seating: the sitter faces +Z ------------------------------------------------
def chair():
    m = Model()
    for s in (-1, 1):
        m.rod("wood", [[s * .128, 0, -.165], [s * .13, .15, -.14], [s * .132, .3, -.142], [s * .134, .46, -.166], [s * .132, .6, -.2]], [.011, .015, .017, .015, .011], [.012, .016, .018, .015, .01], square=3.4, smooth=5)
        m.rod("wood", [[s * .142, 0, .142], [s * .138, .15, .136], [s * .134, .275, .13]], [.01, .013, .017], [.01, .013, .017], square=3.4, smooth=3)
        m.box("wood", s * .134, .262, -.005, .02, .036, .26, .004)
        m.rod("wood", [[s * .13, .12, -.142], [s * .139, .12, .138]], .008, .008, square=3)
    m.box("wood", 0, .262, .13, .25, .036, .02, .004); m.box("wood", 0, .262, -.14, .25, .036, .02, .004)
    m.rod("wood", [[-.135, .135, .0], [.135, .135, .0]], .008, .008, square=3)
    m.pillow("leather", 0, .296, -.004, .306, .06, .3, (.3, .5), 24, crown=.014)
    rail = lambda y, z, h, t, bow: m.rod("wood", [[-.137, y, z], [-.07, y, z - bow * .75], [0, y, z - bow], [.07, y, z - bow * .75], [.137, y, z]], t, h, n=10, square=4.5, up=(0, 1, 0), smooth=4)
    rail(.588, -.196, .036, .01, .026)
    bow = lambda P, N: (P - np.stack([0 * P[..., 0], 0 * P[..., 0], .021 * (1 - (P[..., 0] / .12) ** 2) + .1 * P[..., 1]], -1), N)
    m.box("leather", 0, .462, -.166, .212, .15, .03, .014, bend=bow)
    rail(.375, -.152, .011, .009, .018)
    return m


def cafechair():
    """Bent beech, a cane seat and two hoops."""
    m = Model()
    m.lathe("wood", [[.0, .278], [.142, .278], [.15, .285], [.15, .298], [.143, .304], [.128, .304]], n=28)
    m.lathe("board", [[.13, .3], [.07, .302], [0, .3]], n=28)
    for s in (-1, 1):
        m.rod("wood", [[s * .1, .28, .1], [s * .118, .14, .125], [s * .13, 0, .142]], [.013, .011, .009], square=2, smooth=4)
        m.rod("wood", [[s * .13, 0, -.175], [s * .118, .16, -.138], [s * .113, .3, -.118], [s * .118, .46, -.142], [s * .096, .585, -.178], [0, .64, -.195]], [.01, .011, .012, .011, .011, .011], smooth=6)
    m.rod("wood", [[-.07, .3, -.13], [-.075, .43, -.148], [-.055, .53, -.17], [0, .565, -.18], [.055, .53, -.17], [.075, .43, -.148], [.07, .3, -.13]], .008, smooth=5)
    a = np.linspace(0, 2 * np.pi, 13)
    m.rod("wood", np.stack([.112 * np.cos(a), 0 * a + .15, .112 * np.sin(a)], 1), .007, smooth=2, n=6, up=(0, 1, 0))
    return m


def bench():
    m = Model()
    m.box("wood", 0, .055, -.045, .8, .11, .2, .004); m.box("wood", 0, .2, -.03, .84, .19, .25, .008)
    m.pillow("leather", 0, .3, .002, .85, .078, .3, (.12, .42), 36, crown=.01)
    for i in range(7):                                       # channel-stitched back
        m.pillow("leather", -.363 + i * .121, .512, -.148, .124, .43, .082, (.55, .22), 16, turn=(-.1, 0, 0))
    m.box("wood", 0, .47, -.2, .87, .68, .04, .008); m.box("wood", 0, .818, -.192, .89, .03, .075, .01)
    m.box("brass", 0, .797, -.158, .87, .006, .008, .002); m.box("brass", 0, .112, .098, .842, .006, .006, .002)
    return m


# ---- tables ------------------------------------------------------------------------
def pedestal(m, r=.17):
    m.lathe("iron", [[0, 0], [r, 0], [r, .008], [r * .96, .014], [.05, .03], [.026, .045], [.024, .47], [.05, .482], [.05, .49], [0, .49]], n=28)


def glassware(m, x, z, y=.527, fill=.5):
    bowl = [[.027, .001], [.027, .003], [.006, .007], [.0035, .014], [.0035, .058], [.007, .064], [.022, .076], [.031, .094], [.032, .112], [.026, .142]]
    m.lathe("glass", bowl, x, y, z, 18, sharp=-1)
    m.lathe("wine", [[0, .068], [.008, .0665], [.021, .0775], [.0295, .094], [.0302, .1], [0, .1]], x, y, z, 18)


def setting(m, side, y=.527, cloth=True, dx=.155):
    """Everything for one guest, sitting at side * X."""
    q = Model()
    q.lathe("china", [[0, .003], [.055, .003], [.07, .006], [.088, .014], [.0895, .0155], [.088, .0165], [.069, .009], [.054, .0065], [0, .0065]], n=36, sharp=-1)
    q.lathe("brass", [[.0862, .0146], [.0882, .0164], [.089, .0158]], n=36, sharp=-1)
    q.box("linen", -.128, .0022, -.004, .044, .0036, .15, .0014)
    f = [(-.128, "fork"), (.122, "knife"), (.139, "spoon")]
    for x, k in f:
        q.rod("steel2", [[x, .003, .068], [x, .0055, .02], [x, .0035, -.02]], [.0045, .003, .0022], [.0014, .0016, .0014], n=6, smooth=3, up=(0, 1, 0))
        if k == "knife": q.rod("steel2", [[x, .0035, -.02], [x - .001, .0035, -.05], [x + .002, .0035, -.082]], [.004, .0062, .001], .0009, n=6, smooth=3, up=(0, 1, 0))
        elif k == "fork":
            q.rod("steel2", [[x, .0035, -.02], [x, .003, -.036], [x, .005, -.052]], [.0025, .0075, .0078], .0011, n=6, smooth=2, up=(0, 1, 0))
            for t in (-.0062, -.0021, .0021, .0062): q.rod("steel2", [[x + t, .005, -.05], [x + t, .0065, -.08]], .0012, .0009, n=4, up=(0, 1, 0))
        else: q.pillow("steel2", x, .0045, -.04, .017, .005, .034, (1, 1), 10)
    glassware(q, .085, -.112, 0)
    q.lathe("china", [[0, .002], [.03, .002], [.044, .007], [.043, .009], [.028, .005], [0, .005]], -.108, 0, -.1, 22, sharp=-1)
    m.add(q, (side * dx, y, 0), side * np.pi / 2)


def plate():
    m = Model(); m.lathe("china", [[0, .003], [.055, .003], [.07, .006], [.088, .014], [.0895, .0155], [.088, .0165], [.069, .009], [.054, .0065], [0, .0065]], n=36, sharp=-1); return m


def candle(m, x, z, y=.527):
    m.lathe("glass", [[.021, .0], [.024, .004], [.027, .03], [.026, .058]], x, y, z, 18, sharp=-1)
    m.lathe("wax", [[0, .002], [.021, .002], [.0235, .03], [0, .03]], x, y, z, 16)
    m.lathe("flame", [[0, .032], [.0035, .037], [.0045, .043], [.0025, .053], [0, .062]], x, y, z, 10, sharp=-1)


def bottle(m, x, z, y=.527, tint="bottle"):
    m.lathe(tint, [[0, .004], [.018, 0], [.0275, .002], [.0282, .008], [.0282, .13], [.026, .143], [.014, .163], [.0105, .176], [.0105, .184]], x, y, z, 20, sharp=.2)
    m.lathe("foil", [[.0111, .176], [.0114, .216], [.0128, .217], [.0128, .223], [.0111, .224], [0, .224]], x, y, z, 16)
    m.lathe("label", [[.0285, .045], [.0285, .108]], x, y, z, 20)
    m.lathe("brass", [[.0288, .099], [.0288, .101]], x, y, z, 20); m.lathe("foil", [[.0288, .062], [.0288, .076]], x, y, z, 20)


def table():
    m = Model()
    pedestal(m)
    m.box("wood", 0, .497, 0, .5, .024, .6, .004); m.box("wood", 0, .516, 0, .56, .022, .69, .006)
    m.box("linen", 0, .5276, 0, .17, .0022, .705, .001)                     # runner, falling over each end
    for s in (-1, 1): m.box("linen", 0, .47, s * .3515, .17, .116, .0022, .001)
    for s in (-1, 1): setting(m, s, .528)
    candle(m, .02, .235); bottle(m, 0, -.225)
    m.lathe("china", [[.012, 0], [.015, .004], [.014, .026], [.009, .034], [0, .035]], -.05, .528, .215, 14)
    m.lathe("steel2", [[.012, 0], [.0125, .03], [.011, .033], [0, .036]], -.052, .528, .25, 14)
    return m


def cafetable():
    m = Model()
    pedestal(m, .16)
    m.lathe("marble", [[0, .499], [.29, .499], [.3, .503], [.302, .513], [.3, .523], [.292, .527], [0, .527]], n=44, sharp=.4)
    m.lathe("brass", [[.294, .495], [.3035, .4975], [.3035, .502]], n=44)
    for s in (-1, 1): setting(m, s, .527, False, .165)
    candle(m, 0, .2)
    m.lathe("glaze", [[0, 0], [.02, 0], [.027, .018], [.022, .046], [.011, .064], [.013, .074], [.01, .074]], 0, .527, -.2, 18, sharp=-1)
    for i in range(5):
        a = i * 1.3; x, z = .018 * np.cos(a), -.2 + .018 * np.sin(a)
        m.rod("herb", [[0, .59, -.2], [x, .65 + .01 * (i % 3), z]], .0014, n=5)
        m.ball(["blush", "cream", "rose"][i % 3], x * 1.3, .657 + .011 * (i % 3), -.2 + (z + .2) * 1.3, .0125, 10)
    return m


def boothtable():
    m = Model()
    pedestal(m, .18)
    m.box("wood", 0, .513, 0, .54, .028, .8, .007); m.box("brass", 0, .513, 0, .544, .006, .804, .002)
    for s in (-1, 1): setting(m, s, .527)
    candle(m, 0, .25); bottle(m, .012, -.25)
    m.lathe("glaze", [[0, 0], [.04, 0], [.055, .012], [.06, .022], [.055, .02], [.038, .008], [0, .006]], -.0, .527, .1, 22, sharp=-1)
    return m


# ---- kitchen: the cook stands in front, +Z -------------------------------------------
def legs(m, w, d, h=.075):
    for x in (-1, 1):
        for z in (-1, 1): m.lathe("steel2", [[0, 0], [.018, 0], [.018, .012], [.014, .018], [.014, h]], x * w / 2, 0, z * d / 2, 12)


def range_():
    m = Model()
    legs(m, .72, .56)
    m.box("steel", 0, .31, -.02, .84, .47, .68, .008)
    m.box("steel", 0, .572, 0, .88, .06, .74, .01); m.box("steel", 0, .76, -.36, .88, .34, .028, .006); m.box("steel", 0, .925, -.3, .88, .02, .14, .005)
    m.box("steel", 0, .265, .327, .77, .33, .03, .012); m.box("black", 0, .27, .3435, .5, .17, .004, .002)
    m.box("ember", 0, .2, .344, .44, .016, .003, .001)
    m.rod("steel2", [[-.33, .4, .385], [.33, .4, .385]], .012, n=10)
    for s in (-1, 1): m.rod("steel2", [[s * .3, .4, .345], [s * .3, .4, .385]], .008, n=8)
    m.box("black", 0, .6035, -.01, .84, .006, .64, .002)
    for i in range(6):
        x = -.325 + i * .13
        m.lathe("steel2", [[0, 0], [.026, 0], [.026, .006], [.02, .01], [.018, .026], [0, .028]], x, .53, .355, 16, turn=(np.pi / 2, 0, 0))
        m.box("ember", x, .546, .386, .003, .012, .003, .001)
    for x in (-.28, 0, .28):
        for z in (-.17, .15):
            m.lathe("iron", [[0, .607], [.04, .607], [.042, .613], [.034, .618], [.03, .624], [0, .626]], x, 0, z, 16)
            m.lathe("neon", [[.043, .615], [.047, .621], [.044, .626]], x, 0, z, 16)
            for a in range(4):
                t = a * np.pi / 2 + np.pi / 4
                m.rod("iron", [[x + .03 * np.cos(t), .64, z + .03 * np.sin(t)], [x + .165 * np.cos(t), .64, z + .165 * np.sin(t)]], .0065, .007, n=6, square=4, up=(0, 1, 0))
            for s in (-1, 1):
                m.box("iron", x + s * .124, .638, z, .01, .014, .29, .003); m.box("iron", x, .638, z + s * .142, .25, .014, .01, .003)
    # a stockpot, a pan of sauce and a skillet
    m.lathe("steel2", [[0, .648], [.1, .648], [.104, .656], [.104, .8], [.109, .803], [.106, .806], [.099, .8], [.098, .74]], -.28, 0, -.17, 30)
    m.lathe("lemon", [[.099, .775], [0, .777]], -.28, 0, -.17, 26)
    for s in (-1, 1): m.rod("steel2", [[-.28 + s * .103, .77, -.2], [-.28 + s * .135, .775, -.17], [-.28 + s * .103, .77, -.14]], .006, smooth=5, n=7)
    m.lathe("copper", [[0, .648], [.078, .648], [.083, .656], [.083, .71], [.08, .71], [.078, .66]], .28, 0, -.17, 28)
    m.lathe("tomato", [[.08, .69], [0, .692]], .28, 0, -.17, 24)
    m.rod("brass", [[.33, .7, -.115], [.4, .725, -.03], [.43, .732, .0]], [.014, .012, .015], .008, n=8, up=(0, 1, 0))
    m.lathe("iron", [[0, .648], [.076, .648], [.105, .672], [.103, .673], [.074, .652], [0, .652]], 0, 0, .15, 28)
    m.rod("iron", [[.05, .665, .235], [.075, .68, .33], [.085, .684, .4]], [.011, .008, .01], .005, n=8, up=(0, 1, 0))
    for i in range(7):
        a = i * .9; m.pillow(["herb", "lemon", "tomato"][i % 3], .05 * np.cos(a), .659, .15 + .05 * np.sin(a), .034, .016, .024, (1, 1), 10, turn=(0, a, 0))
    return m


def prep():
    m = Model()
    for x in (-1, 1):
        for z in (-1, 1): m.lathe("steel2", [[0, 0], [.02, 0], [.016, .02], [.016, .55]], x * .4, 0, z * .32, 12)
    m.box("steel", 0, .562, 0, .92, .035, .76, .008); m.box("steel", 0, .62, -.372, .92, .1, .014, .005); m.box("steel", 0, .2, 0, .82, .02, .66, .005)
    m.lathe("steel2", [[0, .21], [.12, .21], [.15, .32], [.156, .322], [.146, .32], [.116, .216], [0, .216]], -.2, 0, .05, 30)
    m.box("white", .2, .27, .02, .3, .12, .36, .018); m.box("steel2", .2, .335, .02, .31, .012, .37, .005)
    m.box("board", -.04, .592, .1, .5, .024, .33, .007)
    for x, z, r in ((-.2, .03, .036), (-.135, .06, .034), (-.21, .11, .033)):
        m.lathe("tomato", [[0, 0], [r * .5, 0], [r, r * .7], [r * .93, r * 1.25], [r * .4, r * 1.6], [0, r * 1.48]], x, .604, z, 18, sharp=-1)
        for a in range(5): m.leaf("herb", (x, .604 + r * 1.52, z), a * 1.257, .1, .02, .007, .6, 2)
    for i in range(4): m.lathe("tomato", [[0, 0], [.031, 0], [.033, .003], [.031, .006], [0, .006]], -.07 + i * .024, .606 + i * .003, .19 - .004 * i, 18, turn=(0, 0, .22))
    m.rod("steel2", [[.09, .609, .12], [.092, .609, .02], [.11, .609, -.03]], [.017, .015, .001], .0012, n=6, smooth=5, up=(0, 1, 0)); m.box("black", .089, .611, .17, .018, .014, .1, .005)
    for i, (x, z, k) in enumerate(((.3, .2, "herb"), (.3, .05, "lemon"), (.3, -.1, "cream"), (.3, -.25, "tomato"))):
        m.box("steel2", x, .608, z, .17, .056, .13, .012); m.box(k, x, .632, z, .15, .014, .11, .006)
        for j in range(9): m.pillow(k, x - .055 + .055 * (j % 3), .642, z - .035 + .035 * (j // 3), .05, .02, .035, (1, 1), 8, turn=(0, j, 0))
    m.lathe("glaze", [[0, 0], [.022, 0], [.024, .1], [.01, .122], [.009, .15], [.012, .152], [0, .153]], -.36, .58, -.26, 16); m.lathe("steel2", [[0, 0], [.02, 0], [.021, .07], [0, .08]], -.29, .58, -.28, 14)
    return m


def pass_():
    m = Model()
    m.box("wood", 0, .3, 0, .88, .56, .7, .008); m.box("felt", 0, .035, .02, .84, .07, .64, .004)
    for s in (-1, 0, 1): m.box("wood", s * .285, .32, .352, .26, .42, .012, .005); m.box("brass", s * .285 + .09, .32, .364, .01, .11, .012, .004)
    m.box("marble", 0, .598, 0, .94, .036, .78, .007)
    for s in (-1, 1): m.rod("brass", [[s * .4, .61, -.28], [s * .4, 1.0, -.28], [s * .4, 1.1, -.2], [s * .4, 1.1, -.02]], .01, smooth=5, n=10)
    m.box("brass", 0, 1.1, -.02, .84, .03, .05, .01)
    for x in (-.24, 0, .24):
        m.rod("iron", [[x, 1.09, -.02], [x, .985, -.02]], .003, n=6)
        m.lathe("copper", [[.012, .99], [.02, .985], [.03, .965], [.064, .915], [.066, .907], [.062, .911], [.028, .96], [0, .97]], x, 0, -.02, 22, sharp=-1)
        m.ball("bulb", x, .926, -.02, .022, 12)
    for k in range(5): m.lathe("china", [[0, 0], [.06, 0], [.098, .012], [.1, .0145], [.066, .007], [0, .006]], -.28, .618 + k * .009, .12, 30, sharp=-1)
    m.lathe("china", [[0, 0], [.065, 0], [.102, .013], [.066, .006], [0, .005]], .06, .617, .1, 32, sharp=-1)
    m.pillow("ember", .055, .636, .1, .075, .03, .05, (.8, .8), 14); m.parts["ember"].pop(); m.pillow("copper", .055, .634, .1, .078, .028, .05, (.8, .8), 14)
    for i in range(6): m.leaf("herb", (.055 + .02 * np.cos(i), .645, .1 + .015 * np.sin(i)), i * 1.05, .7, .035, .014, .9, 3)
    m.rod("steel2", [[.3, .618, .2], [.3, .78, .2]], .003, n=6)
    for i in range(3): m.box("label", .3, .67 + i * .03, .2 + i * .002, .06, .0012, .1, .0005, turn=(.1 * i, .3 * i, .04))
    return m


def fridge():
    m = Model()
    legs(m, .74, .56, .06)
    m.box("steel", 0, .68, -.03, .88, 1.24, .7, .01); m.box("felt", 0, .69, .324, .84, 1.1, .012, .004)
    for s in (-1, 1):
        m.box("steel", s * .2145, .66, .345, .42, 1.06, .04, .01)
        m.rod("steel2", [[s * .035, .44, .372], [s * .035, .47, .405], [s * .035, .68, .408], [s * .035, .89, .405], [s * .035, .92, .372]], .011, smooth=5, n=10)
        for y in (.2, 1.12): m.box("steel2", s * .43, y, .355, .02, .06, .045, .006)
    m.box("steel", 0, 1.245, .345, .85, .1, .03, .006); m.box("black", .26, 1.245, .3605, .16, .055, .004, .002); m.box("screen", .26, 1.245, .363, .07, .022, .002, .001)
    for i in range(6): m.box("felt", -.16, 1.215 + i * .012, .361, .46, .005, .003, .001)
    return m


# ---- decor ------------------------------------------------------------------------------
def pot(m, r, h, mat="glaze"):
    m.lathe(mat, [[0, 0], [r * .68, 0], [r * .72, .01], [r * .95, h * .7], [r, h * .94], [r * 1.02, h], [r * .93, h], [r * .9, h * .9]], n=32, sharp=.3); m.lathe("soil", [[r * .92, h * .92], [0, h * .94]], n=24)


def plant():
    m = Model(); pot(m, .2, .34)
    tips = []
    for k in range(3):
        a = k * 2.1; x, z = .05 * np.cos(a), .05 * np.sin(a)
        path = [[x * .4, .3, z * .4], [x, .55, z], [x * 2.2, .85 + .06 * k, z * 2.2], [x * 2.6, 1.05 + .13 * k, z * 2.4]]
        m.rod("bark", path, [.016, .013, .01, .006], n=8, smooth=6); C = spline(np.array(path), np.linspace(1.2, 3, 15)); tips += [(c, i / 14) for i, c in enumerate(C)]
    for c, t in tips:
        for j in range(3):
            a = rng.uniform(0, 6.28)
            m.leaf("leaf", c + rng.normal(0, .008, 3), a, rng.uniform(.1, .9) + .3 * t, rng.uniform(.17, .27) * (1.05 - .2 * t), rng.uniform(.075, .115), rng.uniform(.7, 1.5))
    return m


def flowers():
    m = Model(); pot(m, .17, .3, "stone")
    for i in range(46):
        a, r = i * 2.4, .15 * np.sqrt(i / 46); m.leaf("leaf", (r * np.cos(a), .27, r * np.sin(a)), a, 1.25 - 4 * r, rng.uniform(.12, .22), .05, .9, 4)
    for i in range(26):
        a, r = i * 2.4, .15 * np.sqrt((i + .5) / 26); x, z = r * np.cos(a) * 1.2, r * np.sin(a) * 1.2; y = .56 - r * 1.1 + rng.uniform(-.03, .04)
        m.rod("herb", [[x * .5, .28, z * .5], [x, y, z]], .003, n=5)
        k = ["rose", "cream", "blush", "cream"][i % 4]
        for ring, (n, s, p) in enumerate(((6, .042, .35), (5, .034, .85), (3, .024, 1.3))):
            for j in range(n): m.leaf(k, (x, y + ring * .003, z), a + j * 6.283 / n + ring * .5, p, s, s * .95, -.9, 3, .5)
    return m


def lamp():
    m = Model()
    m.lathe("brass", [[0, 0], [.13, 0], [.135, .006], [.13, .014], [.02, .024], [.009, .04], [.008, 1.1], [.014, 1.105], [.014, 1.13], [0, 1.13]], n=30)
    m.lathe("shade", [[.2, 1.04], [.145, 1.3]], n=36); m.lathe("brass", [[.2, 1.036], [.203, 1.044]], n=36); m.lathe("brass", [[.144, 1.297], [.147, 1.304]], n=36)
    m.ball("bulb", 0, 1.17, 0, .035)
    return m


def fountain():
    m = Model()
    m.lathe("stone", [[0, 0], [.44, 0], [.45, .02], [.45, .16], [.47, .18], [.47, .2], [.43, .2], [.41, .17], [0, .15]], n=48, sharp=.3); m.lathe("water", [[.42, .185], [0, .187]], n=36)
    m.lathe("stone", [[.09, .15], [.07, .22], [.045, .3], [.05, .44], [.12, .5], [.26, .56], [.28, .575], [.25, .575], [0, .54]], n=40, sharp=.2); m.lathe("water", [[.255, .568], [0, .572]], n=30)
    m.lathe("stone", [[.05, .54], [.03, .62], [.03, .76], [.08, .8], [.15, .84], [.13, .84], [0, .82]], n=32, sharp=.2); m.lathe("water", [[.135, .836], [.02, .84], [.012, .93], [0, .95]], n=24, sharp=-1)
    for k in range(14):
        a = k * 2 * np.pi / 14
        for r0, y0, y1, r1 in ((.27, .57, .19, .34),):
            m.rod("glass", [[r0 * np.cos(a), y0, r0 * np.sin(a)], [(r0 + .04) * np.cos(a), y0 - .08, (r0 + .04) * np.sin(a)], [r1 * np.cos(a), y1, r1 * np.sin(a)]], .004, n=5, smooth=4)
    return m


def wine():
    m = Model()
    m.box("wood", 0, .62, -.17, .92, 1.24, .02, .003)
    for s in (-1, 1): m.box("wood", s * .45, .62, 0, .03, 1.24, .36, .005)
    for y in (.03, .33, .63, .93, 1.22): m.box("wood", 0, y, 0, .9, .026, .36, .004)
    for y in (.05, .35, .65):
        for i in range(8):
            for j in range(2): m.add(_lying(), (-.385 + i * .11 + (j % 2) * .0, y + .038 + j * .078, .1), 0)
    for i in range(7): bottle(m, -.36 + i * .12, .06, .944, ["bottle", "bottle", "foil"][i % 3])
    m.box("bulb", 0, 1.2, .15, .8, .006, .008, .002)
    return m


def _lying():
    b, m = Model(), Model(); bottle(b, 0, 0, 0); R = euler(np.pi / 2, 0, 0)
    for k, v in b.parts.items():
        for p, n, uv, t in v: m.parts.setdefault(k, []).append([(p @ R.T) - [0, 0, .11], n @ R.T, uv, t])
    return m


def jukebox():
    m = Model()
    a = np.linspace(0, np.pi, 11)
    arch = lambda r, z: np.vstack([[[r, .04, z]], np.stack([r * np.cos(a), .76 + r * np.sin(a), 0 * a + z], 1), [[-r, .04, z]]])
    m.box("wood", 0, .4, -.02, .62, .78, .36, .02)
    m.lathe("wood", [[0, -.18], [.31, -.18], [.31, .18], [0, .18]], 0, .78, -.02, 40, turn=(np.pi / 2, 0, 0))
    for r, k in ((.305, "brass"), (.272, "neon"), (.244, "brass"), (.222, "neon2"), (.198, "brass")): m.rod(k, arch(r, .165), .013 if k == "brass" else .017, .014, n=8, smooth=4, up=(0, 0, 1))
    m.box("black", 0, .74, .163, .37, .26, .01, .004); m.lathe("felt", [[0, .16], [.13, .16], [.13, .166], [0, .167]], 0, .77, 0, 30, turn=(np.pi / 2, 0, 0)); m.lathe("neon", [[0, .168], [.04, .168], [0, .17]], 0, .77, 0, 20, turn=(np.pi / 2, 0, 0))
    m.box("bulb", 0, .575, .172, .36, .05, .006, .002)
    for i in range(9): m.box("brass", -.16 + i * .04, .3, .172, .012, .36, .016, .005)
    m.box("felt", 0, .3, .163, .36, .38, .006, .002)
    return m


# ---- dividers and walls: run along X, face +Z -----------------------------------------
def panel(m, x, y, w, h, z, mat="paint"):
    m.box(mat, x, y, z + .004, w, h, .012, .004)
    for s in (-1, 1): m.box(mat, x + s * w / 2, y, z + .011, .012, h + .012, .014, .005); m.box(mat, x, y + s * h / 2, z + .011, w + .012, .012, .014, .005)


def divider(kind):
    m = Model()
    for s in (-1, 1): m.box("wood", s * .47, .72, 0, .06, 1.44, .12, .008)
    m.box("wood", 0, 1.45, 0, 1.0, .06, .15, .01)
    if kind == "door":
        for s in (-1, 1): m.rod("wood", [[s * .43, 1.12, 0], [s * .36, 1.3, 0], [s * .2, 1.39, 0], [0, 1.42, 0]], .03, .05, n=8, square=5, smooth=5, up=(0, 0, 1))
        return m
    m.box("paint", 0, .33, 0, .9, .64, .07, .004)
    for f in (0, np.pi):
        q = Model(); panel(q, 0, .34, .74, .44, .034); m.add(q, turn=f)
    m.box("wood", 0, .665, 0, .92, .04, .13, .008); m.box("brass", 0, .69, 0, .9, .008, .1, .003)
    if kind == "window":
        m.box("pane", 0, 1.05, 0, .88, .72, .008, .001)
        for x in (-.22, 0, .22): m.box("iron", x, 1.05, 0, .014, .73, .02, .003)
        m.box("iron", 0, 1.22, 0, .88, .014, .02, .003)
    else:
        m.box("plaster", 0, 1.05, 0, .88, .73, .06, .003)
        for f in (0, np.pi):
            q = Model(); q.box("brass", 0, 1.06, .036, .5, .5, .022, .006); q.box("art", 0, 1.06, .047, .46, .46, .006, .001); m.add(q, turn=f)
    return m


def sconce():
    m = Model()
    m.lathe("brass", [[0, 0], [.035, 0], [.035, .008], [.02, .014], [0, .016]], 0, 0, 0, 20, turn=(np.pi / 2, 0, 0))
    m.rod("brass", [[0, 0, .01], [0, -.02, .06], [0, .0, .085], [0, .035, .085]], .006, smooth=5, n=8)
    m.lathe("shade", [[.05, .04], [.036, .15]], 0, 0, .085, 24); m.lathe("brass", [[.05, .037], [.052, .043]], 0, 0, .085, 24); m.ball("bulb", 0, .085, .085, .017, 10)
    return m


def pendant():
    """Hangs from y = 0."""
    m = Model()
    m.rod("iron", [[0, 0, 0], [0, -.42, 0]], .004, n=6); m.lathe("brass", [[0, 0], [.05, 0], [.05, -.012], [0, -.014]], n=20)
    m.lathe("brass", [[.0, -.41], [.018, -.42], [.022, -.47], [.03, -.475], [.028, -.49]], n=20, sharp=.3)
    m.lathe("enamel", [[.03, -.478], [.07, -.492], [.13, -.53], [.17, -.585], [.178, -.61]], n=40, sharp=-1); m.lathe("brass", [[.176, -.606], [.181, -.612], [.177, -.616], [.168, -.59], [.126, -.536], [.06, -.5], [.0, -.492]], n=40, sharp=-1)
    m.ball("bulb", 0, -.555, 0, .044, 16)
    return m


def frame():
    m = Model()
    for s in (-1, 1): m.box("brass", 0, s * .235, .02, .76, .034, .04, .01); m.box("brass", s * .365, 0, .02, .034, .5, .04, .01)
    m.box("cream", 0, 0, .012, .72, .46, .012, .002); m.box("art", 0, 0, .02, .58, .34, .006, .001)
    return m


def planter():
    m = Model()
    m.box("iron", 0, .16, 0, 1.2, .32, .36, .012); m.box("brass", 0, .3, 0, 1.206, .008, .366, .002); m.box("soil", 0, .31, 0, 1.14, .03, .3, .004)
    for i in range(190):
        x, z = rng.uniform(-.56, .56), rng.uniform(-.13, .13)
        m.leaf("leaf", (x, .3 + .13 * rng.random() * (1 - (z / .2) ** 2), z), rng.uniform(0, 6.28), rng.uniform(.2, 1.3), rng.uniform(.07, .13), .045, .8, 3)
    for i in range(34):
        x, z = rng.uniform(-.54, .54), rng.uniform(-.14, .16); y = rng.uniform(.42, .5); k = ["cream", "blush", "rose"][i % 3]
        for j in range(5): m.leaf(k, (x, y, z), j * 1.257 + i, .6, .032, .03, -.6, 2, .4)
    return m


def streetlamp():
    m = Model()
    m.lathe("iron", [[0, 0], [.12, 0], [.12, .05], [.08, .07], [.06, .2], [.035, .24], [.028, 1.7], [.05, 1.72], [.05, 1.75], [0, 1.75]], n=20)
    m.lathe("bulb", [[.04, 1.76], [.11, 1.84], [.12, 1.92], [.09, 2.02], [.03, 2.06]], n=22, sharp=-1); m.lathe("iron", [[.13, 2.02], [.1, 2.07], [.03, 2.12], [.012, 2.2], [0, 2.21]], n=22)
    return m


def shelf():
    """Two walnut shelves of bottles and glasses, two units long, for the back wall."""
    m = Model()
    for y in (0, .42):
        m.box("steel", 0, y, .13, 1.86, .024, .24, .005)
        for s in (-1, 1): m.rod("iron", [[s * .75, y - .012, .23], [s * .75, y - .09, .02]], .007, n=6)
    for i in range(14):
        x = -.83 + i * .128
        if i % 4 == 3:
            for k in range(4): m.lathe("china", [[0, 0], [.03, 0], [.055, .022], [.053, .022], [.028, .005], [0, .004]], x, .012 + k * .011, .13, 22, sharp=-1)
        else: bottle(m, x, .13, .012, ["bottle", "foil", "glaze"][i % 3])
        if i % 3 == 0: m.lathe("steel2", [[0, 0], [.045, 0], [.047, .1], [.05, .102], [.046, .1], [.043, .01], [0, .01]], x, .432, .13, 22)
        elif i % 3 == 1: m.lathe("copper", [[0, 0], [.05, 0], [.054, .07], [.051, .07], [.048, .008], [0, .008]], x, .432, .13, 22)
        else: m.lathe("white", [[0, 0], [.036, 0], [.04, .02], [.04, .11], [.034, .12], [0, .125]], x, .432, .13, 20)
    return m


def panrack():
    """Copper pans and ladles on a rail, pots on the shelf above it."""
    m = Model(); y = .42
    m.box("steel", 0, y, .13, 1.86, .024, .24, .005)
    for s in (-1, 1): m.rod("iron", [[s * .75, y - .012, .23], [s * .75, y - .09, .02]], .007, n=6); m.rod("steel2", [[s * .8, y - .012, .14], [s * .8, y - .07, .14]], .006, n=6)
    m.rod("steel2", [[-.86, y - .07, .14], [.86, y - .07, .14]], .008, n=8)
    for i, (x, r) in enumerate(((-.72, .125), (-.43, .105), (-.17, .085), (.62, .115))):           # hung by the handle, face to the wall
        mat = "copper" if i != 2 else "iron"; c = y - .33 - r
        m.lathe(mat, [[0, 0], [r * .82, 0], [r, .05], [r * .97, .05], [r * .8, .008], [0, .008]], x, c, .1, 26, turn=(np.pi / 2, 0, 0)); m.rod("iron", [[x, c + r * .9, .11], [x, c + r + .1, .1], [x, y - .075, .13]], [.013, .015, .019], [.008, .008, .009], n=8, smooth=4)
    for i, x in enumerate((.04, .15, .26, .37)):
        m.rod("steel2", [[x, y - .065, .14], [x, y - .36 + .03 * (i % 2), .14]], [.0135, .009], [.008, .007], n=8)
        if i % 2: m.ball("steel2", x, y - .36, .14, .035, 12, .7)
        else: m.box("steel2", x, y - .4, .14, .07, .1, .006, .003)
    for x, r, h, mat in ((-.68, .095, .15, "steel2"), (-.43, .08, .11, "copper"), (-.2, .11, .09, "iron"), (.12, .1, .17, "steel2"), (.4, .075, .1, "copper"), (.68, .1, .13, "steel2")):
        m.lathe(mat, [[0, 0], [r * .97, 0], [r, .012], [r, h], [r * 1.05, h + .004], [r * .95, h + .004], [r * .94, .01], [0, .01]], x, y + .012, .125, 24)
        for s in (-1, 1): m.rod("iron" if mat == "copper" else mat, [[x + s * r, y + h * .72, .1], [x + s * (r + .025), y + h * .76, .125], [x + s * r, y + h * .72, .15]], .005, n=6, smooth=4)
    return m


def jars():
    """Jars of beans, flour and pasta, stacked bowls, tins and herbs."""
    m = Model()
    for y in (0, .42):
        m.box("steel", 0, y, .13, 1.86, .024, .24, .005)
        for s in (-1, 1): m.rod("iron", [[s * .75, y - .012, .23], [s * .75, y - .09, .02]], .007, n=6)
    fill = ["~c98f45:.7", "~7a2f22:.6", "~e9dcc0:.8", "~52602e:.7", "~d8b45c:.6", "~3a2618:.7"]
    for i in range(7):
        x, r, h = -.82 + i * .14, .05, (.17, .13, .2)[i % 3]
        m.lathe(fill[i % 6], [[0, 0], [r * .92, 0], [r * .92, h * .78], [0, h * .8]], x, .014, .13, 18); m.lathe("glass", [[r, 0], [r, h], [r * .8, h + .015]], x, .013, .13, 18); m.lathe("board" if i % 2 else "steel2", [[r * .86, h + .01], [r * .86, h + .035], [0, h + .035]], x, .013, .13, 18)
    for x, n, c, r in ((.26, 6, "china", .085), (.48, 4, "glaze", .075), (.7, 5, "china", .09)):
        for k in range(n): m.lathe(c, [[0, 0], [r * .45, 0], [r, .05], [r * .96, .05], [r * .42, .008], [0, .008]], x, .014 + k * .019, .13, 24, sharp=-1)
    for i in range(5): m.lathe(["tomato", "label", "herb"][i % 3], [[0, 0], [.045, 0], [.045, .11], [0, .11]], -.8 + i * .105, .433 + (0 if i < 4 else 0), .13, 18); m.lathe("steel2", [[.046, .11], [.046, .116], [0, .116]], -.8 + i * .105, .433, .13, 18)
    for x in (-.12, .1): m.box("wood", x, .5, .13, .17, .13, .19, .006); m.box("label", x, .5, .227, .09, .05, .003, .001)
    for x in (.38, .62, .8):
        m.lathe("clay", [[0, 0], [.045, 0], [.06, .09], [.064, .09], [.064, .105], [.052, .105], [0, .09]], x, .433, .13, 18)
        for k in range(26): m.leaf("herb" if x != .62 else "leaf", (x, .53, .13), k * 2.4, .5 + .9 * (k % 5) / 5, .11, .035, .7, 2)
    return m


# ---- food: made to sit in a plate's well, about .065 across ------------------------------
# A name like "~d8a850:.5" is a color and roughness; the tilde varies the color a little, as cooking does.
def margherita():
    m = Model()
    a = np.linspace(-np.pi / 2, np.pi * .95, 9)
    m.lathe("~d49a54:.7", [[0, 0], [.066, 0]] + [[.0745 + .0085 * np.cos(t), .008 + .0075 * np.sin(t)] for t in a] + [[.064, .0085]], n=40, sharp=-1)
    m.lathe("~b8331a:.35", [[.0675, .0088], [.03, .0095], [0, .0095]], n=32)
    for i in range(9):
        t, r = i * 2.4, .053 * np.sqrt((i + .4) / 9); m.pillow("~f4e6c6:.3", r * np.cos(t), .0098, r * np.sin(t), .03 + .004 * (i % 3), .005, .025, (1, 1), 14, turn=(0, t, 0))
    for i in range(5): m.leaf("~3f7a2a:.4", (.034 * np.cos(i * 1.3 + .4), .0125, .034 * np.sin(i * 1.3 + .4)), i * 2.1, .25, .026, .015, .7, 4)
    return m


def seabass():
    m = Model()
    for i in range(14): m.leaf("~5b8f35:.45", (.03 * np.cos(i * 2.4), .001, .022 * np.sin(i * 2.4)), i * 2.4, .4, .036, .015, 1.1, 3)
    for j in range(4): m.rod("~5f8a34:.5", [[-.055, .008, -.02 + j * .008], [0, .011, -.022 + j * .008], [.05, .008, -.018 + j * .009]], [.0028, .0032, .0044], n=7, smooth=4)
    m.pillow("~efd9b4:.5", 0, .02, .008, .108, .018, .044, (.8, .55), 26, turn=(0, .25, .03), crown=.004)
    m.pillow("~9c5f2c:.35", 0, .0245, .008, .103, .014, .041, (.8, .7), 26, turn=(0, .25, .03), crown=.004)
    for j in range(5): m.box("~4a2510:.5", -.034 + j * .017, .0345 - .0006 * (j - 2) ** 2, .008 + .004 * (2 - j), .0026, .0014, .034, .0006, turn=(0, .65, 0))
    m.lathe("~f2cf3e:.3", [[0, 0], [.0145, 0], [.0145, .004], [0, .004]], .046, .004, -.036, 20, turn=(.5, 0, .3))
    for i in range(7): m.ball("~d9b13a:.15", .056 * np.cos(2 + i * .3), .0015, .056 * np.sin(2 + i * .3), .0022 + .0006 * (i % 3), 8, .4)
    return m


def risotto():
    m = Model()
    r = np.linspace(0, 1, 9)
    m.lathe("~ead9a6:.38", [[.062 * (1 - t ** 2.2 * .0) if t == 0 else .062 * np.cos(t * np.pi / 2), .017 * np.sin(t * np.pi / 2)] for t in r], n=36, sharp=-1)
    for i in range(150):
        t, q = i * 2.4, .056 * np.sqrt(i / 150); m.pillow("~f6ebc6:.35", q * np.cos(t), .0165 * np.sqrt(max(0, 1 - (q / .062) ** 2)) + .0008, q * np.sin(t), .0074, .0034, .0036, (1, 1), 6, turn=(0, i, .2))
    for i in range(9):
        t, q = i * 2.4 + 1, .034 * np.sqrt(i / 9); m.lathe("~3a2a1e:.6", [[0, 0], [.0105, 0], [.0105, .0008], [0, .0008]], q * np.cos(t), .02 + .0012 * i * .6, q * np.sin(t), 14, turn=(.3 * np.sin(i), 0, .3 * np.cos(i)))
    for i in range(3): m.leaf("~4b8632:.45", (0, .025, 0), i * 2.1, .4, .016, .008, .5, 3)
    return m


def benedict():
    m = Model()
    for s in (-1, 1):
        x = s * .031
        m.lathe("~c98d4c:.75", [[0, 0], [.026, 0], [.0285, .003], [.0285, .009], [.026, .012], [0, .012]], x, 0, 0, 26, sharp=.2)
        for k in range(3): m.pillow("~c4645a:.4", x + .004 * (k - 1), .0135 + k * .0016, .003 * (k - 1), .058, .0028, .046, (.7, .8), 16, turn=(0, k * .9, 0))
        m.pillow("~fbf6ea:.25", x, .026, 0, .044, .021, .042, (1, .8), 22); m.pillow("~f0b93a:.18", x, .0315, .001, .038, .014, .037, (1, .9), 22)
        for i in range(6): m.rod("~4f8a2c:.5", [[x + .01 * np.cos(i * 2.4) - .002, .0385, .01 * np.sin(i * 2.4)], [x + .01 * np.cos(i * 2.4) + .002, .0388, .01 * np.sin(i * 2.4) + .002]], .0008, n=5)
    for i in range(9): m.leaf("~557f35:.45", (.012 * np.cos(i), .001, -.045 + .01 * np.sin(i)), i * 2.4, .6, .024, .012, 1, 3)
    return m


def caprese():
    m = Model()
    for i in range(12):
        t = i * 2 * np.pi / 12; k = "~b72a14:.22" if i % 2 else "~fbf5e6:.3"
        m.lathe(k, [[0, 0], [.0195, 0], [.0212, .0018], [.0195, .0042], [0, .0042]], .04 * np.cos(t), .006, .04 * np.sin(t), 22, turn=(.33 * np.sin(t + 1.57), 0, -.33 * np.cos(t + 1.57)), sharp=.3)
    for i in range(7): m.leaf("~3c7a28:.4", (.012 * np.cos(i * .9), .011, .012 * np.sin(i * .9)), i * .9, .55, .026, .015, .9, 4)
    for i in range(12): m.ball("~2b120c:.1", .058 * np.cos(i * 1.7), .001, .058 * np.sin(i * 1.7), .0016 + .0008 * (i % 3), 8, .4)
    return m


def focaccia():
    m = Model()
    for i, (x, z, t, y) in enumerate(((-.022, -.018, .2, 0), (.026, -.012, -.35, 0), (.0, .026, .9, 0), (.004, -.004, .5, .0215))):
        m.box("~d9a559:.7", x, .011 + y, z, .046, .022, .034, .006, turn=(0, t, 0)); m.box("~b9722c:.35", x, .0205 + y, z, .0445, .004, .0325, .0018, turn=(0, t, 0))
        for j in range(5): m.ball("~8a4d1c:.3", x + .014 * np.cos(j * 2.4), .0222 + y, z + .01 * np.sin(j * 2.4), .003, 8, .4); m.rod("~3e5c2a:.6", [[x + .012 * np.cos(j * 1.9), .023 + y, z + .01 * np.sin(j * 1.9)], [x + .012 * np.cos(j * 1.9) + .006, .0245 + y, z + .01 * np.sin(j * 1.9) + .004]], .0007, n=5)
    m.lathe("china", [[0, 0], [.014, 0], [.017, .008], [.015, .008], [.012, .003], [0, .003]], .052, 0, .032, 18, sharp=-1); m.lathe("~b99a1f:.08", [[.0145, .006], [0, .0062]], .052, 0, .032, 16)
    return m


def dessert():
    m = Model()
    for k, (c, y, h) in enumerate((("~a5713d:.8", .005, .01), ("~f7ead2:.35", .0145, .009), ("~a5713d:.8", .024, .01), ("~f7ead2:.35", .034, .01))): m.box(c, 0, y, 0, .066, h, .046, .002)
    m.box("~3a2014:.95", 0, .0395, 0, .065, .002, .045, .001)
    for i in range(3): m.ball("~a11a2c:.25", .046 + .006 * np.cos(i * 2.1), .005, .03 + .006 * np.sin(i * 2.1), .0052, 10)
    m.leaf("~3f7a2a:.4", (.05, .009, .03), 1, .5, .02, .012, .5, 3)
    return m


# ---- the building: bays one unit wide, inner face at z = 0, looking toward +Z ---------------
def wainscot():
    m = Model()
    m.box("paint", 0, .4, .012, 1.0, .8, .024, .001)
    for x in (-.25, .25): panel(m, x, .43, .38, .5, .024)
    m.box("paint", 0, .055, .032, 1.0, .11, .03, .005); m.box("paint", 0, .118, .028, 1.0, .02, .016, .006)
    m.box("wood", 0, .805, .036, 1.0, .036, .074, .008); m.box("wood", 0, .778, .028, 1.0, .02, .03, .006); m.box("brass", 0, .764, .032, 1.0, .006, .008, .002)
    return m


def cornice():
    m = Model()
    m.box("wood", 0, 2.36, .04, 1.0, .12, .08, .012); m.box("wood", 0, 2.29, .025, 1.0, .03, .05, .01); m.box("brass", 0, 2.268, .012, 1.0, .006, .012, .002)
    return m


def bigwindow():
    """Two units wide: a black steel window over the paneling."""
    m = Model()
    for x in (-.86, .86): m.box("iron", x, 1.5, .02, .05, 1.3, .1, .005)
    for y in (.86, 2.14): m.box("iron", 0, y, .02, 1.77, .05, .1, .005)
    for x in (-.43, 0, .43): m.box("iron", x, 1.5, .02, .022, 1.26, .05, .004)
    for y in (1.28, 1.71): m.box("iron", 0, y, .02, 1.7, .018, .044, .004)
    m.box("wood", 0, .832, .07, 1.86, .036, .16, .008)
    return m


def pier():
    m = Model()
    m.box("wood", 0, 1.17, .035, .12, 2.34, .07, .008); m.box("brass", 0, 1.17, .072, .012, 1.3, .004, .001); m.box("wood", 0, .06, .045, .15, .12, .09, .008); m.box("wood", 0, 2.2, .045, .15, .06, .09, .008)
    return m


def glazing():
    """The kitchen wall: paneling both sides below, steel and glass above. Centered on z = 0."""
    m = Model()
    m.box("paint", 0, .37, 0, 1.0, .74, .06, .001)
    for x in (-.25, .25): panel(m, x, .42, .38, .46, .03)
    m.box("paint", 0, .055, .038, 1.0, .11, .02, .005); m.box("steel", 0, .37, -.034, 1.0, .72, .008, .001)
    m.box("marble", 0, .755, 0, 1.0, .03, .2, .006)
    for x in (-.49, 0, .49): m.box("iron", x, 1.42, 0, .02, 1.3, .035, .003)
    for y in (.785, 1.4, 2.06): m.box("iron", 0, y, 0, 1.0, .03 if y != 1.4 else .016, .035, .003)
    m.box("pane", 0, 1.42, 0, .98, 1.26, .005, .0005)
    m.box("wood", 0, 2.12, 0, 1.0, .1, .1, .008); m.box("brass", 0, 2.075, .046, 1.0, .006, .006, .001)
    return m


def swingdoor():
    """Hinged at x = 0, reaching to x = .46."""
    m = Model()
    m.box("paint", .23, .525, 0, .45, 1.03, .035, .006); m.box("paint", .23, 1.335, 0, .45, .27, .035, .006)      # four boards around the round window
    for x in (.0775, .3825): m.box("paint", x, 1.12, 0, .145, .162, .035, .001)
    for s in (-1, 1):
        m.lathe("paint", [[.082, 0], [.118, 0], [.118, .001], [.082, .001]], .23, 1.12, s * .0172, 30, turn=(s * np.pi / 2, 0, 0))
        m.lathe("brass", [[.082, 0], [.1, 0], [.1, .006], [.082, .008]], .23, 1.12, s * .0175, 30, turn=(s * np.pi / 2, 0, 0))
        m.box("brass", .23, .13, s * .019, .41, .2, .003, .001); m.box("brass", .395, .74, s * .02, .05, .24, .004, .002)
        q = Model(); panel(q, 0, .55, .3, .5, .0175); m.add(q, (.23, 0, 0), 0 if s > 0 else np.pi)
    m.lathe("pane", [[0, 0], [.084, 0]], .23, 1.12, .019, 24, turn=(np.pi / 2, 0, 0)); m.lathe("pane", [[0, 0], [.084, 0]], .23, 1.12, -.019, 24, turn=(-np.pi / 2, 0, 0))
    return m


def doorcase():
    m = Model()
    for s in (-1, 1): m.box("wood", s * .5, 1.06, 0, .05, 2.12, .13, .007)
    m.box("wood", 0, 1.52, 0, 1.0, .06, .12, .007); m.box("pane", 0, 1.82, 0, .95, .54, .005, .001); m.box("iron", 0, 1.82, 0, .02, .54, .03, .003); m.box("wood", 0, 2.12, 0, 1.0, .1, .1, .008)
    return m


def shopdoor():
    """Hinged at x = 0, reaching to x = .92."""
    m = Model()
    for x in (.05, .87): m.box("paint", x, .75, 0, .1, 1.5, .05, .008)
    for y, h in ((.17, .34), (1.45, .1)): m.box("paint", .46, y, 0, .74, h, .05, .006)
    for f in (0, np.pi):
        q = Model(); panel(q, 0, .17, .62, .2, .025); m.add(q, (.46, 0, 0), f)
    m.box("pane", .46, .87, 0, .73, 1.07, .006, .001)
    for s in (-1, 1): m.rod("brass", [[.86, .62, s * .026], [.86, .64, s * .07], [.86, .98, s * .07], [.86, 1.0, s * .026]], .011, smooth=5, n=10)
    return m


def shopfront():
    """One unit of street window: low paneling and one tall pane. Seen from both sides, centered on z = 0."""
    m = Model()
    m.box("paint", 0, .2, 0, 1.0, .4, .1, .001)
    for f in (0, np.pi):
        q = Model(); panel(q, 0, .21, .8, .24, .05); m.add(q, turn=f)
    m.box("wood", 0, .415, 0, 1.0, .03, .16, .007); m.box("pane", 0, 1.24, 0, .98, 1.62, .006, .001)
    for x in (-.488, .488): m.box("iron", x, 1.24, 0, .026, 1.64, .06, .004)
    m.box("iron", 0, 1.66, 0, 1.0, .02, .05, .004); m.box("iron", 0, 2.06, 0, 1.0, .03, .06, .004); m.box("paint", 0, 2.24, 0, 1.0, .34, .12, .006); m.box("brass", 0, 2.09, .062, 1.0, .008, .006, .002)
    return m


MODELS = {"chair": chair, "cafechair": cafechair, "bench": bench, "table": table, "cafetable": cafetable, "boothtable": boothtable, "range": range_, "prep": prep, "pass": pass_,
          "fridge": fridge, "plant": plant, "flowers": flowers, "lamp": lamp, "fountain": fountain, "wine": wine, "jukebox": jukebox, "wall": lambda: divider("wall"), "window": lambda: divider("window"),
          "door": lambda: divider("door"), "sconce": sconce, "pendant": pendant, "frame": frame, "planter": planter, "streetlamp": streetlamp, "shelf": shelf, "panrack": panrack, "jars": jars,
          "plate": plate, "margherita": margherita, "seabass": seabass, "risotto": risotto, "benedict": benedict, "caprese": caprese, "focaccia": focaccia, "dessert": dessert,
          "wainscot": wainscot, "cornice": cornice, "bigwindow": bigwindow, "pier": pier, "glazing": glazing, "swingdoor": swingdoor, "doorcase": doorcase, "shopdoor": shopdoor, "shopfront": shopfront}

def shade(parts, ground=True):
    """How open each corner is to the light, from rays against the model itself."""
    import bpy                                              # brings mathutils with it
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    P, F, at = [], [], 0
    for mat, (p, n, uv, tri) in parts.items():
        if mat != "glass" and mat != "pane":
            P.append(p); F.append(tri + at); at += len(p)
    P, F = np.concatenate(P), np.concatenate(F)
    if ground:
        F = np.concatenate([F, [[len(P), len(P) + 1, len(P) + 2], [len(P), len(P) + 2, len(P) + 3]]])
        P = np.concatenate([P, [[-9, -.001, -9], [9, -.001, -9], [9, -.001, 9], [-9, -.001, 9]]])
    tree = BVHTree.FromPolygons(P.tolist(), F.tolist())
    k = np.arange(40) + .5
    up, turn = np.sqrt(1 - k / 40), k * 2.39996
    rays = np.stack([np.sqrt(k / 40) * np.cos(turn), np.sqrt(k / 40) * np.sin(turn), up], 1)
    out = {}
    for mat, (p, n, uv, tri) in parts.items():
        res = np.ones(len(p))
        if mat not in ("glass", "pane"):
            for i in range(len(p)):
                t = unit(np.cross(n[i], [0, 1, 0] if abs(n[i][1]) < .9 else [1, 0, 0])); b = np.cross(n[i], t)
                o, hit = Vector(p[i] + n[i] * .0015), 0
                for d in rays @ np.stack([t, b, n[i]]):
                    q = tree.ray_cast(o, Vector(d), .32)[3]
                    if q is not None: hit += 1 - q / .32
                res[i] = max(0, 1 - 1.15 * hit / 40)
            if mat == "leaf": res = .35 + .65 * res
        a, b, c = p[tri[:, 0]], p[tri[:, 1]], p[tri[:, 2]]                # a big face must not take on its corners' shade
        wide = np.sort(np.stack([np.linalg.norm(a - b, axis=1), np.linalg.norm(b - c, axis=1), np.linalg.norm(c - a, axis=1)]), 0)[1] > .12
        res[tri[wide].ravel()] = np.maximum(res[tri[wide].ravel()], .78)
        out[mat] = res
    return out


def finished(name):
    m = MODELS[name]()
    joined = {}
    for mat, list_ in m.parts.items():
        mat, *own = [mat] if mat[0] == "~" else mat.split(":")                          # "steel:8d8a80:1.5" is steel with a tint and rougher
        food = mat[0] == "~"
        key = "solid" if mat in SOLID or food else mat
        for p, n, uv, tri in list_:
            c, r, me, g = (int(mat[1:7], 16), float(mat[7:].lstrip("/ :")), 0, 0) if food else SOLID.get(mat, (0xffffff, 1, 0, 0))
            if own: c, r = int(own[0], 16), float(own[1]) if len(own) > 1 else r
            tint = np.array([c >> 16 & 255, c >> 8 & 255, c & 255])
            vary = 1 + .16 * np.sin(p @ [410, 230, 370] + 1.7 * np.sin(p @ [170, 90, -210])) - .1 * (rng.random(len(p))) if food else np.ones(len(p))
            joined.setdefault(key, []).append((p, n, uv, tri, np.clip(tint[None] * vary[:, None], 0, 255), np.repeat(np.array([[r, me, g]]) * 255, len(p), 0)))
    if name[:-1] in ("house", "car") or name == "tree":                       # across the street it is darker than at our door
        for list_ in joined.values():
            for i, x in enumerate(list_): list_[i] = (*x[:4], x[4] * .8, x[5])
    parts, extra = {}, {}
    for k, list_ in joined.items():
        off = np.cumsum([0] + [len(x[0]) for x in list_[:-1]])
        parts[k] = tuple(np.concatenate([x[i] for x in list_]) for i in range(3)) + (np.concatenate([x[3] + o for x, o in zip(list_, off)]),)
        extra[k] = (np.concatenate([x[4] for x in list_]), np.concatenate([x[5] for x in list_]))
    light = shade(parts, name not in ("pendant", "sconce", "frame", "shelf", "panrack", "jars", "cornice") and name[:5] != "house")
    return {k: (*parts[k], extra[k][0], np.column_stack([extra[k][1], light[k] * 255])) for k in parts}
