"""Tables and chairs to choose from at each price. A table top is .53 high, a seat .31; a chair faces +Z and its back is at -Z."""
import numpy as np
from models import Model, bottle, candle, glassware, pedestal, setting
from machines import chip

LINE = lambda *p: [list(map(float, q)) for q in p]


def laid(m, y=.53, wine=True, mat=True):
    for s in (-1, 1): setting(m, s, y, mat); glassware(m, s * .05, s * -.15, y) if wine else m.lathe("glass", [[.016, 0], [.021, .07], [.019, .07]], s * .07, y, s * -.13, 12)
def legs4(m, mat, w, d, y, r0, r1, out=.02, back=0):
    for x in (-1, 1):
        for z in (-1, 1): m.rod(mat, LINE([x * w, y, z * d], [x * (w + out), 0, z * (d + out) - (back if z < 0 else 0)]), [r0, r1], n=8)


# ---- tables ------------------------------------------------------------------
def formica():
    """A diner table: a printed top with a ribbed metal edge on a steel post."""
    m = Model(); pedestal(m)
    m.box("~cfe0dc.25", 0, .512, 0, .56, .03, .78, .012)
    for s in (-1, 1):
        m.box("steel2", s * .281, .512, 0, .006, .032, .76, .002); m.box("steel2", 0, .512, s * .391, .54, .032, .006, .002)
    laid(m, .528, False, False)
    m.lathe("~b5210f.4", [[0, 0], [.02, 0], [.02, .07], [.006, .1], [0, .104]], .03, .528, -.3, 12); m.lathe("~d9b02a.4", [[0, 0], [.02, 0], [.02, .07], [.006, .1], [0, .104]], -.03, .528, -.3, 12)
    m.box("steel2", 0, .565, .3, .09, .07, .07, .006); m.box("white", 0, .602, .3, .07, .02, .05, .003)
    return m


def spool():
    """An old cable drum, sanded and oiled."""
    m = Model()
    m.lathe("board", [[0, .495], [.33, .495], [.335, .5], [.335, .525], [.33, .53], [0, .53]], n=36); m.lathe("board", [[0, 0], [.28, 0], [.285, .03], [0, .034]], n=32); m.lathe("board:b08a5c", [[.12, .03], [.12, .5]], n=14, sharp=-1)
    for i in range(6): a = i * np.pi / 3; m.lathe("iron", [[0, .53], [.011, .53], [.008, .537], [0, .538]], .09 * np.cos(a), 0, .09 * np.sin(a), 8)
    for z in np.linspace(-.27, .27, 7): w = np.sqrt(.33 ** 2 - z * z); m.box("~3f2a18.9", 0, .5305, z, 2 * w, .0012, .003, .0004)
    laid(m, .531, False, False); m.lathe("glaze", [[0, 0], [.03, 0], [.034, .05], [.02, .08], [.016, .08]], 0, .531, 0, 16); [m.leaf("herb", (0, .6, 0), i, .9, .08, .02, .3, 3) for i in range(6)]
    return m


def gingham():
    """Checked cloth to the knee, a candle in a bottle and a basket of bread."""
    m = Model(); pedestal(m); w, d, y = .6, .8, .53
    m.box("white:f4efe4:.9", 0, y - .006, 0, w, .012, d, .004)
    n, k = 8, 11
    for i in range(0, n): m.box("~c8524a.9", -w / 2 + (i + .5) * w / n, y + .0006, 0, w / n, .0008, d, .0002) if i % 2 else None
    for j in range(0, k): m.box("~c8524a.9", 0, y + .0009, -d / 2 + (j + .5) * d / k, w, .0008, d / k, .0002) if j % 2 else None
    for i in range(n):
        for j in range(k):
            if i % 2 and j % 2: chip(m, "~9c2420.9", [-w / 2 + (i + .5) * w / n, y + .0012, -d / 2 + (j + .5) * d / k], w / n / 2, d / k / 2, .0005, (-np.pi / 2, 0, 0))
    for s in (-1, 1):                                                            # the drop, checked as well
        m.box("white:f4efe4:.9", s * w / 2, y - .09, 0, .008, .18, d, .003); m.box("white:f4efe4:.9", 0, y - .09, s * d / 2, w, .18, .008, .003)
        for j in range(1, k, 2): m.box("~c8524a.9", s * (w / 2 + .0045), y - .09, -d / 2 + (j + .5) * d / k, .0008, .18, d / k, .0002)
        for i in range(1, n, 2): m.box("~c8524a.9", -w / 2 + (i + .5) * w / n, y - .09, s * (d / 2 + .0045), w / n, .18, .0008, .0002)
        for q in (-.03, -.13): m.box("~c8524a.9", s * (w / 2 + .005), y + q, 0, .0008, .045, d, .0002); m.box("~c8524a.9", 0, y + q, s * (d / 2 + .005), w, .045, .0008, .0002)
    laid(m, .532, True, False); bottle(m, 0, -.3, .532); m.lathe("cream", [[0, .2], [.011, .2], [.009, .3], [0, .3]], 0, .532, -.3, 10); m.lathe("flame", [[0, .3], [.006, .31], [.004, .328], [0, .34]], 0, .532, -.3, 8, sharp=-1)
    m.lathe("~b98a4c.8", [[0, 0], [.05, 0], [.075, .04], [.072, .042], [.046, .008], [0, .008]], 0, .532, .27, 20); [m.pillow("~d29a52.7", .03 * (i - 1), .57, .27 + .02 * (i % 2), .04, .035, .1, (.9, .8), 10, turn=(0, .4 * i, 0)) for i in range(3)]
    return m


