"""People for the 3D restaurant, from Microsoft Rocketbox (MIT). Needs Blender's Python module (pip install bpy) and Pillow.

    python people.py <rocketbox checkout> <work folder> [name ...]     one file for each person, and moves.npz
    python people.py --pack <work folder> <out.bin>                    one file for the game

Everything leaves in the game's axes: meters, Y up, facing +Z.
"""
import io, json, math, pathlib, struct, sys
import numpy as np

STAFF = "Chef_Female_01 Medical_Male_01 Medical_Female_01 Business_Male_06 Business_Female_01 Business_Male_04 Business_Female_04".split()
GUESTS = """Female_Adult_02 Male_Adult_08 Female_Adult_11 Business_Male_05 Female_Adult_15 Male_Adult_03 Female_Party_02 Male_Adult_12
Female_Adult_09 Male_Adult_07 Business_Female_03 Business_Male_02 Female_Adult_06 Male_Adult_13 Female_Adult_14 Male_Adult_02
Female_Adult_05 Male_Adult_14 Business_Female_02 Female_Adult_03 Female_Adult_17 Female_Adult_08""".split()
FINGERS = [f"{s} Finger{d}{k}" for s in "LR" for d in range(5) for k in ("", "1")]
BODY = ["Pelvis", "Spine", "Spine1", "Spine2", "Neck", "Head", "MJaw", "LEyeBlinkTop", "REyeBlinkTop"] + \
    [f"{s} {p}" for s in "LR" for p in ("Clavicle", "UpperArm", "Forearm", "Hand", "Thigh", "Calf", "Foot", "Toe0")] + FINGERS
# The face moves by rule, not by recording: lids, brows, lips and cheeks are posed in web/room/people.js. They come last, so recorded motion keeps its order.
FACE = ["LEye", "REye", "MBottomLip", "MUpperLip", "MMiddleEyebrow"] + [s + p for s in "LR" for p in
    ("MouthBottom", "Upperlip", "MouthCorner", "Caninus", "Cheek", "EyeBlinkBottom", "InnerEyebrow", "OuterEyebrow")]
JOINTS = BODY + FACE
MOVES = {"walk": "walk_neutral", "stand": "idle_neutral_01", "wait": "idle_waiting_01", "talk": "gestic_talk_neutral_01", "write": "documents_note",
         "sit": "sit_table_idle_neutral_01", "sit2": "sit_table_breathe_01", "shrug": "sit_table_gestic_shrug_01", "think": "sit_table_gestic_thoughtful",
         "look": "sit_table_idle_look_around", "clap": "claphands_01"}
RATE, LONGEST = 15, 8                                    # frames a second, seconds
TURN = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)      # Blender's Z up to Y up

TWO_TONE = ("Female_Adult_02",)

def quat(m):
    """Rotation matrices to x, y, z, w."""
    from mathutils import Matrix
    q = Matrix(m.tolist()).to_quaternion()
    return [q.x, q.y, q.z, q.w]


def frames(arm, names):
    """World rotation and position of each joint as posed now, in the game's axes."""
    out = []
    for n in names:
        m = np.array(arm.matrix_world @ arm.pose.bones["Bip01 " + n].matrix)
        r = m[:3, :3] / np.linalg.norm(m[:3, :3], axis=0)
        out.append((TURN @ r, TURN @ m[:3, 3]))
    return out


def fbx(path):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path))
    return bpy, next(o for o in bpy.data.objects if o.type == "ARMATURE")


def parents(arm, names=JOINTS):
    up = []
    for n in names:
        b = arm.data.bones["Bip01 " + n].parent
        while b and b.name[6:] not in JOINTS:
            b = b.parent
        up.append(JOINTS.index(b.name[6:]) if b else -1)
    return up


