# One Street — dinner layout experiment

Open index.html directly in a WebGL browser. Click a piece and then an empty tile to relocate it. Toggle a build tool off to resume moving. The teal tile is the door. Rotate to see behind equipment.

Run two dinners with identical prices. Try moving the fridge from the kitchen to the front left corner. Compare net profit, walking, wait and covers. Each party orders two of the same dish. The arrival schedule repeats so changes can be compared. Reloading clears the room.

This isolated experiment uses the repository's recipe and supplier data. It has its own simplified demand, labor and service rules. No campaign saves are read or modified. Actors can share aisle tiles. The range handles oven, grill and sauté orders. Three.js r160 is bundled under the accompanying MIT license.

From the repository root run python3 tools/room-menu.py to refresh the menu, node tools/room-test.js for service and node tools/room-scene-test.js for geometry and UI without GPU rendering.