def rounded(top, edge, r=.36, h=.03, base="iron"):
    m = Model(); m.lathe(top, [[0, .53 - h], [r, .53 - h], [r, .524], [r - .006, .53], [0, .53]], n=48)
    if edge: m.lathe(edge, [[r, .53 - h * .85], [r + .004, .53 - h * .8], [r + .004, .53 - h * .2], [r, .53 - h * .15]], n=48)
    return m


def walnutround():
    """A round walnut table on a turned post with three feet."""
    m = rounded("wood", "brass", .35, .035)
    m.lathe("wood", [[0, .5], [.06, .5], [.03, .44], [.045, .36], [.05, .26], [.03, .2], [.04, .14], [0, .1]], n=20)
    for i in range(3): a = i * 2.094 + .5; c, s = np.cos(a), np.sin(a); m.rod("wood", LINE([.02 * c, .17, .02 * s], [.13 * c, .12, .13 * s], [.24 * c, .03, .24 * s], [.27 * c, .018, .27 * s]), [.022, .022, .016, .018], n=8, smooth=4)
    laid(m, .531); candle(m, 0, 0, .531); return m


def marblebrass():
    """Dark marble on a fluted brass drum."""
    m = Model(); m.lathe("marble:3a3d42", [[0, .497], [.35, .497], [.357, .503], [.357, .525], [.35, .532], [0, .532]], n=52)
    m.lathe("brass", [[0, 0], [.2, 0], [.2, .02], [.15, .03], [.13, .1], [.12, .4], [.16, .47], [.22, .495], [0, .496]], n=40, sharp=.5)
    for i in range(20): a = i * np.pi / 10; m.rod("brass", LINE([.135 * np.cos(a), .06, .135 * np.sin(a)], [.124 * np.cos(a), .4, .124 * np.sin(a)]), .009, n=6)
    for s in (-1, 1): m.lathe("brass", [[0, .001], [.1, .001], [.108, .004], [.106, .006], [0, .004]], s * .165, .533, 0, 36)
    for s in (-1, 1): setting(m, s, .537, False); glassware(m, s * .05, s * -.17, .533); glassware(m, s * .03, s * -.23, .533)
    m.lathe("glass", [[.03, 0], [.045, .03], [.03, .09], [.035, .1]], 0, .533, 0, 18, sharp=-1); [m.leaf("leaf", (0, .6, 0), i * 1.1, 1.0, .1, .03, .5, 4) for i in range(6)]; [m.ball("cream", .025 * np.cos(i * 2.1), .66 + .015 * i, .025 * np.sin(i * 2.1), .018, 9) for i in range(3)]
    return m


def liveedge():
    """One slab of walnut with its own edge, on blackened steel."""
    m = Model(); k = 48; a = np.linspace(0, 2 * np.pi, k + 1)
    sq = lambda w, d: np.stack([np.sign(np.cos(a)) * abs(np.cos(a)) ** .3 * w, np.sign(np.sin(a)) * abs(np.sin(a)) ** .3 * d], 1)
    wob = 1 + .05 * np.sin(a * 3 + 1) + .03 * np.sin(a * 7) * (abs(np.cos(a)) > .4)
    top, low = sq(.285, .385) * wob[:, None], sq(.262, .375) * (wob + .03 * np.sin(a * 5))[:, None]
    P = np.array([[[x, y, z] for x, z in ring] for ring, y in ((top, .53), (sq(.292, .388) * wob[:, None], .518), (low, .478))]); N = np.repeat(np.stack([np.cos(a), 0 * a, np.sin(a)], 1)[None], 3, 0)
    m.grid("bark", P, N, np.stack([np.broadcast_to(a * .3, P.shape[:2]), P[..., 1]], -1))
    for y, ring, up in ((.53, top, 1), (.478, low, -1)):
        Q = np.concatenate([[[0, y, 0]], np.column_stack([ring[:, 0], 0 * a + y, ring[:, 1]])]); tri = [[0, i + 2, i + 1] if up > 0 else [0, i + 1, i + 2] for i in range(k)]; m.put("wood", Q, np.tile([0, up, 0], (len(Q), 1)), Q[:, [2, 0]], tri)
    for z in (-.24, .24):
        for s in (-1, 1): m.box("iron", s * .17, .24, z, .02, .48, .035, .003)
        m.box("iron", 0, .012, z, .36, .022, .035, .003); m.box("iron", 0, .468, z, .36, .02, .035, .003)
    m.box("brass", 0, .531, .1, .05, .002, .02, .0006); laid(m, .532); candle(m, 0, .27, .532); m.lathe("glaze", [[0, 0], [.022, 0], [.03, .04], [.012, .09], [.014, .1]], 0, .532, -.27, 16); m.rod("bark", LINE([0, .62, -.27], [.02, .72, -.26], [.06, .8, -.28]), .003, n=5); [m.leaf("leaf", (.02 + .01 * i, .7 + .025 * i, -.265), i * 2, .6, .05, .02, .6, 3) for i in range(5)]
    return m


