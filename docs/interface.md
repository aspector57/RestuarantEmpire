# Simulation ↔ room interface

Check `handoff.md` first: what Claude changed and where to doubt it.

The rules decide what happens. The room supplies a floor plan and draws events.

## Load and start

Load `web/core/rules.js`, then `web/core/floor.js` (classic scripts, shared global scope).

```js
chosenChef = "cook"; LAUNCH_SPEND = 0;
G = newGame(SITES.find(s => s.id === "suburban-high-street"), seed);
fitOutOpening(CONCEPTS.find(c => c.id === "neighborhood-standard"));
page.changed = () => redraw();          // optional hooks: changed, autosave, goTo
```

## Floor plan

```js
setFloorPlan({ version:1, width:9, depth:9,
  entrance:[4,8], pass:[4,2],
  tables:  [{ id:"t1", at:[0,4], seats:2 }],
  stations:[{ id:"oven-1", station:"oven", at:[0,0] }],
  blocked: [] });                        // → { ok, problems[] }
```

- `at` is `[x, z]` in tiles from 0.
- Station ids: `oven`, `grill`, `saute`, `garde-manger`, `bar`, `cold-storage`, `dry-storage`.
- `starterFloorPlan()` returns a valid plan of what is owned. `setFloorPlan(null)` removes it.
- A plan cannot exceed owned seats or equipment. Selling seats takes tables out of service.
- A party takes the smallest free table that fits, else free tables that touch (no diagonals).
  **Two-seat tables set apart cannot seat three or more.**
- Walking: 4 tiles a game minute at skill 0.5, around furniture. Server: door→table adds to when
  the order is taken, pass→table to when food arrives. Cook: cold→station→pass beyond 8 tiles
  adds to each plate.
- Without a plan, nothing changes from the plain game.

## A night

```js
const night = openNight();               // null if closed
const step = stepNight(night.S.m + 1);   // { minute, events[], decision, done }
if(step.decision) step.decision.acts[i].fn();   // { title, body, why, acts:[{label, fn}] }
const end = closeNight();                // { events[], day }  — banks the day
```

`closeNight()` at any point skips to closing. `advance(1, false)` runs a day unwatched.
The same seed, plan and choices give the same results however the night is watched.

## Events

Each has `t` (minute of the day), `type`, `party`; delivered in order once `t` is reached.

| type | also has |
|---|---|
| `arrived` | `size`, `guest` |
| `turned_away` | `reason`: price, no_table, menu, wait |
| `seated` | `size`, `tables` (ids, or null), `server` |
| `ordered` | `dishes[]`, `server`, sometimes `regular` (a returning guest's name) |
| `cook_started` | `plate`, `dish`, `station`, `unit`, `cook` |
| `plate_ready` | `plate`, `dish`, `station`, `cook` |
| `plate_served` | `plate`, `dish`, `server` |
| `plate_remade`, `plate_comped` | `plate`, `dish` |
| `drink_served` | `dish`, `server` |
| `guest_walked_out` | `plate`, `dish`, `cooked` |
| `paid` | `amount` |
| `party_left` | |
| `table_free` | `tables` |

`server` and `cook` index `G.servers` / `G.cooks`; `unit` counts that station's units from 0.
They say who to animate and do not affect results. A table stays taken until `table_free`,
even if its party left early.

## Saving

`saveState()` returns a JSON-safe object, floor plan included; `loadState(obj)` restores it.
Save between nights, not during one.

## Known limits

- The forecast counts tables too small for a party and walking, but not walkouts they cause.
- Servers queueing behind each other is not modeled; floor staff still cap covers.
- Ordering and table clearing take no time of their own.

## For the room side

- `tools/build-room.py` inlines only script names without a `/`, so it needs to handle
  `../core/…` for `Dinner3D.html`.
- Check a new plan with `floorProblems(plan)`; build on `G`'s owned seats and equipment rather
  than a separate budget.
- Seats bought are not placed automatically: add them to the plan and call `setFloorPlan` again.
