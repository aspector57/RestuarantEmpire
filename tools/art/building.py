"""Walls a player can put up and take down, one tile long and centered on z = 0, and the lamps that go with each kind of room.
"wallface" is whatever the restaurant's walls are finished in, "paint" and "wood" its own colors."""
import numpy as np
from models import Model, panel, glassware


def both(m, f):
    for turn in (0, np.pi):
        q = Model(); f(q); m.add(q, turn=turn)


def solidwall():
    """Paneled below, finished like the rest of the room above, the same from both sides."""
    m = Model()
    m.box("paint", 0, .4, 0, 1.0, .8, .09, .001); m.box("wallface", 0, 1.56, 0, 1.0, 1.56, .08, .001)
    def side(q):
        for x in (-.25, .25): panel(q, x, .43, .38, .5, .045)
        q.box("paint", 0, .055, .05, 1.0, .11, .02, .005); q.box("wood", 0, .805, .052, 1.0, .036, .03, .007); q.box("brass", 0, .782, .048, 1.0, .006, .006, .002)
        q.box("wood", 0, 2.28, .046, 1.0, .05, .03, .008)
    both(m, side); m.box("wood", 0, 2.36, 0, 1.0, .1, .13, .01)
    return m


def halfwall():
    """Waist high with a stone top: a place to lean, and a room you can see across."""
    m = Model()
    m.box("paint", 0, .38, 0, 1.0, .76, .11, .001)
    def side(q):
        for x in (-.25, .25): panel(q, x, .42, .38, .48, .055)
        q.box("paint", 0, .055, .062, 1.0, .11, .02, .005); q.box("brass", 0, .735, .057, 1.0, .006, .006, .002)
    both(m, side); m.box("marble", 0, .782, 0, 1.0, .04, .22, .007)
    return m


def archwall():
    m = Model(); n = 20
    a = np.linspace(0, np.pi, n + 1); r, y = .42, 1.5                          # the wall around a round-topped opening
    for s in (-1, 1): m.box("wallface", s * .46, .78, 0, .08, 1.56, .08, .001); m.box("paint", s * .46, .4, 0, .082, .8, .092, .001)
    for f in (-1, 1):
        inner = np.stack([r * np.cos(a), y + r * np.sin(a), 0 * a + .04 * f], 1); outer = np.stack([np.clip(1.4 * np.cos(a), -.5, .5), np.where(abs(np.cos(a)) > .72, y + .84 * np.clip(abs(np.tan(a)), 0, 1), 2.34), 0 * a + .04 * f], 1)
        P = np.concatenate([inner, outer]); N = np.tile([0, 0, float(f)], (len(P), 1)); k = n + 1
        m.put("wallface", P, N, P[:, :2] * [1, 1], [q if f < 0 else q[::-1] for i in range(n) for q in ([i, i + 1, i + k], [i + 1, i + k + 1, i + k])])
        m.rod("wood", [[-r, .0, .046 * f], [-r, y, .046 * f]] + [[r * np.cos(t), y + r * np.sin(t), .046 * f] for t in a[::-1][1:]] + [[r, .0, .046 * f]], .03, .011, n=8, square=5, up=(0, 0, 1))
    P = np.array([[r * np.cos(t), y + r * np.sin(t), z] for t in a for z in (-.045, .045)]); N = np.array([[-np.cos(t), -np.sin(t), 0] for t in a for _ in (0, 1)])
    m.put("wood", P, N, P[:, [2, 0]], [q for i in range(n) for q in ([2 * i, 2 * i + 1, 2 * i + 2], [2 * i + 1, 2 * i + 3, 2 * i + 2])])
    for s in (-1, 1): m.box("wood", s * .419, .75, 0, .006, 1.5, .09, .001)
    m.box("wood", 0, 2.36, 0, 1.0, .1, .13, .01)
    return m


def wallpost():
    m = Model(); m.box("wood", 0, 1.2, 0, .13, 2.4, .13, .01); m.box("brass", 0, 1.2, 0, .135, .02, .135, .003); return m
def halfpost():
    m = Model(); m.box("wood", 0, .4, 0, .15, .8, .15, .01); m.box("wood", 0, .82, 0, .17, .03, .17, .008); return m