# ---- chairs ------------------------------------------------------------------
def foldchair():
    """A slatted garden chair that folds flat."""
    m = Model(); W = "~4f7a63.55"
    for s in (-1, 1):
        m.rod("iron", LINE([s * .145, 0, .14], [s * .145, .31, -.08], [s * .145, .62, -.2]), .008, n=6, smooth=4); m.rod("iron", LINE([s * .13, 0, -.17], [s * .13, .3, .13]), .008, n=6)
    for i in range(6): m.box(W, 0, .31, -.1 + i * .046, .3, .014, .036, .004)
    for i in range(3): m.box(W, 0, .47 + i * .055, -.145 - i * .024, .3, .042, .013, .004, turn=(-.4, 0, 0))
    for z, y in ((-.12, .05), (.1, .055)): m.rod("iron", LINE([-.135, y, z], [.135, y, z]), .005, n=5)
    return m


def woodstool():
    m = Model(); m.lathe("board", [[0, .285], [.13, .285], [.145, .295], [.145, .308], [.13, .318], [0, .31]], n=28)
    for i in range(4):
        a = i * np.pi / 2 + .785; c, s = np.cos(a), np.sin(a); m.rod("board", LINE([.09 * c, .29, .09 * s], [.15 * c, 0, .15 * s]), [.014, .012], n=8)
        b = a + np.pi / 2; m.rod("board", LINE([.125 * c, .12, .125 * s], [.125 * np.cos(b), .12, .125 * np.sin(b)]), .008, n=6)
    return m


def steelchair():
    """Pressed sheet steel in the room's color."""
    m = Model()
    for x in (-1, 1):
        for z in (-1, 1): m.box("enamel", x * .137, .15, z * .125, .03, .32, .03, .006, turn=(z * -.09, 0, x * .09))
    m.pillow("enamel", 0, .305, 0, .3, .022, .29, (.25, .6), 18); m.lathe("iron", [[0, 0], [.012, 0], [.012, .002], [0, .002]], 0, .317, 0, 10)
    m.rod("enamel", LINE([-.135, .3, -.13], [-.14, .5, -.16], [-.1, .6, -.18], [.1, .6, -.18], [.14, .5, -.16], [.135, .3, -.13]), .012, n=8, smooth=5)
    m.box("enamel", 0, .45, -.165, .09, .28, .008, .003, turn=(-.14, 0, 0)); m.box("enamel", 0, .555, -.178, .22, .06, .009, .004, turn=(-.14, 0, 0))
    return m


def windsor():
    m = Model(); legs4(m, "wood", .1, .09, .29, .013, .009, .045)
    m.pillow("wood", 0, .305, 0, .32, .035, .31, (.5, .5), 22); m.rod("wood", LINE([-.125, .13, 0], [.125, .13, 0]), .008, n=6); [m.rod("wood", LINE([s * .125, .13, -.11], [s * .125, .13, .11]), .008, n=6) for s in (-1, 1)]
    bow = [[.15 * np.cos(t), .32 + .33 * np.sin(t) ** .8, -.11 - .09 * np.sin(t)] for t in np.linspace(0, np.pi, 9)]; m.rod("wood", bow, .01, n=8, smooth=3)
    for i in range(7): x = (i - 3) * .037; h = .32 + .33 * np.sqrt(max(0, 1 - (x * 1.16 / .15) ** 2)) ** .8; m.rod("wood", LINE([x * .8, .31, -.115], [x * 1.16, h, -.11 - .09 * (h - .32) / .33]), .0048, n=6)
    return m


