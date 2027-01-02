# How the 3D game is put together

Open `web/Restaurant3D.html`. It is one file and needs no network. Rebuild it with:

```sh
python3 tools/build-room.py && python3 -B tools/build-linked.py
```

| Part | What it does |
| --- | --- |
| `web/room/view.js` | Draws the room and people. `buildRoom()` redraws everything that depends on the building's size. |
| `web/room/service.js` | Tiles and routes. `setDepth(depth, kitchenRows)` sets the size; a room is always nine tiles wide. |
| `web/room/backroom.js` | A private closure with the rules (`web/core/`) and the whole script of `web/pass.html`. The page draws into a panel of its own (a shadow root), with its own clock switched off. `engine` is `SIM` plus `engine.back`. |
| `web/room/linked.js` | The game: evenings, the desk between them, build mode, visitors. |
| `web/Dinner3D.html` | The old layout sandbox with its own small rules. It is the shell the game is built from, not the game. |

**Management screens are never rewritten for 3D.** Add a feature to `pass.html` and it is in both games. The office is closed during service.

**The floor plan follows ownership.** `layoutFromRestaurant()` runs after anything that can change what is owned (office, Advisor, skipped days, another
restaurant). It removes what was sold, places what was bought, lengthens the room with the building (129 sq ft a row), and adds a third kitchen row when two are full.
Machines with nowhere to go still work and are listed on the desk. The kitchen holds 15 machines.

**Saves** use keys starting `one-street-3d:`, apart from the 2D game's. A save from the first 3D build is read once and kept.

**Tests:** `python3 -B tools/linked-contract-test.py` (node or macOS), also part of `tools/check-all.py`.

**The owner and the sign (2027-01-02).** `looks.js`: a body, skin tone, hair, shirt and apron made from the ids in a save (`ownerPerson`, `portrait`, `dressStaff`); aprons are a sheet of cloth fitted to each body when it is first worn.
`front.js`: logos, awning, menus, doormat and the street front, all drawn in code. `creators.js` and `creators.css`: the two screens (`CREATOR.open`, `CREATOR.edit`). What was made on the title waits in `localStorage["one-street-look"]`.
`seasons.js`: weather and light through the windows. Test: `node tools/creators-test.js [folder]`.

## Known limits
- Tables seat two. Against the same restaurant with no floor plan, City Center served about 8% fewer covers and Suburban High Street about 3% fewer (four seeds). An earlier note here said 20%; that was one seed.
  The balance numbers in `docs/audit.md` were measured without a plan, so the 3D game is somewhat harder.
- Decor can be moved but not bought yet.
- A wall stands between two tiles, not at any angle, and outside walls stay where the building is. There is one floor.
- Ready-made designs against no inside walls, 8 seeds, 25 days, two streets: house, trattoria, loft and coast change nothing, bistro and diner serve about 2% fewer covers, salon and garden 3-4% fewer, because staff walk round.
- The kitchen stops at 15 machines; more cannot be drawn.
- Events show who is at the door and which table is meant, not a performance for each one.

## How it is drawn

`web/room/view.js` still draws the illustrated room, used by `Dinner3D.html`, the tests and any browser without WebGL 2. `Restaurant3D.html` adds, in this order:

| File | Does |
|---|---|
| `art.js` | unpacks `room.bin` and `people.bin` from the page |
| `real.js` | replaces `view.js` functions of the same name: finishes, room, furniture, food, lighting, camera, lens |
| `walls.js` | inside walls, doors, arches and the sledgehammer; styles; the eight ready-made restaurants; which table and chairs stand where |
| `people.js` | real people, posed from recorded movement, with hands placed on forks, menus, trays and knives |

- **Shapes and finishes are code.** Change `tools/art/models.py` or `surfaces.py`, then `cd tools/art && python -B room.py ../../web/room/room.bin` (needs `pip install bpy pillow numpy`, about 15 seconds).
  A new piece goes in `MODELS`, then in `SIMPLE` or `piece` in `real.js`. A new dish goes in `DISH`.
- **Machines:** one model per id in `EQUIPMENT` (`tools/art/machines.py`), worn and plain at the cheap end. A new machine needs a model with its id.
- **Tables and chairs** (`tools/art/seats.py`, `GRADES` in `walls.js`): what is paid for is the grade (`kind`); inside it a table's `top` and `chair` are free choices, saved on the table and ignored by the rules.
- **Walls** are `plan.walls`, `{"x,z,back" or "x,z,left": kind}`; only `door` and `arch` let people through. The rules in `core/floor.js` walk round them, so they change a night. Plans without `walls` work as before.
  A wall that would shut somebody in gets a door by itself. Walls are drawn cut low in the overhead view (`tools/art/building.py`).
- **The block outside** (`tools/art/street.py`, `neighborhood()` in `real.js`) is drawn for the overhead view only. Models may not reach more than 3.2 units
  from their origin (16-bit positions), so a house hangs from a point 1.2 above the street.
- **Hair color** hangs on a guest's `look`, like their clothes: `haired()` in `people.js`. `scalp()` in `people.py` marks the hair painted on a head. Only the same lightness or darker.
- **Designs** are `DESIGNS` in `walls.js`: finishes, walls, decor and table styles. They never move or add anything that was bought. A new restaurant gets the one in `DESIGN_FOR` for its concept.
- **All room files share one scope.** Two top-level names alike in two files stop the page from loading.
- **Each corner of a model carries** a tint, roughness, metal, glow and baked shade, so one material draws a whole piece. Read by `baked()`.
- **A frame:** the floor's mirror image (eye level only), the room at 4x smoothing, soft shade in corners, bloom, focus, then film color. All in `develop()`.
- **Slow machines** lose the mirror first, then soft shade and smoothing (`quality.level` 2, 1, 0). Set `quality.pinned=true` to hold a level.
- **Every `pow` on a tint needs `max(...,0.)`.** Without it single pixels turn to NaN and the mirror spreads them into colored specks.
- **People:** `python people.py <rocketbox checkout> <work folder> [NAME...]` converts them, `python regulars.py <work folder>` makes the three couples, and `garments.py` lifts the clothes off the skin while packing, and
  `python people.py --pack <work folder> ../../web/room/people.bin` packs both (needs `bpy`). The Rocketbox checkout is not in this repository.
- **Faces** are posed by rule at the end of `people.js`: `joy`, `cross`, `sad`, talking and chewing. Skin, hair and cloth each get their own light in `lifelike()`.
- Credits: `web/room/CREDITS.md`.
