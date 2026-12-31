# Dinner characters

![Eight faces in the software renderer](previews/characters.png)
![Dinner from the booth camera](previews/booth.png)

The face mesh, smile offsets and hands come from [MakeHuman hm08](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data). Each imported file carries an explicit September 2020 [CC0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). Credits in the source files include Manuel Bastioni, Data Collection AB, Joel Palmius and Jonas Hauquier. The rest of the character uses the game's own hair, clothing, body, rig and poses.

The source files under makehuman/data are

- 3dobjs/base.obj
- Eight adult macrodetails targets listed in tools/build-heads.py under targets/macrodetails
- The three matching mouth-corner-puller.target files under targets/expression/units

To regenerate from a MakeHuman checkout at a8bc2d54ff0ac92e78ff71431b1023eda42bf482, run the following from the game repository.

```sh
python3 tools/build-heads.py /path/to/makehuman/makehuman/data
python3 tools/build-hands.py /path/to/makehuman/makehuman/data
python3 tools/build-room.py
node tools/room-offline-test.js
node tools/room-scene-test.js
```

The importer crops the neck, reduces the neutral topology, projects brows onto each face and exports indexed positions and sparse expression deltas. The embedded game works offline. Portraits share geometry while each actor controls their own smile. The hands share one mesh per side, retargeted from the wrist and finger joints. Each arm controls its grip independently. Both renderers use RGB skin tint and nearby depth differences for contact shadows in dining view.

## Body contour update
`tools/build-body-fit.py` samples the CC0 base.obj helper-tights anatomy around shoulder, elbow, wrist, hip, knee and ankle joints to derive contour profiles. Regenerate with `python3 tools/build-body-fit.py /path/to/makehuman/makehuman/data` (see the script's CLI). The renderer blends the derived contours with the game's clothing shapes and retains its existing weighted limb rig and poses. Stable employee portraits and varied uniforms keep staff recognizable. This is an incremental anatomy improvement, not a full replacement of the rig or clothing meshes.

![Updated character geometry](previews/build-character-closeup.png)
