"""Write web/room/room.bin: every surface and model for the 3D restaurant. Needs numpy, Pillow and Blender's module (pip install bpy).

    python room.py ../../web/room/room.bin
"""
import pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import models, surfaces
from building import BUILDING
from machines import MACHINES
from seats import SEATS
from street import STREET
from people import Pack

models.MODELS.update(MACHINES | BUILDING | SEATS | STREET)                            # before the pool starts, so every worker has them

if __name__ == "__main__":
    p = Pack()
    p.index = {"pictures": {}, "models": {}}
    with ProcessPoolExecutor(4) as pool:
        built = pool.map(models.finished, models.MODELS)
        for k, v in surfaces.everything().items():
            p.index["pictures"][k] = p.add(v)
        for name, parts in zip(models.MODELS, built):
            print(name, {k: len(v[3]) for k, v in parts.items()}, sum(len(v[3]) for v in parts.values()), flush=True)
            p.index["models"][name] = {mat: {"n": len(xyz), "xyz": p.add(np.round(xyz * 10000).astype("<i2")), "nrm": p.add(np.round(nrm * 32767).astype("<i2")), "uv": p.add(np.round(uv * 4096).astype("<i2")),
                "tint": p.add(np.column_stack([tint, 0 * tint[:, 0] + 255]).astype("u1")), "pbr": p.add(np.clip(np.round(pbr), 0, 255).astype("u1")), "tri": p.add(tri.astype("<u2"))}
                for mat, (xyz, nrm, uv, tri, tint, pbr) in parts.items()}
    p.save(pathlib.Path(sys.argv[1]))
