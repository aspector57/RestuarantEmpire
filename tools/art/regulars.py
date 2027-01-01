"""Six regulars, put together from the Rocketbox people (MIT): one person's head on another's body, with new clothes, beards and hats.

    python regulars.py <work folder> [name ...]        reads the files people.py made there, adds one for each regular

Nothing here comes from a photograph. Cloth, beards and hats are drawn by rule, from where each point sits on the body.
"""
import io, pathlib, sys
import numpy as np
from shirts import shirt
from PIL import Image, ImageFilter, ImageDraw
from people import JOINTS, FACE

J = {n: i for i, n in enumerate(JOINTS)}
SKIN, HEAD = 1024, 1280                                  # sizes of the body and head pictures
HAT = (.74, .99, .77, .985)                              # an unused corner of every head picture: left, right, top, bottom

WHO = {
    "Regular_Male_1": dict(head="Sports_Male_04", body="Male_Adult_09", top=("plain", (226, 215, 192)), words="pesto", shirt=dict(collar=False, check=0, color=(226, 215, 192)), legs=(150, 128, 98), beard=((50, 38, 31), (104, 80, 64), .0006, .72), short=True, brows=.55, hat="cap", eyes=(82, 62, 42), shape=dict(neck=.07, jaw=.1, cheek=.1, nose=.1, long=-.05), stout=.45),
    "Regular_Female_1": dict(head="Female_Adult_15", body="Female_Adult_02", legged="Female_Adult_05", worn=dict(top=(64, 88, 132), under=(200, 199, 195), legs=(40, 42, 50)), hair=(80, 58, 44), eyes=(104, 102, 78), fair=(1.05, 1.07, 1.1), blush=.5, brows=.42, shape=dict(jaw=.1, cheek=.13, nose=.05, long=-.07)),
    "Regular_Male_2": dict(head="Male_Adult_05", body="Male_Adult_02", worn=dict(top=(27, 26, 27), under=(18, 18, 19), legs=(88, 90, 94)), bald=True, shape=dict(neck=.14, jaw=.12, cheek=.1, nose=.14, long=-.03), stout=1.),
    "Regular_Female_2": dict(head="Business_Female_02", body="Business_Female_02", jacket=("marl", (34, 33, 34)), hair=(206, 180, 138), shape=dict(jaw=.12, cheek=.08, nose=.1), stout=.6),
    "Regular_Male_3": dict(head="Business_Male_03", body="Male_Adult_09", cropped=.088, top=("gingham", (34, 44, 82)), shirt=dict(collar=True, pocket=True, check=6, color=(36, 46, 84)), legs=(128, 108, 80), hair=(52, 40, 33), eyes=(112, 116, 102), fair=(1.06, 1.06, 1.12), blush=.45, beard=((70, 54, 44), (120, 96, 78), .0003, .5), short=True, shape=dict(neck=.28, jaw=.17, cheek=.11, nose=.16, long=-.04), stout=.55),
    "Regular_Female_3": dict(head="Female_Adult_08", body="Female_Adult_09", worn=dict(top=(222, 214, 198), under=("flowers", (112, 138, 74)), legs=(34, 34, 38)), hair=(84, 56, 40), eyes=(108, 116, 112), fair=(1.03, 1.04, 1.07), blush=.38, shape=dict(neck=.05, jaw=.12, cheek=.13, nose=.06, long=-.03)),
}
# The three couples, by the id each has in the guest book (web/core/guests.js, FAMILY).
PAIRS = {"jess-aaron": ["Regular_Female_1", "Regular_Male_1"], "mitch-patty": ["Regular_Male_2", "Regular_Female_2"], "zach-caroline": ["Regular_Male_3", "Regular_Female_3"]}
# Where the skin of the neck ends in each head picture, from its middle outward; below it are strands of hair.
EDGE = {"Female_Adult_08": (.806, .7, .65, .6), "Female_Adult_15": (.815, .69, .655, .61), "Business_Female_02": (.705, .668, .645, .6)}
CLOSED = ["Regular_Female_1"]                             # who smiles with closed lips
NECK = (.35, .65, .612, .668)                             # a plain place on the head picture for a new neck
DICE = np.random.default_rng(7)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def soft(a, r):
    """Blur a 0..1 picture."""
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).filter(ImageFilter.GaussianBlur(r)), float) / 255


def read(z, key, size, mode="RGB"):
    return np.asarray(Image.open(io.BytesIO(z["t_" + key].tobytes())).convert(mode).resize((size, size), Image.LANCZOS), float)


def write(a, quality=84):
    b = io.BytesIO()
    Image.fromarray(a.clip(0, 255).astype("u1")).save(b, "WEBP", quality=quality, method=6, exact=True, alpha_quality=55)
    return np.frombuffer(b.getvalue(), np.uint8)


def recolor(color, mask, target):
    """One hair color for scalp and strands alike, keeping the light and dark of every hair."""
    light = color[..., :3].mean(2)
    usual = np.median(light[mask > .9])
    return np.array(target, float) * np.clip(((light + 10) / (usual + 10)) ** .6, .45, 1.7)[..., None]


def part(z, level, kind):
    """One part as loose arrays: places, normals, picture places, joints, weights, triangles."""
    tri = z[f"i{level}_{kind}"]
    used, tri = np.unique(tri, return_inverse=True)
    v = z[f"v{level}"][used]
    return [v[:, :3] / 1e4, v[:, 3:6] / 127, v[:, 6:8] / 16384, v[:, 8:12].copy(), v[:, 12:16].copy(), tri.reshape(-1, 3)]


def spread(p, values, size):
    """Draw a value given at each corner across the picture, and a little past the edges."""
    uv, tri = p[2] % 1.0001, p[5]
    at = np.stack([uv[:, 0], 1 - uv[:, 1]], 1) * size
    out, hit = np.zeros((size, size, values.shape[1])), np.zeros((size, size), bool)
    for t in tri:
        a, b, c = at[t]
        lo, hi = np.floor(np.min([a, b, c], 0)).astype(int), np.ceil(np.max([a, b, c], 0)).astype(int) + 1
        lo, hi = lo.clip(0, size), hi.clip(0, size)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or (hi <= lo).any() or (hi - lo).max() > size * .6:
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        k = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d
        m = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d
        on = (k >= -.02) & (m >= -.02) & (k + m <= 1.02)
        v = values[t]
        out[lo[1]:hi[1], lo[0]:hi[0]][on] = (v[0] + k[..., None] * (v[1] - v[0]) + m[..., None] * (v[2] - v[0]))[on]
        hit[lo[1]:hi[1], lo[0]:hi[0]] |= on
    for _ in range(6):
        for s, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            near = np.roll(hit, s, ax) & ~hit
            out[near] = np.roll(out, s, ax)[near]
            hit |= near
    return out, hit