def cord(m, y): m.rod("iron", [[0, 0, 0], [0, y, 0]], .004, n=6); m.lathe("brass", [[0, 0], [.05, 0], [.05, -.012], [0, -.014]], n=20)


def globe():
    m = Model(); cord(m, -.5); m.lathe("brass", [[0, -.47], [.03, -.48], [.045, -.53], [.05, -.55], [0, -.55]], n=20)
    m.lathe("shade:fff4e0", [[.13 * np.sin(t), -.665 + .13 * np.cos(t)] for t in np.linspace(.35, np.pi, 16)], n=32, sharp=-1)
    return m


def woven():
    """A cane basket, open enough to throw light through."""
    m = Model(); cord(m, -.42); m.ball("bulb", 0, -.6, 0, .04, 12)
    prof = lambda t: (.05 + .19 * np.sin(np.pi * (.12 + .62 * t)), -.43 - .3 * t)
    for i in range(36):
        for lean in (-.35, .35): m.rod("~b98a4c.8", [[prof(t)[0] * np.cos(i * np.pi / 18 + lean * t), prof(t)[1], prof(t)[0] * np.sin(i * np.pi / 18 + lean * t)] for t in np.linspace(0, 1, 7)], .0035, n=3, smooth=2)
    for t in (0, .25, .5, .75, 1):
        r, y = prof(t); m.rod("~8f6632.8", [[r * np.cos(a), y, r * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 25)], .007 if t in (0, 1) else .004, n=5)
    return m


def chandelier():
    m = Model(); cord(m, -.4)
    m.lathe("brass", [[0, -.3], [.015, -.32], [.035, -.37], [.02, -.42], [.045, -.5], [.025, -.56], [.012, -.6], [.02, -.62], [0, -.64]], n=20)
    for i in range(8):
        a = i * np.pi / 4; c, s = np.cos(a), np.sin(a); R = .25
        m.rod("brass", [[.03 * c, -.5, .03 * s], [.12 * c, -.57, .12 * s], [.22 * c, -.55, .22 * s], [R * c, -.48, R * s]], .006, n=6, smooth=5)
        m.lathe("brass", [[0, -.485], [.03, -.48], [.034, -.47], [.0, -.47]], R * c, 0, R * s, 14); m.lathe("cream", [[0, -.47], [.009, -.47], [.009, -.41], [0, -.41]], R * c, 0, R * s, 10)
        m.lathe("bulb", [[0, -.41], [.008, -.398], [.005, -.375], [0, -.36]], R * c, 0, R * s, 8, sharp=-1)
        for k in range(6): t = k / 5; m.ball("glass", (R * (1 - t) + .02 * t) * c, -.47 + .15 * t - .1 * np.sin(np.pi * t), (R * (1 - t) + .02 * t) * s, .009, 6)
        m.ball("glass", R * c, -.51, R * s, .012, 7, 1.7)
    m.ball("glass", 0, -.665, 0, .026, 12)
    return m


def bulbs():
    """Bare filament bulbs at three heights."""
    m = Model()
    m.lathe("iron", [[0, 0], [.11, 0], [.11, -.02], [0, -.025]], n=24)
    for i, y in enumerate((-.38, -.54, -.47)):
        x, z = .09 * np.cos(i * 2.1), .09 * np.sin(i * 2.1); m.rod("iron", [[x * .6, -.02, z * .6], [x, y, z]], .003, n=5)
        m.lathe("iron", [[0, y], [.014, y - .005], [.016, y - .05], [0, y - .05]], x, 0, z, 12); m.lathe("glass", [[.014, y - .05], [.045, y - .11], [.04, y - .15], [0, y - .172]], x, 0, z, 18, sharp=-1)
        m.rod("neon", [[x + .012 * (k % 2 * 2 - 1), y - .07 - .012 * k, z] for k in range(6)], .0022, n=4)
    return m


BUILDING = {"solidwall": solidwall, "halfwall": halfwall, "archwall": archwall, "wallpost": wallpost, "halfpost": halfpost, "globe": globe, "woven": woven, "chandelier": chandelier, "bulbs": bulbs}
