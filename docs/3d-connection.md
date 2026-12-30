# Connecting the 3D room to the game

Written 2026-12-30, against `one-street-3d` at d224380. Steps 1 and 2 are built.

**Decided:** A, the browser rules. Steps 1 and 2 are done; the interface is in `interface.md`.

## The problem

There are three sets of rules:

| Where | What it is | What it has that the others lack |
|---|---|---|
| `src/` (C#) | Tested engine. Runs a service minute by minute, pauses and resumes | 300 tests; content in `data/` |
| `web/pass.html` | The game that gets playtested | Loans, competitions, job offers, dish development, mid-service decisions |
| `web/room/` | The 3D dinner | Positions, walking, building the room, visible staff and guests |

The room has its own demand, pay, staff, rivals and dishes (`service.js`, `special.js`).

## The goal

One set of rules decides what happens. The room supplies **where things are** and **shows** the
result. It never decides demand, prices, pay or satisfaction.

## Decide first: which rules win

**A. JavaScript, from `pass.html` (recommended for now).**
The most complete game and the 3D room are both already JavaScript. It opens in a browser with
nothing to install, and it can be tested and screenshotted from a cloud session.
Cost: the C# engine becomes reference only, and Unity is set aside. Moving to Unity later would
mean porting the rules again.

**B. C#, in Unity (the original design).**
Better for a commercial 3D game, and the engine can already be stepped a minute at a time.
Cost: the features only in `pass.html` must be ported first, the room is rebuilt in Unity, and
Unity has to be installed.

The rest of this plan assumes A. Under B the seam in step 2 is the same.

## Steps

Each step ends with something that runs.

1. **Lift the rules out of `pass.html`** into script files with no page code in them.
   Proof: `tools/playthrough.js` and the probes print the same output as before.
2. **Add the seam.** The rules ask the room two things: which tables exist, and how long a walk
   takes. They report what happens: arrived, seated, ordered, cooking, ready, paid, left.
   With no room attached, the answers are the ones used today.
3. **One real dinner in 3D.** The room draws the events in place of running `dinner()`.
   Walking time now comes from the layout, so moving the fridge changes the night.
   Proof: the same seed and layout give the same night, watched or skipped.
4. **Bring the screens across**, one at a time: menu, pantry, staff, advisor, books.
5. **Delete the room's own rules.**

## Mismatches to settle before step 3

| Topic | Room | Game | Suggested |
|---|---|---|---|
| Party size | always 2 | 1 to 7 | keep 1 to 7; tables join, add a four-seat table |
| Kitchen | one Range | oven, grill, sauté separately | separate pieces in the room |
| Staff | named roster, coaching | hiring, morale, job offers | the game's, shown with the room's names and faces |
| Rivals | three named neighbors | a number that cuts demand | the room's neighbors, fed by the game's demand |
| Special dish | base plus topping | extras plus dish development | the room's screen over the game's rules |
| Money | $25,000 including furniture | $30,000 less key money and fit-out | the game's |
| Selling furniture | full refund | partial | partial |

## How to work on it with two assistants

`pass.html` is about 10,000 lines and both assistants have been editing the project. Do step 1 on
a single branch with nobody else changing `pass.html` until it is merged.
