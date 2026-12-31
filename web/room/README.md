# One Street — dinner layout experiment

Open index.html directly in a WebGL browser. Click a piece and then an empty tile to relocate it. Toggle a build tool off to resume moving. The teal tile is the door. Rotate to see behind equipment.

Run two dinners with identical prices. Try moving the fridge from the kitchen to the front left corner. Compare net profit, walking, wait and covers. Each party orders two of the same dish. The arrival schedule repeats so changes can be compared. Reloading clears the room.

This isolated experiment uses the repository's recipe and supplier data. It has its own simplified demand, labor and service rules. No campaign saves are read or modified. Actors can share aisle tiles. The range handles oven, grill and sauté orders. Three.js r160 is bundled under the accompanying MIT license.

From the repository root run python3 tools/room-menu.py to refresh the menu, node tools/room-test.js for service and node tools/room-scene-test.js for geometry and UI without GPU rendering.

## Design studio

Open ../Dinner3D.html for the self-contained game. Rebuild with
`python3 tools/build-room.py` after source changes. Run
`node tools/room-offline-test.js` to test the packaged scripts and software render.

Start furnished or choose Empty for $25,000. Select a catalog item and click a free tile. Drag a piece or click it and then a destination. R rotates the selection, Escape cancels, Cmd/Ctrl+Z undoes and Shift+Cmd/Ctrl+Z redoes. Arrow keys pan the camera. Center restores the original view.

An archway is walkable. Panel walls and glass dividers each block one tile. Every kitchen station and table needs access from the green entrance. Booths and nearby decor raise the price guests tolerate. Crowding reduces it. Every table fits one couple. Decor and finishes are visual except for the stated price effect. The build allowance is separate from nightly profit. Save and Load use one local browser slot for furniture, rotations and finishes. Menu prices and results are separate.

## Career and guest feedback

Choose Start career in Design studio to carry the current layout and prices into a separate run. The $25,000 opening capital includes furniture. Cash remaining after fitting out the room changes with nightly profit and purchases. Each staffing choice repeats until released. The sous chef costs $120 per night and the runner costs $72. Guests share stations and aisles without collision avoidance.

Inspect couples from the room or the open-check list. Guest profiles affect price tolerance and patience in career mode. Reviews use actual time to food, booth preference and value. Reputation determines the next night's arrival count. Sandbox keeps fixed arrivals and prices can still affect demand.

Career saves are local to this browser and file location, separate from the manual layout slot. Opening saves the starting state and closing saves the next night. Mid-service reload repeats the night. If browser storage is blocked, the career lasts only in memory. This prototype is separate from the original management simulator.

## Staff room and Market Street

Career → Team offers three cooks and three runners at different wages. Existing extra shifts carry over as Rosa and Nico. Each extra role has one slot. Hiring for an occupied slot replaces that person. Staff earn one skill point per five tasks completed in a dinner, up to their potential. Once per night, coaching costs $65 for up to six skill points. Coaching comes out of capital. Shift wages appear in the dinner report.

Career → Street shows three local restaurants. Each targets a customer segment and takes a turn running a special. Diners compare reputation, prices and atmosphere. One segment can receive a discount of up to $2 per guest for that night. The report separates diners lost to neighbors from queues and price refusals. Rival reputations and guest counts persist. Rivals compete for demand but do not simulate full businesses. Pedestrians are scenery.

Studio → Finishes coordinates awnings, textiles, booths, floor and paneling. Individual flooring and paint choices can override the preset. Styles are cosmetic.

## Test kitchen and first ambitions

Career → Special previews a custom plate. Choose a base, finish and one of the three general supplier tiers. Name and price the dish, then publish it. One house special stays on sale until replaced or taken off the menu. The draft is temporary. The preview shows estimated ingredient margin before promotions, overhead and wages. The dinner report uses actual paid checks. Customers who choose a special switch away from their usual order. No extra couples are generated.

Career → Goals tracks three first milestones simultaneously. Operating profit excludes coaching and furniture transactions. Two portions count for each couple rating the special at least four stars. Existing saves start tracking from their next dinner. Multi-location ambitions are deferred.

Run python3 tools/room-menu.py before tools/build-room.py when supplier prices change. The recipe tests in tools/room-test.js exercise all 48 combinations over seven dinners each.

## Viewing and building

The layout starts locked. Choose Build to unlock the catalog, grid and furniture controls. Done building or Escape returns to the menu and locks the layout. Dining view switches from overhead to five eye-level cameras. Use Previous and Next for different viewpoints. These are fixed shots for the furnished room, so custom layouts may obstruct some views.