def captain():
    """A low curved back in walnut over a leather seat."""
    m = Model(); legs4(m, "wood", .125, .115, .27, .015, .01, .02, .01); m.box("wood", 0, .262, 0, .3, .04, .28, .01); m.pillow("leather", 0, .298, .005, .31, .055, .29, (.35, .5), 22, crown=.01)
    a = np.linspace(-1.75, 1.75, 11); m.rod("wood", [[.178 * np.sin(t), .49 + .03 * np.cos(t), .03 - .2 * np.cos(t)] for t in a], .013, .034, n=10, smooth=3, up=(0, 1, 0))
    for t in (-1.55, -.75, -.25, .25, .75, 1.55): m.rod("wood", LINE([.15 * np.sin(t), .27, .01 - .14 * np.cos(t)], [.176 * np.sin(t), .49, .03 - .198 * np.cos(t)]), .0075, n=7)
    m.pillow("leather", 0, .53, -.15, .2, .1, .028, (.6, .5), 14, turn=(-.1, 0, 0)); return m


def wingback():
    """High, buttoned and wrapped round you, with a row of brass nails."""
    m = Model(); legs4(m, "wood", .12, .11, .17, .016, .01, .015)
    m.box("leather", 0, .2, 0, .32, .09, .3, .02); m.pillow("leather", 0, .285, .012, .28, .075, .29, (.35, .4), 22, crown=.014)
    m.pillow("leather", 0, .52, -.15, .33, .58, .07, (.45, .3), 28, turn=(-.1, 0, 0))
    for s in (-1, 1): m.pillow("leather", s * .158, .55, -.09, .045, .34, .14, (.5, .5), 18, turn=(-.08, s * -.15, 0)); m.pillow("leather", s * .158, .33, .01, .055, .19, .27, (.5, .4), 18)
    for i in range(3):
        for j in range(3 - i % 2): x = (j - (2 - i % 2) / 2) * .08; m.ball("leather", x, .5 + .085 * i, -.113 - .009 * i, .007, 7)
    for i in range(9): m.ball("brass", -.13 + i * .0325, .168, .151, .0045, 6)
    return m


def shellchair():
    """Velvet in the shape of a scallop, on a brass ring."""
    m = Model(); legs4(m, "brass", .11, .1, .22, .009, .006, .035); m.rod("brass", [[.15 * np.cos(t), .225, .145 * np.sin(t)] for t in np.linspace(0, 2 * np.pi, 25)], .007, n=7)
    m.lathe("leather", [[0, .225], [.155, .235], [.168, .27], [.16, .305], [.12, .322], [0, .318]], 0, 0, 0, 36, squash=(1, .96), sharp=-1)
    for i in range(7): t = (i - 3) * .29; h = .33 - .012 * (i - 3) ** 2; m.pillow("leather", .155 * np.sin(t) * 1.05, .29 + h / 2, -.13 * np.cos(t * .9) - .03, .062, h, .045, (.9, .5), 14, turn=(-.16, -t * .8, -t * .42))
    return m


def wishbone():
    """Light: a steamed arm, a Y for a back and a woven cord seat."""
    m = Model()
    for s in (-1, 1): m.rod("wood", LINE([s * .135, 0, .13], [s * .135, .31, .125]), [.011, .013], n=8); m.rod("wood", LINE([s * .13, 0, -.15], [s * .12, .28, -.12], [s * .14, .4, -.1], [s * .155, .5, -.06]), .012, n=8, smooth=5)
    for a, b in (((-.135, .29, .125), (.135, .29, .125)), ((-.12, .29, -.12), (.12, .29, -.12)), ((-.135, .29, .125), (-.12, .29, -.12)), ((.135, .29, .125), (.12, .29, -.12))): m.rod("wood", LINE(a, b), .01, n=7)
    m.box("~d9c49a.85", 0, .29, 0, .24, .012, .24, .004)
    for i in range(15): k = (i - 7) / 7; m.rod("~d9c49a.85", LINE([k * .13, .303, .125], [k * .118, .296, 0], [k * .116, .303, -.12]), .0086, n=5, smooth=3)
    m.rod("wood", [[.168 * np.sin(t), .5 + .025 * np.cos(t), .02 - .19 * np.cos(t)] for t in np.linspace(-1.7, 1.7, 11)], [.011] * 11, .02, n=8, smooth=3, up=(0, 1, 0))
    m.box("wood", 0, .34, -.13, .03, .11, .01, .004, turn=(-.1, 0, 0)); [m.rod("wood", LINE([0, .38, -.135], [s * .03, .45, -.15], [s * .055, .515, -.16]), [.009, .008, .007], n=6, smooth=3) for s in (-1, 1)]
    return m


SEATS = {"formica": formica, "spool": spool, "gingham": gingham, "walnutround": walnutround, "marblebrass": marblebrass, "liveedge": liveedge,
         "foldchair": foldchair, "woodstool": woodstool, "steelchair": steelchair, "windsor": windsor, "captain": captain, "wingback": wingback, "shellchair": shellchair, "wishbone": wishbone}