def cloth(kind, color, size):
    """A woven picture and how high each thread stands."""
    y, x = np.mgrid[:size, :size].astype(float)
    noise = DICE.random((size, size))
    fine = soft(noise, .8) - .5
    tone, rise = 1 + fine * .25, fine * .5
    if kind == "fleece":
        tone, rise = 1 + (soft(noise, .9) - .5) * .3 + (soft(DICE.random((size, size)), 2.5) - .5) * .5, fine * .8
    if kind == "cable":
        wide, long = 34, 46
        c, s = (x % wide) - wide / 2, 2 * np.pi * y / long
        a, b = c - 5.5 * np.sin(s), c + 5.5 * np.sin(s)
        over = np.cos(s) > 0
        bump = lambda q: np.sqrt(np.clip(1 - (q / 5.2) ** 2, 0, 1))
        rope = np.where(over, np.maximum(bump(a), .8 * bump(b)), np.maximum(bump(b), .8 * bump(a)))
        rib = .35 * np.abs(np.sin(np.pi * y / 5)) * (rope < .05)
        rise = rope * 2.6 + rib + fine * .5
        tone = .8 + .2 * np.maximum(rope, rib * 1.4) + fine * .12
    if kind == "leather":
        tone, rise = 1 + (soft(noise, 1.6) - .5) * .25, (soft(noise, 1.6) - .5) * 2
    if kind == "flowers":                                 # white five-petalled flowers on a plain ground
        white = np.zeros((size, size))
        for _ in range(size * size // 900):
            cy, cx, big, turn = DICE.random(4) * (size, size, 7, 6.3)
            big += 7
            a, b = slice(max(0, int(cy - 18)), int(cy + 18)), slice(max(0, int(cx - 18)), int(cx + 18))
            dy, dx = y[a, b] - cy, x[a, b] - cx
            far, way = np.hypot(dy, dx), np.arctan2(dy, dx)
            petal = (far < big * (.72 + .28 * np.cos(5 * way + turn))) & (far > big * .2)
            white[a, b] = np.maximum(white[a, b], petal)
        white = soft(white, .8)[..., None]
        return np.clip(np.array(color) * (1 + fine[..., None] * .3) * (1 - white) + np.array((232, 230, 220)) * white, 0, 246), fine * .5
    if kind == "gingham":                                 # white, with colored threads one way, the other, or both
        over = ((x // 11) % 2 + (y // 11) % 2) / 2
        white = np.array((226, 226, 224)) * (1 + fine[..., None] * .2)
        return np.clip(white * (1 - over[..., None]) + np.array(color) * (1 + fine[..., None] * .3) * over[..., None], 0, 246), fine * .5
    if kind == "marl":
        v = np.abs(((x / 5) % 1) - .5) * 7 + y                    # rows of small v shapes, each light or dark
        cell = (np.floor(x / 5).astype(int) * 7919 + np.floor(v / 4).astype(int) * 104729) % 4096
        light = DICE.random(4096)[cell]
        rise = np.abs(np.sin(np.pi * v / 4)) * 1.4 + fine
        tone = np.where(light > .68, 5.6, np.where(light > .42, 2.6, .8)) * (.65 + .35 * np.abs(np.sin(np.pi * v / 4))) + fine * .8
    return np.clip(np.array(color) * tone[..., None], 0, 246), rise


def grain(normal, rise, mask, strength=1.):
    gx, gy = np.gradient(rise, axis=1), np.gradient(rise, axis=0)
    n = normal / 127.5 - 1
    n[..., 0] -= gx * mask * strength
    n[..., 1] += gy * mask * strength
    return (n / np.linalg.norm(n, axis=2, keepdims=True) + 1) * 127.5


def along(p, at, a, b):
    """How far each place is from joint a to joint b (0 to 1), and how far from the line between them."""
    d = at[b] - at[a]
    t = ((p - at[a]) @ d) / (d @ d)
    return t, np.linalg.norm(p - at[a] - t[..., None] * d, axis=-1)


def below(uv, far=.335):
    """Is this place on the picture trousers or shoes? The women's bodies all have theirs in the same corners."""
    x, y = uv[..., 0], (1 - uv[..., 1]) % 1.0001
    side = np.minimum(x, 1 - x)
    return (y > .5) & (side < far) | (y < .3) & (side > .165) & (side < far)


def legged(a, b):
    """The top of one body and the legs of another: every body of one sex has the same bones."""
    out = {k: a[k] for k in a.files if not k.startswith(("v", "i"))}
    for i in (0, 1):
        va, vb = a[f"v{i}"], b[f"v{i}"]
        ta, tb = (z[f"i{i}_body"].reshape(-1, 3).astype(int) for z in (a, b))
        mid = [v[t][..., 6:8].mean(1) / 16384 for v, t in ((va, ta), (vb, tb))]
        lining = ((1 - mid[0][:, 1]) % 1.0001 > .865) & (np.abs(mid[0][:, 0] - .5) < .2)           # the inside of a skirt
        out[f"v{i}"] = np.concatenate([va, vb])
        out[f"i{i}_head"] = a[f"i{i}_head"]
        out[f"i{i}_body"] = np.concatenate([ta[~below(mid[0]) & ~lining], tb[below(mid[1]) & (vb[tb][..., 1].mean(1) < 10300)] + len(va)]).ravel()
    for k in ("body", "body-n"):
        pa, pb = read(a, k, SKIN), read(b, k, SKIN)
        y, x = np.mgrid[:SKIN, :SKIN] / SKIN
        on = below(np.stack([x, 1 - y], 2), .318)[..., None]
        out["t_" + k] = write(pa * ~on + pb * on, 92)
    return out


def redye(color, mask, to, size, strong=1.):
    """The same cloth in another color: every thread and fold stays. `to` can be a pattern."""
    light = color @ (.3, .59, .11)
    usual = np.median(light[mask > .9])
    k = np.clip((light + 6) / (usual + 6), .2, 1.9) ** strong
    new = (cloth(*to, size)[0] if isinstance(to[0], str) else np.array(to, float)) * k[..., None]
    return np.where(new > 190, 190 + 50 * np.tanh((new - 190) / 50), new)                         # white cloth keeps its folds


def dye(w, z, bodies, art):
    """Somebody in clothes that came modeled: only their colors change."""
    color, normal = read(z, "body", SKIN), read(z, "body-n", SKIN)
    _, hit = spread(bodies[0], bodies[0][0], SKIN)
    r, g, b = color.transpose(2, 0, 1)
    y, x = np.mgrid[:SKIN, :SKIN] / SKIN
    side = np.minimum(x, 1 - x)
    man = "Female" not in w["body"]
    skin = (r - b > 34) & (r > 120) & (r - g > 16)
    if man:
        place = spread(bodies[0], bodies[0][0], SKIN)[0]
        legs = (y < .42) & (side < .28)
        top = ((side > .33) | (y > .42) & (y < .815)) & ~legs
        under = (side > .42) & (y > .41) & (y < .53) & (r < 105)        # the tee under it
        top &= ~under
        skin &= (y > .8) & (side < .245)                    # not the brown shoes
    else:
        legs = (y > .5) & (side < .31)
        arms = (y > .285) & (y < .51)
        trunk = side > .31
        cool = soft(((b - r > 4) | (y > .778)).astype(float), 2) > .5 if w["body"] == "Female_Adult_02" else (np.abs(r - b) < 16) & (color.mean(2) > 105)
        under = (trunk | arms) & cool & ~skin
        if w["body"] == "Female_Adult_09": under |= (y < .28) & (side > .28) & (side < .37) & cool & (color.mean(2) > 90)
        else: under &= (y > .33) | (side < .1)
        top = (trunk | arms) & ~under & ~skin & ~(legs & ~trunk)
        if w["body"] == "Female_Adult_09": top &= ~((y > .88) & (side < .36))
    for name, mask in (("top", top), ("under", under), ("legs", legs)):
        if mask.sum() < 50: continue
        on = soft(soft(mask.astype(float), 1.5) > .5, .8)
        new = redye(color, soft(mask.astype(float), 1), w["worn"][name], SKIN)
        color = color * (1 - on[..., None]) + new * on[..., None]
    bare = soft((skin & hit).astype(float), 1.5)
    if (bare > .9).sum() > 500:
        color *= 1 + bare[..., None] * (np.clip(w["flesh"] / np.median(color[bare > .9], 0), .7, 1.4) - 1)
    art["body"], art["body-n"] = write(color), write(normal, 82)


def dress(w, z, at, bodies, art):
    p = bodies[0]
    place, hit = spread(p, p[0], SKIN)
    color, normal = read(z, "body", SKIN), read(z, "body-n", SKIN)
    r, g, b = color.transpose(2, 0, 1)
    y = place[..., 1]
    if "jacket" in w:                                     # the whole suit is one dark red or brown: keep the trousers, the roll-neck and the hands
        kind, c = w["jacket"]
        red = soft(((r - g > 14) & (r < 150)).astype(float), 3) > .42
        top = soft((red & (y > .8) & hit).astype(float), 1.2)
        shirt = soft(((np.abs(r - b) < 45) & ~red & (y > 1.2) & hit).astype(float), 1.5)
        tex, rise = cloth(kind, c, SKIN)
        color = color * (1 - top[..., None]) + tex * top[..., None]
        color = color * (1 - shirt[..., None]) + (18, 18, 20) * shirt[..., None]
        spark = (DICE.random((SKIN, SKIN)) > .985) & (place[..., 1] < at[J["Neck"]][1] - .04) & (shirt > .8)
        color[spark] = (205, 205, 212)
        normal = grain(normal, rise, top, .55)
    else:
        kind, c = w["top"]
        skin = soft(((r - b > 34) & (r > 120) & (r - g > 16)).astype(float), 2) > .5
        hem = at[J["Pelvis"]][1] - .03
        bare = skin & hit                                 # even out the arms: one of the bodies has a tattoo
        light = color.mean(2)
        sound = (bare & (light > .9 * np.median(light[bare & (y > hem)]))).astype(float)
        size = Image.fromarray((sound * 255).astype("u1")).filter(ImageFilter.GaussianBlur(16))
        flesh = np.stack([np.asarray(Image.fromarray((color[..., i] * sound).astype("u1")).filter(ImageFilter.GaussianBlur(16)), float) for i in range(3)], 2)
        flesh = flesh / np.maximum(np.asarray(size, float)[..., None] / 255, .02)
        armed = np.zeros_like(hit)
        cover = np.zeros(hit.shape)
        ink = np.zeros(hit.shape)
        for s in "LR":
            t, off = along(place, at, J[s + " Forearm"], J[s + " Hand"])
            u, off2 = along(place, at, J[s + " UpperArm"], J[s + " Forearm"])
            armed |= (t > -.1) & (off < .09) | (u > .1) & (u < 1.1) & (off2 < .11)
            ink = np.maximum(ink, step(0, .1, t) * step(.95, .85, t) * (off < .09))
            cover = np.maximum(cover, ((u > .05) & (u <= 1.1) & (off2 < .11) | (t > -.1) & (t < .93) & (off < .09)).astype(float))
        bare = soft(hit * ink * (soft(skin.astype(float), 8) > .25), 2)[..., None]
        color = color * (1 - bare) + np.clip(flesh, 0, 255) * bare
        torso = hit & ~skin & (y > hem) & ~(armed & (np.abs(place[..., 0]) < .2) & (y < hem))
        # A tee ends where its skin starts; the belt and the waist of the jeans stay below the hem.
        blue = (b - r > 12) & (y < hem + .1) if w["body"].startswith("Female") else np.zeros_like(hit)
        belt = (r - b > 26) & (y < hem + .12)
        top = (torso & ~blue & ~belt).astype(float)
        if w.get("sleeves"):
            top = np.maximum(top, cover * hit)
        if "shirt" in w: top *= 0                       # it is made apart, and worn over this
        top = soft(top, 1.2)
        tex, rise = cloth(kind, c, SKIN)
        if "under" in w:                                  # an open jacket: what is under it, the edge, and the shadow it throws
            x = np.abs(place[..., 0])
            front = step(.0, .03, place[..., 2] - at[J["Spine1"]][2])
            drop = at[J["Neck"]][1] - y
            edge = .052 + .03 * step(.34, .05, drop) + .012 * step(.3, .6, drop)
            inner, rise2 = cloth(*w["under"], SKIN)
            shown = step(edge + .002, edge - .002, x) * front
            shade = 1 - .5 * step(edge - .02, edge, x) * front * (x < edge)
            tex = tex * (1 - shown[..., None]) + inner * shade[..., None] * shown[..., None]
            seam = np.exp(-((x - edge - .012) / .0012) ** 2) * front
            tex = tex * (1 - .3 * seam[..., None])
            lip_up = step(edge, edge + .006, x) * front
            rise = rise * (1 - shown) + rise2 * shown + lip_up * 3
        color = color * (1 - top[..., None]) + tex * top[..., None]
        legs = soft((hit & (top < .3) & (y < hem + .1) & (y > .1) & (np.abs(place[..., 0]) < .36)).astype(float), 1.5)[..., None]
        light = color.mean(2, keepdims=True)
        usual = max(1, np.median(light[legs > .9]))
        fade = np.minimum(light, usual * 1.12)[..., 0] / usual / 2         # worn and torn places back to plain cloth
        color = color * (1 - legs) + np.array(w["legs"]) * (.45 + 1.1 * soft(fade, .7)[..., None]) * legs
        if "words" in w:
            ink = lettering(place, at[J["Neck"]][1] - .155) * (place[..., 2] > .03) * hit * top
            color = color * (1 - .9 * ink[..., None]) + np.array((112, 104, 52)) * .9 * ink[..., None]
        normal = grain(normal, rise, top, .5 if kind == "cable" else .25)
        if w.get("sleeves"):                              # a sleeve stands a little off the arm
            for q in bodies:
                col, line = (((q[2] * (1, -1) + (0, 1)) % 1.0001) * SKIN).astype(int).clip(0, SKIN - 1).T
                under = skin[line, col]                   # bare arm, as against the short sleeve over it
                for s in "LR":
                    t, off = along(q[0], at, J[s + " Forearm"], J[s + " Hand"])
                    u, off2 = along(q[0], at, J[s + " UpperArm"], J[s + " Forearm"])
                    arm = (u > -.05) & (u < 1.1) & (off2 < .13) | (t > -.1) & (t < .95) & (off < .09)
                    q[0] += q[1] * (arm * np.where(t > 0, .004 + .0095 * step(.95, .5, t), np.where(under, .0105 + .003 * step(.5, .8, u), .003)))[:, None]
                trunk = np.isin(q[3][np.arange(len(q[3])), q[4].argmax(1)], [J[n] for n in ("Spine", "Spine1", "Spine2", "L Clavicle", "R Clavicle")])
                q[0] += q[1] * (trunk * .004 * step(at[J["Neck"]][1], at[J["Neck"]][1] - .12, q[0][:, 1]))[:, None]
    bare = soft(((color[..., 0] - color[..., 2] > 30) & (color[..., 0] > 110) & (color[..., 0] - color[..., 1] > 14) & hit & (y > .75) & (legs[..., 0] < .1)).astype(float), 1.5)
    if (bare > .9).sum() > 500 and "jacket" not in w:    # arms and chest in the same skin as the face
        color *= 1 + bare[..., None] * (np.clip(w["flesh"] / np.median(color[bare > .9], 0), .7, 1.4) - 1)
    art["body"], art["body-n"] = write(color), write(normal, 82)


def lettering(place, height, wide=.105):
    """One word in joined handwriting, drawn as a single line and laid on the chest."""
    line = [(0, 30), (12, 38), (24, 52), (20, 20), (12, -14), (8, -20), (16, 10), (28, 46), (42, 54), (50, 42), (44, 26), (30, 24), (44, 22), (60, 30), (76, 42), (80, 52),
            (72, 56), (64, 44), (66, 28), (78, 22), (92, 30), (104, 46), (110, 56), (108, 46), (116, 34), (110, 24), (98, 25), (112, 24), (128, 36), (140, 62), (146, 84), (140, 58),
            (136, 34), (142, 24), (154, 32), (164, 46), (176, 54), (166, 48), (162, 34), (172, 24), (184, 30), (186, 46), (176, 55), (186, 48), (204, 50), (224, 60)]
    bar = [(122, 62), (142, 66), (164, 69)]
    size = 4
    art = Image.new("L", (240 * size, 130 * size))
    for pts in (line, bar):
        p = np.array([pts[0], *pts, pts[-1]], float)
        t = np.linspace(0, 1, 14)[:, None]
        run = np.concatenate([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p, p[1:], p[2:], p[3:])])
        xy = [((x + 8) * size, (100 - y) * size) for x, y in run]
        pen = ImageDraw.Draw(art)
        pen.line(xy, 255, 5 * size, "curve")
    a = np.asarray(art.filter(ImageFilter.GaussianBlur(4)), float) / 255
    u, v = (place[..., 0] / wide + .5) * a.shape[1], (height - place[..., 1]) / wide * a.shape[1] + a.shape[0] / 2
    inside = (u >= 0) & (u < a.shape[1] - 1) & (v >= 0) & (v < a.shape[0] - 1)
    return np.where(inside, a[v.astype(int).clip(0, a.shape[0] - 1), u.astype(int).clip(0, a.shape[1] - 1)], 0)


def stout(amount, at, parts):
    belly = at[J["Pelvis"]][1] + .13
    for q in parts:
        p = q[0]
        arm = np.isin(q[3][np.arange(len(p)), q[4].argmax(1)], [i for n, i in J.items() if any(k in n for k in ("Arm", "arm", "Hand", "Finger"))])
        waist = np.exp(-((p[:, 1] - belly) / .2) ** 2) * ~arm
        chest = np.exp(-((p[:, 1] - belly - .22) / .2) ** 2) * ~arm
        p[:, 0] *= 1 + amount * (.15 * waist + .06 * chest)
        p[:, 2] += amount * waist * (.075 * step(-.02, .1, p[:, 2]) - .02 * step(.02, -.1, p[:, 2]))


def face(w, z, at, heads, art):
    p = heads[0]
    lip = (at[J["MUpperLip"]] + at[J["MBottomLip"]]) / 2
    eye = (at[J["LEye"]] + at[J["REye"]]) / 2
    place, hit = spread(p, p[0], HEAD)
    color, normal = read(z, "head", HEAD), read(z, "head-n", 1024)
    if "fair" in w: color = np.minimum(color * w["fair"], 250)
    light = color.mean(2)
    row = np.arange(HEAD)[:, None] / HEAD
    scalp = hit & (row < .62)
    off = np.abs(np.arange(HEAD)[None] / HEAD - .5)
    edge = np.interp(off, (0, .14, .22, .5), EDGE[w["head"]]) if w["head"] in EDGE else .68 + .185 * np.clip(1 - off / .2, 0, 1)

    def beard(at3):
        x, y, d = np.abs(at3[..., 0] - lip[0]), at3[..., 1] - lip[1], at3[..., 2] - lip[2]
        upper = np.where(x < .03, .0165, .012 + np.maximum(0, x - .03) * .85) + .55 * np.maximum(0, -d - .055)
        lower = -.058 + .5 * np.maximum(0, -d - .025)
        m = step(upper + .005, upper - .005, y) * step(lower - .008, lower + .008, y) * step(-.118, -.1, d)
        mouth = (x / .0275) ** 2 + ((y + .0005) / .0088) ** 2
        return m * step(.9, 1.25, mouth)

    if "hair" in w:
        high, back, u = place[..., 1] - eye[1], eye[2] - place[..., 2], np.arange(HEAD)[None] / HEAD
        where = np.maximum(step(.03, .06, high), step(.05, .085, back)) * scalp
        if w["head"] == "Business_Female_02":             # fair hair: told from skin by its color
            hairy = where * step(74, 50, color[..., 0] - color[..., 2])
        else:
            usual = w["flesh"].mean()
            hairy = where * step(.84 * usual, .62 * usual, soft(light / 255, 1.5) * 255)
        chest = row < .64 + .185 * np.clip(1 - np.abs(u - .5) / .165, 0, 1)
        long = (row > .62) & (u > .37) & ~chest & ("Female" in w["head"])      # on a man this is his neck
        if "Female" in w["head"]:
            if w["head"] in EDGE: long = (row > edge + .004) & (row > .6)
            long = long & ((u - .2625) ** 2 + (row - .932) ** 2 > .078 ** 2) & (u > .127 + np.maximum(0, row - .7) * .5)      # the eye, the mouth
            long = long | (w["head"] == "Business_Female_02") & (row < .085) & (u > .4) & (u < .74) & (row < .055 + .03 * (u > .5))
            hairy = np.maximum(hairy, step(.5, .68, soft(hairy, 26)) * (row < .5))     # fair strands within dark hair
        hairy = np.maximum(soft(hairy, 2), long)
        if w["head"] == "Female_Adult_15":                # the metal clip in the hair
            a, b = int(.075 * HEAD), int(.06 * HEAD)
            color, normal = color.copy(), normal.copy()
            color[:b, :a], normal[:int(.06 * 1024), :int(.075 * 1024)] = color[2 * b:3 * b, 2 * a:3 * a], (127.5, 127.5, 255)
            hairy[:b, :a] = 1
        color = color * (1 - hairy[..., None]) + recolor(color, hairy, w["hair"]) * hairy[..., None]
    if "bald" in w:                                       # a shaved head: skin with a little warmth and a shadow of stubble, and no hair in the relief
        high, back = place[..., 1] - eye[1], eye[2] - place[..., 2]
        usual = w["flesh"].mean()
        where = np.maximum(step(.035, .055, high), np.maximum(step(.06, .085, back), step(.022, .034, back) * step(-.018, -.006, high))) * (row < .5)
        hairy = where * step(.93 * usual, .8 * usual, soft(light / 255, 3) * 255)
        hairy = np.clip(soft(hairy, 9) * 2.4, 0, 1)[..., None]
        rough = np.stack([DICE.random((HEAD, HEAD))] * 3, 2) - .5
        cloud = soft(DICE.random((HEAD, HEAD)), 24)[..., None]
        cloud = (cloud - cloud.mean()) / cloud.std()
        brow = np.median(color[(high > .03) & (high < .05) & (back < .03) & hit], 0)
        crown = brow * (.95, .925, .91) * (1 + .018 * cloud + .05 * rough)
        shaved = step(.075, .02, high)[..., None] * .14       # the sides grow in first
        crown = crown * (1 - shaved) + np.array((150, 138, 128)) * shaved
        color = color * (1 - hairy) + crown * hairy
        small = np.asarray(Image.fromarray((hairy[..., 0] * 255).astype("u1")).resize((1024, 1024)), float)[..., None] / 255
        normal = normal * (1 - small) + np.array((127.5, 127.5, 255)) * small
        m = (beard(place) * hit * (row < .62))[..., None]     # a short white beard
        gray = color.mean(2, keepdims=True)
        color = color * (1 - .6 * m) + (gray * .72 + np.array((72, 69, 65))) * .6 * m
    if w["body"] != w["head"] or "hair" in w:             # the neck: one skin from the chin into the collar, without straps and edges
        y, x = np.mgrid[:HEAD, :HEAD] / HEAD
        neck = step(lip[1] - .07, lip[1] - .09, place[..., 1]) * (y < edge) * (np.abs(x - .5) < .4) * (y > .45)
        odd = neck * (color.mean(2) < .62 * w["flesh"].mean()) * (place[..., 2] > eye[2] - .15)
        odd = np.maximum(odd, (y > .57) & (y < np.minimum(.7, edge)) & (np.abs(x - .5) < .5) & (color.max(2) < 30) & ((x > .36) | (y < .6)))
        odd = np.clip(soft(odd, 4) * 2.2, 0, 1)[..., None]
        color = color * (1 - odd) + w["flesh"] * .9 * odd
        low = (step(lip[1] - .08, lip[1] - .125, place[..., 1]) * (y > .45) * (y < edge) * (place[..., 2] > eye[2] - .13))
        low = np.maximum(soft(low, 6), soft(((y > .56) & (y < .62) & (np.abs(x - .5) < .1)).astype(float), 6))[..., None] * .75
        color = color * (1 - low) + w["flesh"] * .9 * low
    tint = color - soft(color / 255, 14) * 255            # what is left of two skins in one neck: keep the pores, lose the patches
    flat = hit * step(lip[1] - .085, lip[1] - .115, place[..., 1]) * (place[..., 2] > eye[2] - .17) * (color[..., 0] - color[..., 2] > 24) * (color.mean(2) > .55 * w["flesh"].mean()) * (row < edge)
    flat = soft(flat, 5)[..., None]
    color = color * (1 - flat) + (w["flesh"] * .9 + np.clip(tint, -14, 14)) * flat
    if "cropped" in w:                                    # a barber's line at the back of the neck
        behind = hit * step(eye[2] - .11, eye[2] - .125, place[..., 2])
        line = eye[1] - w["cropped"] + .0035 * soft(DICE.random((HEAD, HEAD)) * 6 - 3, 1)
        bare = soft(behind * step(line + .004, line - .004, place[..., 1]), 1)[..., None]
        color = color * (1 - bare) + w["flesh"] * .9 * (1 + .05 * (DICE.random((HEAD, HEAD, 1)) - .5)) * bare
    if "eyes" in w:
        y, x = np.mgrid[:HEAD, :HEAD] / HEAD
        iris = step(.0225, .0185, np.hypot(x - .2625, y - .932))[..., None]
        color = color * (1 - iris) + np.array(w["eyes"]) * (light / max(1, np.median(light[iris[..., 0] > .9])))[..., None] * iris
    if "blush" in w:
        x, y, d = np.abs(place[..., 0] - eye[0]), place[..., 1] - eye[1], place[..., 2] - eye[2]
        rosy = np.exp(-((x - .047) / .016) ** 2 - ((y + .034) / .015) ** 2) * (d > -.06) * hit * w["blush"]
        color = color * (1 - soft(rosy, 6)[..., None] * np.array((.0, .2, .2)))
    if "brows" in w:                                      # heavier and straighter
        x, y = np.abs(place[..., 0] - eye[0]), place[..., 1] - eye[1]
        area = step(.009, .013, y) * step(.038, .03, y) * step(.008, .013, x) * step(.066, .056, x) * hit
        there = area * step(.86, .6, soft(light / 255, 1.5) * 255 / w["flesh"].mean())
        wide = np.clip(soft(there, 7) * 2.1, 0, 1) * area
        noise = soft(DICE.random((HEAD, HEAD)), .8)
        noise = np.clip(.5 + (noise - noise.mean()) / noise.std() * .28, 0, 1)
        k = (np.clip(wide * 1.3 - .45 * noise, 0, 1) * w["brows"])[..., None]
        color = color * (1 - k) + np.array((44, 33, 27)) * k
    if "beard" in w or "stubble" in w:
        mask = beard(place) * hit * (row < .62)
        noise = DICE.random((HEAD + 16, HEAD + 2))
        strand = sum(np.roll(noise, (i, i // 5), (0, 1)) for i in range(11))[16:, 2:] / 11
        strand = step(.38, .62, strand)
        if "stubble" in w:
            color = color * (1 - .28 * mask[..., None]) + np.array(w["stubble"]) * .28 * mask[..., None]
        else:
            dark, pale, thick, full = w["beard"]
            hairs = np.array(dark) * strand[..., None] + np.array(pale) * (1 - strand[..., None])
            k = (np.clip(mask * 1.5 - .55 * (1 - strand), 0, 1) * full)[..., None]
            if w.get("short"):                            # a few days' growth: full on the lip and the chin, thin on the cheeks, skin between the hairs
                x, y = np.abs(place[..., 0] - lip[0]), place[..., 1] - lip[1]
                full_here = np.maximum(step(.05, .032, x) * step(.03, .014, y), step(-.018, -.04, y))
                dense = .62 + .38 * soft(full_here, 14)
                high = step(.012 + .5 * np.maximum(0, x - .03), -.006 + .35 * np.maximum(0, x - .03), y)
                dense = dense * np.maximum(high, step(.036, .03, x))
                under = (mask * dense * .34)[..., None]   # the shadow of it
                color = color * (1 - under) + np.array((70, 58, 52)) * under
                k = (np.clip(mask * dense * 1.35 - .8 * (1 - strand), 0, 1) * full)[..., None]
            color = color * (1 - k) + hairs * k
            small = np.asarray(Image.fromarray((strand * 255).astype("u1")).resize((1024, 1024)), float) / 255
            kn = np.asarray(Image.fromarray((k[..., 0] * 255).astype("u1")).resize((1024, 1024)), float) / 255
            normal = grain(normal, small * 1.6, kn, .5)
            for q in heads:
                q[0] += q[1] * (beard(q[0]) * thick)[:, None]
    if "hat" in w:
        x0, x1, y0, y1 = (np.array(HAT) * HEAD).round().astype(int)
        h, k = y1 - y0, x1 - x0
        v, u = np.mgrid[:h, :k] / np.array([h, k])[:, None, None]
        n = soft(DICE.random((h, k)), .7)[..., None] - .5
        seam = np.minimum((u * 6) % 1, 1 - (u * 6) % 1)[..., None] * k / 6
        tex = np.array((66, 64, 63.)) * (1 + n * .5) * (1 - .35 * (np.abs(seam) < 1)) + 9 * (np.abs(np.abs(seam) - 4) < .7)
        color[y0 - 4:y1 + 4, x0 - 4:x1 + 4] = np.pad(tex, ((4, 4), (4, 4), (0, 0)), "edge")
        a = (np.array(HAT) * 1024).round().astype(int)
        normal[a[2] - 3:a[3] + 3, a[0] - 3:a[1] + 3] = (127.5, 127.5, 255)
    art["head"], art["head-n"] = write(color), write(normal, 82)
    return eye


def reshape(s, at, eye, parts):
    """Wider or longer, smoothly: cheeks at the nose, jaw at the chin, and nothing at the eyes or the collar."""
    lip = (at[J["MUpperLip"]] + at[J["MBottomLip"]]) / 2
    ring = lambda y, mid, r: np.exp(-((y - mid) / r) ** 2)
    for q in parts:
        p = q[0]
        y, front = p[:, 1].copy(), step(-.16, -.05, p[:, 2] - lip[2])
        nose = np.exp(-((p[:, 0] / .022) ** 2 + ((y - lip[1] - .032) / .017) ** 2)) * step(-.03, 0, p[:, 2] - lip[2])
        p[:, 0] *= 1 + front * (s.get("jaw", 0) * ring(y, lip[1] - .022, .04) + s.get("cheek", 0) * ring(y, lip[1] + .035, .035)) + 1.6 * s.get("nose", 0) * nose
        p[:, 2] += .03 * s.get("nose", 0) * nose
        wide = 1 + s.get("neck", 0) * step(lip[1] - .065, lip[1] - .1, y) * step(lip[1] - .165, lip[1] - .12, y)
        p[:, 0] *= wide
        p[:, 2] = (p[:, 2] - at[J["Neck"]][2]) * wide + at[J["Neck"]][2]
        p[:, 1] += s.get("long", 0) * (y - eye[1]) * step(eye[1] - .02, eye[1] - .07, y) * step(lip[1] - .12, lip[1] - .06, y)


def round_skull(eye, parts):
    """Hair hides a square head. Without hair it is made finer and rounder."""
    for q in parts:
        for _ in range(2):
            t = q[5]
            top = (q[0][t][..., 1] > eye[1] + .02).any(1)
            edges = np.sort(t[top][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), 1)
            edges, which = np.unique(edges, axis=0, return_inverse=True)
            a, b = edges.T
            n, m = len(q[0]), which.reshape(-1, 3) + len(q[0])
            q[:5] = [np.concatenate([c, (c[a] + c[b]) / 2 if k < 3 else c[a]]) for k, c in enumerate(q[:5])]
            i, j, k = t[top].T
            q[5] = np.concatenate([t[~top], *(np.stack(v, 1) for v in ((i, m[:, 0], m[:, 2]), (m[:, 0], j, m[:, 1]), (m[:, 2], m[:, 1], k), (m[:, 0], m[:, 1], m[:, 2])))])
        mid, size = eye + (0, .012, -.083), np.array([.0885, .104, .113])
        d = q[0] - mid
        away = np.linalg.norm(d / size, axis=1)
        much = step(.018, .06, d[:, 1])[:, None]
        q[0] = mid + d * (1 + much * (1 / np.maximum(away, .2)[:, None] - 1))
        n = (q[0] - mid) / size ** 2
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        q[1] = q[1] * (1 - much) + n * much


def flatten(eye, parts):
    """Hair pressed down under a hat."""
    for p in (q[0] for q in parts):
        h = (p[:, 1] - eye[1]) - (.04 + .24 * (p[:, 2] - eye[2]))
        out = p - (0, eye[1] + .03, p[:, 2].mean())
        p -= out / np.linalg.norm(out, axis=1, keepdims=True) * (.016 * step(-.01, .02, h))[:, None]


def hat(eye, p):
    """A baseball cap: a shell lifted off the head above a slanted line, and its bill."""
    lift = (.047, .24)
    height = lambda q: (q[:, 1] - eye[1]) - (lift[0] + lift[1] * (q[:, 2] - eye[2]))
    corners = []
    for t in p[5]:                                        # cut each triangle at the line
        pts = p[0][t]
        if (p[2][t][:, 1] < .38).any():                   # eyes and mouth are elsewhere on the picture
            continue
        h, poly = height(pts), []
        for i in range(3):
            j = (i + 1) % 3
            if h[i] >= 0: poly.append(pts[i])
            if (h[i] >= 0) != (h[j] >= 0): poly.append(pts[i] + (pts[j] - pts[i]) * h[i] / (h[i] - h[j]))
        corners += [q for k in range(1, len(poly) - 1) for q in (poly[0], poly[k], poly[k + 1])]
    q = np.array(corners)
    up = np.maximum(0, height(q))
    top = up.max()
    mid = np.array([0, eye[1] + .03, (q[:, 2].max() + q[:, 2].min()) / 2])
    out = q - mid
    far = np.linalg.norm(out, axis=1, keepdims=True)
    out /= far
    off = .007 + .006 * step(0, .03, up) + .002 * step(.05, .1, up)
    place = mid + out * (far + off[:, None])
    angle = np.arctan2(out[:, 0], out[:, 2])
    u = (angle / (2 * np.pi) + .5) % 1
    for i in range(0, len(u), 3):                         # a triangle across the back seam
        if np.ptp(u[i:i + 3]) > .5: u[i:i + 3][u[i:i + 3] < .5] += 1
    u = np.clip(u, 0, 1)
    v = np.clip(up / top, 0, 1)
    normal = out.copy()
    tri = np.arange(len(q)).reshape(-1, 3)
    rim = (up < .002)
    ways = np.linspace(-.8, .8, 21)
    inner = []
    for a in ways:
        near = np.where(rim)[0][np.argsort(np.abs(angle[rim] - a))[:6]]
        inner.append(place[near].mean(0) - (0, .0, .004))
    inner = np.stack([np.polyval(np.polyfit(ways, c, 4), ways) for c in np.array(inner).T], 1)      # an even edge
    rows, rise = 7, []
    for face_up in (1, -1):
        for r in range(rows):
            s = r / (rows - 1)
            reach = .08 * np.cos(ways / .8 * np.pi / 2 * .98) ** .62
            b = inner + np.stack([np.sin(ways) * reach * s * .35, -.002 * s - .008 * s * s - 15. * inner[:, 0] ** 2 * s * .35 + face_up * .0018, reach * s], 1)
            rise.append((b, np.tile((0, face_up, .25), (len(ways), 1))))
    base, n = len(place), len(ways)
    extra = [[base + f * rows * n + r * n + i + k for k in ((0, n, 1) if f == 0 else (0, 1, n))] for f in (0, 1) for r in range(rows - 1) for i in range(n - 1)]
    extra += [[base + f * rows * n + r * n + i + k for k in ((1, n, n + 1) if f == 0 else (1, n + 1, n))] for f in (0, 1) for r in range(rows - 1) for i in range(n - 1)]
    edge = (rows - 1) * n
    extra += [t for i in range(n - 1) for t in ((base + edge + i, base + rows * n + edge + i, base + edge + i + 1), (base + edge + i + 1, base + rows * n + edge + i, base + rows * n + edge + i + 1))]
    place = np.concatenate([place] + [b for b, _ in rise])
    normal = np.concatenate([normal] + [m for _, m in rise])
    u = np.concatenate([u, np.tile(.04 + .09 * np.linspace(0, 1, n), 2 * rows)])
    v = np.concatenate([v, np.repeat(np.tile(np.linspace(.1, .5, rows), 2), n)])
    tri = np.concatenate([tri, extra])
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    uv = np.stack([HAT[0] + u * (HAT[1] - HAT[0]), 1 - (HAT[3] - v * (HAT[3] - HAT[2]))], 1)
    joint, weight = np.zeros((len(place), 4), int), np.zeros((len(place), 4), int)
    joint[:, 0], weight[:, 0] = J["Head"], 255
    return [place, normal, uv, joint, weight, tri]


def slices(p, mid, angles):
    """Where upright cuts from the middle of the neck pass through a part: for each angle, pieces of line as (out, height)."""
    tri, out = p[0][p[5]] - mid, []
    for a in angles:
        side = tri @ np.array((np.cos(a), 0, -np.sin(a)))
        ahead = tri @ np.array((np.sin(a), 0, np.cos(a)))
        ends = []
        for i in range(3):
            j = (i + 1) % 3
            over = (side[:, i] > 0) != (side[:, j] > 0)
            k = np.where(over, side[:, i] / np.where(over, side[:, i] - side[:, j], 1), 0)
            ends.append(np.where(over[:, None], np.stack([ahead[:, i] * (1 - k) + ahead[:, j] * k, tri[:, i, 1] * (1 - k) + tri[:, j, 1] * k], 1), np.nan))
        ends = np.stack(ends, 1)
        good = np.isfinite(ends[..., 0]).sum(1) == 2
        e = ends[good]
        e = e[np.isfinite(e[..., 0])].reshape(-1, 2, 2)
        out.append(e[e[..., 0].min(1) > .02])
    return out


def reach(line, y):
    """How far out the surface is at a height."""
    a, b = line[:, 0], line[:, 1]
    over = (a[:, 1] > y) != (b[:, 1] > y)
    k = (y - a[over, 1]) / (b[over, 1] - a[over, 1])
    r = a[over, 0] * (1 - k) + b[over, 0] * k
    return r.max() if len(r) else np.nan


def neck(h, q, b, at, wide, fine, sides=64, rows=18):
    """One new neck. It leaves the head just under the jaw, follows the body's own neck, and meets the edge of the chest exactly.
    `fine` is the detailed head: the simpler one, for far away, has the same neck."""
    mid = at[J["Neck"]]
    angles = np.linspace(-np.pi, np.pi, sides, False)
    top = .016 + .036 * step(.25, 1.1, np.abs(angles))
    lh, lq, lb = (slices(x, mid, angles) for x in (fine, q, b))
    around = lambda v, n=3: np.stack([np.roll(v, i) for i in range(-n, n + 1)]).mean(0)
    def fill(v):
        bad = ~np.isfinite(v)
        v[bad] = np.interp(angles[bad], angles[~bad], v[~bad], period=2 * np.pi)
        return v
    edge = []
    for e in lb:
        e = e[e[..., 0].max(1) < .13].reshape(-1, 2)
        edge.append(e[e[:, 1].argmax()] if len(e) else (np.nan, np.nan))
    edge = np.stack([fill(k) for k in np.array(edge).T], 1)
    start = fill(np.array([reach(l, y) for l, y in zip(lh, top)]))
    at_top = fill(np.array([reach(l, y) for l, y in zip(lq, top)]))
    place = []
    for t in np.linspace(0, 1, rows):
        y = top * (1 - t) + edge[:, 1] * t
        mine = np.array([reach(l, v) for l, v in zip(lq, y)])
        mine = around(fill(mine), 2)
        s = step(0, 1, t)
        place.append(np.stack([np.where(t == 0, start, mine + (start - around(at_top, 2)) * (1 - s)), y], 1))
    place = np.array(place)                               # rows, sides, (out, height)
    last = edge[:, 0] - place[-1, :, 0]
    place[-3:, :, 0] += .0015
    place[..., 0] += last * (np.linspace(0, 1, rows) ** 3)[:, None]
    for _ in range(3):
        place[1:-1, :, 0] = (place[:-2, :, 0] + 2 * place[1:-1, :, 0] + place[2:, :, 0]) / 4
    place[..., 0] *= 1 + wide * .25 * np.sin(np.pi * np.linspace(0, 1, rows))[:, None] ** 2
    tucks = []                                            # the upper edge goes up inside the head, as far as the head is there to hide it
    for up in (.024, .008):
        r = np.array([reach(l, y + up) for l, y in zip(lh, top)])
        tucks.append(np.stack([fill(r) - .0035, top + up], 1))
    place = np.concatenate([tucks, place])
    n = len(place)
    xyz = np.stack([place[..., 0] * np.sin(angles), place[..., 1], place[..., 0] * np.cos(angles)], 2) + mid
    down, along_ = np.gradient(xyz, axis=0), (np.roll(xyz, -1, 1) - np.roll(xyz, 1, 1))
    normal = np.cross(down, along_)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    if (normal[n // 2] * (xyz[n // 2] - mid)).sum() < 0: normal = -normal
    near = lambda p, to: np.linalg.norm(p[:, None] - to[None], axis=2).argmin(1)
    t = np.r_[0, 0, np.linspace(0, 1, n - 2)]
    a, c = near(xyz[2], h[0]), near(xyz[-1], b[0])
    for i in range(n):                                    # lit like the head at one end and like the chest at the other
        normal[i] += 3 * step(.3, 0, t[i]) * h[1][a] + 3 * step(.75, 1, t[i]) * b[1][c]
    joint, weight = np.zeros((n, sides, 4), int), np.zeros((n, sides, 4), int)
    for i in range(n):
        for k in range(sides):
            total = np.zeros(len(J))
            np.add.at(total, h[3][a[k]].astype(int), h[4][a[k]] * (1 - t[i]))
            np.add.at(total, b[3][c[k]].astype(int), b[4][c[k]] * t[i])
            best = total.argsort()[::-1][:4]
            w = np.round(total[best] / total[best].sum() * 255).astype(int)
            w[0] += 255 - w.sum()
            joint[i, k], weight[i, k] = best, w
    wrap = lambda v: np.concatenate([v, v[:, :1]], 1)
    u = np.broadcast_to(np.linspace(NECK[0], NECK[1], sides + 1), (n, sides + 1))
    v = np.broadcast_to((NECK[2] + t * (NECK[3] - NECK[2]))[:, None], u.shape)
    i, k = (x.ravel() for x in np.meshgrid(np.arange(n - 1), np.arange(sides), indexing="ij"))
    w = sides + 1
    tri = np.concatenate([np.stack([i * w + k, i * w + k + w, i * w + k + 1], 1), np.stack([i * w + k + 1, i * w + k + w, i * w + k + w + 1], 1)])
    flat = lambda x: wrap(x).reshape(-1, x.shape[-1])
    out = [flat(xyz), flat(normal), np.stack([u, 1 - v], 2).reshape(-1, 2), flat(joint), flat(weight), tri]
    f = np.cross(*(out[0][tri[:, x]] - out[0][tri[:, 0]] for x in (1, 2)))
    if (f * out[1][tri[:, 0]]).sum() < 0: out[5] = tri[:, ::-1]
    turn = np.arctan2(h[0][:, 0] - mid[0], h[0][:, 2] - mid[2])
    line = np.interp(turn, angles, top, period=2 * np.pi)
    low = (h[0][:, 1] - mid[1] < line - .001) & (np.hypot(h[0][:, 0] - mid[0], h[0][:, 2] - mid[2]) < .12)
    gone = low[h[5]].all(1)
    inside = h[5][~gone]
    return [*(np.concatenate([x, y]) for x, y in zip(h[:5], out[:5])), np.concatenate([inside, out[5] + len(h[0])])], (h[2][a], b[2][c])


BAND = .86                                                 # where the collar of the shirt starts, from the jaw down


def paint_neck(art, ends, BAND=BAND):
    """The head's own skin down to the collar band of the shirt."""
    head, normal, body = (np.asarray(Image.open(io.BytesIO(bytes(art[k]))).convert("RGB"), float) for k in ("head", "head-n", "body"))
    def tone(pic, uv):
        near = np.asarray(Image.fromarray(pic.astype("u1")).filter(ImageFilter.GaussianBlur(3)), float)
        n = len(pic)
        x, y = ((uv[:, 0] % 1.0001) * n).astype(int).clip(0, n - 1), (((1 - uv[:, 1]) % 1.0001) * n).astype(int).clip(0, n - 1)
        c = near[y, x]
        usual = np.median(c, 0)
        odd = np.abs(c - usual).sum(1) > 50                # hair at the nape, the edge of the shirt
        c[odd] = usual
        return np.stack([np.stack([np.roll(c, i, 0) for i in range(-4, 5)]).mean(0)])[0]
    a, b = tone(head, ends[0]), tone(body, ends[1])
    n = len(head)
    y, x = np.mgrid[:n, :n] / n
    k = (x - NECK[0]) / (NECK[1] - NECK[0]) * len(a)
    i = np.floor(k).astype(int)
    f = (k - i)[..., None]
    round_ = lambda c: c[i % len(c)] * (1 - f) + c[(i + 1) % len(c)] * f
    t = (y - NECK[2]) / (NECK[3] - NECK[2])
    pores = soft(DICE.random((n, n)), .7)[..., None]
    skin = round_(a) * (1 - step(.0, .5, t)[..., None]) + np.median(a, 0) * step(.0, .5, t)[..., None]
    skin = skin * (1 + .22 * (pores - pores.mean())) * (1 - .4 * step(BAND - .2, BAND, t)[..., None] ** 2)        # the shirt throws a little shadow
    band = np.median(b, 0) * (.94 + .1 * np.sin(np.pi * np.clip((t - BAND) / (1 - BAND), 0, 1)))[..., None] * (1 + .12 * (pores - pores.mean()))
    edge = step(BAND - .012, BAND + .012, t)[..., None]
    new = skin * (1 - edge) + band * edge
    here = (x > NECK[0] - .012) & (x < NECK[1] + .012) & (y > NECK[2] - .012) & (y < NECK[3] + .012)
    head[here] = new[here]
    n = len(normal)
    y, x = np.mgrid[:n, :n] / n
    normal[(x > NECK[0] - .012) & (x < NECK[1] + .012) & (y > NECK[2] - .012) & (y < NECK[3] + .012)] = (127.5, 127.5, 255)
    art["head"], art["head-n"] = write(head), write(normal, 82)


def make(work, name):
    w = WHO[name]
    zh, zb = (np.load(next(d / f"{w[k]}.npz" for d in (work, work / "base") if (d / f"{w[k]}.npz").exists())) for k in ("head", "body"))
    if "legged" in w: zb = legged(zb, np.load(work / f"{w['legged']}.npz"))
    at, rot = zb["at"].copy(), zb["rot"].copy()
    move = at[J["Neck"]] - zh["at"][J["Neck"]]
    for n in ["Head", "MJaw", "LEyeBlinkTop", "REyeBlinkTop"] + FACE:
        at[J[n]], rot[J[n]] = zh["at"][J[n]] + move, zh["rot"][J[n]]
    heads, bodies, hairs = ([part(z, i, k) for i in (0, 1)] if f"i0_{k}" in z else [] for z, k in ((zh, "head"), (zb, "body"), (zh, "opacity")))
    if "hat" in w or "bald" in w or "cropped" in w: hairs = []       # cropped: only the hair painted on the scalp
    for q in heads + hairs:
        q[0] += move
    for i in (0, 1):                                      # no necklace
        t = heads[i][5]
        heads[i][5] = t[~((heads[i][2][t][..., 1] > .96) & (heads[i][2][t][..., 0] < .075) & (w["head"] == "Female_Adult_15")).any(1)]
    necks = []
    flesh = read(zh, "head", HEAD)[int(HEAD * .17):int(HEAD * .21), int(HEAD * .46):int(HEAD * .54)] * .97
    w = dict(w, flesh=np.median(flesh.reshape(-1, 3), 0) * w.get("fair", 1))
    if w["head"] != w["body"]:                            # the neck down to the collar belongs to the body: keep it, in this face's own skin
        chin = (at[J["MUpperLip"]] + at[J["MBottomLip"]])[1] / 2 - .072
        old = read(zb, "head", HEAD)
        short = "Female" not in w["body"]                 # the men's bodies start at the shirt: these necks are made new
        under = lambda p: chin + np.clip(at[J["Neck"]][2] + .03 - p[:, 2], 0, .05)
        skin = soft(((old[..., 0] - old[..., 2] > 30) & (old[..., 0] > 105)).astype(float), 5) > .3
        for i in (0, 1):
            q, h = part(zb, i, "head"), heads[i]
            u, v = q[2][:, 0], 1 - q[2][:, 1]
            line, col = ((v % 1.0001) * HEAD).astype(int).clip(0, HEAD - 1), ((u % 1.0001) * HEAD).astype(int).clip(0, HEAD - 1)
            keep = ((q[0][:, 1] < under(q[0]) + .2 * short) & (q[0][:, 2] > at[J["Neck"]][2] - (.068 if short else .06)))[q[5]].all(1) & ((skin[line, col] | (v < .61))[q[5]].any(1) | ("Female" not in w["body"]))   # not their long hair: one of the men has a ponytail
            used, tri = np.unique(q[5][keep], return_inverse=True)
            q = [a[used] for a in q[:5]] + [tri.reshape(-1, 3)]
            if not short: q[0] -= q[1] * (.003 + .008 * step(chin - .07, chin - .02, q[0][:, 1]))[:, None]
            if short:                                     # both necks are replaced at the end
                necks.append(q)
                continue
            q[2] = np.stack([.5 + np.arctan2(q[0][:, 0], q[0][:, 2] - at[J["Neck"]][2] + .01) * .045, 1 - ((.63 if short else .585) + np.maximum(0, chin - q[0][:, 1]) * .1)], 1)
            heads[i] = [*(np.concatenate([a, b]) for a, b in zip(h[:5], q[:5])), np.concatenate([h[5], q[5] + len(h[0])])]
    art = {}
    (dye(w, zb, bodies, art) if "worn" in w else dress(w, zb, at, bodies, art))
    eye = face(w, zh, at, heads, art)
    if "shape" in w:
        reshape(dict(w["shape"], neck=0) if necks else w["shape"], at, eye, heads + hairs)
    if hairs:
        hair = read(zh, "opacity", 1024, "RGBA")
        if "hair" in w: hair[..., :3] = recolor(hair, hair[..., 3] / 255, w["hair"])
        art["opacity"] = write(hair)
    if "stout" in w:
        stout(w["stout"], at, bodies)
    if "hat" in w: flatten(eye, heads)
    if "bald" in w: round_skull(eye, heads)
    if w["head"] == "Female_Adult_15":                    # a cord painted on the skin of her neck
        pic = np.asarray(Image.open(io.BytesIO(bytes(art["head"]))).convert("RGB"), float)
        n = len(pic); y, x = np.mgrid[:n, :n] / n
        band = (y > .545) & (y < .67) & ((x < .36) | (x > .64))
        wide = np.asarray(Image.fromarray(pic.astype("u1")).filter(ImageFilter.MedianFilter(2 * (n // 50) + 1)), float)
        odd = soft((band & (np.abs(pic - wide).sum(2) > 9) & (wide[..., 0] - wide[..., 2] > 35) & (wide[..., 0] > 130)).astype(float), n / 400)
        odd = np.clip(odd * 5, 0, 1)[..., None]
        art["head"] = write(pic * (1 - odd) + wide * odd)
    shirts = []
    if "shirt" in w:                                      # the same one near and far: these people are always drawn in full
        if "words" in w: w["shirt"]["print"] = lambda place: lettering(place, at[J["Neck"]][1] - .155)
        left, made, art["shirt"], art["shirt-n"] = shirt(bodies[0], at, J, w["shirt"])
        shirts, whole, bodies = [made, made], bodies, [left, shirt(bodies[1], at, J, w["shirt"])[0]]
    fine = heads[0]
    for i, q in enumerate(necks):
        heads[i], ends = neck(heads[i], necks[0], (whole if shirts else bodies)[i], at, w["shape"].get("neck", 0), fine)
        if i == 0: paint_neck(art, ends, 1.2 if shirts else BAND)
    data = {}
    for i in (0, 1):
        groups = {"body": [bodies[i]], "head": [heads[i]] + ([hat(eye, heads[i])] if "hat" in w else [])}
        if shirts: groups["shirt"] = [shirts[i]]
        if hairs: groups["opacity"] = [hairs[i]]
        rows, n = [], 0
        for kind, several in groups.items():
            tris = []
            for p, nrm, uv, joint, weight, tri in several:
                nrm = nrm / np.linalg.norm(nrm, axis=1, keepdims=True)
                rows.append(np.concatenate([np.round(p * 1e4), np.round(nrm * 127), np.round(uv * 16384), joint, weight], 1).astype(int))
                tris.append(tri + n)
                n += len(p)
            data[f"i{i}_{kind}"] = np.concatenate(tris).ravel().astype(np.uint32)
        data[f"v{i}"] = np.concatenate(rows)
    np.savez_compressed(work / f"{name}.npz", up=zb["up"], rot=rot, at=at, **data, **{"t_" + k: v for k, v in art.items()})
    print(name, [len(data[f"v{i}"]) for i in (0, 1)], {k: len(v) >> 10 for k, v in art.items()}, "head moved", move.round(3), flush=True)


if __name__ == "__main__":
    for name in sys.argv[2:] or WHO:
        make(pathlib.Path(sys.argv[1]), name)