def moves(root, out):
    data = {}
    for sex in "mf":
        for name, clip in MOVES.items():
            path = next((root / "Assets/Animations").glob(f"*/{sex}_{clip}.max.fbx"))
            bpy, arm = fbx(path)
            up, scene = parents(arm, BODY), bpy.context.scene
            first, last = map(int, max((a.frame_range for a in bpy.data.actions), key=lambda r: r[1] - r[0]))
            step = 30 / RATE
            loop = name == "walk"
            count = round((last - first) / step) if loop else min(int((last - first) / step), RATE * LONGEST)
            tail = 0 if loop else min(8, count // 4)          # frames blended back into the start, so it can repeat
            rot, hip = [], []
            for i in range(count):
                at = first + i * (last - first) / count if loop else first + i * step
                scene.frame_set(int(at), subframe=at % 1)
                f = frames(arm, BODY)
                rot.append([quat(f[p][0].T @ f[j][0] if (p := up[j]) >= 0 else f[j][0]) for j in range(len(BODY))])
                hip.append(f[0][1])
            rot, hip = np.array(rot), np.array(hip)
            for i in range(1, len(rot)):
                rot[i][(rot[i] * rot[i - 1]).sum(1) < 0] *= -1
            for i in range(tail):
                k = (i + 1) / (tail + 1)
                j = len(rot) - tail + i
                q = rot[0] * np.sign((rot[0] * rot[j]).sum(1))[:, None]
                rot[j] = rot[j] * (1 - k) + q * k
                rot[j] /= np.linalg.norm(rot[j], axis=1)[:, None]
                hip[j] = hip[j] * (1 - k) + hip[0] * k
            stride = float(np.hypot(*(hip[-1] - hip[0])[[0, 2]])) if loop else 0
            hip[:, [0, 2]] -= hip[:, [0, 2]].mean(0) if loop else hip[0][[0, 2]]
            data[f"{sex}_{name}_rot"], data[f"{sex}_{name}_hip"] = rot, hip
            print(sex, name, count, "frames, hips at", hip[0].round(2), "stride", round(stride, 2), flush=True)
    np.savez_compressed(out / "moves.npz", **data)


def picture(path, size, quality, alpha=False):
    from PIL import Image, ImageFilter
    im = Image.open(path).convert("RGBA" if alpha else "RGB")
    if alpha:          # carry the strands' color out into the empty parts, or their edges pick up a dark rim
        cut = im.getchannel("A")
        solid = Image.composite(im.convert("RGB"), Image.new("RGB", im.size), cut.point(lambda v: 255 * (v > 100)))
        color, weight = np.zeros((size, size, 3)), np.zeros((size, size, 1))
        for r in (0, 2, 6, 20, 60, 200):
            a = np.asarray(solid.filter(ImageFilter.GaussianBlur(r)).resize((size, size), Image.BOX), float)
            w = np.asarray(cut.point(lambda v: 255 * (v > 100)).filter(ImageFilter.GaussianBlur(r)).resize((size, size), Image.BOX), float)[..., None]
            left = (1 - weight) * (w > 2)
            color += left * np.minimum(255, a * 255 / np.maximum(w, 1)) * np.minimum(1, w / 90)
            weight += left * np.minimum(1, w / 90)
        color /= np.maximum(weight, 1e-3)
        im = Image.merge("RGBA", [*Image.fromarray(color.clip(0, 255).astype("u1")).split(), cut.resize((size, size), Image.LANCZOS)])
    else:
        im = im.resize((size, size), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, "WEBP", quality=quality, method=6, exact=True, alpha_quality=55)
    return b.getvalue()


def body(mesh, arm):
    """Corners as flat arrays, welded where everything about them matches."""
    me = mesh.data
    me.calc_loop_triangles()
    names = {g.index: g.name[6:] for g in mesh.vertex_groups}
    to = {}
    for b in arm.data.bones:
        x = b
        while x and x.name[6:] not in JOINTS:
            x = x.parent
        to[b.name[6:]] = JOINTS.index(x.name[6:]) if x else 0
    world = np.array(mesh.matrix_world)
    turn = np.linalg.inv(world[:3, :3]).T
    co = np.array([v.co for v in me.vertices]) @ world[:3, :3].T + world[:3, 3]
    skin = []
    for v in me.vertices:
        w = {}
        for g in v.groups:
            if g.weight > 1e-4 and names[g.group] in to:
                w[to[names[g.group]]] = w.get(to[names[g.group]], 0) + g.weight
        top = sorted(w.items(), key=lambda kv: -kv[1])[:4] or [(0, 1)]
        s = sum(x for _, x in top)
        b = [round(255 * x / s) for _, x in top]
        b[0] += 255 - sum(b)
        skin.append(([j for j, _ in top] + [0] * 4)[:4] + (b + [0] * 4)[:4])
    uv = me.uv_layers.active.data
    normals = me.corner_normals
    strands = {i for i, m in enumerate(me.materials) if "opacity" in m.name.lower()}
    middle = np.array(arm.matrix_world @ arm.data.bones["Bip01 Head"].matrix_local)[:3, 3] + (0, -.01, .09)
    seen, rows, parts = {}, [], {}
    for t in me.loop_triangles:
        for v, l in zip(t.vertices, t.loops):
            n = turn @ np.array(normals[l].vector)
            n /= np.linalg.norm(n)
            if t.material_index in strands:       # hair is flat strips: light them as the round shape they cover
                out = (co[v] - middle) / np.linalg.norm(co[v] - middle)
                n = out * .72 + n * .28 * (1 if n @ out >= 0 else -1)
                n /= np.linalg.norm(n)
            n = TURN @ n
            row = (*np.round(TURN @ co[v] * 10000).astype(int), *np.round(n * 127).astype(int),
                   *(round(x * 16384) for x in uv[l].uv), *skin[v])
            i = seen.setdefault(row, len(rows))
            if i == len(rows):
                rows.append(row)
            parts.setdefault(t.material_index, []).append(i)
    return np.array(rows, int), {me.materials[k].name: np.array(v, np.uint32) for k, v in parts.items()}


def person(root, out, name):
    folder = next((root / "Assets/Avatars").glob(f"*/{name}/Export")).parent
    bpy, arm = fbx(folder / "Export" / f"{name}.fbx")
    mesh = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.polygons))
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()
    f = frames(arm, JOINTS)
    levels = [body(mesh, arm)]
    slim = mesh.modifiers.new("fewer", "DECIMATE")
    slim.ratio = .3
    for m in list(mesh.modifiers):
        if m.type == "ARMATURE":
            mesh.modifiers.remove(m)
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.modifier_apply(modifier="fewer")
    levels.append(body(mesh, arm))
    art, kinds = {}, {}
    files = sorted((folder / "Textures").glob("*.tga"))
    for part in levels[0][1]:
        kind = next(k for k in ("glasses", "opacity", "head", "body") if k in part.lower())
        kinds[part] = kind
        color = next(p for p in files if f"_{kind}" in p.name and "color" in p.name and (kind == "glasses") == ("glasses" in p.name))
        art[kind] = picture(color, {"body": 1024, "head": 1280, "opacity": 1024}.get(kind, 512), 84, kind in ("opacity", "glasses"))
        bump = [p for p in files if f"_{kind}" in p.name and "normal" in p.name and "glasses" not in p.name]
        if bump and kind != "glasses":
            art[kind + "-n"] = picture(bump[0], 1024 if kind == "head" else 512, 80)
    np.savez_compressed(out / f"{name}.npz", up=parents(arm), rot=[quat(r) for r, _ in f], at=[p for _, p in f],
        **{f"v{i}": l[0] for i, l in enumerate(levels)}, **{f"i{i}_{kinds[k]}": v for i, l in enumerate(levels) for k, v in l[1].items()},
        **{"t_" + k: np.frombuffer(v, np.uint8) for k, v in art.items()})
    print(name, [len(l[0]) for l in levels], [sum(map(len, l[1].values())) // 3 for l in levels], {k: len(v) >> 10 for k, v in art.items()}, flush=True)


class Pack:
    """[length of the index][index as JSON][data], each block starting on a multiple of four."""
    def __init__(self): self.data, self.index = bytearray(), {}
    def add(self, a):
        b = a if isinstance(a, bytes) else a.tobytes()
        self.data += b"\0" * (-len(self.data) % 4)
        at = [len(self.data), len(b)]
        self.data += b
        return at
    def save(self, path):
        head = json.dumps(self.index, separators=(",", ":")).encode()
        head += b" " * (-len(head) % 4)
        path.write_bytes(struct.pack("<I", len(head)) + head + self.data)
        print("wrote", path, round(path.stat().st_size / 1e6, 1), "MB")


# Whose hair is laid in locks (hair.py). Curls, a bun and short hair look right as they come.
LOCKS = ["Female_Adult_15", "Female_Adult_08", "Female_Adult_03", "Female_Adult_05", "Female_Adult_14", "Business_Female_03", "Regular_Female_1", "Regular_Female_2", "Regular_Female_3"]
MATCH = ["Male_Adult_02", "Male_Adult_08", "Male_Adult_03", "Male_Adult_07", "Female_Adult_09", "Medical_Male_01", "Business_Male_02"]      # short hair whose strips did not match the head under them
BADGE = {"Medical_Male_01": (.425, .627, .035, .118)}      # a hospital card and pens, which a cook does not wear: where they are on the picture


def without(z, name, key):
    tri = z[key]
    if name not in BADGE or not key.endswith("body"):
        return tri
    a, b, c, d = BADGE[name]
    uv = z["v" + key[1]][:, 6:8][tri.reshape(-1, 3)] / 16384
    worn = ((uv[..., 0] > a) & (uv[..., 0] < b) & (uv[..., 1] % 1 > c) & (uv[..., 1] % 1 < d)).all(1)
    print(name, key, "without", worn.sum(), "of", len(worn))
    return tri.reshape(-1, 3)[~worn].ravel()


def zones(joint, weight):
    """How much of each corner is top and how much is trousers; hands, neck and shoes are neither."""
    top = np.array([any(k in n for k in ("Spine", "Clavicle", "UpperArm", "Forearm")) for n in JOINTS], float)
    legs = np.array([any(k in n for k in ("Pelvis", "Thigh", "Calf")) for n in JOINTS], float)
    w = weight / 255
    return (top[joint] * w).sum(1), (legs[joint] * w).sum(1)


def cloth(z):
    """The usual color of the top, the trousers and the hands, in linear light, so the game can put them in other colors."""
    from PIL import Image
    v, tri = z["v0"], z["i0_body"].reshape(-1, 3)
    a = np.asarray(Image.open(io.BytesIO(z["t_body"].tobytes())).convert("RGB"), float) / 255
    a = np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    uv = (v[:, 6:8] / 16384)[tri].mean(1)
    size = np.linalg.norm(np.cross(*((v[:, :3][tri[:, i]] - v[:, :3][tri[:, 0]]).astype(float) for i in (1, 2))), axis=1)
    n = len(a)
    c = a[((1 - uv[:, 1]) % 1 * n).astype(int).clip(0, n - 1), (uv[:, 0] % 1 * n).astype(int).clip(0, n - 1)]
    hand = np.array([any(k in x for k in ("Hand", "Finger")) for x in JOINTS], float)
    joint, weight = v[:, 8:12].astype(int), v[:, 12:16].astype(float)
    skin = np.median(c[(hand[joint] * weight / 255).sum(1)[tri].min(1) > .7], 0)
    out = []
    for zone in zones(joint, weight):
        on = zone[tri].min(1) > .7
        best, color = -1, None
        tint = c / (c.sum(1, keepdims=True) + .03)
        bare = (np.abs(tint - skin / (skin.sum() + .03)).sum(1) < .09) & (c.sum(1) > .5 * skin.sum())
        if size[on & ~bare].sum() > .25 * size[on].sum(): on &= ~bare
        for i in np.flatnonzero(on)[::7]:                 # the cloth is the color most of it is
            near = on & (np.abs(tint - tint[i]).sum(1) < .09)
            if size[near].sum() > best: best, color = size[near].sum(), np.median(c[near], 0)
        out.append([round(float(x), 4) for x in color])
    return out + [[round(float(x), 4) for x in skin]]


def two_tone(z):
    """A white shirt under a pale gray sweater is so near it in color that a new color for the sweater catches the shirt in
    patches. The shirt becomes chambray blue, which nothing mistakes for the sweater."""
    from PIL import Image, ImageFilter
    a = np.asarray(Image.open(io.BytesIO(z["t_body"].tobytes())).convert("RGB"), float) / 255
    soft = np.asarray(Image.fromarray((a * 255).astype("u1")).filter(ImageFilter.GaussianBlur(5)), float) / 255     # the picture's color is in blocks
    shirt = (soft[..., 2] - soft[..., 0] > .005) & (soft.sum(-1) > 1.2)
    m = np.asarray(Image.fromarray((shirt * 255).astype("u1")).filter(ImageFilter.GaussianBlur(1.5)), float)[..., None] / 255
    gray = .35 * a.mean(-1, keepdims=True) + .65 * soft.mean(-1, keepdims=True)
    a = a * (1 - m) + gray * [.56, .78, 1.04] * m
    b = io.BytesIO(); Image.fromarray((a.clip(0, 1) * 255).astype("u1")).save(b, "WEBP", quality=82)
    return {**{k: z[k] for k in z}, "t_body": np.frombuffer(b.getvalue(), "u1")}


def paler(z):
    """A magenta shirt that goes with none of the jackets, as pale lavender."""
    from PIL import Image
    a = np.asarray(Image.open(io.BytesIO(z["t_body"].tobytes())).convert("RGB"), float) / 255
    pink = np.clip((np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) / .12, 0, 1)[..., None]      # skin and wool are never that
    light = a.max(-1, keepdims=True)
    a = a * (1 - pink) + light * [.9, .87, 1.02] * pink
    b = io.BytesIO(); Image.fromarray((a.clip(0, 1) * 255).astype("u1")).save(b, "WEBP", quality=82)
    return {**{k: z[k] for k in z}, "t_body": np.frombuffer(b.getvalue(), "u1")}


def scalp(z, sure):
    """Where the hair is on the picture of a head, small and soft, and its color. Every head is laid out alike: the face in the
    middle, the sides of the head left and right of it, loose pieces of hair at the bottom."""
    from PIL import Image, ImageFilter
    im = Image.open(io.BytesIO(z["t_head"].tobytes())).convert("RGB").resize((256, 256), Image.LANCZOS)
    a = np.asarray(im) / 255.; v, u = np.mgrid[0:256, 0:256] / 255.
    part = lambda u0, u1, v0, v1: a[int(v0 * 255):int(v1 * 255), int(u0 * 255):int(u1 * 255)].reshape(-1, 3)
    hair = part(.1, .24, .1, .2); hair = np.median(hair[hair.sum(1) > .05], 0); skin = np.median(np.vstack([part(.4, .46, .36, .42), part(.54, .6, .36, .42)]), 0)
    far = lambda c: np.sqrt((((a - c) * [1, 1, 1.5]) ** 2).sum(-1))
    m = np.clip(.5 + (far(skin) - far(hair)) / np.linalg.norm(skin - hair) * 1.1, 0, 1)
    if sure:                                                                    # fair streaks look like skin, but not in the middle of the hair
        m = np.maximum(m, np.clip((abs(u - .5) - .27) * 25, 0, 1) * np.clip((.36 - v) * 25, 0, 1) + np.clip((.13 - v) * 30, 0, 1))
    m *= np.clip((np.hypot((u - .5) / .17, (v - .34) / .215) - 1) * 9, 0, 1)                                    # not the eyebrows and lips
    m *= np.clip((.5 - v) * 25, 0, 1) + np.clip((v - .62) * 40, 0, 1) * (u > .36)                          # nor necklaces, eyes and teeth
    bun = np.clip((v - .86 + (u - .5) * .63) * 30, 0, 1) * (u > .5) * (a.sum(-1) > .25) * (a[..., 0] > a[..., 2])     # a bun is hair all over, but not its band
    if sure: m = np.maximum(m, bun)
    b = io.BytesIO(); Image.fromarray((m * 255).astype("u1")).filter(ImageFilter.GaussianBlur(1)).save(b, "WEBP", quality=70)
    return b.getvalue(), [round(float(x), 4) for x in hair ** 2.2]


def pack(work, out):
    from concurrent.futures import ProcessPoolExecutor
    from hair import style, match
    from garments import worn
    from regulars import PAIRS, CLOSED, WHO             # six more, made by regulars.py
    p = Pack()
    short = lambda q: np.round(np.asarray(q) * 32767).astype("<i2")
    m = np.load(work / "moves.npz")
    p.index = {"joints": JOINTS, "rate": RATE, "moves": {}, "people": {}, "staff": STAFF, "guests": GUESTS, "pairs": PAIRS, "closed": CLOSED}
    for k in m.files:
        if k.endswith("_rot"):
            p.index["moves"][k[:-4]] = {"frames": len(m[k]), "rot": p.add(short(m[k])), "hip": p.add(m[k[:-4] + "_hip"].astype("<f4"))}
    with ProcessPoolExecutor(4) as crew:
        styled = {k: crew.submit(match if k in MATCH else style, dict(np.load(work / f"{k}.npz")), k, np.load(work / f"{k}.npz")["at"][JOINTS.index("Head")]) for k in LOCKS + MATCH}
        done = {k: f.result() for k, f in styled.items()}
    for name in STAFF + GUESTS + sum(PAIRS.values(), []):
        z = np.load(work / f"{name}.npz")
        if name in done: z = done[name]
        if name in TWO_TONE: z = two_tone(z)
        if name == "Business_Male_05": z = paler(z)
        z = worn(z, name, JOINTS) if name in STAFF + GUESTS or "worn" in WHO[name] else z
        who = p.index["people"][name] = {"up": z["up"].tolist(), "rot": p.add(z["rot"].astype("<f4")), "at": p.add(z["at"].astype("<f4")), "levels": [], "art": {}, "cloth": cloth(z), **({"short": 1} if name in MATCH else {})}
        for i in (0,) if name.startswith("Regular") else (0, 1):      # six people can always be drawn in full
            v = z[f"v{i}"]
            who["levels"].append({"n": len(v), "xyz": p.add(v[:, :3].astype("<i2")), "nrm": p.add(v[:, 3:6].astype("i1")), "uv": p.add(v[:, 6:8].astype("<i2")),
                "joint": p.add(v[:, 8:12].astype("u1")), "weight": p.add(v[:, 12:16].astype("u1")),
                "parts": {k.split("_")[1]: p.add(without(z, name, k).astype("<u2")) for k in z if k.startswith(f"i{i}_")}})
        for k in z:
            if k.startswith("t_"):
                who["art"][k[2:]] = p.add(z[k].tobytes())
        if name in GUESTS and name != "Female_Adult_06": mask, who["hair"] = scalp(z, "Female" in name); who["art"]["scalp"] = p.add(mask)        # 06 wears a scarf
    p.save(out)


if __name__ == "__main__":
    if sys.argv[1] == "--pack":
        pack(pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3]))
    else:
        root, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
        out.mkdir(exist_ok=True)
        for name in sys.argv[3:]:
            moves(root, out) if name == "moves" else person(root, out, name)
